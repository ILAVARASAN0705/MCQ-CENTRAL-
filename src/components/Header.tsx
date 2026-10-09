import React, { useState } from 'react';
import { 
  Sparkles, 
  Flame, 
  Plus, 
  Bookmark, 
  Trophy, 
  Compass, 
  Layers, 
  RotateCcw, 
  User,
  Building2,
  GraduationCap,
  ShieldCheck,
  TrendingUp,
  Lock,
  X,
  AlertCircle,
  Cloud,
  LogIn,
  LogOut,
  Menu,
  Settings
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { ViewTab } from '../types';
import { MCQLogo } from './MCQLogo';

interface HeaderProps {
  onOpenCreateModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenCreateModal }) => {
  const { 
    currentView, 
    setCurrentView, 
    userStats, 
    bookmarks, 
    resetAllData, 
    userProfile,
    appMode,
    setAppMode,
    firebaseUser,
    isCloudSyncing,
    signInWithGoogle,
    signOutUser,
    setIsSettingsModalOpen,
  } = useMCQ();

  const [isLockedNoticeOpen, setIsLockedNoticeOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const aspirantNavItems: { id: ViewTab; label: string; shortLabel: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'feed', label: 'Feed', shortLabel: 'Feed', icon: Layers },
    { id: 'topics', label: 'Explore Topics', shortLabel: 'Explore', icon: Compass },
    { id: 'bookmarks', label: 'Saved Questions', shortLabel: 'Saved', icon: Bookmark, badge: bookmarks.length },
    { id: 'leaderboard', label: 'Leaderboard', shortLabel: 'Ranks', icon: Trophy },
    { id: 'profile', label: 'Dashboard', shortLabel: 'Profile', icon: User },
  ];

  const academyNavItems: { id: ViewTab; label: string; shortLabel: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'academy-insights', label: 'Insights', shortLabel: 'Insights', icon: TrendingUp },
    { id: 'academy-tests', label: 'Test Series', shortLabel: 'Tests', icon: Layers },
    { id: 'academy-students', label: 'Cohort Analytics', shortLabel: 'Cohort', icon: Trophy },
    { id: 'academy-batches', label: 'Batches', shortLabel: 'Batches', icon: Compass },
    { id: 'feed', label: 'Public Feed', shortLabel: 'Feed', icon: Bookmark },
  ];

  const activeNavItems = appMode === 'academy' ? academyNavItems : aspirantNavItems;

  const handleNavClick = (id: ViewTab) => {
    setCurrentView(id);
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-white/80 backdrop-blur-xl border-b border-slate-200/80 shadow-xs lg:bg-white/95 lg:backdrop-blur-md transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 xl:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3 w-full">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => handleNavClick('feed')}
              className="group text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-lg p-0.5"
            >
              <div className="flex items-center gap-2">
                <MCQLogo size="sm" withSparkle={false} />
                <div className="flex items-baseline gap-1.5">
                  <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 group-hover:text-emerald-700 transition-colors whitespace-nowrap">
                    MCQ Central
                  </span>
                  <span className="hidden 2xl:inline-block text-[10px] font-medium text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200/60 font-mono">
                    Aspirant Study Room
                  </span>
                </div>
              </div>
            </button>
          </div>

          {/* Zone 2: Navigation Links (Responsive text/icons for laptops & desktops) */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-1.5 shrink-0">
            {activeNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`relative px-2.5 xl:px-3 py-1.5 text-xs xl:text-sm font-medium transition-all whitespace-nowrap rounded-lg flex items-center gap-1.5 ${
                    isActive
                      ? 'text-emerald-900 bg-emerald-50/90 font-bold border border-emerald-200/70 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 xl:w-4 xl:h-4 ${isActive ? 'text-emerald-700' : 'text-slate-500'}`} />
                  <span className="hidden xl:inline">{item.label}</span>
                  <span className="inline xl:hidden">{item.shortLabel}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="ml-0.5 text-[10px] xl:text-[11px] font-mono px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded-full font-bold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary actions, Daily Streak & Role Switcher */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Daily Streak Indicator */}
            <div
              title={`${userStats.streakDays} day study streak!`}
              className="flex items-center gap-1 px-2 sm:px-2.5 py-1 text-xs font-medium text-amber-700 bg-amber-50/90 rounded-lg border border-amber-200/70 shrink-0"
            >
              <Flame className="w-3.5 h-3.5 text-amber-600 animate-pulse fill-amber-500" />
              <span className="font-mono tabular-nums font-semibold text-xs">{userStats.streakDays}d</span>
            </div>

            {/* Compact Role Switcher Pill (Visible on wide desktops) */}
            <div 
              className="hidden 2xl:flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-xs shrink-0"
              role="group"
              aria-label="User role switcher"
            >
              <button
                onClick={() => {
                  setAppMode('aspirant');
                  if (currentView.startsWith('academy')) {
                    setCurrentView('feed');
                  }
                }}
                title="Aspirant Practice Mode (Active)"
                className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white text-indigo-700 shadow-2xs"
              >
                <span className={`w-2 h-2 rounded-full ${userProfile.avatarColor}`} />
                <span>Aspirant</span>
              </button>

              <button
                onClick={() => setIsLockedNoticeOpen(true)}
                title="Academy Operator Suite (In development)"
                className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] text-slate-500 hover:text-slate-700 transition-colors"
              >
                <span>Academy</span>
                <Lock className="w-2.5 h-2.5 text-amber-600" />
              </button>
            </div>

            {/* Google Sync / Auth Button */}
            {firebaseUser && !firebaseUser.isAnonymous ? (
              <button
                onClick={signOutUser}
                title={`Signed in as ${firebaseUser.email || firebaseUser.displayName}. Click to sign out.`}
                className="hidden xl:flex items-center gap-1 px-2 py-1 text-[11px] text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-slate-200/80 shrink-0"
              >
                <LogOut className="w-3 h-3" />
                <span className="truncate max-w-[70px]">{firebaseUser.displayName?.split(' ')[0] || 'User'}</span>
              </button>
            ) : (
              <button
                onClick={signInWithGoogle}
                title="Sign in with Google to sync your progress across devices"
                className="hidden xl:flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors shrink-0"
              >
                <LogIn className="w-3 h-3 text-indigo-600" />
                <span>Sync</span>
              </button>
            )}

            {/* Reset Practice Session (Wide screens) */}
            <button
              onClick={() => {
                if (window.confirm('Reset local practice session data, votes, and custom MCQs to fresh state?')) {
                  resetAllData();
                }
              }}
              title="Reset practice session"
              className="hidden 2xl:flex p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {/* Settings (View Switcher: Modern Desk vs Telegram Web View) */}
            <button
              onClick={() => setIsSettingsModalOpen(true)}
              title="Change Page View & Theme (Modern Desk vs Telegram View)"
              className="p-1.5 sm:px-2.5 sm:py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/90 rounded-xl transition-all flex items-center gap-1.5 shrink-0"
            >
              <Settings className="w-3.5 h-3.5 text-slate-600" />
              <span className="hidden sm:inline">Settings</span>
            </button>

            {/* Primary Action: Post MCQ CTA */}
            <button
              onClick={onOpenCreateModal}
              className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs font-bold text-white rounded-xl transition-all shadow-xs bg-[#143D2B] hover:bg-[#1B4E37] active:bg-[#0D2B1E] border border-emerald-500/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 shrink-0 active:scale-95 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[3] text-[#86EFAC]" />
              <span>Post MCQ</span>
            </button>

            {/* Mobile Menu Hamburger Toggle (Visible < 1024px) */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0 focus:outline-none focus:ring-1 focus:ring-emerald-500 min-h-[44px] min-w-[44px] flex items-center justify-center active:scale-95"
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer / Panel (< 1024px) */}
        {isMobileMenuOpen && (
          <div className="lg:hidden border-t border-white/60 bg-white/85 backdrop-blur-2xl px-4 py-3.5 space-y-3 animate-in slide-in-from-top-2 duration-150 shadow-2xl">
            {/* Navigation Links */}
            <div className="grid grid-cols-2 gap-1.5">
              {activeNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg flex items-center justify-between transition-colors ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-800 font-bold border border-emerald-200/60'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-700' : 'text-slate-500'}`} />
                      <span>{item.label}</span>
                    </div>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="text-[10px] font-mono px-1.5 py-0.2 bg-indigo-100 text-indigo-700 rounded-full font-semibold">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* View Switcher Shortcut */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsSettingsModalOpen(true);
                }}
                className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-800 flex items-center justify-center gap-2"
              >
                <Settings className="w-4 h-4 text-slate-600" />
                <span>Change View Layout (Telegram / Desk)</span>
              </button>
            </div>

            {/* Mobile Account & Cloud Controls */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-slate-600 text-[11px]">
                <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700 font-medium">Cloud Synced</span>
              </div>

              <div className="flex items-center gap-2">
                {firebaseUser && !firebaseUser.isAnonymous ? (
                  <button
                    onClick={() => {
                      signOutUser();
                      setIsMobileMenuOpen(false);
                    }}
                    className="flex items-center gap-1 text-[11px] text-red-600 hover:bg-red-50 px-2 py-1 rounded"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      signInWithGoogle();
                      setIsMobileMenuOpen(false);
                    }}
                    className="flex items-center gap-1 text-[11px] text-indigo-600 hover:bg-indigo-50 px-2.5 py-1 rounded border border-indigo-200 font-medium"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>Google Sync</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    if (window.confirm('Reset local practice session data?')) {
                      resetAllData();
                      setIsMobileMenuOpen(false);
                    }
                  }}
                  title="Reset local state"
                  className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Academy Feature Locked Modal */}
      {isLockedNoticeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 p-6 relative">
            <button
              onClick={() => setIsLockedNoticeOpen(false)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                <Lock className="w-6 h-6" />
              </div>
              <div>
                <span className="inline-block text-[11px] font-semibold text-amber-700 uppercase tracking-wider bg-amber-100/80 px-2 py-0.5 rounded-full mb-1">
                  Feature in Development
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  Academy Console is Currently Locked
                </h3>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              The <strong>Academy Enterprise & Coaching Management Suite</strong> is undergoing scheduled updates for multi-tenant cohort grading and test publishing. It has been locked for the public launch of the aspirant network.
            </p>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs space-y-2 mb-5">
              <div className="font-semibold text-slate-700 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-indigo-600" />
                <span>Available Live Aspirant Features:</span>
              </div>
              <ul className="list-disc pl-5 text-slate-600 space-y-1 text-[11px]">
                <li>Solve real-time high-yield MCQs across GATE, UPSC, NEET, JEE & CAT</li>
                <li>Instant active recall explanations, trap analysis & source citations</li>
                <li>Post and share your own high-yield questions with the community</li>
                <li>Personalized study streaks, diagnostic accuracy & revision bookmarks</li>
              </ul>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setIsLockedNoticeOpen(false)}
                className="w-full py-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
              >
                Continue in Aspirant Mode
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
