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
  Trash2,
  Users,
  RefreshCw,
  ArrowRight,
  MailCheck,
  Ban,
} from 'lucide-react';
import {
  useApp,
  type GlassAtmosphere,
  type GlassClarity,
} from '../context/AppContext';
import type { ManagedEventItem } from './EventManagementAppView';
import type {
  EventInviteRecord,
  JoinedEventRef,
  useEventTeamAccess,
} from '../hooks/useEventTeamAccess';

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
  onRemoveJoinedMember?: (eventId: string, memberUid: string, memberName: string) => Promise<void>;
  onSwitchToAdmin?: () => void;
  onReturnToOwnWorkspace?: () => void;
}

interface HomeSettingsModalProps {
  inviteControls?: SettingsInviteControls;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function getInviteStatusMeta(inv: EventInviteRecord): {
  label: string;
  className: string;
} {
  if (inv.status === 'accepted' || inv.claimedByUid) {
    return {
      label: 'Accepted',
      className:
        'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
    };
  }
  if (inv.status === 'declined') {
    return {
      label: 'Declined',
      className:
        'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
    };
  }
  if (inv.active) {
    return {
      label: 'Pending',
      className:
        'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
    };
  }
  return {
    label: 'Cancelled',
    className:
      'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300',
  };
}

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
  const [authError, setAuthError] = useState<string | null>(null);

  const [profileName, setProfileName] = useState(userProfile.name);
  const [profileHandle, setProfileHandle] = useState(userProfile.handle);
  const [profileSaved, setProfileSaved] = useState(false);

  // Direct Gmail Invite state (no codes or links)
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [isCreatingInvite, setIsCreatingInvite] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccessMsg, setInviteSuccessMsg] = useState<string | null>(null);

  // Pending Invite Accept / Deny actions
  const [busyInviteCode, setBusyInviteCode] = useState<string | null>(null);
  const [pendingActionError, setPendingActionError] = useState<string | null>(null);

  // WhatsApp-style Exit Group inline confirmation
  const [confirmExitGroupId, setConfirmExitGroupId] = useState<string | null>(null);
  const [exitingGroupId, setExitingGroupId] = useState<string | null>(null);

  // Quick Add Worker (name only)
  const [workerNameInput, setWorkerNameInput] = useState('');
  const [workerAddedMsg, setWorkerAddedMsg] = useState<string | null>(null);

  useEffect(() => {
    setProfileName(userProfile.name);
    setProfileHandle(userProfile.handle);
  }, [userProfile.name, userProfile.handle, isSettingsModalOpen]);

  useEffect(() => {
    if (!isSettingsModalOpen) {
      setConfirmExitGroupId(null);
      setPendingActionError(null);
      setInviteError(null);
      setInviteSuccessMsg(null);
    }
  }, [isSettingsModalOpen]);

  if (!isSettingsModalOpen) return null;

  const activeTab =
    settingsActiveTab === 'display'
      ? 'display'
      : settingsActiveTab === 'invites'
      ? 'invites'
      : 'account';

  const pendingInvites = inviteControls?.teamAccess.pendingEmailInvites || [];
  const joinedGroups = inviteControls?.teamAccess.joinedEvents || [];
  const activeJoinedRef = inviteControls?.teamAccess.activeJoinedRef || null;

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setIsSubmitting(true);
    try {
      const res = await signInWithGoogle();
      if (!res.success) {
        setAuthError(res.error || 'Google sign-in failed. Please try again.');
      }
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

  const handleSendGmailInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteControls?.activeEvent || !inviteControls.teamAccess) return;
    if (!isValidInviteEmail) {
      setInviteError('Enter a valid Gmail address (e.g. name@gmail.com).');
      return;
    }

    setInviteError(null);
    setInviteSuccessMsg(null);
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

    if (res.success) {
      setInviteSuccessMsg(
        `Invite sent to ${cleanInviteEmail}. It will appear in their Settings to Accept or Deny.`
      );
      setInviteEmail('');
      setInviteName('');
    } else {
      setInviteError(res.error || 'Could not send Gmail invite.');
    }
  };

  const handleReinviteDeclined = async (inv: EventInviteRecord) => {
    if (!inviteControls?.activeEvent || !inviteControls.teamAccess) return;
    setInviteError(null);
    setInviteSuccessMsg(null);
    setBusyInviteCode(inv.code);
    const res = await inviteControls.teamAccess.createInvite({
      event: inviteControls.activeEvent,
      role: 'manager',
      memberName: inv.memberName,
      invitedEmail: inv.invitedEmail,
    });
    setBusyInviteCode(null);
    if (res.success) {
      setInviteSuccessMsg(`Re-invited ${inv.invitedEmail}.`);
    } else {
      setInviteError(res.error || 'Could not re-invite user.');
    }
  };

  const handleAcceptPendingInvite = async (inv: EventInviteRecord) => {
    if (!inviteControls?.teamAccess) return;
    setPendingActionError(null);
    setBusyInviteCode(inv.code);
    const res = await inviteControls.teamAccess.acceptInvite(inv);
    setBusyInviteCode(null);
    if (res.success) {
      setIsSettingsModalOpen(false);
    } else {
      setPendingActionError(res.error || 'Could not accept invite.');
    }
  };

  const handleDenyPendingInvite = async (inv: EventInviteRecord) => {
    if (!inviteControls?.teamAccess) return;
    setPendingActionError(null);
    setBusyInviteCode(inv.code);
    const res = await inviteControls.teamAccess.declineInvite(inv);
    setBusyInviteCode(null);
    if (!res.success) {
      setPendingActionError(res.error || 'Could not deny invite.');
    }
  };

  const handleExitGroup = async (group: JoinedEventRef) => {
    if (!inviteControls?.teamAccess) return;
    const wasActive = activeJoinedRef?.id === group.id;
    setExitingGroupId(group.id);
    await inviteControls.teamAccess.leaveJoinedEvent(group);
    setExitingGroupId(null);
    setConfirmExitGroupId(null);
    if (wasActive && inviteControls.onReturnToOwnWorkspace) {
      inviteControls.onReturnToOwnWorkspace();
    }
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

  const activeEventId = inviteControls?.activeEvent?.id || '';
  const activeEventInvites = (inviteControls?.teamAccess.ownedInvites || []).filter(
    (inv) => !activeEventId || inv.eventId === activeEventId
  );
  const joinedMembers = (inviteControls?.teamAccess.workspaceMembers || []).filter(
    (mem) => !activeEventId || mem.eventId === activeEventId
  );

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
                Account, groups, Gmail invites &amp; display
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

        {/* 3-Tab Switcher (Account, Groups & Invites, Display & Theme) */}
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
            <span>Groups &amp; Invites</span>
            {pendingInvites.length > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                {pendingInvites.length}
              </span>
            )}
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
                  <div className="p-4 rounded-2xl glass-inset space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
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
                                ? 'Google account synced'
                                : 'Account signed in'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Log Out</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      <strong>Log Out</strong> signs out of your Google account. To leave only a specific event group, open{' '}
                      <button
                        type="button"
                        onClick={() => setSettingsActiveTab('invites')}
                        className="font-semibold text-emerald-700 dark:text-emerald-400 underline cursor-pointer"
                      >
                        Groups &amp; Invites → Exit Group
                      </button>
                      .
                    </p>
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
                        Sign in with Google to receive Gmail invites and sync your event groups.
                      </p>
                    </div>
                    <ShieldCheck className="w-5 h-5 text-slate-400 dark:text-slate-500 shrink-0" />
                  </div>

                  {authError && (
                    <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                      {authError}
                    </p>
                  )}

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
              {/* 1. Incoming Gmail Invites — Accept or Deny */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <MailCheck className="w-3.5 h-3.5 text-[#1daa61]" />
                    <span>Pending Invites</span>
                  </h4>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {pendingInvites.length}
                  </span>
                </div>

                {pendingActionError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-[11px] text-rose-700 dark:text-rose-300">
                    {pendingActionError}
                  </div>
                )}

                {pendingInvites.length === 0 ? (
                  <div className="p-3 rounded-2xl glass-inset text-[11px] text-slate-500 dark:text-slate-400">
                    No pending invites for <strong>{authEmail || 'your Gmail'}</strong>. When someone invites your Gmail ID, it appears here automatically.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {pendingInvites.map((inv) => {
                      const isBusy = busyInviteCode === inv.code;
                      return (
                        <div
                          key={inv.code}
                          className="p-3.5 rounded-2xl bg-emerald-50/85 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                {inv.eventTitle}
                              </div>
                              <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                                Role: <strong className="capitalize">{inv.role}</strong> · Invited as {inv.memberName}
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white shrink-0">
                              New
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleAcceptPendingInvite(inv)}
                              className="flex-1 py-2 px-3 rounded-xl bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{isBusy ? 'Joining...' : 'Accept'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDenyPendingInvite(inv)}
                              className="flex-1 py-2 px-3 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-white dark:bg-white/5 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Deny</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 2. Event Groups Switcher & WhatsApp-style Exit Group */}
              <div className="pt-4 border-t border-slate-200/60 dark:border-white/10 space-y-2.5">
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Your Event Groups</span>
                </h4>

                {/* Own Admin Workspace */}
                <div className="p-3 rounded-2xl glass-inset flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      My Workspace
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Admin · Your own events
                    </div>
                  </div>
                  {!activeJoinedRef ? (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[10px] font-bold shrink-0">
                      Active
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        inviteControls?.onReturnToOwnWorkspace?.();
                        setIsSettingsModalOpen(false);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <span>Open</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Joined Shared Groups */}
                {joinedGroups.length === 0 ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1">
                    You have not joined any shared event groups yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {joinedGroups.map((group) => {
                      const isActiveGroup = activeJoinedRef?.id === group.id;
                      const isConfirming = confirmExitGroupId === group.id;
                      const isExiting = exitingGroupId === group.id;
                      return (
                        <div
                          key={group.id}
                          className="p-3 rounded-2xl glass-inset space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                {group.eventTitle}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                                {group.role} · {group.memberName}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isActiveGroup ? (
                                <span className="px-2 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                                  Active
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    inviteControls?.teamAccess.setActiveJoinedRef(group);
                                    setIsSettingsModalOpen(false);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Open
                                </button>
                              )}
                              {!isConfirming && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmExitGroupId(group.id)}
                                  className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                                >
                                  <LogOut className="w-3 h-3" />
                                  <span>Exit Group</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {isConfirming && (
                            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span className="text-rose-800 dark:text-rose-200">
                                Exit this group? Your Google login stays active.
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setConfirmExitGroupId(null)}
                                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={isExiting}
                                  onClick={() => void handleExitGroup(group)}
                                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-50 cursor-pointer"
                                >
                                  {isExiting ? 'Exiting...' : 'Confirm Exit'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Admin-Only: Send Direct Gmail Invites & Manage Members */}
              {inviteControls?.canManageAdmin &&
                !inviteControls.teamAccess.isJoinedSharedSession &&
                inviteControls.activeEvent && (
                  <div className="pt-4 border-t border-slate-200/60 dark:border-white/10 space-y-4">
                    <div className="space-y-3">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-[#1daa61]" />
                          <span>Invite by Gmail</span>
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                          Enter a Gmail ID to invite them to <strong>{inviteControls.activeEvent.title}</strong> as Manager. It shows directly inside their Settings to <strong>Accept</strong> or <strong>Deny</strong>.
                        </p>
                      </div>

                      {inviteControls.teamAccess.accessError && (
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 flex items-start justify-between gap-2 text-[11px] text-rose-700 dark:text-rose-300">
                          <span>{inviteControls.teamAccess.accessError}</span>
                          <button
                            type="button"
                            onClick={() => inviteControls.teamAccess.clearAccessError()}
                            className="p-0.5 text-rose-500 hover:text-rose-700 cursor-pointer shrink-0"
                            aria-label="Dismiss error"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <form onSubmit={handleSendGmailInvite} className="space-y-2.5">
                        <div className="relative">
                          <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            value={inviteEmail}
                            onChange={(e) => {
                              setInviteEmail(e.target.value);
                              setInviteError(null);
                              setInviteSuccessMsg(null);
                            }}
                            placeholder="Enter Gmail ID (e.g. name@gmail.com)"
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
                        {inviteSuccessMsg && (
                          <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                            {inviteSuccessMsg}
                          </p>
                        )}

                        <button
                          type="submit"
                          disabled={isCreatingInvite || !isValidInviteEmail}
                          className="w-full py-2.5 px-4 rounded-xl bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-45 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>
                            {isCreatingInvite
                              ? 'Sending invite...'
                              : isValidInviteEmail
                              ? `Send Invite to ${cleanInviteEmail}`
                              : 'Send Gmail Invite'}
                          </span>
                        </button>
                      </form>
                    </div>

                    {/* Joined Members */}
                    {joinedMembers.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Joined Members ({joinedMembers.length})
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
                                {mem.email || 'Google account'} · Manager
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (!inviteControls.activeEvent) return;
                                if (inviteControls.onRemoveJoinedMember) {
                                  void inviteControls.onRemoveJoinedMember(
                                    inviteControls.activeEvent.id,
                                    mem.uid,
                                    mem.name
                                  );
                                } else {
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

                    {/* Sent Invites with Live Pending / Accepted / Declined Status */}
                    {activeEventInvites.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Sent Invites ({activeEventInvites.length})
                        </div>
                        {activeEventInvites.map((inv) => {
                          const meta = getInviteStatusMeta(inv);
                          const isDeclined = inv.status === 'declined';
                          return (
                            <div
                              key={inv.code}
                              className="p-2.5 rounded-xl glass-inset flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {inv.invitedEmail || inv.memberName}
                                </div>
                                <div className="mt-0.5 flex items-center gap-1.5">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${meta.className}`}
                                  >
                                    {meta.label}
                                  </span>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 capitalize truncate">
                                    {inv.memberName}
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {isDeclined && (
                                  <button
                                    type="button"
                                    disabled={busyInviteCode === inv.code}
                                    onClick={() => void handleReinviteDeclined(inv)}
                                    title="Re-invite user"
                                    className="px-2 py-1 rounded-lg text-[10px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                  >
                                    <RefreshCw className="w-3 h-3" />
                                    <span>Re-invite</span>
                                  </button>
                                )}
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

                    {/* Quick Add Worker (Name only — no account required) */}
                    <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 space-y-2.5">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Add Worker (Name only)</span>
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Workers do not need a Google account. Track their names directly under Teams.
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
                  </div>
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
