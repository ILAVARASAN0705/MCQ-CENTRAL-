import { useEffect, useRef, useState, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';

export type MiniAppSyncId = 'calendar' | 'notes' | 'docs';

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

interface UseUserMiniAppSyncOptions<TLocal, TCloud extends Record<string, unknown>> {
  appId: MiniAppSyncId;
  localState: TLocal;
  serializeForCloud: (state: TLocal) => TCloud;
  onRemoteData: (cloudData: Partial<TCloud>) => void;
  hasLocalContent?: (cloudPayload: TCloud) => boolean;
}

export function useUserMiniAppSync<
  TLocal,
  TCloud extends Record<string, unknown>,
>({
  appId,
  localState,
  serializeForCloud,
  onRemoteData,
  hasLocalContent,
}: UseUserMiniAppSyncOptions<TLocal, TCloud>) {
  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [hasLoadedRemote, setHasLoadedRemote] = useState(false);
  const [pendingSeedUid, setPendingSeedUid] = useState<string | null>(null);

  const serializeRef = useRef(serializeForCloud);
  const onRemoteDataRef = useRef(onRemoteData);
  const hasLocalContentRef = useRef(hasLocalContent);
  const latestPayloadRef = useRef<TCloud>(serializeForCloud(localState));
  const lastSyncedHashRef = useRef<string>('');
  const seededUidRef = useRef<string | null>(null);
  const writeTimerRef = useRef<number | null>(null);

  serializeRef.current = serializeForCloud;
  onRemoteDataRef.current = onRemoteData;
  hasLocalContentRef.current = hasLocalContent;

  // Listen to Firebase Auth readiness
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setHasLoadedRemote(false);
        seededUidRef.current = null;
        lastSyncedHashRef.current = '';
      }
    });
    return () => unsubscribe();
  }, []);

  // Push cloud payload to /users/{uid}/miniApps/{appId} with no-op skip & structured error handling
  const persistPayload = useCallback(
    async (uid: string, payload: TCloud) => {
      const cleaned = stripUndefined(payload);
      const nextHash = JSON.stringify(cleaned);
      if (nextHash === lastSyncedHashRef.current) return;

      const docPath = `users/${uid}/miniApps/${appId}`;
      try {
        await setDoc(
          doc(db, 'users', uid, 'miniApps', appId),
          {
            ...cleaned,
            appId,
            ownerId: uid,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        lastSyncedHashRef.current = nextHash;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, docPath);
        } catch {
          // Structured error already logged by handleFirestoreError
        }
      }
    },
    [appId]
  );

  // Real-time single-document listener (zero writes inside onSnapshot)
  useEffect(() => {
    if (!authReady || !authUser?.uid) return;
    const uid = authUser.uid;
    const docPath = `users/${uid}/miniApps/${appId}`;
    const docRef = doc(db, 'users', uid, 'miniApps', appId);

    const unsubscribe = onSnapshot(
      docRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setHasLoadedRemote(true);
          if (seededUidRef.current !== uid) {
            seededUidRef.current = uid;
            const currentPayload = stripUndefined(latestPayloadRef.current);
            const shouldSeed = hasLocalContentRef.current
              ? hasLocalContentRef.current(currentPayload)
              : true;
            if (shouldSeed) {
              setPendingSeedUid(uid);
            } else {
              lastSyncedHashRef.current = JSON.stringify(currentPayload);
            }
          }
          return;
        }

        seededUidRef.current = uid;
        const raw = snapshot.data() as Record<string, unknown>;
        const { appId: _a, ownerId: _o, updatedAt: _u, ...domainFields } = raw;
        const cleanedRemote = stripUndefined(domainFields) as Partial<TCloud>;
        const remoteHash = JSON.stringify(cleanedRemote);

        if (remoteHash !== lastSyncedHashRef.current) {
          lastSyncedHashRef.current = remoteHash;
          onRemoteDataRef.current(cleanedRemote);
        }
        setHasLoadedRemote(true);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, docPath);
        } catch {
          // Structured error already logged by handleFirestoreError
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
  }, [authReady, authUser?.uid, appId]);

  // One-time initial seed outside onSnapshot
  useEffect(() => {
    if (!pendingSeedUid || pendingSeedUid !== authUser?.uid) return;
    setPendingSeedUid(null);
    void persistPayload(pendingSeedUid, latestPayloadRef.current);
  }, [pendingSeedUid, authUser?.uid, persistPayload]);

  // Debounced (>= 1s) sync whenever local state changes after initial remote hydration
  useEffect(() => {
    const payload = stripUndefined(serializeRef.current(localState));
    latestPayloadRef.current = payload;

    const uid = authUser?.uid;
    if (!authReady || !uid || !hasLoadedRemote) return;

    const nextHash = JSON.stringify(payload);
    if (nextHash === lastSyncedHashRef.current) return;

    if (writeTimerRef.current) {
      window.clearTimeout(writeTimerRef.current);
    }
    writeTimerRef.current = window.setTimeout(() => {
      void persistPayload(uid, payload);
    }, 1000);

    return () => {
      if (writeTimerRef.current) {
        window.clearTimeout(writeTimerRef.current);
      }
    };
  }, [localState, authReady, authUser?.uid, hasLoadedRemote, persistPayload]);

  return {
    isCloudAccount: Boolean(authUser && !authUser.isAnonymous),
    userEmail: authUser?.email || null,
  };
}
