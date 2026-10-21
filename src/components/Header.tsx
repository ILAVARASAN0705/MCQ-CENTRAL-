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
  X,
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
    announcements,
  } = useMCQ();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const globalNavItems: { id: ViewTab; label: string; shortLabel: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'feed', label: 'Live Arena', shortLabel: 'Arena', icon: Layers },
    { id: 'topics', label: 'World Topics', shortLabel: 'Explore', icon: Compass },
    { id: 'leaderboard', label: 'Global Leaderboard', shortLabel: 'Ranks', icon: Trophy },
    { id: 'bookmarks', label: 'Saved Bank', shortLabel: 'Saved', icon: Bookmark, badge: bookmarks.length },
    { id: 'profile', label: 'My Stats', shortLabel: 'Profile', icon: User },
  ];

  const handleNavClick = (id: ViewTab) => {
    setCurrentView(id);
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full max-w-full bg-white/80 backdrop-blur-xl border-b border-slate-200/80 shadow-xs lg:bg-white/95 lg:backdrop-blur-md transition-colors overflow-x-clip">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 xl:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3 w-full min-w-0">
          {/* Zone 1: Global Brand Wordmark */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
            <button
              onClick={() => {
                setCurrentView('feed');
              }}
              className="group text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-lg p-0.5"
            >
              <div className="flex items-center gap-2.5">
                <MCQLogo size="sm" withSparkle={false} />
                <div className="flex flex-col">
                  <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 group-hover:text-emerald-700 transition-colors whitespace-nowrap leading-tight">
                    MCQ Central
                  </span>
                  <span className="text-[9px] font-mono font-bold tracking-wider text-emerald-700 uppercase leading-none hidden sm:inline">
                    Global Open Knowledge Arena
                  </span>
                </div>
              </div>
            </button>
          </div>

          {/* Zone 2: Navigation Links (Visible on xl+ desktops to prevent overflow) */}
          <nav className="hidden xl:flex items-center gap-1 xl:gap-1.5 shrink-0">
            {globalNavItems.map((item) => {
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

          {/* Zone 3: Primary actions, Daily Streak & World Live Status */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Worldwide Live Indicator */}
            <div
              title="Real-time global participation active"
              className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50/90 rounded-lg border border-emerald-200/70 shrink-0"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px] font-mono">Worldwide Live</span>
            </div>

            {/* Daily Streak Indicator */}
            <div
              title={`${userStats.streakDays} day global study streak!`}
              className="flex items-center gap-1 px-2 sm:px-2.5 py-1 text-xs font-medium text-amber-700 bg-amber-50/90 rounded-lg border border-amber-200/70 shrink-0"
            >
              <Flame className="w-3.5 h-3.5 text-amber-600 animate-pulse fill-amber-500" />
              <span className="font-mono tabular-nums font-semibold text-xs">{userStats.streakDays}d</span>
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

            {/* Primary Action: New Question CTA */}
            <button
              onClick={onOpenCreateModal}
              className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold text-white rounded-lg transition-colors bg-slate-900 hover:bg-slate-800 active:bg-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 shrink-0 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5] text-white" />
              <span>New Question</span>
            </button>

            {/* Mobile Menu Hamburger Toggle (Visible < 1280px) */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="xl:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0 focus:outline-none focus:ring-1 focus:ring-emerald-500 min-h-[44px] min-w-[44px] flex items-center justify-center active:scale-95"
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer / Panel (< 1280px) */}
        {isMobileMenuOpen && (
          <div className="xl:hidden border-t border-white/60 bg-white/85 backdrop-blur-2xl px-4 py-3.5 space-y-3 animate-in slide-in-from-top-2 duration-150 shadow-2xl">
            {/* Navigation Links */}
            <div className="grid grid-cols-2 gap-1.5">
              {globalNavItems.map((item) => {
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

      {/* Urgent Announcement Banner if active */}
      {announcements.filter((a) => a.active && a.priority === 'urgent').map((ann) => (
        <div key={ann.id} className="bg-gradient-to-r from-red-600 to-rose-700 text-white text-xs px-4 py-2 font-medium flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2 mx-auto">
            <span className="font-bold tracking-wider uppercase text-[10px] bg-white/20 px-1.5 py-0.2 rounded font-mono">
              BULLETIN
            </span>
            <span><strong>{ann.title}:</strong> {ann.content}</span>
          </div>
        </div>
      ))}
    </>
  );
};
