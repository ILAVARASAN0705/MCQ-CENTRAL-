// Strict per-account browser cache isolation & cross-account leak prevention

const LAST_CLOUD_UID_KEY = 'wesphere_last_cloud_uid_v1';

// Legacy unscoped keys from earlier versions (must never bleed across accounts)
const LEGACY_SHARED_KEYS = [
  'wesphere_event_management_v1',
  'wesphere_event_updates_seen_v1',
  'wesphere_event_device_role_v1',
  'wesphere_event_device_member_v1',
  'wesphere_event_admin_pin_v1',
  'wesphere_public_flow_maps_v1',
  'wesphere_creator_flow_maps_v1',
  'wesphere_creator_flow_version',
  'wesphere_creator_flow_history_v1',
  'wesphere_public_flow_history_v1',
];

const SCOPED_KEY_PREFIXES = [
  'wesphere_event_management_v1:',
  'wesphere_event_updates_seen_v1:',
  'wesphere_event_device_role_v1:',
  'wesphere_event_device_member_v1:',
  'wesphere_event_admin_pin_v1:',
  'wesphere_flow_maps_v2:',
  'wesphere_flow_version_v2:',
  'wesphere_flow_history_v2:',
];

export function getScopedStorageKey(baseKey: string, uid?: string | null): string {
  const cleanUid = uid ? uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) : '';
  return `${baseKey}:${cleanUid || 'guest'}`;
}

export function clearLegacyUnscopedCaches(): void {
  try {
    for (const key of LEGACY_SHARED_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearAccountSessionCaches(targetUid?: string | null): void {
  try {
    clearLegacyUnscopedCaches();

    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k === LAST_CLOUD_UID_KEY) {
        keysToRemove.push(k);
        continue;
      }
      if (SCOPED_KEY_PREFIXES.some((prefix) => k.startsWith(prefix))) {
        // On sign-out or account reset, remove guest cache and any specified (or all) user caches
        if (!targetUid || k.endsWith(`:${targetUid}`) || k.endsWith(':guest')) {
          keysToRemove.push(k);
        }
      }
    }

    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Ensures that if User B logs in directly over User A (e.g., via popup switch without signing out first),
 * all previous user caches and guest caches are immediately wiped before loading User B's cloud state.
 */
export function enforceAccountCacheIsolation(nextUid?: string | null): void {
  try {
    clearLegacyUnscopedCaches();
    const prevUid = localStorage.getItem(LAST_CLOUD_UID_KEY);
    if (nextUid) {
      if (prevUid && prevUid !== nextUid) {
        clearAccountSessionCaches(prevUid);
      }
      localStorage.setItem(LAST_CLOUD_UID_KEY, nextUid);
    }
  } catch {
    // ignore storage errors
  }
}
