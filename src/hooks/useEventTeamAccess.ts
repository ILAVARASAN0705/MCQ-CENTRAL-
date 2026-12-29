import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ChatNoteEntry,
  EventActivityLogEntry,
  EventTaskItem,
  EventToolRequestItem,
  ManagedEventItem,
} from '../components/EventManagementAppView';
import {
  diffEventChangedKeys,
  mergeActivityLogs,
  rebaseRemoteEventWithLocalDirtyFields,
  stripUndefinedDeep,
} from '../utils/eventSyncMerge';
import { getScopedStorageKey } from '../utils/accountCacheScope';
import {
  emptySubcollectionState,
  MANAGER_SUBCOLLECTION_KEYS,
  mergeSubcollectionWithLegacy,
  sanitizeSubcollectionItem,
  SUBCOLLECTION_KEY_SET,
  subscribeEventSubcollections,
  syncSubcollectionDiff,
  toFirestoreItemId,
  type SubcollectionKey,
  type SubcollectionSnapshotState,
} from '../utils/eventSubcollections';

export type EventAccessRole = 'admin' | 'manager';
export type InvitedRole = 'manager';

export type EventInviteStatus = 'pending' | 'accepted' | 'declined';

export interface EventInviteRecord {
  code: string;
  ownerId: string;
  eventId: string;
  eventTitle: string;
  role: InvitedRole;
  memberName: string;
  invitedEmail: string;
  active: boolean;
  status?: EventInviteStatus;
  createdAt: string;
  claimedByUid?: string;
  claimedAt?: string;
  declinedAt?: string;
}

export interface WorkspaceMemberRecord {
  uid: string;
  ownerId: string;
  eventId: string;
  role: InvitedRole;
  name: string;
  email?: string;
  inviteCode?: string;
  joinedAt?: string;
}

export interface JoinedEventRef {
  id: string;
  ownerId: string;
  eventId: string;
  eventTitle: string;
  role: InvitedRole;
  memberName: string;
  inviteCode?: string;
  joinedAt?: string;
}

const DEVICE_ROLE_STORAGE_KEY = 'wesphere_event_device_role_v1';
const DEVICE_MEMBER_STORAGE_KEY = 'wesphere_event_device_member_v1';
const ADMIN_PIN_STORAGE_KEY = 'wesphere_event_admin_pin_v1';
const ACTIVE_JOINED_GROUP_STORAGE_KEY = 'wesphere_active_joined_group_v1';

const MANAGER_ALLOWED_UPDATE_KEYS = [
  'tasks',
  'chatNotes',
  'activityLogs',
] as const;

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateInviteCode(): string {
  let suffix = '';
  for (let i = 0; i < 8; i++) {
    suffix += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return `EVT-${suffix}`;
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

/**
 * Resolves the public shareable base URL for invite links.
 * In AI Studio preview environments, rewrites private `ais-dev-` hosts to `ais-pre-`
 * so invited external users open the shared app instead of hitting a dev-only gate.
 */
export function getShareableAppOrigin(): string {
  if (typeof window === 'undefined') return '';
  try {
    const url = new URL(window.location.href);
    if (url.hostname.startsWith('ais-dev-')) {
      url.hostname = `ais-pre-${url.hostname.slice('ais-dev-'.length)}`;
    }
    return url.origin;
  } catch {
    return window.location.origin;
  }
}

export function buildInviteShareUrl(code: string): string {
  return `${getShareableAppOrigin()}/?join=${encodeURIComponent(code)}`;
}

function toFriendlyFirebaseError(err: unknown, fallback: string): string {
  const raw =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : String(err || '');
  const combined = `${raw} ${msg}`.toLowerCase();

  if (combined.includes('permission-denied') || combined.includes('missing or insufficient permissions')) {
    return 'Permission denied by workspace rules. Check that you are signed into the right account or ask the Event Admin for access.';
  }
  if (combined.includes('failed-precondition') && combined.includes('index')) {
    return 'Database index is still preparing for live sync. Please refresh in a moment.';
  }
  if (combined.includes('quota')) {
    return 'Daily cloud database quota reached. Please try again tomorrow.';
  }
  if (combined.includes('unavailable') || combined.includes('offline') || combined.includes('network')) {
    return 'Network connection issue. Please check your internet and try again.';
  }
  if (combined.includes('not-found')) {
    return 'This item or invite no longer exists.';
  }
  if (combined.includes('unauthenticated')) {
    return 'Please sign in with Google first and try again.';
  }
  return fallback;
}

interface UseEventTeamAccessOptions {
  activeEvent: ManagedEventItem | undefined;
  normalizeEvents: (raw: ManagedEventItem[]) => ManagedEventItem[];
  flushOwnerEventToCloud?: (event: ManagedEventItem) => Promise<void>;
}

export function useEventTeamAccess({
  activeEvent,
  normalizeEvents,
  flushOwnerEventToCloud,
}: UseEventTeamAccessOptions) {
  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [authReady, setAuthReady] = useState(false);

  // Owned invites & verified members for current event
  const [ownedInvites, setOwnedInvites] = useState<EventInviteRecord[]>([]);
  const [workspaceMembers, setWorkspaceMembers] = useState<
    WorkspaceMemberRecord[]
  >([]);

  // Joined shared workspaces & email-preapproved invites for the signed-in user
  const [joinedEvents, setJoinedEvents] = useState<JoinedEventRef[]>([]);
  const [rawEmailInvites, setRawEmailInvites] = useState<EventInviteRecord[]>(
    []
  );
  const [activeJoinedRef, setActiveJoinedRefState] = useState<JoinedEventRef | null>(
    null
  );
  const setActiveJoinedRef = useCallback((next: JoinedEventRef | null) => {
    setActiveJoinedRefState(next);
    const uid = auth.currentUser?.uid || null;
    try {
      const key = getScopedStorageKey(ACTIVE_JOINED_GROUP_STORAGE_KEY, uid);
      if (next) {
        localStorage.setItem(key, next.id);
      } else {
        localStorage.setItem(key, 'own');
      }
    } catch {
      // ignore storage errors
    }
  }, []);
  const [sharedEventData, setSharedEventData] =
    useState<ManagedEventItem | null>(null);
  const [sharedSyncError, setSharedSyncError] = useState<string | null>(null);
  const [accessError, setAccessError] = useState<string | null>(null);

  // URL ?join=CODE detection
  const [urlJoinCode, setUrlJoinCode] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get('join') || '';
      return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
    } catch {
      return '';
    }
  });

  // Shared On-Site Device Mode (Role Switcher + Admin PIN — Admin & Manager only)
  const initialUid = auth.currentUser?.uid || null;
  const [deviceRole, setDeviceRole] = useState<EventAccessRole>(() => {
    try {
      const saved = localStorage.getItem(
        getScopedStorageKey(DEVICE_ROLE_STORAGE_KEY, initialUid)
      );
      if (saved === 'manager' || saved === 'admin') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'admin';
  });

  const [deviceMemberName, setDeviceMemberName] = useState<string>(() => {
    try {
      return (
        localStorage.getItem(
          getScopedStorageKey(DEVICE_MEMBER_STORAGE_KEY, initialUid)
        ) || ''
      );
    } catch {
      return '';
    }
  });

  const [adminPin, setAdminPinState] = useState<string>(() => {
    try {
      return (
        localStorage.getItem(
          getScopedStorageKey(ADMIN_PIN_STORAGE_KEY, initialUid)
        ) || ''
      );
    } catch {
      return '';
    }
  });

  const prevUidRef = useRef<string | null>(initialUid);
  const sharedWriteTimerRef = useRef<number | null>(null);
  const latestSharedEventRef = useRef<ManagedEventItem | null>(null);
  const remoteSharedEventRef = useRef<ManagedEventItem | null>(null);
  const rawSharedParentRef = useRef<Record<string, unknown>>({});
  const sharedSubDataRef = useRef<SubcollectionSnapshotState>(emptySubcollectionState());
  const sharedSubLoadedRef = useRef<Set<SubcollectionKey>>(new Set());
  const dirtySharedKeysRef = useRef<Set<string>>(new Set());
  const pendingSharedLogsRef = useRef<EventActivityLogEntry[]>([]);
  const isSharedFlushingRef = useRef<boolean>(false);
  const sharedFlushQueuedRef = useRef<boolean>(false);
  const activeEventId = activeEvent?.id || '';

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      const nextUid = u?.uid || null;
      if (nextUid !== prevUidRef.current) {
        prevUidRef.current = nextUid;
        if (sharedWriteTimerRef.current) {
          window.clearTimeout(sharedWriteTimerRef.current);
          sharedWriteTimerRef.current = null;
        }
        dirtySharedKeysRef.current.clear();
        pendingSharedLogsRef.current = [];
        latestSharedEventRef.current = null;
        remoteSharedEventRef.current = null;
        setOwnedInvites([]);
        setWorkspaceMembers([]);
        setJoinedEvents([]);
        setRawEmailInvites([]);
        setActiveJoinedRefState(null);
        setSharedEventData(null);
        setSharedSyncError(null);
        setAccessError(null);

        // Reload role/member/PIN scoped strictly to the newly active user
        try {
          const savedRole = localStorage.getItem(
            getScopedStorageKey(DEVICE_ROLE_STORAGE_KEY, nextUid)
          );
          setDeviceRole(savedRole === 'manager' ? 'manager' : 'admin');
          setDeviceMemberName(
            localStorage.getItem(
              getScopedStorageKey(DEVICE_MEMBER_STORAGE_KEY, nextUid)
            ) || ''
          );
          setAdminPinState(
            localStorage.getItem(
              getScopedStorageKey(ADMIN_PIN_STORAGE_KEY, nextUid)
            ) || ''
          );
        } catch {
          setDeviceRole('admin');
          setDeviceMemberName('');
          setAdminPinState('');
        }
      }

      setAuthUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Persist device-mode settings scoped per user uid
  const updateDeviceRole = useCallback(
    (nextRole: EventAccessRole, memberName?: string) => {
      const uid = auth.currentUser?.uid || null;
      setDeviceRole(nextRole);
      try {
        localStorage.setItem(
          getScopedStorageKey(DEVICE_ROLE_STORAGE_KEY, uid),
          nextRole
        );
      } catch {
        // ignore
      }
      if (memberName !== undefined) {
        setDeviceMemberName(memberName);
        try {
          localStorage.setItem(
            getScopedStorageKey(DEVICE_MEMBER_STORAGE_KEY, uid),
            memberName
          );
        } catch {
          // ignore
        }
      }
    },
    []
  );

  const saveAdminPin = useCallback((nextPin: string) => {
    const uid = auth.currentUser?.uid || null;
    const clean = nextPin.replace(/\D/g, '').slice(0, 6);
    const scopedKey = getScopedStorageKey(ADMIN_PIN_STORAGE_KEY, uid);
    setAdminPinState(clean);
    try {
      if (clean) {
        localStorage.setItem(scopedKey, clean);
      } else {
        localStorage.removeItem(scopedKey);
      }
    } catch {
      // ignore
    }
  }, []);

  const verifyAdminPin = useCallback(
    (attempt: string): boolean => {
      if (!adminPin) return true;
      return attempt.trim() === adminPin;
    },
    [adminPin]
  );

  // Owned invites, joined events, members, and pending Gmail invites all update in real time via onSnapshot.
  const refreshAccessDirectory = useCallback(async () => {
    if (!authReady || !authUser?.uid || authUser.isAnonymous) return;
    const uid = authUser.uid;
    try {
      const joinedQ = query(
        collection(db, 'users', uid, 'joinedEvents'),
        limit(20)
      );
      const joinedSnap = await getDocs(joinedQ);
      setJoinedEvents(
        joinedSnap.docs
          .map((d) => d.data() as JoinedEventRef)
          .filter((j) => j.role === 'manager')
      );
    } catch {
      // Keep current snapshot state on transient offline errors
    }
  }, [authReady, authUser?.uid, authUser?.isAnonymous]);

  // Real-time listener for invites sent by this Admin (Pending / Accepted / Declined updates live)
  useEffect(() => {
    if (!authReady || !authUser?.uid || authUser.isAnonymous) {
      setOwnedInvites([]);
      return;
    }
    const uid = authUser.uid;
    const invQ = query(
      collection(db, 'eventInvites'),
      where('ownerId', '==', uid),
      limit(30)
    );
    const unsub = onSnapshot(
      invQ,
      (snap) => {
        const list: EventInviteRecord[] = snap.docs
          .map((d) => d.data() as EventInviteRecord)
          .filter((inv) => inv.role === 'manager')
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setOwnedInvites(list);
      },
      (err) => {
        console.warn('Owned invites listener error:', err);
      }
    );
    return () => unsub();
  }, [authReady, authUser?.uid, authUser?.isAnonymous]);

  // Real-time listener for event groups this user has accepted & joined
  useEffect(() => {
    if (!authReady || !authUser?.uid || authUser.isAnonymous) {
      setJoinedEvents([]);
      return;
    }
    const uid = authUser.uid;
    const joinedQ = query(
      collection(db, 'users', uid, 'joinedEvents'),
      limit(20)
    );
    const unsub = onSnapshot(
      joinedQ,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as JoinedEventRef)
          .filter((j) => j.role === 'manager');
        setJoinedEvents(list);
        setActiveJoinedRefState((current) => {
          if (current) {
            const refreshed = list.find((j) => j.id === current.id);
            return refreshed || null;
          }
          try {
            const saved = localStorage.getItem(
              getScopedStorageKey(ACTIVE_JOINED_GROUP_STORAGE_KEY, uid)
            );
            if (saved && saved !== 'own') {
              const matched = list.find((j) => j.id === saved);
              if (matched) return matched;
            }
          } catch {
            // ignore
          }
          return null;
        });
      },
      (err) => {
        console.warn('Joined events listener error:', err);
      }
    );
    return () => unsub();
  }, [authReady, authUser?.uid, authUser?.isAnonymous]);

  // Real-time listener for pre-approved Gmail invites so signed-in Managers get notified instantly
  useEffect(() => {
    if (
      !authReady ||
      !authUser?.uid ||
      authUser.isAnonymous ||
      !authUser.email ||
      !authUser.emailVerified
    ) {
      setRawEmailInvites([]);
      return;
    }
    const normalizedEmail = authUser.email.trim().toLowerCase();
    const emailInvQ = query(
      collection(db, 'eventInvites'),
      where('invitedEmail', '==', normalizedEmail),
      limit(15)
    );
    const unsub = onSnapshot(
      emailInvQ,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as EventInviteRecord)
          .filter((inv) => inv.active && inv.role === 'manager')
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setRawEmailInvites(list);
      },
      (err) => {
        console.warn('Pending invites listener error:', err);
        setRawEmailInvites([]);
      }
    );
    return () => unsub();
  }, [
    authReady,
    authUser?.uid,
    authUser?.isAnonymous,
    authUser?.email,
    authUser?.emailVerified,
  ]);

  const pendingEmailInvites = useMemo(() => {
    const uid = authUser?.uid || '';
    if (!uid || authUser?.isAnonymous) return [];
    const joinedKeys = new Set(
      joinedEvents.map((j) => `${j.ownerId}_${j.eventId}`)
    );
    return rawEmailInvites.filter(
      (inv) =>
        inv.active &&
        inv.role === 'manager' &&
        inv.ownerId !== uid &&
        !joinedKeys.has(`${inv.ownerId}_${inv.eventId}`)
    );
  }, [rawEmailInvites, joinedEvents, authUser?.uid, authUser?.isAnonymous]);

  // Real-time listener on owned event's verified members so joined users appear immediately in Settings & Teams
  useEffect(() => {
    setWorkspaceMembers([]);
    if (!authReady || !authUser?.uid || authUser.isAnonymous || !activeEventId || activeJoinedRef) {
      return;
    }
    const uid = authUser.uid;
    const membersPath = `users/${uid}/eventWorkspaces/${activeEventId}/members`;
    const memQ = query(
      collection(db, 'users', uid, 'eventWorkspaces', activeEventId, 'members'),
      limit(50)
    );
    const unsub = onSnapshot(
      memQ,
      (snap) => {
        setWorkspaceMembers(
          snap.docs
            .map((d) => d.data() as WorkspaceMemberRecord)
            .filter((mem) => mem.role === 'manager' && mem.eventId === activeEventId)
        );
        setAccessError(null);
      },
      (err) => {
        console.warn('Members listener error:', membersPath, err);
        setAccessError(
          toFriendlyFirebaseError(err, 'Could not load joined team members.')
        );
      }
    );
    return () => unsub();
  }, [authReady, authUser?.uid, authUser?.isAnonymous, activeEventId, activeJoinedRef]);

  // Real-time listener for the currently opened Shared Workspace (Manager mode)
  // Listens to compact parent doc + Manager-allowed subcollections (tasks, chatNotes, activityLogs)
  useEffect(() => {
    dirtySharedKeysRef.current.clear();
    pendingSharedLogsRef.current = [];
    latestSharedEventRef.current = null;
    remoteSharedEventRef.current = null;
    rawSharedParentRef.current = {};
    sharedSubDataRef.current = emptySubcollectionState();
    sharedSubLoadedRef.current = new Set();

    if (!authReady || !authUser?.uid || !activeJoinedRef) {
      setSharedEventData(null);
      setSharedSyncError(null);
      return;
    }

    const { ownerId, eventId } = activeJoinedRef;
    const path = `users/${ownerId}/eventWorkspaces/${eventId}`;
    const docRef = doc(db, 'users', ownerId, 'eventWorkspaces', eventId);

    const rebuildSharedState = () => {
      const parentEv = remoteSharedEventRef.current;
      if (!parentEv) return;
      const rawParent = rawSharedParentRef.current;
      const subData = sharedSubDataRef.current;
      const loaded = sharedSubLoadedRef.current;

      const combined: ManagedEventItem = {
        ...parentEv,
        tasks: mergeSubcollectionWithLegacy<EventTaskItem>(
          subData.tasks,
          Array.isArray(rawParent.tasks) ? (rawParent.tasks as EventTaskItem[]) : undefined,
          loaded.has('tasks')
        ),
        chatNotes: mergeSubcollectionWithLegacy<ChatNoteEntry>(
          subData.chatNotes,
          Array.isArray(rawParent.chatNotes) ? (rawParent.chatNotes as ChatNoteEntry[]) : undefined,
          loaded.has('chatNotes')
        ),
        activityLogs: mergeActivityLogs(
          subData.activityLogs,
          Array.isArray(rawParent.activityLogs)
            ? (rawParent.activityLogs as EventActivityLogEntry[])
            : []
        ),
        toolRequests: subData.toolRequests || [],
      };

      const rebased =
        dirtySharedKeysRef.current.size > 0 && latestSharedEventRef.current
          ? rebaseRemoteEventWithLocalDirtyFields(
              combined,
              latestSharedEventRef.current,
              dirtySharedKeysRef.current,
              pendingSharedLogsRef.current
            )
          : combined;

      latestSharedEventRef.current = rebased;
      setSharedEventData(rebased);
      setSharedSyncError(null);
    };

    const unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (!snap.exists()) {
          setSharedSyncError('This shared event is no longer available.');
          return;
        }
        const raw = snap.data() as Record<string, unknown>;
        rawSharedParentRef.current = raw;
        const [normalized] = normalizeEvents([
          { ...(raw as unknown as ManagedEventItem), id: String(raw.id || snap.id) },
        ]);
        remoteSharedEventRef.current = normalized;
        rebuildSharedState();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, path);
        } catch {
          setSharedSyncError(
            'Access revoked or unavailable. Ask the Event Admin for a fresh invite.'
          );
        }
      }
    );

    const subUnsub = subscribeEventSubcollections(
      db,
      ownerId,
      eventId,
      MANAGER_SUBCOLLECTION_KEYS,
      (subKey, items) => {
        sharedSubDataRef.current = {
          ...sharedSubDataRef.current,
          [subKey]: items,
        };
        sharedSubLoadedRef.current.add(subKey);
        rebuildSharedState();
      },
      (subKey, subErr) => {
        console.warn(`Shared subcollection sync issue (${subKey}):`, subErr);
        const label =
          subKey === 'toolRequests'
            ? 'Garage tool requests'
            : subKey === 'chatNotes'
            ? 'Channel notes'
            : subKey === 'activityLogs'
            ? 'Activity updates'
            : 'Checklist tasks';
        setSharedSyncError(
          toFriendlyFirebaseError(subErr, `Unable to sync ${label}.`)
        );
      }
    );

    return () => {
      unsubscribe();
      subUnsub();
      if (sharedWriteTimerRef.current) {
        window.clearTimeout(sharedWriteTimerRef.current);
        sharedWriteTimerRef.current = null;
      }
    };
  }, [authReady, authUser?.uid, activeJoinedRef, normalizeEvents]);

  // Create Invite (Method 1 + Method 2 combined: Join Code + Share Link + optional Email Pre-Approval)
  const createInvite = useCallback(
    async (params: {
      event: ManagedEventItem;
      role: InvitedRole;
      memberName?: string;
      invitedEmail?: string;
    }): Promise<{
      success: boolean;
      invite?: EventInviteRecord;
      shareUrl?: string;
      error?: string;
    }> => {
      const user = auth.currentUser;
      if (!user || user.isAnonymous) {
        return {
          success: false,
          error: 'Sign in with Google first to create cloud invites.',
        };
      }

      const cleanName = (
        params.memberName?.trim() || 'Any Manager'
      ).slice(0, 120);

      const cleanEmail = (params.invitedEmail || '')
        .trim()
        .toLowerCase()
        .slice(0, 200);

      if (!cleanEmail) {
        return {
          success: false,
          error: 'Enter the user’s Gmail address to send an invite.',
        };
      }

      if (user.email && cleanEmail === user.email.trim().toLowerCase()) {
        return {
          success: false,
          error: 'You are already the Admin of this event group.',
        };
      }

      // Prevent duplicate pending invites for the same Gmail on the same event
      const existingPending = ownedInvites.find(
        (inv) =>
          inv.eventId === params.event.id &&
          inv.invitedEmail.trim().toLowerCase() === cleanEmail &&
          inv.active &&
          inv.status !== 'declined' &&
          !inv.claimedByUid
      );
      if (existingPending) {
        return {
          success: false,
          error: `An invite is already pending for ${cleanEmail}.`,
        };
      }

      // Ensure the event workspace exists in Firestore before creating an invite referencing it
      if (flushOwnerEventToCloud) {
        try {
          await flushOwnerEventToCloud(params.event);
        } catch (flushErr) {
          return {
            success: false,
            error: toFriendlyFirebaseError(
              flushErr,
              'Could not save the Event to the cloud before sending the invite.'
            ),
          };
        }
      }

      const code = generateInviteCode();
      const record: EventInviteRecord = {
        code,
        ownerId: user.uid,
        eventId: params.event.id,
        eventTitle: params.event.title.slice(0, 200),
        role: params.role,
        memberName: cleanName,
        invitedEmail: cleanEmail,
        active: true,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      const path = `eventInvites/${code}`;
      try {
        await setDoc(doc(db, 'eventInvites', code), record);
        setOwnedInvites((prev) => [
          record,
          ...prev.filter((item) => item.code !== code),
        ]);
        setAccessError(null);
        const shareUrl = buildInviteShareUrl(code);
        return { success: true, invite: record, shareUrl };
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, path);
        } catch {
          // formatted below for UI display
        }
        return {
          success: false,
          error: toFriendlyFirebaseError(err, 'Could not send Gmail invite.'),
        };
      }
    },
    [flushOwnerEventToCloud, ownedInvites]
  );

  // Toggle invite active/revoked
  const toggleInviteActive = useCallback(
    async (invite: EventInviteRecord): Promise<boolean> => {
      const user = auth.currentUser;
      if (!user || invite.ownerId !== user.uid) return false;
      const nextActive = !invite.active;
      const path = `eventInvites/${invite.code}`;
      try {
        await updateDoc(doc(db, 'eventInvites', invite.code), {
          active: nextActive,
        });
        setOwnedInvites((prev) =>
          prev.map((item) =>
            item.code === invite.code ? { ...item, active: nextActive } : item
          )
        );
        return true;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, path);
        } catch {
          // handled
        }
        return false;
      }
    },
    []
  );

  // Delete invite completely
  const deleteInvite = useCallback(
    async (invite: EventInviteRecord): Promise<boolean> => {
      const user = auth.currentUser;
      if (!user || invite.ownerId !== user.uid) return false;
      const path = `eventInvites/${invite.code}`;
      try {
        await deleteDoc(doc(db, 'eventInvites', invite.code));
        setOwnedInvites((prev) =>
          prev.filter((item) => item.code !== invite.code)
        );
        return true;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, path);
        } catch {
          // handled
        }
        return false;
      }
    },
    []
  );

  // Revoke a joined member's live access immediately (Master Gate)
  const revokeMember = useCallback(
    async (eventId: string, memberUid: string): Promise<boolean> => {
      const user = auth.currentUser;
      if (!user) return false;
      const path = `users/${user.uid}/eventWorkspaces/${eventId}/members/${memberUid}`;
      try {
        await deleteDoc(
          doc(db, 'users', user.uid, 'eventWorkspaces', eventId, 'members', memberUid)
        );
        setWorkspaceMembers((prev) => prev.filter((m) => m.uid !== memberUid));
        return true;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, path);
        } catch {
          // handled
        }
        return false;
      }
    },
    []
  );

  // Join a shared Event Workspace via Invite Code or Pre-Approved Email Invite
  const joinByCode = useCallback(
    async (
      rawCode: string,
      overrideName?: string
    ): Promise<{ success: boolean; joined?: JoinedEventRef; error?: string }> => {
      const user = auth.currentUser;
      if (!user || user.isAnonymous) {
        return {
          success: false,
          error: 'Please sign in with Google first to join.',
        };
      }

      const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (!code || code.length > 32) {
        return { success: false, error: 'Enter a valid invite code (e.g. EVT-8421).' };
      }

      const invPath = `eventInvites/${code}`;
      let inviteSnap;
      try {
        inviteSnap = await getDoc(doc(db, 'eventInvites', code));
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.GET, invPath);
        } catch {
          // formatted below
        }
        return {
          success: false,
          error: toFriendlyFirebaseError(err, 'Unable to look up invite code.'),
        };
      }

      if (!inviteSnap.exists()) {
        return { success: false, error: `Invite code "${code}" was not found.` };
      }

      const invite = inviteSnap.data() as EventInviteRecord;
      if (!invite.active) {
        return {
          success: false,
          error: invite.claimedByUid
            ? 'This invite link has already been used. Ask the Admin for a new link.'
            : 'This invite link has been disabled by the Admin.',
        };
      }

      if ((invite.role as string) !== 'manager') {
        return {
          success: false,
          error: 'Only Manager invite links are supported.',
        };
      }

      if (invite.ownerId === user.uid) {
        return {
          success: false,
          error: 'You are already the Admin owner of this event workspace.',
        };
      }

      if (invite.invitedEmail) {
        const userEmail = (user.email || '').trim().toLowerCase();
        const requiredEmail = invite.invitedEmail.trim().toLowerCase();
        if (!user.emailVerified || userEmail !== requiredEmail) {
          return {
            success: false,
            error: `This invite is restricted to ${requiredEmail}. Sign in with that Google account to join.`,
          };
        }
      }

      const nowIso = new Date().toISOString();
      const isGenericInviteName = invite.memberName === 'Any Manager';
      const memberDisplayName = (
        overrideName?.trim() ||
        (!isGenericInviteName ? invite.memberName : '') ||
        user.displayName ||
        user.email?.split('@')[0] ||
        'Manager'
      ).slice(0, 120);

      // 1. Create verified membership document under the owner's workspace (Master Gate)
      const memberPath = `users/${invite.ownerId}/eventWorkspaces/${invite.eventId}/members/${user.uid}`;
      const memberDoc: WorkspaceMemberRecord = {
        uid: user.uid,
        ownerId: invite.ownerId,
        eventId: invite.eventId,
        role: invite.role,
        name: memberDisplayName,
        email: (user.email || '').trim().toLowerCase().slice(0, 200),
        inviteCode: code,
        joinedAt: nowIso,
      };
      try {
        await setDoc(
          doc(
            db,
            'users',
            invite.ownerId,
            'eventWorkspaces',
            invite.eventId,
            'members',
            user.uid
          ),
          memberDoc
        );
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, memberPath);
        } catch {
          // formatted below
        }
        return {
          success: false,
          error: toFriendlyFirebaseError(err, 'Permission denied while joining workspace.'),
        };
      }

      // 2. Mark single-use invite as accepted & inactive
      try {
        await updateDoc(doc(db, 'eventInvites', code), {
          claimedByUid: user.uid,
          claimedAt: nowIso,
          active: false,
          status: 'accepted',
        });
      } catch {
        // Non-blocking if already claimed by same account
      }

      // 3. Save bookmark in /users/{uid}/joinedEvents/{joinId}
      const joinId = sanitizeId(`${invite.ownerId}_${invite.eventId}`);
      const joinedRef: JoinedEventRef = {
        id: joinId,
        ownerId: invite.ownerId,
        eventId: invite.eventId,
        eventTitle: invite.eventTitle,
        role: invite.role,
        memberName: memberDisplayName,
        inviteCode: code,
        joinedAt: nowIso,
      };
      try {
        await setDoc(doc(db, 'users', user.uid, 'joinedEvents', joinId), joinedRef);
      } catch {
        // Still allow entering joined session
      }

      setJoinedEvents((prev) => [
        joinedRef,
        ...prev.filter((j) => j.id !== joinId),
      ]);
      setRawEmailInvites((prev) => prev.filter((p) => p.code !== code));
      setActiveJoinedRef(joinedRef);
      setUrlJoinCode('');
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has('join')) {
          url.searchParams.delete('join');
          window.history.replaceState({}, '', url.toString());
        }
      } catch {
        // ignore history error
      }

      return { success: true, joined: joinedRef };
    },
    []
  );

  // Accept a pending Gmail invite shown in Settings
  const acceptInvite = useCallback(
    async (
      invite: EventInviteRecord
    ): Promise<{ success: boolean; joined?: JoinedEventRef; error?: string }> => {
      return joinByCode(invite.code);
    },
    [joinByCode]
  );

  // Deny a pending Gmail invite shown in Settings (updates Admin status live to Declined)
  const declineInvite = useCallback(
    async (
      invite: EventInviteRecord
    ): Promise<{ success: boolean; error?: string }> => {
      const user = auth.currentUser;
      if (!user || user.isAnonymous) {
        return {
          success: false,
          error: 'Please sign in with Google first.',
        };
      }
      const userEmail = (user.email || '').trim().toLowerCase();
      const targetEmail = (invite.invitedEmail || '').trim().toLowerCase();
      if (!user.emailVerified || !targetEmail || userEmail !== targetEmail) {
        return {
          success: false,
          error: 'Only the invited Google account can deny this invite.',
        };
      }
      const path = `eventInvites/${invite.code}`;
      const nowIso = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'eventInvites', invite.code), {
          active: false,
          status: 'declined',
          declinedAt: nowIso,
        });
        setRawEmailInvites((prev) => prev.filter((item) => item.code !== invite.code));
        return { success: true };
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, path);
        } catch {
          // formatted below
        }
        return {
          success: false,
          error: toFriendlyFirebaseError(err, 'Could not deny invite.'),
        };
      }
    },
    []
  );

  // Leave a joined shared workspace
  const leaveJoinedEvent = useCallback(
    async (joined: JoinedEventRef) => {
      const user = auth.currentUser;
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'joinedEvents', joined.id));
      } catch {
        // ignore
      }
      try {
        await deleteDoc(
          doc(
            db,
            'users',
            joined.ownerId,
            'eventWorkspaces',
            joined.eventId,
            'members',
            user.uid
          )
        );
      } catch {
        // ignore
      }
      setJoinedEvents((prev) => prev.filter((j) => j.id !== joined.id));
      if (activeJoinedRef?.id === joined.id) {
        setActiveJoinedRef(null);
        setSharedEventData(null);
      }
    },
    [activeJoinedRef?.id]
  );

  // Flush ONLY dirty role-allowed keys: compact parent fields via updateDoc,
  // tasks/chatNotes/activityLogs via individual subcollection doc diffs
  const flushSharedDirtyKeys = useCallback(async () => {
    if (!activeJoinedRef) return;
    if (isSharedFlushingRef.current) {
      sharedFlushQueuedRef.current = true;
      return;
    }
    if (dirtySharedKeysRef.current.size === 0 || !latestSharedEventRef.current) {
      return;
    }

    const allowedSet = new Set<string>(MANAGER_ALLOWED_UPDATE_KEYS);
    const keysToFlush = Array.from(dirtySharedKeysRef.current).filter((k) =>
      allowedSet.has(k)
    );
    if (keysToFlush.length === 0) {
      dirtySharedKeysRef.current.clear();
      return;
    }

    const parentKeys = keysToFlush.filter((k) => !SUBCOLLECTION_KEY_SET.has(k));
    const subKeys = keysToFlush.filter((k) =>
      MANAGER_SUBCOLLECTION_KEYS.includes(k as SubcollectionKey)
    ) as SubcollectionKey[];

    isSharedFlushingRef.current = true;
    const logsToFlush = [...pendingSharedLogsRef.current];
    const flushedLogIds = new Set(logsToFlush.map((l) => l.id));
    const currentEv = latestSharedEventRef.current;
    const { ownerId, eventId } = activeJoinedRef;
    const path = `users/${ownerId}/eventWorkspaces/${eventId}`;

    try {
      if (parentKeys.length > 0) {
        const cleaned = stripUndefinedDeep(currentEv) as unknown as Record<
          string,
          unknown
        >;
        const patch: Record<string, unknown> = {
          updatedAt: new Date().toISOString(),
        };
        for (const key of parentKeys) {
          if (cleaned[key] !== undefined) {
            patch[key] = cleaned[key];
          }
        }
        if (Object.keys(patch).length > 1) {
          await updateDoc(
            doc(db, 'users', ownerId, 'eventWorkspaces', eventId),
            patch
          );
        }
      }

      const prevSub = sharedSubDataRef.current;
      const nextSubBaseline: SubcollectionSnapshotState = { ...prevSub };

      for (const subKey of subKeys) {
        if (subKey === 'activityLogs') {
          const logsCandidate =
            logsToFlush.length > 0 ? logsToFlush : currentEv.activityLogs || [];
          const merged = mergeActivityLogs(logsCandidate, prevSub.activityLogs || []);
          await syncSubcollectionDiff(
            db,
            ownerId,
            eventId,
            'activityLogs',
            merged,
            prevSub.activityLogs || []
          );
          nextSubBaseline.activityLogs = merged;
        } else if (subKey === 'tasks') {
          await syncSubcollectionDiff(
            db,
            ownerId,
            eventId,
            'tasks',
            currentEv.tasks || [],
            prevSub.tasks || []
          );
          nextSubBaseline.tasks = [...(currentEv.tasks || [])];
        } else if (subKey === 'chatNotes') {
          await syncSubcollectionDiff(
            db,
            ownerId,
            eventId,
            'chatNotes',
            currentEv.chatNotes || [],
            prevSub.chatNotes || []
          );
          nextSubBaseline.chatNotes = [...(currentEv.chatNotes || [])];
        }
      }
      sharedSubDataRef.current = nextSubBaseline;

      for (const k of keysToFlush) {
        dirtySharedKeysRef.current.delete(k);
      }
      pendingSharedLogsRef.current = pendingSharedLogsRef.current.filter(
        (l) => !flushedLogIds.has(l.id)
      );
      setSharedSyncError(null);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, path);
      } catch {
        // formatted below
      }
      setSharedSyncError(
        toFriendlyFirebaseError(err, 'Update rejected by workspace role permissions.')
      );
    } finally {
      isSharedFlushingRef.current = false;
      if (sharedFlushQueuedRef.current) {
        sharedFlushQueuedRef.current = false;
        if (dirtySharedKeysRef.current.size > 0) {
          void flushSharedDirtyKeys();
        }
      }
    }
  }, [activeJoinedRef]);

  // Role-scoped conflict-safe debounced update to shared EventWorkspace
  // Sends ONLY the fields actually modified by this user (strictly within Firestore RBAC rules)
  const commitSharedEvent = useCallback(
    (
      nextEvent: ManagedEventItem,
      changedKeys?: string[],
      addedLogs?: EventActivityLogEntry[]
    ) => {
      if (!activeJoinedRef) return;

      const allowedSet = new Set<string>(MANAGER_ALLOWED_UPDATE_KEYS);

      const detectedKeys =
        changedKeys && changedKeys.length > 0
          ? changedKeys.filter((k) => allowedSet.has(k))
          : diffEventChangedKeys(
              latestSharedEventRef.current || undefined,
              nextEvent,
              allowedSet
            );

      for (const k of detectedKeys) {
        dirtySharedKeysRef.current.add(k);
      }

      if (addedLogs && addedLogs.length > 0) {
        pendingSharedLogsRef.current = mergeActivityLogs(
          addedLogs,
          pendingSharedLogsRef.current
        );
      }

      latestSharedEventRef.current = nextEvent;
      setSharedEventData(nextEvent);

      if (dirtySharedKeysRef.current.size === 0) return;

      if (sharedWriteTimerRef.current) {
        window.clearTimeout(sharedWriteTimerRef.current);
      }
      sharedWriteTimerRef.current = window.setTimeout(() => {
        sharedWriteTimerRef.current = null;
        void flushSharedDirtyKeys();
      }, 1200);
    },
    [activeJoinedRef, flushSharedDirtyKeys]
  );

  // Explicit CREATE for Manager tool requests (never uses merge:true to prevent accidental PERMISSION_DENIED update)
  const createManagerToolRequest = useCallback(
    async (
      request: EventToolRequestItem,
      addedLog?: EventActivityLogEntry
    ): Promise<{ success: boolean; error?: string }> => {
      if (!activeJoinedRef) {
        return { success: false, error: 'No shared workspace is active.' };
      }
      const user = auth.currentUser;
      if (!user || user.isAnonymous) {
        return { success: false, error: 'Please sign in with Google first.' };
      }
      const { ownerId, eventId } = activeJoinedRef;
      const safeRequest: EventToolRequestItem = {
        ...request,
        status: 'pending',
        requestedByUid: user.uid,
      };
      const { docId, payload } = sanitizeSubcollectionItem('toolRequests', safeRequest);
      const reqPath = `users/${ownerId}/eventWorkspaces/${eventId}/toolRequests/${docId}`;

      try {
        await setDoc(
          doc(db, 'users', ownerId, 'eventWorkspaces', eventId, 'toolRequests', docId),
          payload
        );
        if (addedLog) {
          const { docId: logDocId, payload: logPayload } = sanitizeSubcollectionItem(
            'activityLogs',
            addedLog
          );
          try {
            await setDoc(
              doc(db, 'users', ownerId, 'eventWorkspaces', eventId, 'activityLogs', logDocId),
              logPayload
            );
          } catch {
            // Non-blocking audit log write
          }
        }
        setSharedSyncError(null);
        return { success: true };
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, reqPath);
        } catch {
          // formatted below
        }
        const msg = toFriendlyFirebaseError(
          err,
          'Could not submit tool request. Check your permissions and try again.'
        );
        setSharedSyncError(msg);
        return { success: false, error: msg };
      }
    },
    [activeJoinedRef]
  );

  // Explicit DELETE for Manager cancelling their own pending tool request
  const cancelManagerToolRequest = useCallback(
    async (
      requestId: string,
      addedLog?: EventActivityLogEntry
    ): Promise<{ success: boolean; error?: string }> => {
      if (!activeJoinedRef) {
        return { success: false, error: 'No shared workspace is active.' };
      }
      const { ownerId, eventId } = activeJoinedRef;
      const docId = toFirestoreItemId(requestId, 'treq');
      const reqPath = `users/${ownerId}/eventWorkspaces/${eventId}/toolRequests/${docId}`;
      try {
        await deleteDoc(
          doc(db, 'users', ownerId, 'eventWorkspaces', eventId, 'toolRequests', docId)
        );
        if (addedLog) {
          const { docId: logDocId, payload: logPayload } = sanitizeSubcollectionItem(
            'activityLogs',
            addedLog
          );
          try {
            await setDoc(
              doc(db, 'users', ownerId, 'eventWorkspaces', eventId, 'activityLogs', logDocId),
              logPayload
            );
          } catch {
            // Non-blocking
          }
        }
        setSharedSyncError(null);
        return { success: true };
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, reqPath);
        } catch {
          // formatted below
        }
        const msg = toFriendlyFirebaseError(
          err,
          'Could not cancel tool request. Only pending requests you created can be cancelled.'
        );
        setSharedSyncError(msg);
        return { success: false, error: msg };
      }
    },
    [activeJoinedRef]
  );

  // Effective role: Joined cloud membership role takes precedence; otherwise shared-device role on owned workspace
  const effectiveRole: EventAccessRole = activeJoinedRef
    ? activeJoinedRef.role
    : deviceRole;

  const activeMemberLabel = activeJoinedRef
    ? activeJoinedRef.memberName
    : deviceRole === 'admin'
    ? 'Admin'
    : deviceMemberName || 'Manager';

  const isJoinedSharedSession = Boolean(activeJoinedRef);

  return {
    authUser,
    isCloudSignedIn: Boolean(authUser && !authUser.isAnonymous),
    effectiveRole,
    activeMemberLabel,
    isJoinedSharedSession,
    activeJoinedRef,
    setActiveJoinedRef,
    sharedEventData,
    sharedSyncError,
    clearSharedSyncError: () => setSharedSyncError(null),
    accessError,
    clearAccessError: () => setAccessError(null),
    commitSharedEvent,
    createManagerToolRequest,
    cancelManagerToolRequest,
    ownedInvites,
    workspaceMembers,
    joinedEvents,
    pendingEmailInvites,
    urlJoinCode,
    clearUrlJoinCode: () => setUrlJoinCode(''),
    createInvite,
    toggleInviteActive,
    deleteInvite,
    revokeMember,
    joinByCode,
    acceptInvite,
    declineInvite,
    leaveJoinedEvent,
    refreshAccessDirectory,
    // Shared-Device Mode + Admin PIN
    deviceRole,
    deviceMemberName,
    updateDeviceRole,
    adminPin,
    hasAdminPin: Boolean(adminPin),
    saveAdminPin,
    verifyAdminPin,
  };
}
