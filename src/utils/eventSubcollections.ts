import {
  collection,
  deleteField,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  ChatNoteEntry,
  EventActivityLogEntry,
  EventGuestAttendee,
  EventTaskItem,
  EventToolRequestItem,
  ManagedEventItem,
} from '../components/EventManagementAppView';
import { stripUndefinedDeep } from './eventSyncMerge';

export type SubcollectionKey =
  | 'tasks'
  | 'guests'
  | 'chatNotes'
  | 'activityLogs'
  | 'toolRequests';

export const SUBCOLLECTION_KEYS: readonly SubcollectionKey[] = [
  'tasks',
  'guests',
  'chatNotes',
  'activityLogs',
  'toolRequests',
] as const;

export const MANAGER_SUBCOLLECTION_KEYS: readonly SubcollectionKey[] = [
  'tasks',
  'chatNotes',
  'activityLogs',
  'toolRequests',
] as const;

export const SUBCOLLECTION_KEY_SET = new Set<string>(SUBCOLLECTION_KEYS);

const MAX_BATCH_OPS = 400;

export const SUBCOLLECTION_QUERY_LIMITS: Record<SubcollectionKey, number> = {
  tasks: 300,
  guests: 500,
  chatNotes: 250,
  activityLogs: 200,
  toolRequests: 150,
};

export function toFirestoreItemId(rawId: string, fallbackPrefix = 'item'): string {
  const cleaned = (rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  if (cleaned.length > 0) return cleaned;
  return `${fallbackPrefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

type SubcollectionItemMap = {
  tasks: EventTaskItem;
  guests: EventGuestAttendee;
  chatNotes: ChatNoteEntry;
  activityLogs: EventActivityLogEntry;
  toolRequests: EventToolRequestItem;
};

export type SubcollectionSnapshotState = {
  tasks: EventTaskItem[];
  guests: EventGuestAttendee[];
  chatNotes: ChatNoteEntry[];
  activityLogs: EventActivityLogEntry[];
  toolRequests: EventToolRequestItem[];
};

export function emptySubcollectionState(): SubcollectionSnapshotState {
  return {
    tasks: [],
    guests: [],
    chatNotes: [],
    activityLogs: [],
    toolRequests: [],
  };
}

/**
 * Strips the 4 growing subcollection arrays out of a parent EventWorkspace payload
 * so parent doc writes stay small and never re-bill growing lists.
 */
export function stripSubcollectionArrays(
  payload: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(payload)) {
    if (!SUBCOLLECTION_KEY_SET.has(key)) {
      out[key] = val;
    }
  }
  return out;
}

/**
 * Sanitize an individual subcollection record so it matches strict Firestore rules
 * (exact allowed keys, valid ID, bounded strings, no undefined fields).
 */
export function sanitizeSubcollectionItem<K extends SubcollectionKey>(
  subKey: K,
  raw: SubcollectionItemMap[K]
): { docId: string; payload: Record<string, unknown> } {
  const nowIso = new Date().toISOString();
  const docId = toFirestoreItemId(raw.id, subKey.slice(0, 4));

  if (subKey === 'tasks') {
    const t = raw as EventTaskItem;
    const out: Record<string, unknown> = {
      id: docId,
      title: String(t.title || 'Untitled Task').slice(0, 300),
      completed: Boolean(t.completed),
      assignee: String(t.assignee || '').slice(0, 120),
      dueTime: String(t.dueTime || '').slice(0, 80),
      category: String(t.category || 'General').slice(0, 80),
      updatedAt: nowIso,
    };
    if (t.assigneeRole) out.assigneeRole = String(t.assigneeRole).slice(0, 80);
    if (t.projectId) out.projectId = String(t.projectId).slice(0, 128);
    if (t.projectName) out.projectName = String(t.projectName).slice(0, 200);
    if (t.deadlineAt) out.deadlineAt = String(t.deadlineAt).slice(0, 60);
    return { docId, payload: stripUndefinedDeep(out) };
  }

  if (subKey === 'guests') {
    const g = raw as EventGuestAttendee;
    const rsvp =
      g.rsvpStatus === 'Confirmed' || g.rsvpStatus === 'Declined'
        ? g.rsvpStatus
        : 'Pending';
    const out: Record<string, unknown> = {
      id: docId,
      name: String(g.name || 'Guest').slice(0, 160),
      phone: String(g.phone || '').slice(0, 60),
      email: String(g.email || '').slice(0, 200),
      group: String(g.group || 'General').slice(0, 80),
      rsvpStatus: rsvp,
      guestsCount: Math.max(0, Math.min(10000, Number(g.guestsCount) || 1)),
      checkedIn: Boolean(g.checkedIn),
      ticketCode: String(g.ticketCode || '').slice(0, 64),
      updatedAt: nowIso,
    };
    if (g.checkedInAt) out.checkedInAt = String(g.checkedInAt).slice(0, 60);
    return { docId, payload: stripUndefinedDeep(out) };
  }

  if (subKey === 'chatNotes') {
    const c = raw as ChatNoteEntry;
    const out: Record<string, unknown> = {
      id: docId,
      channel: String(c.channel || 'dashboard').slice(0, 60),
      text: String(c.text || '').slice(0, 2000),
      timestamp: String(c.timestamp || nowIso).slice(0, 60),
      updatedAt: nowIso,
    };
    return { docId, payload: stripUndefinedDeep(out) };
  }

  if (subKey === 'toolRequests') {
    const r = raw as EventToolRequestItem;
    const validStatuses = new Set(['pending', 'approved', 'rejected', 'returned']);
    const status = validStatuses.has(r.status) ? r.status : 'pending';
    const cleanItems = (Array.isArray(r.items) ? r.items : [])
      .filter((it) => it && it.toolId && it.toolName)
      .slice(0, 100)
      .map((it) => ({
        toolId: String(it.toolId).slice(0, 128),
        toolName: String(it.toolName).slice(0, 160),
        quantity: Math.max(1, Math.min(10000, Math.floor(Number(it.quantity) || 1))),
        ...(it.category ? { category: String(it.category).slice(0, 80) } : {}),
      }));
    const out: Record<string, unknown> = {
      id: docId,
      projectId: String(r.projectId || 'general').slice(0, 128),
      projectName: String(r.projectName || 'Event').slice(0, 200),
      requestedByUid: String(r.requestedByUid || 'unknown').slice(0, 128),
      requestedByName: String(r.requestedByName || 'Manager').slice(0, 120),
      status,
      items: cleanItems,
      createdAt: String(r.createdAt || nowIso).slice(0, 60),
      updatedAt: nowIso,
    };
    if (r.note) out.note = String(r.note).slice(0, 500);
    if (r.decidedAt) out.decidedAt = String(r.decidedAt).slice(0, 60);
    if (r.decidedBy) out.decidedBy = String(r.decidedBy).slice(0, 120);
    if (r.returnedAt) out.returnedAt = String(r.returnedAt).slice(0, 60);
    return { docId, payload: stripUndefinedDeep(out) };
  }

  // activityLogs
  const l = raw as EventActivityLogEntry;
  const role = l.actorRole === 'manager' ? 'manager' : 'admin';
  const validActions = new Set([
    'assigned',
    'completed',
    'reopened',
    'created',
    'updated',
    'status',
    'deleted',
  ]);
  const action = validActions.has(l.action) ? l.action : 'updated';
  const out: Record<string, unknown> = {
    id: docId,
    timestamp: String(l.timestamp || nowIso).slice(0, 60),
    actorRole: role,
    actorName: String(l.actorName || (role === 'admin' ? 'Admin' : 'Manager')).slice(0, 120),
    channel: String(l.channel || 'dashboard').slice(0, 60),
    action,
    title: String(l.title || 'Updated event').slice(0, 200),
  };
  if (l.detail) out.detail = String(l.detail).slice(0, 400);
  return { docId, payload: stripUndefinedDeep(out) };
}

function stableComparableString<K extends SubcollectionKey>(
  subKey: K,
  item: SubcollectionItemMap[K]
): string {
  // Exclude volatile updatedAt so no-op comparisons stay exact
  const clean = stripUndefinedDeep(item) as unknown as Record<string, unknown>;
  const copy = { ...clean };
  delete copy.updatedAt;
  if (subKey === 'tasks') {
    copy.id = toFirestoreItemId(String(copy.id || ''), 'task');
  } else if (subKey === 'guests') {
    copy.id = toFirestoreItemId(String(copy.id || ''), 'gues');
  } else if (subKey === 'chatNotes') {
    copy.id = toFirestoreItemId(String(copy.id || ''), 'chat');
  } else if (subKey === 'toolRequests') {
    copy.id = toFirestoreItemId(String(copy.id || ''), 'treq');
  } else {
    copy.id = toFirestoreItemId(String(copy.id || ''), 'acti');
  }
  const sorted: Record<string, unknown> = {};
  for (const k of Object.keys(copy).sort()) {
    sorted[k] = copy[k];
  }
  return JSON.stringify(sorted);
}

/**
 * Diffs a local subcollection list against the last known remote list
 * and writes ONLY created/modified/deleted documents via chunked writeBatch.
 */
export async function syncSubcollectionDiff<K extends SubcollectionKey>(
  db: Firestore,
  ownerId: string,
  eventId: string,
  subKey: K,
  nextItems: SubcollectionItemMap[K][],
  prevItems: SubcollectionItemMap[K][]
): Promise<{ wroteCount: number; deletedCount: number }> {
  const prevById = new Map<string, string>();
  for (const item of prevItems) {
    if (!item?.id) continue;
    const id = toFirestoreItemId(item.id, subKey.slice(0, 4));
    prevById.set(id, stableComparableString(subKey, item));
  }

  const nextIds = new Set<string>();
  const toUpsert: Array<{ docId: string; payload: Record<string, unknown> }> = [];

  for (const item of nextItems) {
    if (!item?.id) continue;
    const id = toFirestoreItemId(item.id, subKey.slice(0, 4));
    nextIds.add(id);
    const nextHash = stableComparableString(subKey, item);
    if (subKey === 'activityLogs') {
      // Activity logs are strictly append-only (Managers only have create permission, never update)
      if (!prevById.has(id)) {
        toUpsert.push(sanitizeSubcollectionItem(subKey, item));
      }
    } else if (prevById.get(id) !== nextHash) {
      toUpsert.push(sanitizeSubcollectionItem(subKey, item));
    }
  }

  const toDeleteIds: string[] = [];
  if (subKey !== 'activityLogs') {
    // Activity logs are append-only (never delete older logs on sync unless explicitly cleared)
    for (const prevId of prevById.keys()) {
      if (!nextIds.has(prevId)) {
        toDeleteIds.push(prevId);
      }
    }
  }

  if (toUpsert.length === 0 && toDeleteIds.length === 0) {
    return { wroteCount: 0, deletedCount: 0 };
  }

  const ops: Array<
    | { type: 'set'; docId: string; payload: Record<string, unknown> }
    | { type: 'delete'; docId: string }
  > = [
    ...toUpsert.map((u) => ({ type: 'set' as const, docId: u.docId, payload: u.payload })),
    ...toDeleteIds.map((docId) => ({ type: 'delete' as const, docId })),
  ];

  for (let i = 0; i < ops.length; i += MAX_BATCH_OPS) {
    const chunk = ops.slice(i, i + MAX_BATCH_OPS);
    const batch = writeBatch(db);
    for (const op of chunk) {
      const ref = doc(db, 'users', ownerId, 'eventWorkspaces', eventId, subKey, op.docId);
      if (op.type === 'set') {
        if (subKey === 'activityLogs') {
          batch.set(ref, op.payload);
        } else {
          batch.set(ref, op.payload, { merge: true });
        }
      } else {
        batch.delete(ref);
      }
    }
    await batch.commit();
  }

  return { wroteCount: toUpsert.length, deletedCount: toDeleteIds.length };
}

/**
 * Seeds all 4 subcollections for a brand-new event (e.g., Load Sample Event or first creation).
 */
export async function seedEventSubcollections(
  db: Firestore,
  ownerId: string,
  event: ManagedEventItem
): Promise<void> {
  const ops: Array<{ subKey: SubcollectionKey; docId: string; payload: Record<string, unknown> }> = [];

  for (const t of event.tasks || []) {
    if (!t?.id) continue;
    const { docId, payload } = sanitizeSubcollectionItem('tasks', t);
    ops.push({ subKey: 'tasks', docId, payload });
  }
  for (const g of event.guests || []) {
    if (!g?.id) continue;
    const { docId, payload } = sanitizeSubcollectionItem('guests', g);
    ops.push({ subKey: 'guests', docId, payload });
  }
  for (const c of event.chatNotes || []) {
    if (!c?.id) continue;
    const { docId, payload } = sanitizeSubcollectionItem('chatNotes', c);
    ops.push({ subKey: 'chatNotes', docId, payload });
  }
  for (const l of (event.activityLogs || []).slice(0, SUBCOLLECTION_QUERY_LIMITS.activityLogs)) {
    if (!l?.id) continue;
    const { docId, payload } = sanitizeSubcollectionItem('activityLogs', l);
    ops.push({ subKey: 'activityLogs', docId, payload });
  }

  for (let i = 0; i < ops.length; i += MAX_BATCH_OPS) {
    const chunk = ops.slice(i, i + MAX_BATCH_OPS);
    const batch = writeBatch(db);
    for (const op of chunk) {
      batch.set(
        doc(db, 'users', ownerId, 'eventWorkspaces', event.id, op.subKey, op.docId),
        op.payload,
        { merge: true }
      );
    }
    await batch.commit();
  }
}

/**
 * One-time idempotent migration for legacy parent EventWorkspace documents that still
 * hold tasks, guests, chatNotes, or activityLogs arrays inline.
 * Moves every item into its subcollection, then clears those arrays from the parent doc.
 */
export async function migrateLegacyArraysToSubcollections(
  db: Firestore,
  ownerId: string,
  eventId: string,
  rawParentData: Record<string, unknown>
): Promise<boolean> {
  const hasLegacyTasks = Array.isArray(rawParentData.tasks) && rawParentData.tasks.length > 0;
  const hasLegacyGuests = Array.isArray(rawParentData.guests) && rawParentData.guests.length > 0;
  const hasLegacyNotes = Array.isArray(rawParentData.chatNotes) && rawParentData.chatNotes.length > 0;
  const hasLegacyLogs =
    Array.isArray(rawParentData.activityLogs) && rawParentData.activityLogs.length > 0;
  const alreadyMigrated = rawParentData.subcollectionsMigrated === true;

  if (alreadyMigrated && !hasLegacyTasks && !hasLegacyGuests && !hasLegacyNotes && !hasLegacyLogs) {
    return false;
  }

  const ops: Array<{ subKey: SubcollectionKey; docId: string; payload: Record<string, unknown> }> = [];

  if (hasLegacyTasks) {
    for (const t of rawParentData.tasks as EventTaskItem[]) {
      if (!t?.id) continue;
      const { docId, payload } = sanitizeSubcollectionItem('tasks', t);
      ops.push({ subKey: 'tasks', docId, payload });
    }
  }
  if (hasLegacyGuests) {
    for (const g of rawParentData.guests as EventGuestAttendee[]) {
      if (!g?.id) continue;
      const { docId, payload } = sanitizeSubcollectionItem('guests', g);
      ops.push({ subKey: 'guests', docId, payload });
    }
  }
  if (hasLegacyNotes) {
    for (const c of rawParentData.chatNotes as ChatNoteEntry[]) {
      if (!c?.id) continue;
      const { docId, payload } = sanitizeSubcollectionItem('chatNotes', c);
      ops.push({ subKey: 'chatNotes', docId, payload });
    }
  }
  if (hasLegacyLogs) {
    for (const l of (rawParentData.activityLogs as EventActivityLogEntry[]).slice(
      0,
      SUBCOLLECTION_QUERY_LIMITS.activityLogs
    )) {
      if (!l?.id) continue;
      const { docId, payload } = sanitizeSubcollectionItem('activityLogs', l);
      ops.push({ subKey: 'activityLogs', docId, payload });
    }
  }

  for (let i = 0; i < ops.length; i += MAX_BATCH_OPS) {
    const chunk = ops.slice(i, i + MAX_BATCH_OPS);
    const batch = writeBatch(db);
    for (const op of chunk) {
      batch.set(
        doc(db, 'users', ownerId, 'eventWorkspaces', eventId, op.subKey, op.docId),
        op.payload,
        { merge: true }
      );
    }
    await batch.commit();
  }

  // Clear legacy arrays from the parent doc so future writes stay tiny
  const parentRef = doc(db, 'users', ownerId, 'eventWorkspaces', eventId);
  const cleanupBatch = writeBatch(db);
  const patch: Record<string, unknown> = {
    subcollectionsMigrated: true,
    updatedAt: new Date().toISOString(),
  };
  if ('tasks' in rawParentData) patch.tasks = deleteField();
  if ('guests' in rawParentData) patch.guests = deleteField();
  if ('chatNotes' in rawParentData) patch.chatNotes = deleteField();
  if ('activityLogs' in rawParentData) patch.activityLogs = deleteField();
  cleanupBatch.update(parentRef, patch);
  await cleanupBatch.commit();

  return true;
}

/**
 * Merges subcollection items with optional legacy parent array items by unique ID
 * (subcollection items always take precedence so deletions/updates stick cleanly).
 */
export function mergeSubcollectionWithLegacy<T extends { id: string }>(
  subItems: T[],
  legacyItems: T[] | undefined,
  subHasLoadedFromCloud: boolean
): T[] {
  if (subHasLoadedFromCloud) {
    // Once subcollection listener has delivered live docs, trust it unless empty & legacy exists
    if (subItems.length > 0 || !legacyItems || legacyItems.length === 0) {
      return subItems;
    }
  }
  if (!legacyItems || legacyItems.length === 0) return subItems;
  const byId = new Map<string, T>();
  for (const item of legacyItems) {
    if (item?.id) byId.set(item.id, item);
  }
  for (const item of subItems) {
    if (item?.id) byId.set(item.id, item);
  }
  return Array.from(byId.values());
}

/**
 * Attaches bounded real-time listeners to the requested subcollections of an EventWorkspace.
 */
export function subscribeEventSubcollections(
  db: Firestore,
  ownerId: string,
  eventId: string,
  keys: readonly SubcollectionKey[],
  onUpdate: (subKey: SubcollectionKey, items: unknown[]) => void,
  onError: (subKey: SubcollectionKey, err: unknown) => void
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];

  for (const subKey of keys) {
    const colRef = collection(db, 'users', ownerId, 'eventWorkspaces', eventId, subKey);
    const q =
      subKey === 'activityLogs'
        ? query(colRef, orderBy('timestamp', 'desc'), limit(SUBCOLLECTION_QUERY_LIMITS.activityLogs))
        : subKey === 'toolRequests'
        ? query(colRef, orderBy('createdAt', 'desc'), limit(SUBCOLLECTION_QUERY_LIMITS.toolRequests))
        : query(colRef, limit(SUBCOLLECTION_QUERY_LIMITS[subKey]));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => ({
          ...(d.data() as Record<string, unknown>),
          id: (d.data() as { id?: string }).id || d.id,
        }));
        onUpdate(subKey, items);
      },
      (err) => {
        onError(subKey, err);
      }
    );
    unsubs.push(unsub);
  }

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}
