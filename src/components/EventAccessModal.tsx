import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Copy,
  Check,
  Link2,
  KeyRound,
  UserPlus,
  Users,
  Shield,
  ShieldAlert,
  Lock,
  LockOpen,
  LogIn,
  LogOut,
  Trash2,
  PauseCircle,
  PlayCircle,
  MailCheck,
  Smartphone,
  Share2,
  ChevronDown,
  ChevronUp,
  Send,
} from 'lucide-react';
import type {
  EventAccessRole,
  EventInviteRecord,
  InvitedRole,
  useEventTeamAccess,
} from '../hooks/useEventTeamAccess';
import type {
  EventTeamMemberItem,
  ManagedEventItem,
} from './EventManagementAppView';

export type AccessModalTab = 'invite' | 'join' | 'device';

interface EventAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: AccessModalTab;
  activeEvent: ManagedEventItem | undefined;
  teamMembers: EventTeamMemberItem[];
  onOpenAuthModal: () => void;
  teamAccess: ReturnType<typeof useEventTeamAccess>;
}

const ROLE_DESCRIPTION: Record<EventAccessRole, string> = {
  admin:
    'Full access to Budget, Venues, Team Invites, Delete Locks, and all channels.',
  manager:
    'Manages Tasks, Projects, Garage, Schedule, and Guests. Budget and Locks stay protected.',
  employee:
    'Focused My Work view: personal tasks, checklist check-off, and garage status.',
};

const inferInvitedRole = (member: EventTeamMemberItem): InvitedRole => {
  const combined = `${member.category} ${member.role}`.toLowerCase();
  if (
    combined.includes('manager') ||
    combined.includes('director') ||
    combined.includes('lead') ||
    combined.includes('coordinator')
  ) {
    return 'manager';
  }
  return 'employee';
};

export const EventAccessModal: React.FC<EventAccessModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'invite',
  activeEvent,
  teamMembers,
  onOpenAuthModal,
  teamAccess,
}) => {
  const canShowInviteTab =
    !teamAccess.isJoinedSharedSession && teamAccess.effectiveRole === 'admin';
  const canShowDeviceTab = !teamAccess.isJoinedSharedSession;

  const [tab, setTab] = useState<AccessModalTab>(initialTab);

  // Instant invite UI state
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);

  // Optional custom invite (collapsible so main view stays Kanso & effortless)
  const [showCustomInvite, setShowCustomInvite] = useState(false);
  const [inviteRole, setInviteRole] = useState<InvitedRole>('employee');
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [showAllLinks, setShowAllLinks] = useState(false);

  // Join by code form state (simplified 1-field join)
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinSuccessMsg, setJoinSuccessMsg] = useState<string | null>(null);

  // Shared-Device PIN state
  const [pendingAdminUnlock, setPendingAdminUnlock] = useState(false);
  const [pinAttempt, setPinAttempt] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [newPinDraft, setNewPinDraft] = useState('');
  const [pinSavedNotice, setPinSavedNotice] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setInviteError(null);
    setFeedbackNotice(null);
    setJoinError(null);
    setJoinSuccessMsg(null);
    setPinError(null);
    setPendingAdminUnlock(false);
    setPinAttempt('');
    setShowCustomInvite(false);
    setShowAllLinks(false);

    if (teamAccess.urlJoinCode) {
      setJoinCodeInput(teamAccess.urlJoinCode);
      setTab('join');
      return;
    }

    if (initialTab === 'invite' && !canShowInviteTab) {
      setTab('join');
    } else if (initialTab === 'device' && !canShowDeviceTab) {
      setTab('join');
    } else {
      setTab(initialTab);
    }
  }, [
    isOpen,
    initialTab,
    canShowInviteTab,
    canShowDeviceTab,
    teamAccess.urlJoinCode,
  ]);

  const eventInvites = useMemo(
    () =>
      teamAccess.ownedInvites.filter(
        (inv) => !activeEvent || inv.eventId === activeEvent.id
      ),
    [teamAccess.ownedInvites, activeEvent]
  );

  // Find active reusable open link (no email lock) for Manager & Employee
  const activeManagerLink = useMemo(
    () =>
      eventInvites.find(
        (inv) => inv.active && inv.role === 'manager' && !inv.invitedEmail
      ) || null,
    [eventInvites]
  );

  const activeEmployeeLink = useMemo(
    () =>
      eventInvites.find(
        (inv) => inv.active && inv.role === 'employee' && !inv.invitedEmail
      ) || null,
    [eventInvites]
  );

  if (!isOpen) return null;

  const buildShareUrl = (code: string) =>
    `${window.location.origin}/?join=${encodeURIComponent(code)}`;

  const buildShareMessage = (inv: {
    code: string;
    role: InvitedRole;
    memberName?: string;
  }) => {
    const eventTitle = activeEvent?.title || 'our event';
    const roleLabel = inv.role === 'manager' ? 'Manager' : 'Employee';
    const url = buildShareUrl(inv.code);
    return `You're invited to join "${eventTitle}" as ${roleLabel}.\nOpen link: ${url}\nJoin code: ${inv.code}`;
  };

  const flashCopied = (key: string, notice?: string) => {
    setCopiedKey(key);
    if (notice) setFeedbackNotice(notice);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
    if (notice) {
      window.setTimeout(() => {
        setFeedbackNotice((prev) => (prev === notice ? null : prev));
      }, 2600);
    }
  };

  const copyText = async (text: string, key: string, notice?: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flashCopied(key, notice);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        flashCopied(key, notice);
      } catch {
        // ignore
      }
    }
  };

  const shareOrCopyInvite = async (
    inv: { code: string; role: InvitedRole; memberName?: string },
    key: string
  ) => {
    const shareUrl = buildShareUrl(inv.code);
    const shareText = buildShareMessage(inv);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Invite to ${activeEvent?.title || 'Event'}`,
          text: shareText,
          url: shareUrl,
        });
        flashCopied(key, 'Invite shared');
        return;
      } catch (err) {
        // If user cancelled native share, don't overwrite clipboard
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await copyText(
      shareText,
      key,
      `Invite message copied (${inv.code}) — paste into WhatsApp, SMS, or Telegram`
    );
  };

  // 1-Tap Instant Role Invite (creates if needed & immediately copies/shares)
  const handleQuickRoleAction = async (
    role: InvitedRole,
    mode: 'share' | 'link' | 'code'
  ) => {
    if (!activeEvent) return;
    setInviteError(null);
    const existing = role === 'manager' ? activeManagerLink : activeEmployeeLink;
    const actionKey = `quick-${role}-${mode}`;

    if (existing) {
      if (mode === 'share') {
        await shareOrCopyInvite(existing, actionKey);
      } else if (mode === 'link') {
        await copyText(
          buildShareUrl(existing.code),
          actionKey,
          `${role === 'manager' ? 'Manager' : 'Employee'} link copied`
        );
      } else {
        await copyText(
          existing.code,
          actionKey,
          `Code ${existing.code} copied`
        );
      }
      return;
    }

    // Create instantly with zero typing, then immediately copy/share
    setBusyKey(`create-${role}`);
    const res = await teamAccess.createInvite({
      event: activeEvent,
      role,
      memberName: role === 'manager' ? 'Any Manager' : 'Any Employee',
    });
    setBusyKey(null);
    if (!res.success || !res.invite) {
      setInviteError(res.error || 'Could not create invite link.');
      return;
    }
    if (mode === 'share') {
      await shareOrCopyInvite(res.invite, actionKey);
    } else {
      await copyText(
        buildShareUrl(res.invite.code),
        actionKey,
        `${role === 'manager' ? 'Manager' : 'Employee'} link ready & copied (${res.invite.code})`
      );
    }
  };

  // 1-Tap Invite directly for an existing Team Member row
  const handleQuickRosterInvite = async (member: EventTeamMemberItem) => {
    if (!activeEvent) return;
    setInviteError(null);
    const key = `roster-${member.id}`;
    const role = inferInvitedRole(member);

    // Reuse an existing active invite for this member if one already exists
    const existing = eventInvites.find(
      (inv) =>
        inv.active &&
        inv.memberName.toLowerCase() === member.name.trim().toLowerCase()
    );
    if (existing) {
      await shareOrCopyInvite(existing, key);
      return;
    }

    setBusyKey(key);
    const res = await teamAccess.createInvite({
      event: activeEvent,
      role,
      memberName: member.name,
    });
    setBusyKey(null);
    if (!res.success || !res.invite) {
      setInviteError(res.error || 'Could not create invite.');
      return;
    }
    await shareOrCopyInvite(res.invite, key);
  };

  // Optional custom invite by name or pre-approved email
  const handleCustomInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEvent) return;
    setInviteError(null);
    setBusyKey('custom-create');
    const res = await teamAccess.createInvite({
      event: activeEvent,
      role: inviteRole,
      memberName: inviteName.trim(),
      invitedEmail: inviteEmail.trim(),
    });
    setBusyKey(null);
    if (!res.success || !res.invite) {
      setInviteError(res.error || 'Could not create invite.');
      return;
    }
    const created = res.invite;
    setInviteName('');
    setInviteEmail('');
    setShowCustomInvite(false);
    await shareOrCopyInvite(created, `link-${created.code}`);
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    setJoinSuccessMsg(null);
    setJoining(true);
    const res = await teamAccess.joinByCode(joinCodeInput);
    setJoining(false);
    if (!res.success || !res.joined) {
      setJoinError(res.error || 'Could not join event.');
      return;
    }
    setJoinCodeInput('');
    setJoinSuccessMsg(
      `Joined "${res.joined.eventTitle}" as ${res.joined.role}.`
    );
    window.setTimeout(() => {
      onClose();
    }, 650);
  };

  const handleAcceptEmailInvite = async (code: string, memberName: string) => {
    setJoinError(null);
    setJoinSuccessMsg(null);
    setJoining(true);
    const res = await teamAccess.joinByCode(code, memberName);
    setJoining(false);
    if (!res.success) {
      setJoinError(res.error || 'Could not accept invite.');
      return;
    }
    setJoinSuccessMsg('Joined shared event workspace.');
    window.setTimeout(() => {
      onClose();
    }, 550);
  };

  const handleSelectDeviceRole = (nextRole: EventAccessRole) => {
    setPinError(null);
    if (
      nextRole === 'admin' &&
      teamAccess.deviceRole !== 'admin' &&
      teamAccess.hasAdminPin
    ) {
      setPendingAdminUnlock(true);
      setPinAttempt('');
      return;
    }
    setPendingAdminUnlock(false);

    if (nextRole === 'admin') {
      teamAccess.updateDeviceRole('admin', '');
      return;
    }

    const currentName = teamAccess.deviceMemberName;
    if (currentName) {
      teamAccess.updateDeviceRole(nextRole, currentName);
      return;
    }
    const matchingMember = teamMembers.find((m) =>
      nextRole === 'manager'
        ? inferInvitedRole(m) === 'manager'
        : inferInvitedRole(m) === 'employee'
    );
    teamAccess.updateDeviceRole(
      nextRole,
      matchingMember?.name || teamMembers[0]?.name || ''
    );
  };

  const handleVerifyAdminPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (teamAccess.verifyAdminPin(pinAttempt)) {
      setPendingAdminUnlock(false);
      setPinAttempt('');
      setPinError(null);
      teamAccess.updateDeviceRole('admin', '');
    } else {
      setPinError('Incorrect Admin PIN. Try again.');
    }
  };

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = newPinDraft.replace(/\D/g, '');
    if (digits.length > 0 && digits.length < 4) {
      setPinError('PIN must be 4 to 6 digits.');
      return;
    }
    setPinError(null);
    teamAccess.saveAdminPin(digits);
    setNewPinDraft('');
    setPinSavedNotice(true);
    window.setTimeout(() => setPinSavedNotice(false), 1800);
  };

  const renderRoleQuickCard = (
    role: InvitedRole,
    existing: EventInviteRecord | null
  ) => {
    const isManager = role === 'manager';
    const isBusy = busyKey === `create-${role}`;
    const shareCopied = copiedKey === `quick-${role}-share`;
    const linkCopied = copiedKey === `quick-${role}-link`;
    const codeCopied = copiedKey === `quick-${role}-code`;

    return (
      <div className="flex flex-col justify-between rounded-2xl glass-inset p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isManager ? 'Manager' : 'Employee'}
            </span>
            {existing && (
              <button
                type="button"
                onClick={() => handleQuickRoleAction(role, 'code')}
                title="Copy code"
                className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-[#0088cc] dark:hover:text-sky-400 tabular-nums cursor-pointer"
              >
                {codeCopied ? 'Copied' : existing.code}
              </button>
            )}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {isManager
              ? 'Tasks, projects, schedule, garage & guests'
              : 'My tasks, checklist check-off & tool status'}
          </p>
        </div>

        <div className="mt-4 flex items-center gap-2">
          {existing ? (
            <>
              <button
                type="button"
                onClick={() => handleQuickRoleAction(role, 'share')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0088cc] hover:bg-[#0077b6] px-3 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                {shareCopied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
                <span>{shareCopied ? 'Copied' : 'Share'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickRoleAction(role, 'link')}
                title="Copy direct invite link"
                className="inline-flex items-center justify-center gap-1 rounded-xl glass-inset hover:bg-white/75 dark:hover:bg-white/12 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                {linkCopied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" />
                )}
                <span>{linkCopied ? 'Copied' : 'Link'}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleQuickRoleAction(role, 'share')}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-200 px-3 py-2.5 text-xs font-semibold text-white dark:text-slate-900 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>
                {isBusy
                  ? 'Creating...'
                  : `Invite ${isManager ? 'Manager' : 'Employee'}`}
              </span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl glass-modal text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/60 dark:border-white/10 bg-white/35 dark:bg-white/[0.04] px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Team Access
            </h2>
            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
              {activeEvent?.title || 'Event Workspace'} ·{' '}
              <span className="font-medium capitalize text-slate-800 dark:text-slate-200">
                {teamAccess.effectiveRole}
                {teamAccess.effectiveRole !== 'admin' &&
                teamAccess.activeMemberLabel
                  ? ` (${teamAccess.activeMemberLabel})`
                  : ''}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 dark:text-slate-400 transition-colors hover:bg-slate-100/80 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            aria-label="Close access modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean Segmented Tab Bar */}
        <div className="px-5 pt-3 pb-2 bg-transparent border-b border-white/50 dark:border-white/10">
          <div className="grid grid-cols-3 gap-1 rounded-xl glass-inset p-1">
            {canShowInviteTab && (
              <button
                type="button"
                onClick={() => setTab('invite')}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  tab === 'invite'
                    ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Invite
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab('join')}
              className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                tab === 'join'
                  ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              Join
              {teamAccess.pendingEmailInvites.length > 0 && (
                <span className="ml-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0088cc] font-mono text-[10px] font-semibold leading-none text-white flex items-center justify-center tabular-nums">
                  {teamAccess.pendingEmailInvites.length}
                </span>
              )}
            </button>
            {canShowDeviceTab && (
              <button
                type="button"
                onClick={() => setTab('device')}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  tab === 'device'
                    ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Device
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* TAB 1: SIMPLE 1-TAP INVITE */}
          {tab === 'invite' && canShowInviteTab && (
            <>
              {!teamAccess.isCloudSignedIn ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 text-center">
                  <Shield className="mx-auto h-6 w-6 text-slate-600" />
                  <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
                    Sign in to share invite links
                  </h3>
                  <p className="mx-auto mt-1 max-w-xs text-xs text-slate-500">
                    Sign in once so your Managers and Employees can join live from their phones.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuthModal();
                    }}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Sign In
                  </button>
                </div>
              ) : (
                <>
                  {/* Instant Confirmation Toast */}
                  {feedbackNotice && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                      <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{feedbackNotice}</span>
                    </div>
                  )}

                  {inviteError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                      {inviteError}
                    </div>
                  )}

                  {/* 1. One-Tap Instant Links (Zero Form Required) */}
                  <section className="space-y-2.5">
                    <div className="flex items-baseline justify-between">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Quick Invite Links
                      </h3>
                      <span className="text-xs text-slate-400">
                        1 tap to share
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {renderRoleQuickCard('manager', activeManagerLink)}
                      {renderRoleQuickCard('employee', activeEmployeeLink)}
                    </div>
                  </section>

                  {/* 2. One-Tap Invite Existing Team Members */}
                  {teamMembers.length > 0 && (
                    <section className="space-y-2">
                      <div className="flex items-baseline justify-between">
                        <h3 className="text-sm font-semibold text-slate-900">
                          Your Team Roster
                        </h3>
                        <span className="text-xs text-slate-400">
                          Tap to send personal link
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white overflow-hidden">
                        {teamMembers.slice(0, 6).map((member) => {
                          const inferredRole = inferInvitedRole(member);
                          const key = `roster-${member.id}`;
                          const isBusy = busyKey === key;
                          const isCopied = copiedKey === key;
                          return (
                            <div
                              key={member.id}
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                            >
                              <div className="min-w-0">
                                <div className="truncate text-xs font-semibold text-slate-900">
                                  {member.name}
                                </div>
                                <div className="truncate text-[11px] text-slate-500">
                                  {member.role} ·{' '}
                                  <span className="capitalize">
                                    {inferredRole}
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleQuickRosterInvite(member)}
                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                  isCopied
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-slate-100 hover:bg-slate-200/80 text-slate-800'
                                }`}
                              >
                                {isCopied ? (
                                  <Check className="h-3.5 w-3.5" />
                                ) : (
                                  <Send className="h-3 w-3" />
                                )}
                                <span>
                                  {isBusy
                                    ? 'Sending...'
                                    : isCopied
                                    ? 'Copied'
                                    : 'Invite'}
                                </span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* 3. Optional: Invite a Specific Person by Email or Name (Collapsed by default) */}
                  <section className="rounded-2xl border border-slate-200 bg-slate-50/50 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowCustomInvite((prev) => !prev)}
                      className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100/60 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <MailCheck className="h-4 w-4 text-slate-500" />
                        <span>Invite by email or custom name</span>
                      </span>
                      {showCustomInvite ? (
                        <ChevronUp className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      )}
                    </button>

                    {showCustomInvite && (
                      <form
                        onSubmit={handleCustomInviteSubmit}
                        className="border-t border-slate-200/80 bg-white p-4 space-y-3"
                      >
                        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                          {(['manager', 'employee'] as InvitedRole[]).map(
                            (r) => (
                              <button
                                key={r}
                                type="button"
                                onClick={() => setInviteRole(r)}
                                className={`rounded-lg py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                                  inviteRole === r
                                    ? 'bg-white text-slate-900 shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {r}
                              </button>
                            )
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="email"
                            value={inviteEmail}
                            onChange={(e) => setInviteEmail(e.target.value)}
                            placeholder="Email (auto-shows on sign in)"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#0088cc]"
                          />
                          <input
                            type="text"
                            value={inviteName}
                            onChange={(e) => setInviteName(e.target.value)}
                            placeholder="Name (optional)"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#0088cc]"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={busyKey === 'custom-create'}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          <span>
                            {busyKey === 'custom-create'
                              ? 'Creating...'
                              : 'Create & Copy Invite'}
                          </span>
                        </button>
                      </form>
                    )}
                  </section>

                  {/* 4. Joined Team Accounts */}
                  {teamAccess.workspaceMembers.length > 0 && (
                    <section className="space-y-2">
                      <div className="flex items-baseline justify-between">
                        <h3 className="text-sm font-semibold text-slate-900">
                          Joined Members
                        </h3>
                        <span className="font-mono text-xs text-slate-400 tabular-nums">
                          {teamAccess.workspaceMembers.length}
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                        {teamAccess.workspaceMembers.map((mem) => (
                          <div
                            key={mem.uid}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-slate-900">
                                  {mem.name}
                                </span>
                                <span className="text-[11px] capitalize text-slate-500">
                                  · {mem.role}
                                </span>
                              </div>
                              {mem.email && (
                                <div className="truncate text-[11px] text-slate-400">
                                  {mem.email}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                teamAccess.revokeMember(mem.eventId, mem.uid)
                              }
                              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                            >
                              <ShieldAlert className="h-3 w-3" />
                              Revoke
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* 5. Manage All Created Links (Quiet Collapsible Footer) */}
                  {eventInvites.length > 0 && (
                    <section className="pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAllLinks((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                      >
                        <span>
                          Manage all invite links ({eventInvites.length})
                        </span>
                        {showAllLinks ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>

                      {showAllLinks && (
                        <div className="mt-2 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                          {eventInvites.map((inv) => (
                            <div
                              key={inv.code}
                              className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-xs">
                                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                    {inv.code}
                                  </span>
                                  <span className="truncate text-slate-600">
                                    · {inv.memberName}
                                  </span>
                                  <span className="capitalize text-slate-400">
                                    ({inv.role})
                                  </span>
                                  {!inv.active && (
                                    <span className="text-[11px] font-medium text-amber-700">
                                      · Paused
                                    </span>
                                  )}
                                </div>
                                {inv.invitedEmail && (
                                  <div className="truncate text-[11px] text-slate-400">
                                    {inv.invitedEmail}
                                  </div>
                                )}
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyText(
                                      buildShareUrl(inv.code),
                                      `manage-${inv.code}`,
                                      `Link copied (${inv.code})`
                                    )
                                  }
                                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                                  title="Copy link"
                                >
                                  {copiedKey === `manage-${inv.code}` ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    teamAccess.toggleInviteActive(inv)
                                  }
                                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                                  title={
                                    inv.active ? 'Pause link' : 'Enable link'
                                  }
                                >
                                  {inv.active ? (
                                    <PauseCircle className="h-3.5 w-3.5" />
                                  ) : (
                                    <PlayCircle className="h-3.5 w-3.5 text-emerald-600" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => teamAccess.deleteInvite(inv)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                  title="Delete link"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  )}
                </>
              )}
            </>
          )}

          {/* TAB 2: FAST JOIN WITH CODE OR AUTO-DISCOVERED EMAIL INVITE */}
          {tab === 'join' && (
            <>
              {!teamAccess.isCloudSignedIn ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 text-center">
                  <LogIn className="mx-auto h-6 w-6 text-slate-600" />
                  <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
                    Sign in to join an event
                  </h3>
                  <p className="mx-auto mt-1 max-w-xs text-xs text-slate-500">
                    {teamAccess.urlJoinCode
                      ? `Code ${teamAccess.urlJoinCode} is ready. Sign in to enter.`
                      : 'Sign in once to join by code or accept invites sent to your email.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuthModal();
                    }}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Sign In
                  </button>
                </div>
              ) : (
                <>
                  {/* Auto-Discovered Invites for Your Email */}
                  {teamAccess.pendingEmailInvites.length > 0 && (
                    <section className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                        <MailCheck className="h-4 w-4 text-emerald-700" />
                        Ready for you to join
                      </div>
                      <div className="divide-y divide-emerald-100 rounded-xl border border-emerald-200 bg-white">
                        {teamAccess.pendingEmailInvites.map((inv) => (
                          <div
                            key={inv.code}
                            className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-slate-900">
                                {inv.eventTitle}
                              </div>
                              <div className="text-[11px] capitalize text-slate-500">
                                {inv.role}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={joining}
                              onClick={() =>
                                handleAcceptEmailInvite(
                                  inv.code,
                                  inv.memberName
                                )
                              }
                              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Join
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Simple 1-Row Code Entry */}
                  <form onSubmit={handleJoinSubmit} className="space-y-2.5">
                    <label className="block text-sm font-semibold text-slate-900">
                      Enter invite code
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={joinCodeInput}
                        onChange={(e) =>
                          setJoinCodeInput(e.target.value.toUpperCase())
                        }
                        placeholder="EVT-8421"
                        required
                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2.5 font-mono text-sm uppercase tracking-wider text-slate-900 outline-none focus:border-[#0088cc]"
                      />
                      <button
                        type="submit"
                        disabled={joining || !joinCodeInput.trim()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0088cc] hover:bg-[#0077b6] px-4 py-2.5 text-xs font-semibold text-white transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        {joining ? 'Joining...' : 'Join'}
                      </button>
                    </div>

                    {joinError && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                        {joinError}
                      </div>
                    )}
                    {joinSuccessMsg && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                        {joinSuccessMsg}
                      </div>
                    )}
                  </form>

                  {/* Workspaces Switcher */}
                  <section className="space-y-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Your Workspaces
                    </h3>
                    <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900">
                            My Own Events
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Admin
                          </div>
                        </div>
                        {!teamAccess.isJoinedSharedSession ? (
                          <span className="shrink-0 text-xs font-medium text-emerald-700">
                            Active
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              teamAccess.setActiveJoinedRef(null);
                              onClose();
                            }}
                            className="shrink-0 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            Switch
                          </button>
                        )}
                      </div>

                      {teamAccess.joinedEvents.map((joined) => {
                        const isCurrent =
                          teamAccess.activeJoinedRef?.id === joined.id;
                        return (
                          <div
                            key={joined.id}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-slate-900">
                                {joined.eventTitle}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                <span className="capitalize">{joined.role}</span>{' '}
                                · {joined.memberName}
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {isCurrent ? (
                                <span className="text-xs font-medium text-emerald-700">
                                  Active
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    teamAccess.setActiveJoinedRef(joined);
                                    onClose();
                                  }}
                                  className="whitespace-nowrap rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                                >
                                  Open
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  teamAccess.leaveJoinedEvent(joined)
                                }
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                title="Leave event"
                              >
                                <LogOut className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </>
              )}
            </>
          )}

          {/* TAB 3: SHARED ON-SITE DEVICE ROLE & ADMIN PIN */}
          {tab === 'device' && canShowDeviceTab && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    This Device Role
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Switch mode before handing this device to a Manager or Employee.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(['admin', 'manager', 'employee'] as EventAccessRole[]).map(
                    (roleOpt) => {
                      const isActive = teamAccess.deviceRole === roleOpt;
                      const needsPin =
                        roleOpt === 'admin' &&
                        teamAccess.deviceRole !== 'admin' &&
                        teamAccess.hasAdminPin;
                      return (
                        <button
                          key={roleOpt}
                          type="button"
                          onClick={() => handleSelectDeviceRole(roleOpt)}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                            isActive
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {needsPin && <Lock className="h-3 w-3" />}
                          {roleOpt}
                        </button>
                      );
                    }
                  )}
                </div>

                <p className="text-xs leading-relaxed text-slate-600">
                  {ROLE_DESCRIPTION[teamAccess.deviceRole]}
                </p>

                {pendingAdminUnlock && (
                  <form
                    onSubmit={handleVerifyAdminPin}
                    className="space-y-2 rounded-xl border border-slate-300 bg-white p-3"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <Lock className="h-3.5 w-3.5" />
                      Enter Admin PIN
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={pinAttempt}
                        onChange={(e) => setPinAttempt(e.target.value)}
                        placeholder="4–6 digit PIN"
                        autoFocus
                        className="flex-1 rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs tracking-widest text-slate-900 outline-none focus:border-slate-900"
                      />
                      <button
                        type="submit"
                        className="whitespace-nowrap rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                      >
                        Unlock
                      </button>
                    </div>
                    {pinError && (
                      <div className="text-xs text-rose-600">{pinError}</div>
                    )}
                  </form>
                )}

                {teamAccess.deviceRole !== 'admin' && (
                  <div className="border-t border-slate-200/80 pt-3">
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <Users className="h-3.5 w-3.5 text-slate-500" />
                      Acting Team Member
                    </label>
                    <select
                      value={
                        teamMembers.some(
                          (m) => m.name === teamAccess.deviceMemberName
                        )
                          ? teamAccess.deviceMemberName
                          : ''
                      }
                      onChange={(e) =>
                        teamAccess.updateDeviceRole(
                          teamAccess.deviceRole,
                          e.target.value
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-900"
                    >
                      <option value="">Select team member...</option>
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.name}>
                          {m.name} · {m.category}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {teamAccess.deviceRole === 'admin' && (
                <form
                  onSubmit={handleSavePin}
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      {teamAccess.hasAdminPin ? (
                        <Lock className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <LockOpen className="h-3.5 w-3.5 text-slate-400" />
                      )}
                      Admin PIN Lock
                    </div>
                    <span className="text-xs text-slate-500">
                      {teamAccess.hasAdminPin ? 'Active' : 'Off'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={newPinDraft}
                      onChange={(e) =>
                        setNewPinDraft(e.target.value.replace(/\D/g, ''))
                      }
                      placeholder={
                        teamAccess.hasAdminPin
                          ? 'New 4–6 digit PIN'
                          : 'Set 4–6 digit PIN'
                      }
                      className="min-w-[160px] flex-1 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3 py-2 font-mono text-xs tracking-widest text-slate-900 outline-none focus:border-slate-900"
                    />
                    <button
                      type="submit"
                      disabled={newPinDraft.length < 4}
                      className="whitespace-nowrap rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                    >
                      Save
                    </button>
                    {teamAccess.hasAdminPin && (
                      <button
                        type="button"
                        onClick={() => {
                          teamAccess.saveAdminPin('');
                          setNewPinDraft('');
                          setPinSavedNotice(true);
                          window.setTimeout(
                            () => setPinSavedNotice(false),
                            1800
                          );
                        }}
                        className="whitespace-nowrap rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  {pinError && (
                    <div className="text-xs text-rose-600">{pinError}</div>
                  )}
                  {pinSavedNotice && (
                    <div className="text-xs font-medium text-emerald-700">
                      PIN updated.
                    </div>
                  )}
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
