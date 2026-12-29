import { useEffect, useRef, useState, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ChatNoteEntry,
  EventActivityLogEntry,
  EventGuestAttendee,
  EventTaskItem,
  ManagedEventItem,
} from '../components/EventManagementAppView';
import {
  diffEventChangedKeys,
  mergeActivityLogs,
  rebaseRemoteEventWithLocalDirtyFields,
  stripUndefinedDeep,
} from '../utils/eventSyncMerge';
import { enforceAccountCacheIsolation } from '../utils/accountCacheScope';
import {
  emptySubcollectionState,
  mergeSubcollectionWithLegacy,
  migrateLegacyArraysToSubcollections,
  seedEventSubcollections,
  stripSubcollectionArrays,
  SUBCOLLECTION_KEYS,
  SUBCOLLECTION_KEY_SET,
  subscribeEventSubcollections,
  syncSubcollectionDiff,
  type SubcollectionKey,
  type SubcollectionSnapshotState,
} from '../utils/eventSubcollections';

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'offline';

export interface EventCommitMeta {
  eventId: string;
  changedKeys: string[];
  addedLogs?: EventActivityLogEntry[];
}

const ALLOWED_PARENT_KEYS = new Set([
  'id',
  'ownerId',
  'title',
  'subtitle',
  'category',
  'status',
  'date',
  'startTime',
  'endTime',
  'venueName',
  'addressOrLink',
  'organizer',
  'totalCapacity',
  'totalBudgetLimit',
  'sessions',
  'budgetItems',
  'assignedTasks',
  'projects',
  'teamMembers',
  'teamCategories',
  'garageTools',
  'venues',
  'subEvents',
  'subcollectionsMigrated',
  'createdAt',
  'updatedAt',
]);

const ALL_EVENT_KEYS = new Set([
  ...ALLOWED_PARENT_KEYS,
  ...SUBCOLLECTION_KEYS,
]);

function buildCompactParentPayload(
  event: ManagedEventItem,
  ownerId: string
): Record<string, unknown> {
  const cleaned = stripUndefinedDeep(event) as unknown as Record<string, unknown>;
  const compact = stripSubcollectionArrays(cleaned);
  const payload: Record<string, unknown> = {
    ownerId,
    subcollectionsMigrated: true,
    updatedAt: new Date().toISOString(),
  };

  for (const [key, val] of Object.entries(compact)) {
    if (ALLOWED_PARENT_KEYS.has(key)) {
      payload[key] = val;
    }
  }

  return payload;
}

interface UseEventWorkspaceSyncOptions {
  initialEvents: ManagedEventItem[];
  defaultEvents: ManagedEventItem[];
  normalizeEvents: (raw: ManagedEventItem[]) => ManagedEventItem[];
  loadLocal: (uid?: string | null) => ManagedEventItem[];
  saveLocal: (events: ManagedEventItem[], uid?: string | null) => void;
}

export function useEventWorkspaceSync({
  initialEvents,
  defaultEvents,
  normalizeEvents,
  loadLocal,
  saveLocal,
}: UseEventWorkspaceSyncOptions) {
  const [events, setEvents] = useState<ManagedEventItem[]>(initialEvents);
  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isInitialCloudLoading, setIsInitialCloudLoading] = useState<boolean>(
    () => Boolean(auth.currentUser && !auth.currentUser.isAnonymous)
  );
  const [isSeedingSample, setIsSeedingSample] = useState<boolean>(false);

  const latestEventsRef = useRef<ManagedEventItem[]>(events);
  const remoteByIdRef = useRef<Map<string, ManagedEventItem>>(new Map());
  const rawParentDataRef = useRef<Map<string, Record<string, unknown>>>(new Map());
  const subDataByEventRef = useRef<Map<string, SubcollectionSnapshotState>>(new Map());
  const subLoadedByEventRef = useRef<Map<string, Set<SubcollectionKey>>>(new Map());
  const subUnsubsByEventRef = useRef<Map<string, Unsubscribe>>(new Map());
  const migratingIdsRef = useRef<Set<string>>(new Set());

  const syncedDocIdsRef = useRef<Set<string>>(new Set());
  const dirtyKeysByEventRef = useRef<Map<string, Set<string>>>(new Map());
  const pendingLogsByEventRef = useRef<Map<string, EventActivityLogEntry[]>>(
    new Map()
  );

  const prevUidRef = useRef<string | null>(auth.currentUser?.uid || null);
  const writeTimerRef = useRef<number | null>(null);
  const isFlushingRef = useRef<boolean>(false);
  const flushQueuedRef = useRef<boolean>(false);

  useEffect(() => {
    latestEventsRef.current = events;
  }, [events]);

  const cleanupAllSubListeners = useCallback(() => {
    for (const unsub of subUnsubsByEventRef.current.values()) {
      unsub();
    }
    subUnsubsByEventRef.current.clear();
  }, []);

  // Rebuilds in-memory ManagedEventItem list from compact parent docs + live subcollections + local dirty fields
  const rebuildAndApplyEvents = useCallback(
    (uid: string) => {
      const remoteParents = Array.from(remoteByIdRef.current.values());
      const localById = new Map(latestEventsRef.current.map((e) => [e.id, e]));

      const assembledRemote: ManagedEventItem[] = remoteParents.map((parentEv) => {
        const subData = subDataByEventRef.current.get(parentEv.id) || emptySubcollectionState();
        const loadedSet = subLoadedByEventRef.current.get(parentEv.id) || new Set<SubcollectionKey>();
        const rawParent = rawParentDataRef.current.get(parentEv.id) || {};

        const mergedTasks = mergeSubcollectionWithLegacy<EventTaskItem>(
          subData.tasks,
          Array.isArray(rawParent.tasks) ? (rawParent.tasks as EventTaskItem[]) : undefined,
          loadedSet.has('tasks')
        );
        const mergedGuests = mergeSubcollectionWithLegacy<EventGuestAttendee>(
          subData.guests,
          Array.isArray(rawParent.guests) ? (rawParent.guests as EventGuestAttendee[]) : undefined,
          loadedSet.has('guests')
        );
        const mergedNotes = mergeSubcollectionWithLegacy<ChatNoteEntry>(
          subData.chatNotes,
          Array.isArray(rawParent.chatNotes) ? (rawParent.chatNotes as ChatNoteEntry[]) : undefined,
          loadedSet.has('chatNotes')
        );
        const mergedLogs = mergeActivityLogs(
          subData.activityLogs,
          Array.isArray(rawParent.activityLogs)
            ? (rawParent.activityLogs as EventActivityLogEntry[])
            : []
        );

        const combined: ManagedEventItem = {
          ...parentEv,
          tasks: mergedTasks,
          guests: mergedGuests,
          chatNotes: mergedNotes,
          activityLogs: mergedLogs,
          toolRequests: subData.toolRequests || [],
        };

        const dirtySet = dirtyKeysByEventRef.current.get(parentEv.id);
        if (!dirtySet || dirtySet.size === 0) return combined;

        const localEv = localById.get(parentEv.id);
        const pendingLogs = pendingLogsByEventRef.current.get(parentEv.id) || [];
        return rebaseRemoteEventWithLocalDirtyFields(
          combined,
          localEv,
          dirtySet,
          pendingLogs
        );
      });

      // Preserve brand-new local-only events waiting for their first cloud write
      for (const localEv of latestEventsRef.current) {
        if (
          !remoteByIdRef.current.has(localEv.id) &&
          (dirtyKeysByEventRef.current.get(localEv.id)?.size || 0) > 0
        ) {
          assembledRemote.push(localEv);
        }
      }

      const prevSerialized = JSON.stringify(latestEventsRef.current);
      const nextSerialized = JSON.stringify(assembledRemote);
      if (prevSerialized !== nextSerialized) {
        latestEventsRef.current = assembledRemote;
        setEvents(assembledRemote);
        saveLocal(assembledRemote, uid);
      }
    },
    [saveLocal]
  );

  // Listen to Firebase auth state so account switches & sign-outs immediately reset state & listeners
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const nextUid = user?.uid || null;
      const uidChanged = nextUid !== prevUidRef.current;

      if (uidChanged) {
        prevUidRef.current = nextUid;
        if (writeTimerRef.current) {
          window.clearTimeout(writeTimerRef.current);
          writeTimerRef.current = null;
        }
        cleanupAllSubListeners();
        syncedDocIdsRef.current.clear();
        remoteByIdRef.current.clear();
        rawParentDataRef.current.clear();
        subDataByEventRef.current.clear();
        subLoadedByEventRef.current.clear();
        migratingIdsRef.current.clear();
        dirtyKeysByEventRef.current.clear();
        pendingLogsByEventRef.current.clear();

        if (nextUid) {
          enforceAccountCacheIsolation(nextUid);
        }
        const scopedEvents = loadLocal(nextUid);
        latestEventsRef.current = scopedEvents;
        setEvents(scopedEvents);
        setIsInitialCloudLoading(Boolean(nextUid && user && !user.isAnonymous));
      }

      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setIsInitialCloudLoading(false);
        setSyncStatus('local');
        setSyncError(null);
      }
    });
    return () => unsubscribe();
  }, [cleanupAllSubListeners, loadLocal]);

  // Push ONLY changed fields: compact parent updates go to parent doc;
  // tasks, guests, chatNotes, and activityLogs diff down to individual subcollection doc writes!
  const flushDirtyEventsToCloud = useCallback(async (uid: string) => {
    if (!uid) return;
    if (isFlushingRef.current) {
      flushQueuedRef.current = true;
      return;
    }

    const dirtyEntries = Array.from(dirtyKeysByEventRef.current.entries()).filter(
      ([, keySet]) => keySet.size > 0
    );
    if (dirtyEntries.length === 0) return;

    isFlushingRef.current = true;
    setSyncStatus(navigator.onLine ? 'syncing' : 'offline');

    try {
      for (const [eventId, keySet] of dirtyEntries) {
        const currentEv = latestEventsRef.current.find((e) => e.id === eventId);
        if (!currentEv) {
          dirtyKeysByEventRef.current.delete(eventId);
          pendingLogsByEventRef.current.delete(eventId);
          continue;
        }

        const keysToFlush = Array.from(keySet);
        const parentKeys = keysToFlush.filter((k) => ALLOWED_PARENT_KEYS.has(k));
        const subKeys = keysToFlush.filter((k) =>
          SUBCOLLECTION_KEY_SET.has(k)
        ) as SubcollectionKey[];
        const logsToFlush = [...(pendingLogsByEventRef.current.get(eventId) || [])];
        const flushedLogIds = new Set(logsToFlush.map((l) => l.id));

        const parentPath = `users/${uid}/eventWorkspaces/${eventId}`;
        const parentRef = doc(db, 'users', uid, 'eventWorkspaces', eventId);
        const docExistsInCloud = syncedDocIdsRef.current.has(eventId);

        try {
          if (!docExistsInCloud) {
            // Brand-new workspace: save compact parent doc + seed subcollection items separately
            const compactPayload = buildCompactParentPayload(currentEv, uid);
            await setDoc(parentRef, compactPayload, { merge: true });
            await seedEventSubcollections(db, uid, currentEv);
            syncedDocIdsRef.current.add(eventId);
            subDataByEventRef.current.set(eventId, {
              tasks: currentEv.tasks || [],
              guests: currentEv.guests || [],
              chatNotes: currentEv.chatNotes || [],
              activityLogs: currentEv.activityLogs || [],
              toolRequests: currentEv.toolRequests || [],
            });
          } else {
            // 1. Update ONLY changed compact parent metadata fields (skipped if only subcollections changed!)
            if (parentKeys.length > 0) {
              const cleaned = stripUndefinedDeep(currentEv) as unknown as Record<
                string,
                unknown
              >;
              const patch: Record<string, unknown> = {
                updatedAt: new Date().toISOString(),
              };
              for (const key of parentKeys) {
                if (key === 'id' || key === 'ownerId') continue;
                if (cleaned[key] !== undefined) {
                  patch[key] = cleaned[key];
                }
              }
              if (Object.keys(patch).length > 1) {
                await updateDoc(parentRef, patch);
              }
            }

            // 2. Write ONLY individual changed subcollection documents (1 write unit per edited item!)
            const existingSub =
              subDataByEventRef.current.get(eventId) || emptySubcollectionState();
            const nextSubBaseline: SubcollectionSnapshotState = { ...existingSub };

            for (const subKey of subKeys) {
              const subPath = `${parentPath}/${subKey}`;
              try {
                if (subKey === 'activityLogs') {
                  const logsCandidate =
                    logsToFlush.length > 0
                      ? logsToFlush
                      : currentEv.activityLogs || [];
                  const prevLogs = existingSub.activityLogs || [];
                  await syncSubcollectionDiff(
                    db,
                    uid,
                    eventId,
                    'activityLogs',
                    mergeActivityLogs(logsCandidate, prevLogs),
                    prevLogs
                  );
                  nextSubBaseline.activityLogs = mergeActivityLogs(
                    logsCandidate,
                    prevLogs
                  );
                } else if (subKey === 'tasks') {
                  await syncSubcollectionDiff(
                    db,
                    uid,
                    eventId,
                    'tasks',
                    currentEv.tasks || [],
                    existingSub.tasks || []
                  );
                  nextSubBaseline.tasks = [...(currentEv.tasks || [])];
                } else if (subKey === 'guests') {
                  await syncSubcollectionDiff(
                    db,
                    uid,
                    eventId,
                    'guests',
                    currentEv.guests || [],
                    existingSub.guests || []
                  );
                  nextSubBaseline.guests = [...(currentEv.guests || [])];
                } else if (subKey === 'chatNotes') {
                  await syncSubcollectionDiff(
                    db,
                    uid,
                    eventId,
                    'chatNotes',
                    currentEv.chatNotes || [],
                    existingSub.chatNotes || []
                  );
                  nextSubBaseline.chatNotes = [...(currentEv.chatNotes || [])];
                } else if (subKey === 'toolRequests') {
                  await syncSubcollectionDiff(
                    db,
                    uid,
                    eventId,
                    'toolRequests',
                    currentEv.toolRequests || [],
                    existingSub.toolRequests || []
                  );
                  nextSubBaseline.toolRequests = [...(currentEv.toolRequests || [])];
                }
              } catch (subErr) {
                handleFirestoreError(subErr, OperationType.WRITE, subPath);
              }
            }

            subDataByEventRef.current.set(eventId, nextSubBaseline);
          }

          // Clear flushed dirty flags & logs
          const liveSet = dirtyKeysByEventRef.current.get(eventId);
          if (liveSet) {
            for (const k of keysToFlush) {
              liveSet.delete(k);
            }
            if (liveSet.size === 0) {
              dirtyKeysByEventRef.current.delete(eventId);
            }
          }
          const remainingLogs = (
            pendingLogsByEventRef.current.get(eventId) || []
          ).filter((l) => !flushedLogIds.has(l.id));
          if (remainingLogs.length === 0) {
            pendingLogsByEventRef.current.delete(eventId);
          } else {
            pendingLogsByEventRef.current.set(eventId, remainingLogs);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, parentPath);
        }
      }

      setSyncError(null);
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Cloud sync failed');
      setSyncStatus(navigator.onLine ? 'local' : 'offline');
    } finally {
      isFlushingRef.current = false;
      if (flushQueuedRef.current) {
        flushQueuedRef.current = false;
        const stillHasDirty = Array.from(
          dirtyKeysByEventRef.current.values()
        ).some((s) => s.size > 0);
        if (stillHasDirty && auth.currentUser?.uid) {
          void flushDirtyEventsToCloud(auth.currentUser.uid);
        }
      }
    }
  }, []);

  // Seed compact parent docs + subcollections (used ONLY when user clicks "Load Sample Event")
  const seedInitialEventsToCloud = useCallback(
    async (uid: string, list: ManagedEventItem[]) => {
      if (!uid || list.length === 0) return;
      setSyncStatus(navigator.onLine ? 'syncing' : 'offline');
      try {
        for (const ev of list) {
          const path = `users/${uid}/eventWorkspaces/${ev.id}`;
          const compactPayload = buildCompactParentPayload(ev, uid);
          try {
            await setDoc(doc(db, 'users', uid, 'eventWorkspaces', ev.id), compactPayload, {
              merge: true,
            });
            await seedEventSubcollections(db, uid, ev);
            syncedDocIdsRef.current.add(ev.id);
            subDataByEventRef.current.set(ev.id, {
              tasks: ev.tasks || [],
              guests: ev.guests || [],
              chatNotes: ev.chatNotes || [],
              activityLogs: ev.activityLogs || [],
              toolRequests: ev.toolRequests || [],
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
          }
        }
        setSyncError(null);
        setSyncStatus(navigator.onLine ? 'synced' : 'offline');
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Cloud sync failed');
        setSyncStatus(navigator.onLine ? 'local' : 'offline');
      }
    },
    []
  );

  // Real-time Firestore listener on compact parent docs + per-event subcollection listeners
  useEffect(() => {
    if (!authReady || !authUser?.uid) return;
    const uid = authUser.uid;
    const colPath = `users/${uid}/eventWorkspaces`;
    const workspaceQuery = query(
      collection(db, 'users', uid, 'eventWorkspaces'),
      limit(25)
    );

    setSyncStatus(navigator.onLine ? 'syncing' : 'offline');

    const unsubscribe = onSnapshot(
      workspaceQuery,
      (snapshot) => {
        if (snapshot.empty) {
          cleanupAllSubListeners();
          remoteByIdRef.current = new Map();
          rawParentDataRef.current = new Map();
          const unsavedLocal = latestEventsRef.current.filter(
            (localEv) => (dirtyKeysByEventRef.current.get(localEv.id)?.size || 0) > 0
          );
          const prevSerialized = JSON.stringify(latestEventsRef.current);
          const nextSerialized = JSON.stringify(unsavedLocal);
          if (prevSerialized !== nextSerialized) {
            latestEventsRef.current = unsavedLocal;
            setEvents(unsavedLocal);
            saveLocal(unsavedLocal, uid);
          }
          setIsInitialCloudLoading(false);
          setSyncError(null);
          setSyncStatus(
            snapshot.metadata.fromCache && !navigator.onLine ? 'offline' : 'synced'
          );
          return;
        }

        const activeIds = new Set<string>();
        const rawItems: ManagedEventItem[] = [];
        const nextRawMap = new Map<string, Record<string, unknown>>();

        for (const docSnap of snapshot.docs) {
          const rawData = docSnap.data() as Record<string, unknown>;
          const eventId = String(rawData.id || docSnap.id);
          activeIds.add(eventId);
          nextRawMap.set(eventId, rawData);
          rawItems.push({ ...(rawData as unknown as ManagedEventItem), id: eventId });

          // One-time idempotent migration of legacy inline arrays to subcollections
          const hasLegacyArrays =
            (Array.isArray(rawData.tasks) && rawData.tasks.length > 0) ||
            (Array.isArray(rawData.guests) && rawData.guests.length > 0) ||
            (Array.isArray(rawData.chatNotes) && rawData.chatNotes.length > 0) ||
            (Array.isArray(rawData.activityLogs) && rawData.activityLogs.length > 0);
          if (hasLegacyArrays && !migratingIdsRef.current.has(eventId)) {
            migratingIdsRef.current.add(eventId);
            void migrateLegacyArraysToSubcollections(db, uid, eventId, rawData).catch(
              (err) => {
                console.warn('Legacy subcollection migration deferred:', err);
                migratingIdsRef.current.delete(eventId);
              }
            );
          }
        }

        // Unsubscribe subcollection listeners for any deleted/removed event
        for (const [evId, unsub] of subUnsubsByEventRef.current.entries()) {
          if (!activeIds.has(evId)) {
            unsub();
            subUnsubsByEventRef.current.delete(evId);
            subDataByEventRef.current.delete(evId);
            subLoadedByEventRef.current.delete(evId);
          }
        }

        const normalizedRemote = normalizeEvents(rawItems);
        const nextRemoteMap = new Map<string, ManagedEventItem>();
        for (const ev of normalizedRemote) {
          syncedDocIdsRef.current.add(ev.id);
          nextRemoteMap.set(ev.id, ev);

          // Attach bounded subcollection listeners once per event
          if (!subUnsubsByEventRef.current.has(ev.id)) {
            const eventId = ev.id;
            const subUnsub = subscribeEventSubcollections(
              db,
              uid,
              eventId,
              SUBCOLLECTION_KEYS,
              (subKey, items) => {
                const prevSub =
                  subDataByEventRef.current.get(eventId) || emptySubcollectionState();
                subDataByEventRef.current.set(eventId, {
                  ...prevSub,
                  [subKey]: items,
                });
                const loaded =
                  subLoadedByEventRef.current.get(eventId) || new Set<SubcollectionKey>();
                loaded.add(subKey);
                subLoadedByEventRef.current.set(eventId, loaded);
                rebuildAndApplyEvents(uid);
              },
              (subKey, subErr) => {
                console.warn(`Subcollection sync issue (${eventId}/${subKey}):`, subErr);
                const label =
                  subKey === 'toolRequests'
                    ? 'Garage tool requests'
                    : subKey === 'chatNotes'
                    ? 'Channel notes'
                    : subKey === 'activityLogs'
                    ? 'Activity updates'
                    : subKey === 'guests'
                    ? 'Guests'
                    : 'Checklist tasks';
                setSyncError(
                  `Unable to sync ${label}. Please check your connection or permissions and refresh.`
                );
              }
            );
            subUnsubsByEventRef.current.set(eventId, subUnsub);
          }
        }

        rawParentDataRef.current = nextRawMap;
        remoteByIdRef.current = nextRemoteMap;
        rebuildAndApplyEvents(uid);

        setIsInitialCloudLoading(false);
        setSyncError(null);
        setSyncStatus(
          snapshot.metadata.fromCache && !navigator.onLine ? 'offline' : 'synced'
        );
      },
      (error) => {
        setIsInitialCloudLoading(false);
        try {
          handleFirestoreError(error, OperationType.LIST, colPath);
        } catch (wrapped) {
          setSyncError(
            wrapped instanceof Error ? wrapped.message : 'Unable to sync events'
          );
          setSyncStatus('local');
        }
      }
    );

    return () => {
      unsubscribe();
      cleanupAllSubListeners();
      if (writeTimerRef.current) {
        window.clearTimeout(writeTimerRef.current);
        writeTimerRef.current = null;
      }
    };
  }, [
    authReady,
    authUser?.uid,
    cleanupAllSubListeners,
    normalizeEvents,
    rebuildAndApplyEvents,
    saveLocal,
  ]);

  // Explicit user-triggered sample event loader (saves write quota for new accounts)
  const loadSampleEvents = useCallback(async () => {
    if (isSeedingSample || defaultEvents.length === 0) return;
    const uid = auth.currentUser?.uid || null;
    const normalizedSamples = normalizeEvents(defaultEvents).slice(0, 10);
    setIsSeedingSample(true);
    try {
      const existingIds = new Set(latestEventsRef.current.map((e) => e.id));
      const toAdd = normalizedSamples.filter((s) => !existingIds.has(s.id));
      if (toAdd.length === 0) return;

      const nextList = [...latestEventsRef.current, ...toAdd];
      latestEventsRef.current = nextList;
      setEvents(nextList);
      saveLocal(nextList, uid);

      if (uid && !auth.currentUser?.isAnonymous) {
        await seedInitialEventsToCloud(uid, toAdd);
      }
    } finally {
      setIsSeedingSample(false);
    }
  }, [isSeedingSample, defaultEvents, normalizeEvents, saveLocal, seedInitialEventsToCloud]);

  // Conflict-safe field/subcollection debounced updater used by EventManagementAppView
  const commitEvents = useCallback(
    (next: ManagedEventItem[], meta?: EventCommitMeta) => {
      const prevById = new Map(latestEventsRef.current.map((e) => [e.id, e]));

      if (meta && meta.changedKeys.length > 0) {
        const set =
          dirtyKeysByEventRef.current.get(meta.eventId) || new Set<string>();
        for (const k of meta.changedKeys) {
          if (ALL_EVENT_KEYS.has(k)) set.add(k);
        }
        dirtyKeysByEventRef.current.set(meta.eventId, set);

        if (meta.addedLogs && meta.addedLogs.length > 0) {
          const prevPending =
            pendingLogsByEventRef.current.get(meta.eventId) || [];
          pendingLogsByEventRef.current.set(
            meta.eventId,
            mergeActivityLogs(meta.addedLogs, prevPending)
          );
        }
      } else {
        for (const nextEv of next) {
          const prevEv = prevById.get(nextEv.id);
          const changed = diffEventChangedKeys(prevEv, nextEv, ALL_EVENT_KEYS);
          if (changed.length > 0) {
            const set =
              dirtyKeysByEventRef.current.get(nextEv.id) || new Set<string>();
            for (const k of changed) set.add(k);
            dirtyKeysByEventRef.current.set(nextEv.id, set);
          }
        }
      }

      const uid = auth.currentUser?.uid || null;
      latestEventsRef.current = next;
      setEvents(next);
      saveLocal(next, uid);

      if (!uid) return;

      setSyncStatus(navigator.onLine ? 'syncing' : 'offline');
      if (writeTimerRef.current) {
        window.clearTimeout(writeTimerRef.current);
      }
      writeTimerRef.current = window.setTimeout(() => {
        writeTimerRef.current = null;
        void flushDirtyEventsToCloud(uid);
      }, 1200);
    },
    [flushDirtyEventsToCloud, saveLocal]
  );

  // Immediately flush a single owned event (compact parent + subcollections)
  const flushEventToCloud = useCallback(async (event: ManagedEventItem) => {
    const uid = auth.currentUser?.uid;
    if (!uid || auth.currentUser?.isAnonymous) return;
    const path = `users/${uid}/eventWorkspaces/${event.id}`;
    const compactPayload = buildCompactParentPayload(event, uid);
    try {
      await setDoc(doc(db, 'users', uid, 'eventWorkspaces', event.id), compactPayload, {
        merge: true,
      });
      await seedEventSubcollections(db, uid, event);
      syncedDocIdsRef.current.add(event.id);
      subDataByEventRef.current.set(event.id, {
        tasks: event.tasks || [],
        guests: event.guests || [],
        chatNotes: event.chatNotes || [],
        activityLogs: event.activityLogs || [],
        toolRequests: event.toolRequests || [],
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }, []);

  return {
    events,
    commitEvents,
    flushEventToCloud,
    loadSampleEvents,
    isInitialCloudLoading,
    isSeedingSample,
    syncStatus,
    syncError,
    clearSyncError: () => setSyncError(null),
    isCloudAccount: Boolean(authUser && !authUser.isAnonymous),
    userEmail: authUser?.email || null,
  };
}
