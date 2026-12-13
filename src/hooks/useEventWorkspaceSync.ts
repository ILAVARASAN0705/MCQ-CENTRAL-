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
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  EventActivityLogEntry,
  ManagedEventItem,
} from '../components/EventManagementAppView';
import {
  diffEventChangedKeys,
  mergeActivityLogs,
  rebaseRemoteEventWithLocalDirtyFields,
  stripUndefinedDeep,
} from '../utils/eventSyncMerge';

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'offline';

export interface EventCommitMeta {
  eventId: string;
  changedKeys: string[];
  addedLogs?: EventActivityLogEntry[];
}

const ALLOWED_EVENT_KEYS = new Set([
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
  'guests',
  'budgetItems',
  'tasks',
  'assignedTasks',
  'projects',
  'teamMembers',
  'teamCategories',
  'garageTools',
  'venues',
  'subEvents',
  'chatNotes',
  'activityLogs',
  'createdAt',
  'updatedAt',
]);

function buildFirestoreWorkspacePayload(
  event: ManagedEventItem,
  ownerId: string
): Record<string, unknown> {
  const cleaned = stripUndefinedDeep(event) as unknown as Record<string, unknown>;
  const payload: Record<string, unknown> = {
    ownerId,
    updatedAt: new Date().toISOString(),
  };

  for (const [key, val] of Object.entries(cleaned)) {
    if (ALLOWED_EVENT_KEYS.has(key)) {
      payload[key] = val;
    }
  }

  return payload;
}

interface UseEventWorkspaceSyncOptions {
  initialEvents: ManagedEventItem[];
  normalizeEvents: (raw: ManagedEventItem[]) => ManagedEventItem[];
  saveLocal: (events: ManagedEventItem[]) => void;
}

export function useEventWorkspaceSync({
  initialEvents,
  normalizeEvents,
  saveLocal,
}: UseEventWorkspaceSyncOptions) {
  const [events, setEvents] = useState<ManagedEventItem[]>(initialEvents);
  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pendingSeedUid, setPendingSeedUid] = useState<string | null>(null);

  const latestEventsRef = useRef<ManagedEventItem[]>(events);
  const remoteByIdRef = useRef<Map<string, ManagedEventItem>>(new Map());
  const syncedDocIdsRef = useRef<Set<string>>(new Set());
  const dirtyKeysByEventRef = useRef<Map<string, Set<string>>>(new Map());
  const pendingLogsByEventRef = useRef<Map<string, EventActivityLogEntry[]>>(
    new Map()
  );

  const seededUidRef = useRef<string | null>(null);
  const writeTimerRef = useRef<number | null>(null);
  const isFlushingRef = useRef<boolean>(false);
  const flushQueuedRef = useRef<boolean>(false);

  useEffect(() => {
    latestEventsRef.current = events;
  }, [events]);

  // Listen to Firebase auth state so we never subscribe before auth is ready
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setSyncStatus('local');
        setSyncError(null);
        syncedDocIdsRef.current.clear();
        remoteByIdRef.current.clear();
        dirtyKeysByEventRef.current.clear();
        pendingLogsByEventRef.current.clear();
      }
    });
    return () => unsubscribe();
  }, []);

  // Push ONLY dirty fields via updateDoc (or full setDoc for brand-new event docs)
  // Reads from latestEventsRef at flush time so stale closures can never overwrite remote edits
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

        // Snapshot the exact keys & logs we are flushing right now so new edits arriving mid-flight stay dirty
        const keysToFlush = Array.from(keySet);
        const logsToFlush = [...(pendingLogsByEventRef.current.get(eventId) || [])];
        const flushedLogIds = new Set(logsToFlush.map((l) => l.id));
        const path = `users/${uid}/eventWorkspaces/${eventId}`;
        const docRef = doc(db, 'users', uid, 'eventWorkspaces', eventId);

        const docExistsInCloud = syncedDocIdsRef.current.has(eventId);

        try {
          if (docExistsInCloud) {
            const cleaned = stripUndefinedDeep(currentEv) as unknown as Record<
              string,
              unknown
            >;
            const patch: Record<string, unknown> = {
              updatedAt: new Date().toISOString(),
            };
            const latestRemote = remoteByIdRef.current.get(eventId);

            for (const key of keysToFlush) {
              if (!ALLOWED_EVENT_KEYS.has(key) || key === 'id' || key === 'ownerId') {
                continue;
              }
              if (key === 'activityLogs') {
                patch.activityLogs = stripUndefinedDeep(
                  mergeActivityLogs(
                    logsToFlush.length > 0 ? logsToFlush : currentEv.activityLogs || [],
                    latestRemote?.activityLogs || []
                  )
                );
              } else if (cleaned[key] !== undefined) {
                patch[key] = cleaned[key];
              }
            }

            // Only perform updateDoc if at least one domain field changed
            if (Object.keys(patch).length > 1) {
              await updateDoc(docRef, patch);
            }
          } else {
            const fullPayload = buildFirestoreWorkspacePayload(currentEv, uid);
            await setDoc(docRef, fullPayload, { merge: true });
            syncedDocIdsRef.current.add(eventId);
          }

          // Clear only the keys & log entries that were successfully flushed
          const liveSet = dirtyKeysByEventRef.current.get(eventId);
          if (liveSet) {
            for (const k of keysToFlush) {
              // If the field didn't change again mid-flight, clear its dirty flag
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
          handleFirestoreError(err, OperationType.WRITE, path);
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

  // Seed initial local workspaces into an empty cloud account once
  const seedInitialEventsToCloud = useCallback(
    async (uid: string, list: ManagedEventItem[]) => {
      if (!uid || list.length === 0) return;
      setSyncStatus(navigator.onLine ? 'syncing' : 'offline');
      try {
        for (const ev of list) {
          const path = `users/${uid}/eventWorkspaces/${ev.id}`;
          const payload = buildFirestoreWorkspacePayload(ev, uid);
          try {
            await setDoc(doc(db, 'users', uid, 'eventWorkspaces', ev.id), payload, {
              merge: true,
            });
            syncedDocIdsRef.current.add(ev.id);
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

  // Real-time Firestore listener on /users/{uid}/eventWorkspaces (rebases local dirty fields onto remote)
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
          if (seededUidRef.current !== uid && latestEventsRef.current.length > 0) {
            seededUidRef.current = uid;
            setPendingSeedUid(uid);
          } else {
            setSyncStatus(navigator.onLine ? 'synced' : 'offline');
          }
          return;
        }

        seededUidRef.current = uid;
        const remoteItems: ManagedEventItem[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as ManagedEventItem;
          return { ...data, id: data.id || docSnap.id };
        });

        const normalizedRemote = normalizeEvents(remoteItems);
        const nextRemoteMap = new Map<string, ManagedEventItem>();
        for (const ev of normalizedRemote) {
          syncedDocIdsRef.current.add(ev.id);
          nextRemoteMap.set(ev.id, ev);
        }
        remoteByIdRef.current = nextRemoteMap;

        // Rebase any locally dirty unsaved fields onto the fresh remote state so other users' edits are never lost
        const localById = new Map(latestEventsRef.current.map((e) => [e.id, e]));
        const mergedList = normalizedRemote.map((remoteEv) => {
          const dirtySet = dirtyKeysByEventRef.current.get(remoteEv.id);
          if (!dirtySet || dirtySet.size === 0) return remoteEv;
          const localEv = localById.get(remoteEv.id);
          const pendingLogs = pendingLogsByEventRef.current.get(remoteEv.id) || [];
          return rebaseRemoteEventWithLocalDirtyFields(
            remoteEv,
            localEv,
            dirtySet,
            pendingLogs
          );
        });

        // Also preserve any brand-new local-only event waiting for its first flush
        for (const localEv of latestEventsRef.current) {
          if (
            !nextRemoteMap.has(localEv.id) &&
            (dirtyKeysByEventRef.current.get(localEv.id)?.size || 0) > 0
          ) {
            mergedList.push(localEv);
          }
        }

        const prevSerialized = JSON.stringify(latestEventsRef.current);
        const nextSerialized = JSON.stringify(mergedList);
        if (prevSerialized !== nextSerialized) {
          latestEventsRef.current = mergedList;
          setEvents(mergedList);
          saveLocal(mergedList);
        }

        setSyncError(null);
        setSyncStatus(
          snapshot.metadata.fromCache && !navigator.onLine ? 'offline' : 'synced'
        );
      },
      (error) => {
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
      if (writeTimerRef.current) {
        window.clearTimeout(writeTimerRef.current);
        writeTimerRef.current = null;
      }
    };
  }, [authReady, authUser?.uid, normalizeEvents, saveLocal]);

  // One-time initial cloud sync handled cleanly outside onSnapshot
  useEffect(() => {
    if (!pendingSeedUid || pendingSeedUid !== authUser?.uid) return;
    setPendingSeedUid(null);
    void seedInitialEventsToCloud(pendingSeedUid, latestEventsRef.current);
  }, [pendingSeedUid, authUser?.uid, seedInitialEventsToCloud]);

  // Conflict-safe field-level debounced updater used by EventManagementAppView
  const commitEvents = useCallback(
    (next: ManagedEventItem[], meta?: EventCommitMeta) => {
      const prevById = new Map(latestEventsRef.current.map((e) => [e.id, e]));

      if (meta && meta.changedKeys.length > 0) {
        const set =
          dirtyKeysByEventRef.current.get(meta.eventId) || new Set<string>();
        for (const k of meta.changedKeys) {
          if (ALLOWED_EVENT_KEYS.has(k)) set.add(k);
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
        // Fallback auto-diff when meta wasn't supplied explicitly
        for (const nextEv of next) {
          const prevEv = prevById.get(nextEv.id);
          const changed = diffEventChangedKeys(prevEv, nextEv, ALLOWED_EVENT_KEYS);
          if (changed.length > 0) {
            const set =
              dirtyKeysByEventRef.current.get(nextEv.id) || new Set<string>();
            for (const k of changed) set.add(k);
            dirtyKeysByEventRef.current.set(nextEv.id, set);
          }
        }
      }

      latestEventsRef.current = next;
      setEvents(next);
      saveLocal(next);

      const uid = auth.currentUser?.uid;
      if (!uid) return;

      setSyncStatus(navigator.onLine ? 'syncing' : 'offline');
      if (writeTimerRef.current) {
        window.clearTimeout(writeTimerRef.current);
      }
      writeTimerRef.current = window.setTimeout(() => {
        writeTimerRef.current = null;
        void flushDirtyEventsToCloud(uid);
      }, 450);
    },
    [flushDirtyEventsToCloud, saveLocal]
  );

  // Immediately flush a single owned event to Firestore (used before creating invite codes referencing eventId)
  const flushEventToCloud = useCallback(async (event: ManagedEventItem) => {
    const uid = auth.currentUser?.uid;
    if (!uid || auth.currentUser?.isAnonymous) return;
    const path = `users/${uid}/eventWorkspaces/${event.id}`;
    const payload = buildFirestoreWorkspacePayload(event, uid);
    try {
      await setDoc(doc(db, 'users', uid, 'eventWorkspaces', event.id), payload, {
        merge: true,
      });
      syncedDocIdsRef.current.add(event.id);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }, []);

  return {
    events,
    commitEvents,
    flushEventToCloud,
    syncStatus,
    syncError,
    isCloudAccount: Boolean(authUser && !authUser.isAnonymous),
    userEmail: authUser?.email || null,
  };
}
