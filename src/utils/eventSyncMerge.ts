import type {
  EventActivityLogEntry,
  ManagedEventItem,
} from '../components/EventManagementAppView';

export const MAX_MERGED_ACTIVITY_LOGS = 200;

export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

/**
 * Computes the exact top-level keys that changed between prev and next event states.
 * Used for field-level Firestore updateDoc patches so concurrent editors on different
 * tabs/fields never overwrite each other.
 */
export function diffEventChangedKeys(
  prev: ManagedEventItem | undefined,
  next: ManagedEventItem,
  allowedKeys?: ReadonlySet<string>
): string[] {
  const nextRec = stripUndefinedDeep(next) as unknown as Record<string, unknown>;
  if (!prev) {
    return Object.keys(nextRec).filter(
      (k) => (!allowedKeys || allowedKeys.has(k)) && nextRec[k] !== undefined
    );
  }
  const prevRec = stripUndefinedDeep(prev) as unknown as Record<string, unknown>;
  const keys = new Set<string>([...Object.keys(prevRec), ...Object.keys(nextRec)]);
  const changed: string[] = [];

  for (const key of keys) {
    if (allowedKeys && !allowedKeys.has(key)) continue;
    if (key === 'updatedAt') continue;
    const prevVal = prevRec[key];
    const nextVal = nextRec[key];
    if (prevVal === nextVal) continue;
    if (JSON.stringify(prevVal) !== JSON.stringify(nextVal)) {
      changed.push(key);
    }
  }
  return changed;
}

/**
 * Unions local and remote activityLogs by unique entry ID, sorted newest-first,
 * so simultaneous actions from Admin, Manager, and Employee never drop each other's log entries.
 */
export function mergeActivityLogs(
  localLogs: EventActivityLogEntry[] = [],
  remoteLogs: EventActivityLogEntry[] = [],
  maxCount = MAX_MERGED_ACTIVITY_LOGS
): EventActivityLogEntry[] {
  const byId = new Map<string, EventActivityLogEntry>();
  for (const entry of remoteLogs) {
    if (entry?.id) byId.set(entry.id, entry);
  }
  for (const entry of localLogs) {
    if (entry?.id) byId.set(entry.id, entry);
  }
  return Array.from(byId.values())
    .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
    .slice(0, maxCount);
}

/**
 * Rebases a fresh remote Firestore snapshot with ONLY the local client's pending unsaved dirty fields.
 * Remote edits made by other team members on untouched fields are preserved 100%.
 */
export function rebaseRemoteEventWithLocalDirtyFields(
  remoteEvent: ManagedEventItem,
  localEvent: ManagedEventItem | undefined,
  dirtyKeys: ReadonlySet<string>,
  pendingLogs: EventActivityLogEntry[] = []
): ManagedEventItem {
  if (!localEvent || dirtyKeys.size === 0) {
    return remoteEvent;
  }

  const merged = { ...remoteEvent } as unknown as Record<string, unknown>;
  const localRec = localEvent as unknown as Record<string, unknown>;

  for (const key of dirtyKeys) {
    if (key === 'activityLogs') {
      merged.activityLogs = mergeActivityLogs(
        pendingLogs.length > 0 ? pendingLogs : localEvent.activityLogs || [],
        remoteEvent.activityLogs || []
      );
    } else if (localRec[key] !== undefined) {
      merged[key] = localRec[key];
    }
  }

  return merged as unknown as ManagedEventItem;
}
