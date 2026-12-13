import React, { useEffect, useState } from 'react';
import {
  X,
  Check,
  Palette,
  Layers,
  Plus,
  Search,
  Trash2,
  Store,
  FolderArchive,
  Globe,
  Briefcase,
  LayoutGrid,
  FolderKanban,
  MousePointerClick,
  CalendarDays,
  ArrowUpRight,
  Moon,
  Sun,
  Sparkles,
  User,
  Mail,
  Lock,
  AtSign,
  ArrowRight,
  LogOut,
  ShieldCheck,
  Cloud,
  MessageSquare,
  FileText,
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { GlassAtmosphere, GlassClarity, ViewTab } from '../types';

type AppTier = 'normal' | 'business';

interface StoreCatalogItem {
  id: string;
  name: string;
  subtitle: string;
  category: string;
  tier: AppTier;
  iconName: string;
  launchView?: ViewTab;
  isCustom?: boolean;
}

const HOME_STORE_CATALOG: StoreCatalogItem[] = [
  {
    id: 'project-hub',
    name: 'Project Hub',
    subtitle: 'Projects, Kanban board, milestones, checklists, team, time & reports',
    category: 'Project Management',
    tier: 'business',
    iconName: 'project-hub',
    launchView: 'project-hub',
  },
  {
    id: 'click-app',
    name: 'Click',
    subtitle: 'Add multiple links and auto-open in browser on a timer',
    category: 'Business Automation',
    tier: 'business',
    iconName: 'click',
    launchView: 'click-app',
  },
  {
    id: 'event-management',
    name: 'Event Management App',
    subtitle: 'Events, RSVP guest list, QR check-in, run-of-show, ticket tiers & vendor budget',
    category: 'Events & Operations',
    tier: 'business',
    iconName: 'event-management',
    launchView: 'event-management',
  },
  {
    id: 'doc-store',
    name: 'Document Store',
    subtitle: 'Upload and download personal documents anytime',
    category: 'Storage',
    tier: 'normal',
    iconName: 'folder',
    launchView: 'doc-store',
  },
  {
    id: 'mcq-central',
    name: 'MCQ Central',
    subtitle: 'Under development · Coming soon',
    category: 'Learning',
    tier: 'normal',
    iconName: 'mcq',
    launchView: 'feed',
  },
  {
    id: 'study-channels',
    name: 'Peer Channels',
    subtitle: 'Community posts and peer discussions',
    category: 'Community',
    tier: 'normal',
    iconName: 'message',
  },
  {
    id: 'current-affairs',
    name: 'Daily Brief',
    subtitle: 'Daily updates and highlights digest',
    category: 'Digest',
    tier: 'normal',
    iconName: 'globe',
  },
  {
    id: 'career-portal',
    name: 'Career & Jobs',
    subtitle: 'Opportunities, dates and trackers',
    category: 'Career',
    tier: 'normal',
    iconName: 'briefcase',
  },
];

const AVATAR_TONES = [
  { id: 'bg-slate-800', label: 'Sumi Ink' },
  { id: 'bg-blue-600', label: 'Indigo' },
  { id: 'bg-emerald-600', label: 'Kyoto Moss' },
  { id: 'bg-teal-600', label: 'Deep Teal' },
  { id: 'bg-amber-600', label: 'Warm Ochre' },
  { id: 'bg-rose-600', label: 'Vermilion' },
];

export const HomeSettingsModal: React.FC = () => {
  const {
    isSettingsModalOpen,
    setIsSettingsModalOpen,
    settingsActiveTab,
    setSettingsActiveTab,
    glassAtmosphere,
    setGlassAtmosphere,
    glassClarity,
    setGlassClarity,
    installedStoreFeatures,
    toggleStoreFeature,
    customMiniApps,
    addCustomMiniApp,
    removeCustomMiniApp,
    setCurrentView,
    currentUser,
    userProfile,
    updateUserProfile,
    firebaseUser,
    isAuthenticatedUser,
    authEmail,
    signInWithGoogle,
    signInWithMCQAccount,
    signOutUser,
  } = useMCQ();

  // Home Login form state (when signed out)
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginName, setLoginName] = useState('');
  const [loginHandle, setLoginHandle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  // Home Account profile edit state (when signed in)
  const [profileName, setProfileName] = useState(userProfile.name);
  const [profileHandle, setProfileHandle] = useState(userProfile.handle);
  const [profileSaved, setProfileSaved] = useState(false);

  // App Store state
  const [storeSearch, setStoreSearch] = useState('');
  const [storeTierFilter, setStoreTierFilter] = useState<'all' | AppTier>('all');
  const [showCustomAppForm, setShowCustomAppForm] = useState(false);
  const [newStoreAppName, setNewStoreAppName] = useState('');
  const [newStoreAppSubtitle, setNewStoreAppSubtitle] = useState('');
  const [newStoreAppTier, setNewStoreAppTier] = useState<AppTier>('normal');

  useEffect(() => {
    setProfileName(userProfile.name);
    setProfileHandle(userProfile.handle);
  }, [userProfile.name, userProfile.handle, isSettingsModalOpen]);

  if (!isSettingsModalOpen) return null;

  const activeTab = settingsActiveTab || 'account';

  const handleHomeDirectAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    setIsSubmitting(true);

    const res = await signInWithMCQAccount({
      mode: authMode,
      email,
      password,
      name: loginName.trim() || undefined,
      handle: loginHandle.trim() || undefined,
    });

    setIsSubmitting(false);
    if (!res.success && res.error) {
      setAuthError(res.error);
    } else if (res.success) {
      setEmail('');
      setPassword('');
      setLoginName('');
      setLoginHandle('');
      setAuthSuccess(
        authMode === 'signin'
          ? 'Signed in to your WeSphere account.'
          : 'Your WeSphere account is ready.'
      );
      window.setTimeout(() => setAuthSuccess(null), 2600);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthSuccess(null);
    setIsSubmitting(true);
    try {
      await signInWithGoogle();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = profileName.trim();
    const trimmedHandle = profileHandle.trim().replace(/^@/, '').toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (!trimmedName) return;
    updateUserProfile({
      name: trimmedName,
      handle: trimmedHandle || userProfile.handle,
    });
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 2000);
  };

  const handleSignOut = async () => {
    await signOutUser();
    setAuthSuccess(null);
    setAuthError(null);
  };

  const allStoreItems: StoreCatalogItem[] = [
    ...HOME_STORE_CATALOG.map((item) => ({ ...item, isCustom: false })),
    ...customMiniApps.map((item) => ({
      ...item,
      tier: item.tier || 'normal',
      isCustom: true,
    })),
  ];

  const filteredStoreItems = allStoreItems.filter((item) => {
    if (storeTierFilter !== 'all' && item.tier !== storeTierFilter) return false;
    if (!storeSearch.trim()) return true;
    const q = storeSearch.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  const normalStoreItems = filteredStoreItems.filter((item) => item.tier === 'normal');
  const businessStoreItems = filteredStoreItems.filter((item) => item.tier === 'business');

  const renderStoreIcon = (iconName: string) => {
    switch (iconName) {
      case 'project-hub':
        return <FolderKanban className="w-4 h-4" />;
      case 'click':
        return <MousePointerClick className="w-4 h-4" />;
      case 'event-management':
        return <CalendarDays className="w-4 h-4" />;
      case 'folder':
        return <FolderArchive className="w-4 h-4" />;
      case 'mcq':
        return <Layers className="w-4 h-4" />;
      case 'message':
        return <MessageSquare className="w-4 h-4" />;
      case 'globe':
        return <Globe className="w-4 h-4" />;
      case 'briefcase':
        return <Briefcase className="w-4 h-4" />;
      default:
        return <LayoutGrid className="w-4 h-4" />;
    }
  };

  const handleCreateCustomApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreAppName.trim()) return;
    addCustomMiniApp(
      newStoreAppName,
      newStoreAppSubtitle,
      newStoreAppTier === 'business' ? 'Business' : 'Personal',
      newStoreAppTier
    );
    setNewStoreAppName('');
    setNewStoreAppSubtitle('');
    setNewStoreAppTier('normal');
    setShowCustomAppForm(false);
  };

  const renderStoreRow = (feature: StoreCatalogItem) => {
    const isAdded = installedStoreFeatures.includes(feature.id);
    const isBusiness = feature.tier === 'business';
    return (
      <div
        key={feature.id}
        className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isBusiness
                ? 'bg-blue-600 text-white'
                : isAdded
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                : 'glass-inset text-slate-600 dark:text-slate-300'
            }`}
          >
            {renderStoreIcon(feature.iconName)}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {feature.name}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {feature.subtitle}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {feature.launchView && (
            <button
              type="button"
              onClick={() => {
                const target = feature.launchView;
                if (!target) return;
                setIsSettingsModalOpen(false);
                setCurrentView(target);
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/10 flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Open</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          )}

          {feature.isCustom && (
            <button
              type="button"
              onClick={() => removeCustomMiniApp(feature.id)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50/80 dark:hover:bg-red-500/15 cursor-pointer"
              title="Delete"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => toggleStoreFeature(feature.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              isAdded
                ? 'glass-inset hover:bg-white/80 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200'
                : isBusiness
                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                : 'bg-slate-900 dark:bg-white hover:bg-black dark:hover:bg-slate-200 text-white dark:text-slate-900'
            }`}
          >
            {isAdded ? 'Added' : 'Add'}
          </button>
        </div>
      </div>
    );
  };

  const hasProfileChanges =
    profileName.trim() !== userProfile.name ||
    profileHandle.trim().replace(/^@/, '') !== userProfile.handle;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-4"
      onClick={() => setIsSettingsModalOpen(false)}
    >
      <div
        className="glass-modal rounded-3xl w-full max-w-lg overflow-hidden flex flex-col max-h-[88vh] text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal WeSphere Home Header */}
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-200/60 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center shadow-xs shrink-0">
              <LayoutGrid className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-tight">
                WeSphere Settings
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Home account, display &amp; apps
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsSettingsModalOpen(false)}
            aria-label="Close WeSphere settings"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 3-Tab Switcher (Login & Account, Display, App Store) */}
        <div className="px-5 pt-2 border-b border-slate-200/70 dark:border-white/10 flex items-center gap-5 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setSettingsActiveTab('account')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 -mb-px cursor-pointer whitespace-nowrap ${
              activeTab === 'account'
                ? 'border-slate-900 dark:border-white text-slate-900 dark:text-white'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Login &amp; Account</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsActiveTab('display')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 -mb-px cursor-pointer whitespace-nowrap ${
              activeTab === 'display'
                ? 'border-slate-900 dark:border-white text-slate-900 dark:text-white'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Display</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsActiveTab('store')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 -mb-px cursor-pointer whitespace-nowrap ${
              activeTab === 'store'
                ? 'border-slate-900 dark:border-white text-slate-900 dark:text-white'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>App Store</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto flex-1">
          {activeTab === 'account' && (
            <div className="space-y-4">
              {authSuccess && (
                <div className="p-3 rounded-xl glass-inset text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>{authSuccess}</span>
                </div>
              )}

              {isAuthenticatedUser ? (
                <>
                  {/* Signed-in WeSphere Account Summary Card */}
                  <div className="p-4 rounded-2xl glass-inset flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl ${currentUser.avatarColor} text-white font-bold text-base flex items-center justify-center shrink-0 shadow-xs`}
                      >
                        {currentUser.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {currentUser.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {authEmail || `@${currentUser.handle}`}
                        </div>
                        <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                          <Cloud className="w-3 h-3" />
                          <span>
                            {firebaseUser && !firebaseUser.isAnonymous
                              ? 'WeSphere Cloud Sync active'
                              : 'WeSphere Account signed in'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="px-3 py-1.5 rounded-xl glass-inset hover:bg-white/80 dark:hover:bg-white/12 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>

                  {/* Home Profile Quick Editor */}
                  <form onSubmit={handleSaveProfile} className="space-y-3.5 pt-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Account Identity
                      </span>
                      {profileSaved && (
                        <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <Check className="w-3 h-3" />
                          Saved
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                          Display Name
                        </label>
                        <div className="relative">
                          <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            required
                            maxLength={80}
                            value={profileName}
                            onChange={(e) => setProfileName(e.target.value)}
                            placeholder="Your name"
                            className="w-full pl-8 pr-3 py-2 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                          Username
                        </label>
                        <div className="relative">
                          <AtSign className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            maxLength={40}
                            value={profileHandle}
                            onChange={(e) => setProfileHandle(e.target.value)}
                            placeholder="username"
                            className="w-full pl-8 pr-3 py-2 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Avatar Tone */}
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Avatar Tone
                      </span>
                      <div className="flex items-center gap-2">
                        {AVATAR_TONES.map((tone) => {
                          const selected = currentUser.avatarColor === tone.id;
                          return (
                            <button
                              key={tone.id}
                              type="button"
                              title={tone.label}
                              aria-label={tone.label}
                              onClick={() => updateUserProfile({ avatarColor: tone.id })}
                              className={`w-6 h-6 rounded-full ${tone.id} flex items-center justify-center transition-transform cursor-pointer ${
                                selected
                                  ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-110'
                                  : 'opacity-80 hover:opacity-100'
                              }`}
                            >
                              {selected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {hasProfileChanges && (
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          className="px-4 py-1.5 rounded-xl bg-slate-900 dark:bg-white hover:bg-black dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Save Changes
                        </button>
                      </div>
                    )}
                  </form>

                  {/* Connected Home Workspaces */}
                  <div className="pt-4 border-t border-slate-200/60 dark:border-white/10 space-y-2.5">
                    <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Synced Home Apps
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: 'Smart Calendar', icon: CalendarDays },
                        { label: 'Notes Studio', icon: FileText },
                        { label: 'Document Store', icon: FolderArchive },
                        { label: 'Event Management', icon: Briefcase },
                      ].map((app) => {
                        const Icon = app.icon;
                        return (
                          <div
                            key={app.label}
                            className="px-3 py-2.5 rounded-xl glass-inset flex items-center gap-2.5"
                          >
                            <Icon className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                            <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                              {app.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Signed-out Home Login View */}
                  <div className="space-y-4">
                    <div className="p-3.5 rounded-2xl glass-inset flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          Sign in to WeSphere Home
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                          Sync your calendar, notes, documents, and team workspaces across devices.
                        </p>
                      </div>
                      <ShieldCheck className="w-5 h-5 text-slate-400 dark:text-slate-500 shrink-0" />
                    </div>

                    {/* Google Sign-In */}
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={isSubmitting}
                      className="w-full py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-white hover:bg-black dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-bold flex items-center justify-center gap-2.5 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="currentColor"
                          d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 15.64 5 12c0-3.64 3.36-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                        />
                      </svg>
                      <span>Continue with Google</span>
                    </button>

                    {/* Divider */}
                    <div className="relative flex items-center justify-center">
                      <div className="border-t border-slate-200/70 dark:border-white/10 w-full" />
                      <span className="px-3 text-[10px] font-mono uppercase tracking-widest text-slate-400 shrink-0">
                        Or with email
                      </span>
                      <div className="border-t border-slate-200/70 dark:border-white/10 w-full" />
                    </div>

                    {/* Sign In / Create Account Toggle */}
                    <div className="grid grid-cols-2 p-1 glass-inset rounded-xl">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('signin');
                          setAuthError(null);
                        }}
                        className={`py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                          authMode === 'signin'
                            ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('signup');
                          setAuthError(null);
                        }}
                        className={`py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                          authMode === 'signup'
                            ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Create Account
                      </button>
                    </div>

                    {authError && (
                      <div className="p-3 rounded-xl glass-inset text-xs font-medium text-rose-700 dark:text-rose-300">
                        {authError}
                      </div>
                    )}

                    <form onSubmit={handleHomeDirectAuth} className="space-y-3">
                      {authMode === 'signup' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                              Full Name
                            </label>
                            <div className="relative">
                              <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                required
                                value={loginName}
                                onChange={(e) => setLoginName(e.target.value)}
                                placeholder="e.g., Kenji Sato"
                                className="w-full pl-8 pr-3 py-2 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                              Username
                            </label>
                            <div className="relative">
                              <AtSign className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                value={loginHandle}
                                onChange={(e) => setLoginHandle(e.target.value)}
                                placeholder="kenji_sato"
                                className="w-full pl-8 pr-3 py-2 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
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
                            className="w-full pl-8 pr-3 py-2 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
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
                            className="w-full pl-8 pr-3 py-2 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full py-2.5 px-4 rounded-xl glass-inset hover:bg-white/80 dark:hover:bg-white/15 text-slate-900 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                      >
                        <span>
                          {isSubmitting
                            ? 'Signing in...'
                            : authMode === 'signin'
                            ? 'Sign In to WeSphere'
                            : 'Create WeSphere Account'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'display' && (
            <div className="space-y-5">
              {/* Optical Atmosphere Selector (3 Light Kanso + Obsidian Dark Glass) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Optical Atmosphere
                  </label>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {glassAtmosphere === 'obsidian' ? 'Dark Glass' : 'Light Kanso'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        id: 'mist' as GlassAtmosphere,
                        name: 'Morning Mist',
                        caption: 'Cool sky light',
                        preview: 'linear-gradient(135deg, #dbeafe 0%, #ede9fe 55%, #ccfbf1 100%)',
                        dark: false,
                      },
                      {
                        id: 'sage' as GlassAtmosphere,
                        name: 'Kyoto Sage',
                        caption: 'Calm botanical',
                        preview: 'linear-gradient(135deg, #d1fae5 0%, #e2e8f0 55%, #e0f2fe 100%)',
                        dark: false,
                      },
                      {
                        id: 'sand' as GlassAtmosphere,
                        name: 'Warm Sand',
                        caption: 'Sunlit washi',
                        preview: 'linear-gradient(135deg, #fef3c7 0%, #f5f5f4 55%, #fed7aa 100%)',
                        dark: false,
                      },
                      {
                        id: 'obsidian' as GlassAtmosphere,
                        name: 'Obsidian Glass',
                        caption: 'Midnight dark',
                        preview: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 55%, #042f2e 100%)',
                        dark: true,
                      },
                    ]
                  ).map((t) => {
                    const active = glassAtmosphere === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setGlassAtmosphere(t.id)}
                        className={`p-3 rounded-2xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                          active
                            ? 'border-slate-900 dark:border-white bg-white/80 dark:bg-white/15 shadow-xs'
                            : 'glass-inset hover:bg-white/75 dark:hover:bg-white/10'
                        }`}
                      >
                        <span
                          className="w-8 h-8 rounded-xl border border-black/10 dark:border-white/20 shrink-0 flex items-center justify-center shadow-inner"
                          style={{ backgroundImage: t.preview }}
                        >
                          {active ? (
                            <Check
                              className={`w-3.5 h-3.5 stroke-[3] ${
                                t.dark ? 'text-white' : 'text-slate-900'
                              }`}
                            />
                          ) : t.dark ? (
                            <Moon className="w-3.5 h-3.5 text-slate-300" />
                          ) : (
                            <Sun className="w-3.5 h-3.5 text-slate-700/75" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {t.name}
                          </span>
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {t.caption}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Glass Clarity Control */}
              <div className="space-y-2.5 pt-4 border-t border-slate-200/60 dark:border-white/10">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                    <span>Glass Clarity</span>
                  </label>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {glassClarity === 'clear'
                      ? 'High refraction'
                      : glassClarity === 'high-contrast'
                      ? 'Maximum legibility'
                      : 'Optical balance'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl glass-inset">
                  {(
                    [
                      { id: 'clear' as GlassClarity, label: 'Clear Liquid' },
                      { id: 'balanced' as GlassClarity, label: 'Balanced' },
                      { id: 'high-contrast' as GlassClarity, label: 'High Contrast' },
                    ]
                  ).map((opt) => {
                    const active = glassClarity === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGlassClarity(opt.id)}
                        className={`py-2 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Adjusts floating chrome refraction, frosted content opacity, and edge bevel contrast across your Home workspace.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'store' && (
            <div className="space-y-4">
              {/* Search + Compact Custom Button */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={storeSearch}
                    onChange={(e) => setStoreSearch(e.target.value)}
                    placeholder="Search apps..."
                    className="w-full pl-8 pr-7 py-2 text-xs glass-inset rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-slate-900 dark:text-slate-100 placeholder-slate-400"
                  />
                  {storeSearch && (
                    <button
                      type="button"
                      onClick={() => setStoreSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowCustomAppForm((v) => !v)}
                  className="px-3 py-2 rounded-xl glass-inset hover:bg-white/80 dark:hover:bg-white/12 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Custom</span>
                </button>
              </div>

              {/* Tier Filter Control */}
              <div className="inline-flex items-center gap-1 p-1 rounded-lg glass-inset">
                {(
                  [
                    { id: 'all', label: 'All Apps' },
                    { id: 'normal', label: 'Normal Apps' },
                    { id: 'business', label: 'Business Apps' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStoreTierFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      storeTierFilter === tab.id
                        ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Collapsible Create Custom Mini-App Form */}
              {showCustomAppForm && (
                <form
                  onSubmit={handleCreateCustomApp}
                  className="p-3.5 rounded-xl glass-inset space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newStoreAppName}
                      onChange={(e) => setNewStoreAppName(e.target.value)}
                      placeholder="App name..."
                      className="px-3 py-1.5 text-xs rounded-lg glass-inset text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                      autoFocus
                    />
                    <input
                      type="text"
                      value={newStoreAppSubtitle}
                      onChange={(e) => setNewStoreAppSubtitle(e.target.value)}
                      placeholder="Short note (optional)"
                      className="px-3 py-1.5 text-xs rounded-lg glass-inset text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1 p-0.5 rounded-lg glass-inset">
                      <button
                        type="button"
                        onClick={() => setNewStoreAppTier('normal')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                          newStoreAppTier === 'normal'
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Normal App
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewStoreAppTier('business')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                          newStoreAppTier === 'business'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Business App
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCustomAppForm(false)}
                        className="px-2.5 py-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={!newStoreAppName.trim()}
                        className="px-3 py-1 rounded-lg bg-slate-900 dark:bg-white hover:bg-black dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Create &amp; Add
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Grouped Store Sections: Business Apps & Normal Apps */}
              {businessStoreItems.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-blue-700 dark:text-sky-400">Business Apps</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Pro Suite · Free early access
                    </span>
                  </div>
                  <div className="divide-y divide-slate-200/60 dark:divide-white/10">
                    {businessStoreItems.map(renderStoreRow)}
                  </div>
                </div>
              )}

              {normalStoreItems.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-200/60 dark:border-white/10 first:pt-0 first:border-t-0">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">Normal Apps</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Free for everyday use
                    </span>
                  </div>
                  <div className="divide-y divide-slate-200/60 dark:divide-white/10">
                    {normalStoreItems.map(renderStoreRow)}
                  </div>
                </div>
              )}

              {filteredStoreItems.length === 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
                  No apps matched "{storeSearch}".
                </p>
              )}

              <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-200/60 dark:border-white/10">
                Calendar and Notes stay in Normal Apps on your Home screen by default.
              </p>
            </div>
          )}
        </div>

        {/* Minimal Footer */}
        <div className="px-5 py-3 border-t border-slate-200/60 dark:border-white/10 flex justify-end shrink-0">
          <button
            type="button"
            onClick={() => setIsSettingsModalOpen(false)}
            className="px-4 py-1.5 rounded-xl bg-slate-900 dark:bg-white hover:bg-black dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-semibold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
