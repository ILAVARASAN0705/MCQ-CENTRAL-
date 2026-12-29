import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  firebaseConfig,
  googleProvider,
  signInWithCredential,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
} from '../firebase';
import {
  clearAccountSessionCaches,
  enforceAccountCacheIsolation,
  getScopedStorageKey,
} from '../utils/accountCacheScope';

export type GlassAtmosphere = 'mist' | 'sage' | 'sand' | 'obsidian';
export type GlassClarity = 'clear' | 'balanced' | 'high-contrast';
export type SettingsTab = 'account' | 'invites' | 'display';

export interface UserProfileData {
  id: string;
  name: string;
  handle: string;
  avatarColor: string;
}

const STORAGE_KEYS = {
  PROFILE_BASE: 'wesphere_user_profile_v2',
  ATMOSPHERE: 'wesphere_glass_atmosphere_v1',
  CLARITY: 'wesphere_glass_clarity_v1',
};

const DEFAULT_PROFILE: UserProfileData = {
  id: 'guest',
  name: 'Workspace User',
  handle: 'guest',
  avatarColor: 'bg-slate-800',
};

function loadScopedProfile(uid?: string | null): UserProfileData {
  if (!uid) return { ...DEFAULT_PROFILE };
  try {
    const raw = localStorage.getItem(getScopedStorageKey(STORAGE_KEYS.PROFILE_BASE, uid));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          id: uid,
          name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : DEFAULT_PROFILE.name,
          handle: typeof parsed.handle === 'string' && parsed.handle.trim() ? parsed.handle.trim() : DEFAULT_PROFILE.handle,
          avatarColor: typeof parsed.avatarColor === 'string' && parsed.avatarColor.trim() ? parsed.avatarColor : DEFAULT_PROFILE.avatarColor,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_PROFILE, id: uid };
}

function saveScopedProfile(uid: string | null | undefined, profile: UserProfileData): void {
  if (!uid) return;
  try {
    localStorage.setItem(
      getScopedStorageKey(STORAGE_KEYS.PROFILE_BASE, uid),
      JSON.stringify({
        id: uid,
        name: profile.name,
        handle: profile.handle,
        avatarColor: profile.avatarColor,
      })
    );
  } catch {
    // ignore storage errors
  }
}

interface AppContextValue {
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  isAuthenticatedUser: boolean;
  authEmail: string | null;
  userProfile: UserProfileData;
  currentUser: UserProfileData;
  updateUserProfile: (data: Partial<UserProfileData>) => void;

  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  isSettingsModalOpen: boolean;
  setIsSettingsModalOpen: (open: boolean) => void;
  settingsActiveTab: SettingsTab;
  setSettingsActiveTab: (tab: SettingsTab) => void;
  openSettingsWithTab: (tab: SettingsTab) => void;

  glassAtmosphere: GlassAtmosphere;
  setGlassAtmosphere: (atmosphere: GlassAtmosphere) => void;
  glassClarity: GlassClarity;
  setGlassClarity: (clarity: GlassClarity) => void;

  signInWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  signInWithAccount: (params: {
    mode: 'signin' | 'signup';
    email: string;
    password?: string;
    name?: string;
    handle?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  signOutUser: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [userProfile, setUserProfile] = useState<UserProfileData>(DEFAULT_PROFILE);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);
  const [settingsActiveTab, setSettingsActiveTab] = useState<SettingsTab>('account');

  const [glassAtmosphere, setGlassAtmosphereState] = useState<GlassAtmosphere>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ATMOSPHERE);
      if (saved === 'mist' || saved === 'sage' || saved === 'sand' || saved === 'obsidian') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'mist';
  });

  const [glassClarity, setGlassClarityState] = useState<GlassClarity>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CLARITY);
      if (saved === 'clear' || saved === 'balanced' || saved === 'high-contrast') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'balanced';
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-atmosphere', glassAtmosphere);
      document.body.setAttribute('data-atmosphere', glassAtmosphere);
      document.documentElement.setAttribute('data-glass-clarity', glassClarity);
      document.documentElement.classList.toggle('dark', glassAtmosphere === 'obsidian');
    }
  }, [glassAtmosphere, glassClarity]);

  const setGlassAtmosphere = useCallback((atmosphere: GlassAtmosphere) => {
    setGlassAtmosphereState(atmosphere);
    try {
      localStorage.setItem(STORAGE_KEYS.ATMOSPHERE, atmosphere);
    } catch {
      // ignore
    }
  }, []);

  const setGlassClarity = useCallback((clarity: GlassClarity) => {
    setGlassClarityState(clarity);
    try {
      localStorage.setItem(STORAGE_KEYS.CLARITY, clarity);
    } catch {
      // ignore
    }
  }, []);

  const openSettingsWithTab = useCallback((tab: SettingsTab) => {
    setSettingsActiveTab(tab);
    setIsSettingsModalOpen(true);
  }, []);

  // Listen to Firebase Auth state with strict per-account cache isolation
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      enforceAccountCacheIsolation(user?.uid || null);
      setFirebaseUser(user);
      setAuthReady(true);

      if (user && !user.isAnonymous) {
        setIsAuthModalOpen(false);
        const cached = loadScopedProfile(user.uid);
        const derivedName =
          user.displayName ||
          (cached.name !== DEFAULT_PROFILE.name
            ? cached.name
            : user.email
            ? user.email.split('@')[0]
            : DEFAULT_PROFILE.name);
        const derivedHandle =
          cached.handle !== DEFAULT_PROFILE.handle
            ? cached.handle
            : user.email
            ? user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '_')
            : 'user';

        const nextProfile: UserProfileData = {
          id: user.uid,
          name: derivedName,
          handle: derivedHandle,
          avatarColor: cached.avatarColor,
        };
        setUserProfile(nextProfile);
        saveScopedProfile(user.uid, nextProfile);
      } else {
        setUserProfile(DEFAULT_PROFILE);
      }
    });

    return () => unsubscribe();
  }, []);

  const isAuthenticatedUser = Boolean(firebaseUser && !firebaseUser.isAnonymous);
  const authEmail =
    firebaseUser && !firebaseUser.isAnonymous ? firebaseUser.email || null : null;

  const applySignedInUser = useCallback((user: FirebaseUser) => {
    enforceAccountCacheIsolation(user.uid);
    setFirebaseUser(user);

    const cleanName =
      user.displayName || (user.email ? user.email.split('@')[0] : 'Workspace User');
    const cleanHandle = user.email
      ? user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '_')
      : 'user';
    const existing = loadScopedProfile(user.uid);

    const nextProfile: UserProfileData = {
      id: user.uid,
      name: cleanName,
      handle: existing.handle !== DEFAULT_PROFILE.handle ? existing.handle : cleanHandle,
      avatarColor: existing.avatarColor,
    };
    setUserProfile(nextProfile);
    saveScopedProfile(user.uid, nextProfile);

    setDoc(
      doc(db, 'users', user.uid),
      {
        uid: user.uid,
        name: cleanName.slice(0, 120),
        handle: nextProfile.handle.slice(0, 80),
        email: (user.email || '').slice(0, 200),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    ).catch(() => {});

    setIsAuthModalOpen(false);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<{
    success: boolean;
    error?: string;
  }> => {
    const formatAuthError = (err: unknown): string => {
      const code = String((err as { code?: string })?.code || '');
      if (code === 'auth/popup-blocked') {
        return 'Popup was blocked by your browser. Please allow popups and try again.';
      }
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        return 'Google sign-in was cancelled. Please try again.';
      }
      if (code === 'auth/unauthorized-domain') {
        return 'This domain is not authorized for Google Sign-In in Firebase Console.';
      }
      if (code === 'auth/network-request-failed') {
        return 'Network error during Google sign-in. Check your connection and try again.';
      }
      if (code === 'auth/operation-not-allowed') {
        return 'Google Sign-In is not enabled in Firebase Authentication.';
      }
      return err instanceof Error && err.message
        ? err.message
        : 'Google sign-in failed. Please try again.';
    };

    const runFirebasePopup = async (): Promise<{
      success: boolean;
      error?: string;
    }> => {
      try {
        const result = await signInWithPopup(auth, googleProvider);
        applySignedInUser(result.user);
        return { success: true };
      } catch (err) {
        console.error('Google sign in popup error:', err);
        return { success: false, error: formatAuthError(err) };
      }
    };

    const gsi = (
      window as {
        google?: {
          accounts?: {
            oauth2?: {
              initTokenClient: (cfg: {
                client_id: string;
                scope: string;
                prompt?: string;
                callback: (tokenResponse: {
                  access_token?: string;
                  error?: string;
                  error_description?: string;
                }) => void;
                error_callback?: (error: { type?: string; message?: string }) => void;
              }) => { requestAccessToken: () => void };
            };
          };
        };
      }
    ).google?.accounts?.oauth2;

    if (gsi && firebaseConfig.oAuthClientId) {
      return new Promise<{ success: boolean; error?: string }>((resolve) => {
        let settled = false;
        const finish = (res: { success: boolean; error?: string }) => {
          if (settled) return;
          settled = true;
          resolve(res);
        };

        try {
          const tokenClient = gsi.initTokenClient({
            client_id: firebaseConfig.oAuthClientId,
            scope: 'openid email profile',
            prompt: 'select_account',
            callback: async (tokenResponse) => {
              if (tokenResponse?.error || !tokenResponse?.access_token) {
                const fallback = await runFirebasePopup();
                finish(fallback);
                return;
              }
              try {
                const credential = GoogleAuthProvider.credential(
                  null,
                  tokenResponse.access_token
                );
                const result = await signInWithCredential(auth, credential);
                applySignedInUser(result.user);
                finish({ success: true });
              } catch (credErr) {
                console.error('Firebase credential sign-in error:', credErr);
                const fallback = await runFirebasePopup();
                finish(fallback);
              }
            },
            error_callback: async (gsiErr) => {
              if (gsiErr?.type === 'popup_closed') {
                finish({
                  success: false,
                  error: 'Google sign-in was cancelled. Please try again.',
                });
                return;
              }
              console.warn('GSI error_callback, falling back to Firebase popup:', gsiErr);
              const fallback = await runFirebasePopup();
              finish(fallback);
            },
          });
          tokenClient.requestAccessToken();
        } catch (err) {
          console.warn('GSI token client threw, falling back to Firebase popup:', err);
          void runFirebasePopup().then(finish);
        }
      });
    }

    return runFirebasePopup();
  }, [applySignedInUser]);

  const signInWithAccount = useCallback(
    async (params: {
      mode: 'signin' | 'signup';
      email: string;
      password?: string;
      name?: string;
      handle?: string;
    }): Promise<{ success: boolean; error?: string }> => {
      const cleanEmail = params.email.trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return { success: false, error: 'Please enter a valid email address.' };
      }
      if (!params.password || params.password.length < 6) {
        return {
          success: false,
          error: 'Please enter a password with at least 6 characters.',
        };
      }

      const derivedName =
        params.name?.trim() ||
        cleanEmail
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (l) => l.toUpperCase());

      const derivedHandle =
        params.handle?.trim().replace(/^@/, '').toLowerCase().replace(/[^a-z0-9_]/g, '_') ||
        cleanEmail.split('@')[0].replace(/[^a-z0-9_]/g, '_');

      try {
        const userCred =
          params.mode === 'signup'
            ? await createUserWithEmailAndPassword(auth, cleanEmail, params.password)
            : await signInWithEmailAndPassword(auth, cleanEmail, params.password);

        if (derivedName) {
          await updateProfile(userCred.user, { displayName: derivedName }).catch(() => {});
        }

        const activeUid = userCred.user.uid;
        enforceAccountCacheIsolation(activeUid);
        setFirebaseUser(userCred.user);

        const nextProfile: UserProfileData = {
          id: activeUid,
          name: derivedName,
          handle: derivedHandle,
          avatarColor: DEFAULT_PROFILE.avatarColor,
        };
        setUserProfile(nextProfile);
        saveScopedProfile(activeUid, nextProfile);

        await setDoc(
          doc(db, 'users', activeUid),
          {
            uid: activeUid,
            email: cleanEmail.slice(0, 200),
            name: derivedName.slice(0, 120),
            handle: derivedHandle.slice(0, 80),
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        ).catch(() => {});

        setIsAuthModalOpen(false);
        return { success: true };
      } catch (err: unknown) {
        const code = String((err as { code?: string })?.code || '');
        if (code === 'auth/operation-not-allowed') {
          return {
            success: false,
            error:
              'Email/Password sign-in is not enabled yet. Please click Continue with Google so all your data saves securely to the cloud.',
          };
        }
        if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
          return {
            success: false,
            error: 'Incorrect email or password. Please try again.',
          };
        }
        if (code === 'auth/user-not-found') {
          return {
            success: false,
            error: 'No account found with this email. Switch to Create Account or use Google.',
          };
        }
        if (code === 'auth/email-already-in-use') {
          return {
            success: false,
            error: 'An account already exists with this email. Please sign in instead.',
          };
        }
        return {
          success: false,
          error:
            err instanceof Error
              ? err.message
              : 'Unable to sign in right now. Please try again.',
        };
      }
    },
    []
  );

  const signOutUser = useCallback(async () => {
    try {
      const prevUid = auth.currentUser?.uid || firebaseUser?.uid || null;
      clearAccountSessionCaches(prevUid);
      try {
        localStorage.removeItem(getScopedStorageKey(STORAGE_KEYS.PROFILE_BASE, prevUid));
      } catch {
        // ignore
      }
      setUserProfile(DEFAULT_PROFILE);
      setIsSettingsModalOpen(false);
      setIsAuthModalOpen(false);
      await signOut(auth);
      setFirebaseUser(null);
    } catch (err) {
      console.error('Sign out error:', err);
    }
  }, [firebaseUser?.uid]);

  const updateUserProfile = useCallback((data: Partial<UserProfileData>) => {
    setUserProfile((prev) => {
      const next: UserProfileData = { ...prev, ...data };
      const uid = auth.currentUser && !auth.currentUser.isAnonymous ? auth.currentUser.uid : null;
      if (uid) {
        saveScopedProfile(uid, next);
        const cleanName = next.name?.trim();
        const cleanHandle = next.handle?.trim().replace(/^@/, '');
        if (cleanName && data.name !== undefined && auth.currentUser) {
          updateProfile(auth.currentUser, { displayName: cleanName }).catch(() => {});
        }
        const firestorePatch: Record<string, string> = {
          uid,
          updatedAt: new Date().toISOString(),
        };
        if (cleanName) firestorePatch.name = cleanName.slice(0, 120);
        if (cleanHandle) firestorePatch.handle = cleanHandle.slice(0, 80);
        if (next.avatarColor) firestorePatch.avatarColor = next.avatarColor.slice(0, 60);
        setDoc(doc(db, 'users', uid), firestorePatch, { merge: true }).catch(() => {});
      }
      return next;
    });
  }, []);

  return (
    <AppContext.Provider
      value={{
        firebaseUser,
        authReady,
        isAuthenticatedUser,
        authEmail,
        userProfile,
        currentUser: userProfile,
        updateUserProfile,
        isAuthModalOpen,
        setIsAuthModalOpen,
        isSettingsModalOpen,
        setIsSettingsModalOpen,
        settingsActiveTab,
        setSettingsActiveTab,
        openSettingsWithTab,
        glassAtmosphere,
        setGlassAtmosphere,
        glassClarity,
        setGlassClarity,
        signInWithGoogle,
        signInWithAccount,
        signOutUser,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
