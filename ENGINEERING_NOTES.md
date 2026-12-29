# Engineering Notes & Lessons Learned

## 2026-12-28 — Google Sign-In Audit & Fix

### Issue
After introducing the mandatory full-screen Google Sign-In gate (`GoogleSignInGate`), clicking **Continue with Google** could hang indefinitely on `"Signing in with Google..."` or fail silently without showing an error message.

### Technical Root Causes
1. **Unresolved Promise (Missing `error_callback` in Google Identity Services)**
   - `signInWithGoogle()` in `src/context/AppContext.tsx` wrapped `google.accounts.oauth2.initTokenClient(...)` inside a `new Promise(...)` and only called `resolve()` inside `callback`.
   - When a user closed the popup, a browser blocked the popup, or an origin mismatch occurred, Google invoked `error_callback` instead of `callback`. Because `error_callback` was missing, the Promise stayed pending forever and the button stayed disabled.
2. **Swallowed Exceptions (Silent Failure)**
   - Both the `signInWithCredential(...)` path and `signInWithPopup(...)` path caught errors with `console.error(...)` and returned `void`, so the calling UI (`GoogleSignInGate`, `AuthModal`, `HomeSettingsModal`) never received failure details to display.
3. **Missing Fallback to Firebase `signInWithPopup`**
   - When the GSI OAuth token client threw or returned an error (common inside iframes or preview/shared domains), there was no automatic fallback to Firebase's native `signInWithPopup(auth, googleProvider)`.
4. **Missing `prompt: 'select_account'` on `googleProvider`**
   - `src/firebase.ts` initialized `new GoogleAuthProvider()` without `prompt: 'select_account'`, allowing silent auto-reuse of the previous Google account after sign-out.
5. **Process Blind Spot**
   - `vite build` and `tsc --noEmit` cannot detect unresolved Promises or swallowed runtime errors. Adding a mandatory login gate required auditing the existing auth implementation end-to-end before shipping.

### Fixes Applied
- **`src/firebase.ts`**: Added `googleProvider.setCustomParameters({ prompt: 'select_account' })`.
- **`src/context/AppContext.tsx`**:
  - Updated `signInWithGoogle()` to return `Promise<{ success: boolean; error?: string }>`.
  - Added `error_callback` handling (using a `settled` guard so the Promise always resolves).
  - Added automatic fallback to `signInWithPopup(auth, googleProvider)` if GSI fails/errors (except explicit user cancel `popup_closed`).
  - Added readable error mapping for `auth/popup-blocked`, `auth/popup-closed-by-user`, `auth/cancelled-popup-request`, `auth/unauthorized-domain`, `auth/network-request-failed`, and `auth/operation-not-allowed`.
- **`src/components/GoogleSignInGate.tsx`**, **`src/components/AuthModal.tsx`**, **`src/components/HomeSettingsModal.tsx`**:
  - Updated handlers to read `{ success, error }` and render error feedback directly in the UI.

### Pre-Ship Checklist for Future Auth & Firebase Changes
- [ ] Audit every existing helper touched by a new gate or workflow — do not assume pre-existing code handles failure paths.
- [ ] Every Promise wrapping a callback-based SDK must settle on **success**, **error**, and **cancel/timeout**.
- [ ] Never swallow auth/database errors with `console.error` alone; return structured `{ success, error }` results and surface them in the UI.
- [ ] Always include `prompt: 'select_account'` on Google Auth providers so users can switch accounts safely.
- [ ] Keep `firebase-blueprint.json`, `firestore.rules`, and client validation in sync, lint rules with `npx eslint firestore.rules`, and deploy after any change.
- [ ] Proactively flag edge cases, bugs, or security gaps immediately when discovered.
