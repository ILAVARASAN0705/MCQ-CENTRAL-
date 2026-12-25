import React, { useEffect, useState } from 'react';
import {
  X,
  Check,
  Palette,
  CalendarDays,
  Moon,
  Sun,
  Sparkles,
  User,
  AtSign,
  LogOut,
  ShieldCheck,
  Cloud,
  UserPlus,
  Mail,
  Link2,
  Copy,
  Share2,
  Trash2,
  Power,
  Users,
} from 'lucide-react';
import {
  useApp,
  type GlassAtmosphere,
  type GlassClarity,
} from '../context/AppContext';
import type { ManagedEventItem } from './EventManagementAppView';
import type { EventInviteRecord, useEventTeamAccess } from '../hooks/useEventTeamAccess';

const AVATAR_TONES = [
  { id: 'bg-slate-800', label: 'Sumi Ink' },
  { id: 'bg-blue-600', label: 'Indigo' },
  { id: 'bg-emerald-600', label: 'Kyoto Moss' },
  { id: 'bg-teal-600', label: 'Deep Teal' },
  { id: 'bg-amber-600', label: 'Warm Ochre' },
  { id: 'bg-rose-600', label: 'Vermilion' },
];

export interface SettingsInviteControls {
  activeEvent: ManagedEventItem | undefined;
  canManageAdmin: boolean;
  isCloudAccount: boolean;
  onOpenAuthModal: () => void;
  teamAccess: ReturnType<typeof useEventTeamAccess>;
  onAddWorkerByName: (name: string) => void;
  onOpenTeamsChannel: () => void;
}

interface HomeSettingsModalProps {
  inviteControls?: SettingsInviteControls;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const HomeSettingsModal: React.FC<HomeSettingsModalProps> = ({
  inviteControls,
}) => {
  const {
    isSettingsModalOpen,
    setIsSettingsModalOpen,
    settingsActiveTab,
    setSettingsActiveTab,
    glassAtmosphere,
    setGlassAtmosphere,
    glassClarity,
    setGlassClarity,
    currentUser,
    userProfile,
    updateUserProfile,
    firebaseUser,
    isAuthenticatedUser,
    authEmail,
    signInWithGoogle,
    signOutUser,
  } = useApp();

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [profileName, setProfileName] = useState(userProfile.name);
  const [profileHandle, setProfileHandle] = useState(userProfile.handle);
  const [profileSaved, setProfileSaved] = useState(false);

  // Team Invites (Gmail-locked link) & Name-only Worker state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [isCreatingInvite, setIsCreatingInvite] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [generatedInvite, setGeneratedInvite] = useState<{
    invite: EventInviteRecord;
    shareUrl: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [workerNameInput, setWorkerNameInput] = useState('');
  const [workerAddedMsg, setWorkerAddedMsg] = useState<string | null>(null);

  useEffect(() => {
    setProfileName(userProfile.name);
    setProfileHandle(userProfile.handle);
  }, [userProfile.name, userProfile.handle, isSettingsModalOpen]);

  if (!isSettingsModalOpen) return null;

  const activeTab =
    settingsActiveTab === 'display'
      ? 'display'
      : settingsActiveTab === 'invites'
      ? 'invites'
      : 'account';

  const handleGoogleSignIn = async () => {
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
    const trimmedHandle = profileHandle
      .trim()
      .replace(/^@/, '')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_');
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
  };

  const cleanInviteEmail = inviteEmail.trim().toLowerCase();
  const isValidInviteEmail = EMAIL_PATTERN.test(cleanInviteEmail);

  const handleCreateGmailInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteControls?.activeEvent || !inviteControls.teamAccess) return;
    if (!isValidInviteEmail) {
      setInviteError('Enter a valid Gmail address (e.g. name@gmail.com).');
      return;
    }

    setInviteError(null);
    setIsCreatingInvite(true);
    const derivedName =
      inviteName.trim() ||
      cleanInviteEmail.split('@')[0].replace(/[._-]+/g, ' ').slice(0, 60) ||
      'Team Member';

    const res = await inviteControls.teamAccess.createInvite({
      event: inviteControls.activeEvent,
      role: 'manager',
      memberName: derivedName,
      invitedEmail: cleanInviteEmail,
    });
    setIsCreatingInvite(false);

    if (res.success && res.invite && res.shareUrl) {
      setGeneratedInvite({ invite: res.invite, shareUrl: res.shareUrl });
      setInviteEmail('');
      setInviteName('');
    } else {
      setInviteError(res.error || 'Could not generate invite link.');
    }
  };

  const handleCopyText = async (text: string, codeKey: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedCode(codeKey);
    window.setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleShareWhatsApp = (shareUrl: string, email: string) => {
    const eventTitle = inviteControls?.activeEvent?.title || 'Event Workspace';
    const message = `You are invited to join "${eventTitle}" on Event Management.\n\nSign in with your Google account (${email}) and open this link:\n${shareUrl}`;
    const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleQuickAddWorker = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = workerNameInput.trim();
    if (!trimmed || !inviteControls) return;
    inviteControls.onAddWorkerByName(trimmed);
    setWorkerNameInput('');
    setWorkerAddedMsg(`Added "${trimmed}" to Workers in Teams.`);
    window.setTimeout(() => setWorkerAddedMsg(null), 2500);
  };

  const hasProfileChanges =
    profileName.trim() !== userProfile.name ||
    profileHandle.trim().replace(/^@/, '') !== userProfile.handle;

  const activeEventInvites = (inviteControls?.teamAccess.ownedInvites || []).filter(
    (inv) => !inviteControls?.activeEvent || inv.eventId === inviteControls.activeEvent.id
  );
  const joinedMembers = inviteControls?.teamAccess.workspaceMembers || [];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-4"
      onClick={() => setIsSettingsModalOpen(false)}
    >
      <div
        className="glass-modal rounded-3xl w-full max-w-lg overflow-hidden flex flex-col max-h-[88vh] text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-200/60 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center shadow-xs shrink-0">
              <CalendarDays className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-tight">
                Settings
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Account, team invites &amp; display
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsSettingsModalOpen(false)}
            aria-label="Close settings"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 3-Tab Switcher (Account, Team Invites, Display & Theme) */}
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
            <span>Account</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsActiveTab('invites')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 -mb-px cursor-pointer whitespace-nowrap ${
              activeTab === 'invites'
                ? 'border-slate-900 dark:border-white text-slate-900 dark:text-white'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Team Invites</span>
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
            <span>Display &amp; Theme</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1">
          {activeTab === 'account' && (
            <div className="space-y-4">
              {isAuthenticatedUser ? (
                <>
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
                              ? 'Cloud Sync active'
                              : 'Account signed in'}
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
                </>
              ) : (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl glass-inset flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        Sign in to Event Management
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        Keep every event workspace, budget, schedule, and team invite isolated and synced securely in the cloud.
                      </p>
                    </div>
                    <ShieldCheck className="w-5 h-5 text-slate-400 dark:text-slate-500 shrink-0" />
                  </div>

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
                    <span>{isSubmitting ? 'Signing in...' : 'Continue with Google'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'invites' && (
            <div className="space-y-5">
              {!inviteControls?.canManageAdmin ? (
                <div className="p-4 rounded-2xl glass-inset text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Only the Event Admin can send invites or add workers. Switch back to Admin role to manage team access.
                </div>
              ) : !inviteControls.activeEvent ? (
                <div className="p-4 rounded-2xl glass-inset text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Create an event workspace first before inviting team members or adding workers.
                </div>
              ) : (
                <>
                  {/* 1. Gmail Invite Link Creator */}
                  <div className="space-y-3">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#1daa61]" />
                        <span>Invite by Gmail</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        Type a Gmail address to generate a locked invite link. After they sign in with that Google account and join, they are added automatically to <strong>Teams</strong> so you can set their role.
                      </p>
                    </div>

                    {!inviteControls.isCloudAccount ? (
                      <button
                        type="button"
                        onClick={() => {
                          setIsSettingsModalOpen(false);
                          inviteControls.onOpenAuthModal();
                        }}
                        className="w-full py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Cloud className="w-3.5 h-3.5" />
                        <span>Sign in with Google to create invite links</span>
                      </button>
                    ) : (
                      <form onSubmit={handleCreateGmailInvite} className="space-y-2.5">
                        <div className="relative">
                          <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            value={inviteEmail}
                            onChange={(e) => {
                              setInviteEmail(e.target.value);
                              setInviteError(null);
                            }}
                            placeholder="Enter Gmail address (e.g. name@gmail.com)"
                            className="w-full pl-8 pr-3 py-2.5 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1daa61]/40"
                          />
                        </div>

                        {inviteEmail.trim().length > 0 && (
                          <input
                            type="text"
                            maxLength={80}
                            value={inviteName}
                            onChange={(e) => setInviteName(e.target.value)}
                            placeholder="Optional display name (shows in Teams)"
                            className="w-full px-3 py-2 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1daa61]/40"
                          />
                        )}

                        {inviteError && (
                          <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                            {inviteError}
                          </p>
                        )}

                        {/* Show the invite link creation action prominently once a valid email is typed */}
                        {isValidInviteEmail && (
                          <button
                            type="submit"
                            disabled={isCreatingInvite}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            <span>
                              {isCreatingInvite
                                ? 'Generating invite link...'
                                : `Invite ${cleanInviteEmail} as Link`}
                            </span>
                          </button>
                        )}
                      </form>
                    )}

                    {/* Freshly Generated Shareable Invite Link */}
                    {generatedInvite && (
                      <div className="p-3.5 rounded-2xl bg-emerald-50/90 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 space-y-2.5">
                        <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                          Invite link ready for {generatedInvite.invite.invitedEmail}
                        </div>
                        <div className="p-2 rounded-lg bg-white/90 dark:bg-slate-900/60 border border-emerald-200/80 dark:border-white/10 text-[11px] font-mono text-slate-700 dark:text-slate-200 break-all select-all">
                          {generatedInvite.shareUrl}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyText(
                                generatedInvite.shareUrl,
                                `gen-${generatedInvite.invite.code}`
                              )
                            }
                            className="flex-1 py-1.5 px-3 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            {copiedCode === `gen-${generatedInvite.invite.code}` ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy Link</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleShareWhatsApp(
                                generatedInvite.shareUrl,
                                generatedInvite.invite.invitedEmail
                              )
                            }
                            className="py-1.5 px-3 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 2. Quick Add Worker (Name only — no account required) */}
                  <div className="pt-4 border-t border-slate-200/60 dark:border-white/10 space-y-2.5">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Add Worker (Name only)</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Workers do not need a Google account or invite link. Add just their name to track them under Teams.
                      </p>
                    </div>
                    <form onSubmit={handleQuickAddWorker} className="flex gap-2">
                      <input
                        type="text"
                        maxLength={80}
                        value={workerNameInput}
                        onChange={(e) => setWorkerNameInput(e.target.value)}
                        placeholder="Worker name (e.g. Karthik)"
                        className="flex-1 px-3 py-2 text-xs glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                      />
                      <button
                        type="submit"
                        disabled={!workerNameInput.trim()}
                        className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white hover:bg-black dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0"
                      >
                        Add Worker
                      </button>
                    </form>
                    {workerAddedMsg && (
                      <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        <span>{workerAddedMsg}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setIsSettingsModalOpen(false);
                            inviteControls.onOpenTeamsChannel();
                          }}
                          className="font-bold underline cursor-pointer"
                        >
                          Open Teams
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 3. Sent Invite Links & Joined Members */}
                  {(activeEventInvites.length > 0 || joinedMembers.length > 0) && (
                    <div className="pt-4 border-t border-slate-200/60 dark:border-white/10 space-y-3">
                      {joinedMembers.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Joined Accounts ({joinedMembers.length})
                          </div>
                          {joinedMembers.map((mem) => (
                            <div
                              key={mem.uid}
                              className="p-2.5 rounded-xl glass-inset flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                  {mem.name}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {mem.email || 'Verified account'} · Added to Teams
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  if (inviteControls.activeEvent) {
                                    void inviteControls.teamAccess.revokeMember(
                                      inviteControls.activeEvent.id,
                                      mem.uid
                                    );
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer shrink-0"
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {activeEventInvites.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Sent Invites ({activeEventInvites.length})
                          </div>
                          {activeEventInvites.map((inv) => {
                            const linkUrl = `${window.location.origin}/?join=${encodeURIComponent(
                              inv.code
                            )}`;
                            return (
                              <div
                                key={inv.code}
                                className="p-2.5 rounded-xl glass-inset flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {inv.invitedEmail || inv.memberName}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {inv.claimedByUid
                                      ? 'Joined'
                                      : inv.active
                                      ? 'Pending link'
                                      : 'Revoked'}
                                    {' · '}
                                    <span className="font-mono">{inv.code}</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    title="Copy invite link"
                                    onClick={() => void handleCopyText(linkUrl, inv.code)}
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer"
                                  >
                                    {copiedCode === inv.code ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    title={inv.active ? 'Disable link' : 'Reactivate link'}
                                    onClick={() =>
                                      void inviteControls.teamAccess.toggleInviteActive(inv)
                                    }
                                    className={`p-1.5 rounded-lg hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer ${
                                      inv.active ? 'text-emerald-600' : 'text-slate-400'
                                    }`}
                                  >
                                    <Power className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Delete invite"
                                    onClick={() =>
                                      void inviteControls.teamAccess.deleteInvite(inv)
                                    }
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {activeTab === 'display' && (
            <div className="space-y-5">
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
                  Adjusts floating chrome refraction, frosted content opacity, and edge bevel contrast across your Event Management workspace.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
