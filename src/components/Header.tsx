import React, { useState, useRef, useEffect } from 'react';
import {
  Flame,
  Bookmark,
  Trophy,
  Compass,
  Layers,
  RotateCcw,
  User,
  X,
  LogIn,
  LogOut,
  Menu,
  Settings,
  ChevronDown,
  SlidersHorizontal,
  PenSquare,
  GalleryHorizontalEnd,
  Network,
  LayoutGrid,
  Bell,
  Store,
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
    firebaseUser,
    isAuthenticatedUser,
    authEmail,
    setIsAuthModalOpen,
    signOutUser,
    currentUser,
    openSettingsWithTab,
    interestedTopics,
    glassAtmosphere,
    installedStoreFeatures,
  } = useMCQ();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isBellMenuOpen, setIsBellMenuOpen] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);
  const bellDropdownRef = useRef<HTMLDivElement>(null);

  // Close profile and bell dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(event.target as Node)
      ) {
        setIsProfileMenuOpen(false);
      }
      if (
        bellDropdownRef.current &&
        !bellDropdownRef.current.contains(event.target as Node)
      ) {
        setIsBellMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const globalNavItems: {
    id: ViewTab;
    label: string;
    icon: React.ElementType;
    badge?: number;
  }[] = [
    { id: 'home', label: 'All Apps', icon: LayoutGrid },
    { id: 'feed', label: 'Live Arena', icon: Layers },
    { id: 'flashcards', label: 'Flashcards', icon: GalleryHorizontalEnd },
    { id: 'mindmap', label: 'Mindmap', icon: Network },
    { id: 'topics', label: 'Topics', icon: Compass },
    { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
    { id: 'bookmarks', label: 'Saved', icon: Bookmark, badge: bookmarks.length },
  ];

  const handleNavClick = (id: ViewTab) => {
    setCurrentView(id);
    setIsMobileMenuOpen(false);
    setIsProfileMenuOpen(false);
  };

  const isGoogleSignedIn = isAuthenticatedUser;

  return (
    <header className="sticky top-0 z-40 w-full max-w-full glass-header transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 h-14 sm:h-15 flex items-center justify-between gap-2 w-full min-w-0">
        {/* Zone 1: Super App Home Button + Brand Wordmark */}
        <div className="flex items-center gap-2 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => setCurrentView('home')}
            title="Back to SuperApp Hub (All Apps)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl glass-inset hover:bg-white/80 dark:hover:bg-white/15 text-slate-900 dark:text-slate-100 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">All Apps</span>
          </button>

          <button
            onClick={() => setCurrentView('feed')}
            className="group text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg p-0.5"
          >
            <div className="flex items-center gap-2">
              <MCQLogo size="sm" withSparkle={false} />
              <div className="flex flex-col">
                <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors whitespace-nowrap leading-tight">
                  MCQ Central
                </span>
                <span className="text-[9px] font-mono font-semibold tracking-wider text-slate-500 dark:text-slate-400 uppercase leading-none hidden sm:inline">
                  For The Students By The Students
                </span>
              </div>
            </div>
          </button>
        </div>

        {/* Zone 2: Navigation Links */}
        <nav className="hidden lg:flex items-center gap-1 min-w-0 shrink">
          {globalNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`relative px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap rounded-lg flex items-center gap-1.5 ${
                  isActive
                    ? 'text-slate-900 bg-slate-100 font-bold border border-slate-200/80 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-blue-600' : 'text-slate-500'
                  }`}
                />
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="ml-0.5 text-[10px] font-mono px-1.5 py-0.2 bg-blue-100 text-blue-800 rounded-full font-bold">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Right Side Corner Profile Dropdown (Contains Profile, Settings, Login/Sync) */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Daily Streak Indicator */}
          <div
            title={`${userStats.streakDays} day study streak`}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-amber-700 bg-amber-50 rounded-lg border border-amber-200/70 shrink-0"
          >
            <Flame className="w-3.5 h-3.5 text-amber-600 fill-amber-500 shrink-0" />
            <span className="font-mono tabular-nums font-semibold text-xs">
              {userStats.streakDays}d
            </span>
          </div>

          {/* Notification Bell Icon near Profile */}
          <div className="relative" ref={bellDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setIsBellMenuOpen((prev) => !prev);
                setIsProfileMenuOpen(false);
              }}
              title="Notifications"
              aria-label="Notifications"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200/90 flex items-center justify-center transition-all cursor-pointer shrink-0"
            >
              <Bell className="w-4 h-4" />
            </button>

            {isBellMenuOpen && (
              <div className="absolute right-0 mt-2 w-68 glass-chrome rounded-2xl overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-4 py-3 bg-white/40 dark:bg-white/[0.04] border-b border-white/60 dark:border-white/10 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                    Notifications
                  </span>
                </div>
                <div className="p-4 text-center text-xs text-slate-500">
                  No new notifications yet. Ready for upcoming app integrations.
                </div>
              </div>
            )}
          </div>

          {/* Right Corner Profile Menu Dropdown */}
          <div className="relative" ref={profileDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setIsProfileMenuOpen((prev) => !prev);
                setIsBellMenuOpen(false);
              }}
              className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full border transition-all ${
                isProfileMenuOpen || currentView === 'profile'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200/90'
              }`}
              title="Profile, Settings & Account Login"
            >
              <div
                className={`w-7 h-7 rounded-full ${currentUser.avatarColor} text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs`}
              >
                {currentUser.name.charAt(0).toUpperCase()}
              </div>
              <span className="text-xs font-semibold hidden sm:inline max-w-[110px] truncate">
                {isGoogleSignedIn
                  ? firebaseUser?.displayName?.split(' ')[0] || currentUser.name
                  : 'Profile'}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  isProfileMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Dropdown Panel */}
            {isProfileMenuOpen && (
              <div className="absolute right-0 mt-2 w-72 glass-chrome rounded-2xl overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
                {/* User Identity Header */}
                <div className="p-4 bg-white/40 dark:bg-white/[0.04] border-b border-white/60 dark:border-white/10">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-full ${currentUser.avatarColor} text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs`}
                    >
                      {currentUser.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {currentUser.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {isGoogleSignedIn
                          ? authEmail || `@${currentUser.handle}`
                          : `@${currentUser.handle} · Student`}
                      </p>
                    </div>
                  </div>

                  {/* Quick Mini Stats inside Profile Menu */}
                  <div className="grid grid-cols-3 gap-1.5 mt-3 pt-2.5 border-t border-slate-200/70 text-center">
                    <div className="bg-white rounded-lg py-1 px-1.5 border border-slate-200/60">
                      <span className="block text-[9px] text-slate-400 uppercase font-mono">
                        Solved
                      </span>
                      <span className="text-xs font-bold font-mono text-slate-900">
                        {userStats.attemptedCount}
                      </span>
                    </div>
                    <div className="bg-white rounded-lg py-1 px-1.5 border border-slate-200/60">
                      <span className="block text-[9px] text-slate-400 uppercase font-mono">
                        Topics
                      </span>
                      <span className="text-xs font-bold font-mono text-blue-600">
                        {interestedTopics.length}
                      </span>
                    </div>
                    <div className="bg-white rounded-lg py-1 px-1.5 border border-slate-200/60">
                      <span className="block text-[9px] text-slate-400 uppercase font-mono">
                        Streak
                      </span>
                      <span className="text-xs font-bold font-mono text-amber-600">
                        {userStats.streakDays}d
                      </span>
                    </div>
                  </div>
                </div>

                {/* Menu Items: Profile, Topic Interests, Settings, Saved */}
                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => handleNavClick('profile')}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-50 flex items-center justify-between transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <User className="w-4 h-4 text-slate-500" />
                      <span>My Profile & Statistics</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      openSettingsWithTab('store');
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-50 flex items-center justify-between transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Store className="w-4 h-4 text-slate-700" />
                      <span>Feature Store</span>
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700 font-bold">
                      {installedStoreFeatures.length} added
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      openSettingsWithTab('display');
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-50 flex items-center justify-between transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Settings className="w-4 h-4 text-slate-500" />
                      <span>Theme & Display Settings</span>
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-sky-300 font-bold">
                      {glassAtmosphere === 'obsidian'
                        ? 'Obsidian'
                        : glassAtmosphere === 'sage'
                        ? 'Sage'
                        : glassAtmosphere === 'sand'
                        ? 'Sand'
                        : 'Mist'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleNavClick('bookmarks')}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-50 flex items-center justify-between transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Bookmark className="w-4 h-4 text-slate-500" />
                      <span>Saved Questions Bank</span>
                    </span>
                    {bookmarks.length > 0 && (
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700 font-bold">
                        {bookmarks.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      onOpenCreateModal();
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-50 flex items-center justify-between transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <PenSquare className="w-4 h-4 text-slate-500" />
                      <span>Create New MCQ</span>
                    </span>
                  </button>
                </div>

                {/* Login / Sync & Session Actions */}
                <div className="p-2 bg-slate-50 border-t border-slate-100 space-y-1.5">
                  {isGoogleSignedIn ? (
                    <button
                      type="button"
                      onClick={() => {
                        signOutUser();
                        setIsProfileMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-[#3a4149] hover:bg-neutral-200/70 border border-neutral-300 flex items-center justify-center gap-2 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>
                        Sign Out ({currentUser.name.split(' ')[0] || 'Account'})
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        setIsAuthModalOpen(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl text-xs font-bold text-white bg-[#3a4149] hover:bg-black shadow-2xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Sign in to MCQ Central</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Reset local practice session data?')) {
                        resetAllData();
                        setIsProfileMenuOpen(false);
                      }
                    }}
                    className="w-full px-3 py-1.5 rounded-lg text-[11px] font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-200/50 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Local Session</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Menu Hamburger Toggle (Visible < 1024px) */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0 flex items-center justify-center"
            aria-label="Toggle navigation menu"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer / Panel (< 1024px) */}
      {isMobileMenuOpen && (
        <div className="lg:hidden border-t border-white/70 glass-surface-strong px-4 py-3.5 space-y-3">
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
                      ? 'bg-slate-100 text-slate-900 font-bold border border-slate-200'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon
                      className={`w-4 h-4 ${
                        isActive ? 'text-blue-600' : 'text-slate-500'
                      }`}
                    />
                    <span>{item.label}</span>
                  </div>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="text-[10px] font-mono px-1.5 py-0.2 bg-blue-100 text-blue-700 rounded-full font-semibold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
};
