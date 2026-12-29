import React, { useState } from 'react';
import { CalendarDays, ShieldCheck, MailCheck, LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const GoogleSignInGate: React.FC = () => {
  const { signInWithGoogle } = useApp();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setIsSigningIn(true);
    try {
      const res = await signInWithGoogle();
      if (!res.success) {
        setErrorMsg(
          res.error || 'Google sign-in could not be completed. Please try again.'
        );
      }
    } catch {
      setErrorMsg('Google sign-in could not be completed. Please try again.');
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen w-full glass-canvas text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 sm:p-6">
      <div className="glass-modal rounded-3xl w-full max-w-md overflow-hidden border border-white/70 dark:border-white/10 shadow-xl">
        <div className="px-6 pt-7 pb-5 border-b border-slate-200/60 dark:border-white/10 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#1daa61] text-white flex items-center justify-center mx-auto shadow-md">
            <CalendarDays className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Event Management
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Sign in with your Google account to manage events, accept Gmail team invites, and view your assigned posts.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-start gap-2.5 p-2.5 rounded-xl glass-inset">
              <MailCheck className="w-4 h-4 text-[#1daa61] shrink-0 mt-0.5" />
              <span>
                Any event invite sent to your Gmail appears inside <strong>Settings</strong> to Accept or Deny.
              </span>
            </div>
            <div className="flex items-start gap-2.5 p-2.5 rounded-xl glass-inset">
              <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
              <span>
                Access is role-based — once accepted, you see only your assigned events and updates.
              </span>
            </div>
            <div className="flex items-start gap-2.5 p-2.5 rounded-xl glass-inset">
              <LogOut className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
              <span>
                Leave any event group anytime from <strong>Settings → Exit Group</strong> without signing out.
              </span>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400 text-center">
              {errorMsg}
            </p>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSigningIn}
            className="w-full py-3 px-4 rounded-xl bg-slate-900 dark:bg-white hover:bg-black dark:hover:bg-slate-200 text-white dark:text-slate-900 text-sm font-bold flex items-center justify-center gap-2.5 transition-all shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 15.64 5 12c0-3.64 3.36-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            <span>{isSigningIn ? 'Signing in with Google...' : 'Continue with Google'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
