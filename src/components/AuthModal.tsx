import React, { useState } from 'react';
import { X, Mail, Lock, User, AtSign, ArrowRight, ShieldCheck, LayoutGrid } from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { MCQLogo } from './MCQLogo';

const WESPHERE_HOME_VIEWS = new Set([
  'home',
  'calendar',
  'doc-store',
  'click-app',
  'event-management',
  'project-hub',
]);

export const AuthModal: React.FC = () => {
  const {
    currentView,
    isAuthModalOpen,
    setIsAuthModalOpen,
    signInWithGoogle,
    signInWithMCQAccount,
    userProfile,
  } = useMCQ();

  const isWeSphereContext = WESPHERE_HOME_VIEWS.has(currentView);
  const brandName = isWeSphereContext ? 'WeSphere' : 'MCQ Central';

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState(
    userProfile.name !== 'Competitive Aspirant' ? userProfile.name : ''
  );
  const [handle, setHandle] = useState(
    userProfile.handle !== 'aspirant' ? userProfile.handle : ''
  );
  const [examFocus, setExamFocus] = useState(userProfile.examFocus || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isAuthModalOpen) return null;

  const handleDirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    const res = await signInWithMCQAccount({
      mode,
      email,
      password,
      name: name.trim() || undefined,
      handle: handle.trim() || undefined,
      examFocus: examFocus.trim() || undefined,
    });

    setIsSubmitting(false);
    if (!res.success && res.error) {
      setErrorMessage(res.error);
    }
  };

  const handleGoogleClick = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await signInWithGoogle();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/45 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
      onClick={() => setIsAuthModalOpen(false)}
    >
      <div
        className="glass-modal text-slate-900 dark:text-slate-100 rounded-3xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="px-6 pt-6 pb-4 flex items-start justify-between border-b border-white/60 dark:border-white/10 bg-white/35 dark:bg-white/[0.04]">
          <div className="flex items-center gap-3">
            {isWeSphereContext ? (
              <div className="w-10 h-10 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center shadow-xs shrink-0">
                <LayoutGrid className="w-5 h-5" />
              </div>
            ) : (
              <MCQLogo size="md" withSparkle={false} />
            )}
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
                {mode === 'signin' ? `Sign in to ${brandName}` : `Create ${brandName} Account`}
              </h2>
              <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-0.5">
                {isWeSphereContext
                  ? 'Unified Workspace Cloud Sync'
                  : 'For The Students By The Students'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsAuthModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close login modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 p-1 glass-inset rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setErrorMessage(null);
              }}
              className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                mode === 'signin'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMessage(null);
              }}
              className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                mode === 'signup'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-xl glass-inset text-xs font-medium text-rose-700 dark:text-rose-300">
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleDirectSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Arjun Mehta"
                      className="w-full pl-8 pr-3 py-2 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                    Username Handle
                  </label>
                  <div className="relative">
                    <AtSign className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={handle}
                      onChange={(e) => setHandle(e.target.value)}
                      placeholder="arjun_mehta"
                      className="w-full pl-8 pr-3 py-2 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-8 pr-3 py-2.5 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
            </div>

            {mode === 'signin' && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                  Display Name <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={`Your display name on ${brandName}`}
                    className="w-full pl-8 pr-3 py-2.5 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-8 pr-3 py-2.5 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
            </div>

            {mode === 'signup' && !isWeSphereContext && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                  Primary Field / Exam Target
                </label>
                <input
                  type="text"
                  value={examFocus}
                  onChange={(e) => setExamFocus(e.target.value)}
                  placeholder="e.g., Computer Science, UPSC, Medicine, Physics"
                  className="w-full px-3 py-2 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-white hover:bg-black dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
            >
              <span>
                {isSubmitting
                  ? `Signing in to ${brandName}...`
                  : mode === 'signin'
                  ? `Continue to ${brandName}`
                  : `Create ${brandName} Account`}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          {/* Divider */}
          <div className="relative flex items-center justify-center py-1">
            <div className="border-t border-slate-200/70 dark:border-white/10 w-full" />
            <span className="px-3 text-[10px] font-mono uppercase tracking-widest text-slate-400">
              OR
            </span>
            <div className="border-t border-slate-200/70 dark:border-white/10 w-full" />
          </div>

          {/* Direct Google Account Sign-In (uses accounts.google.com GSI client) */}
          <button
            type="button"
            onClick={handleGoogleClick}
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 rounded-xl glass-inset hover:bg-white/80 dark:hover:bg-white/12 text-slate-900 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-2.5 transition-all cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 15.64 5 12c0-3.64 3.36-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            <span>Continue with Google Account</span>
          </button>

          {/* Footer Note */}
          <div className="pt-2 flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-900 dark:text-slate-200 shrink-0" />
            <span>Authenticated by {brandName} Cloud Sync</span>
          </div>
        </div>
      </div>
    </div>
  );
};
