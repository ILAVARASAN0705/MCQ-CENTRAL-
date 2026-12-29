import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Camera,
  MoreVertical,
  CheckCheck,
  Image as ImageIcon,
  Calendar,
  CalendarCheck2,
  Users,
  Banknote,
  MapPin,
  ListChecks,
  BarChart3,
  MessageSquarePlus,
  MessageSquare,
  CircleDot,
  UsersRound,
  Phone,
  Send,
  Plus,
  Trash2,
  Check,
  X,
  BadgeCheck,
  Sparkles,
  ClipboardList,
  FolderKanban,
  UserPlus,
  Wrench,
  Lock,
  LockOpen,
  Pencil,
  Cloud,
  PanelLeftClose,
  PanelLeftOpen,
  Clock,
  AlertTriangle,
  Shield,
  KeyRound,
  UserCheck,
  MailCheck,
  User,
  RefreshCw,
  ExternalLink,
  Upload,
  Unlink,
  Palette,
  Bell,
  LogOut,
  Minus,
  Truck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getScopedStorageKey } from '../utils/accountCacheScope';
import { useEventWorkspaceSync } from '../hooks/useEventWorkspaceSync';
import {
  useEventTeamAccess,
  type EventAccessRole,
} from '../hooks/useEventTeamAccess';
import { useGoogleCalendar } from '../hooks/useGoogleCalendar';
import {
  buildEventManagementCalendarPayload,
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  findDateConflicts,
  updateGoogleCalendarEvent,
} from '../services/googleCalendarService';
import {
  GoogleCalendarConfirmModal,
  GoogleCalendarConnectButton,
} from './GoogleCalendarConfirmModal';
import { diffEventChangedKeys } from '../utils/eventSyncMerge';
import { EventAccessModal, type AccessModalTab } from './EventAccessModal';
import { HomeSettingsModal } from './HomeSettingsModal';
import {
  AgendaCalendarTimeline,
  type AgendaTimelineItem,
} from './AgendaCalendarTimeline';
import { FloatingPillNav } from './FloatingPillNav';

import type {
  BottomNavTab,
  ChatNoteEntry,
  ChecklistTimePreset,
  EventActivityAction,
  EventActivityLogEntry,
  EventAssignedTaskItem,
  EventBudgetItem,
  EventCategory,
  EventChannelId,
  EventGarageToolHealth,
  EventGarageToolItem,
  EventGuestAttendee,
  EventProjectItem,
  EventScheduleSession,
  EventShippingStatus,
  EventStatus,
  EventTaskItem,
  EventTeamMemberItem,
  EventToolRequestItem,
  EventToolRequestLineItem,
  EventToolRequestStatus,
  EventVenueItem,
  GaragePermission,
  ManagedEventItem,
  SubEventItem,
} from '../types/eventManagement';
import {
  DEFAULT_ASSIGNED_TASKS,
  DEFAULT_EVENT_PROJECTS,
  DEFAULT_GARAGE_TOOLS,
  DEFAULT_MANAGED_EVENTS,
  DEFAULT_TEAM_CATEGORIES,
  DEFAULT_TEAM_MEMBERS,
} from '../data/eventManagementDefaults';
import {
  GARAGE_HEALTH_OPTIONS,
  MAX_EVENT_ACTIVITY_LOGS,
  computeDeadlineIso,
  formatActivityTimestamp,
  formatDeadlineDisplay,
  getGarageHealthMeta,
  getGarageToolCounts,
  getTaskDeadlineStatus,
  loadManagedEvents,
  normalizeManagedEvents,
  saveManagedEvents,
  toDatetimeLocalValue,
} from '../utils/eventManagementHelpers';

export type {
  BottomNavTab,
  ChatNoteEntry,
  ChecklistTimePreset,
  EventActivityAction,
  EventActivityLogEntry,
  EventAssignedTaskItem,
  EventBudgetItem,
  EventCategory,
  EventChannelId,
  EventGarageToolHealth,
  EventGarageToolItem,
  EventGuestAttendee,
  EventProjectItem,
  EventScheduleSession,
  EventShippingStatus,
  EventStatus,
  EventTaskItem,
  EventTeamMemberItem,
  EventToolRequestItem,
  EventToolRequestLineItem,
  EventToolRequestStatus,
  EventVenueItem,
  GaragePermission,
  ManagedEventItem,
  SubEventItem,
};

export {
  GARAGE_HEALTH_OPTIONS,
  getGarageToolCounts,
  normalizeManagedEvents,
  loadManagedEvents,
  saveManagedEvents,
};

export const EventManagementAppView: React.FC = () => {
  const { setIsAuthModalOpen, openSettingsWithTab, userProfile, firebaseUser, signOutUser } = useApp();

  const initialEvents = useMemo(
    () => loadManagedEvents(firebaseUser?.uid || null),
    []
  );
  const {
    events,
    commitEvents,
    flushEventToCloud,
    loadSampleEvents,
    isInitialCloudLoading,
    isSeedingSample,
    syncError,
    clearSyncError,
    isCloudAccount,
    userEmail,
  } = useEventWorkspaceSync({
    initialEvents,
    defaultEvents: DEFAULT_MANAGED_EVENTS,
    normalizeEvents: normalizeManagedEvents,
    loadLocal: loadManagedEvents,
    saveLocal: saveManagedEvents,
  });
  const [selectedEventId, setSelectedEventId] = useState<string>(() => {
    return initialEvents[0]?.id || '';
  });
  const [newEventTitleInput, setNewEventTitleInput] = useState('');
  const [newEventCategoryInput, setNewEventCategoryInput] = useState<EventCategory>('Wedding');

  const handleCreateBlankEvent = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const title = newEventTitleInput.trim() || 'My Event';
    const today = new Date().toISOString().slice(0, 10);
    const newId = `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const blankEvent: ManagedEventItem = {
      id: newId,
      title: title.slice(0, 200),
      subtitle: '',
      category: newEventCategoryInput,
      status: 'Upcoming',
      date: today,
      startTime: '09:00',
      endTime: '18:00',
      venueName: '',
      addressOrLink: '',
      organizer: userProfile?.name?.trim() || userEmail?.split('@')[0] || 'Organizer',
      totalCapacity: 0,
      totalBudgetLimit: 0,
      sessions: [],
      guests: [],
      budgetItems: [],
      tasks: [],
      assignedTasks: [],
      projects: [],
      teamMembers: [],
      teamCategories: DEFAULT_TEAM_CATEGORIES,
      garageTools: [],
      venues: [],
      subEvents: [],
      chatNotes: [],
      activityLogs: [],
      createdAt: today,
    };
    const nextList = [blankEvent, ...events];
    setSelectedEventId(newId);
    setNewEventTitleInput('');
    setActiveChannel('dashboard');
    setMobileShowDetail(true);
    commitEvents(nextList, {
      eventId: newId,
      changedKeys: Object.keys(blankEvent),
    });
    if (isCloudAccount) {
      void flushEventToCloud(blankEvent);
    }
  };
  const [isAccessModalOpen, setIsAccessModalOpen] = useState(false);
  const [accessModalTab, setAccessModalTab] =
    useState<AccessModalTab>('invite');

  // Active channel & toggle sidebar state
  const [activeChannel, setActiveChannel] = useState<EventChannelId>('dashboard');
  const [mobileShowDetail, setMobileShowDetail] = useState<boolean>(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('wesphere_event_sidebar_open_v1');
      if (saved === 'false') return false;
    } catch {
      // ignore storage errors
    }
    return true;
  });
  const [bottomTab, setBottomTab] = useState<BottomNavTab>('chats');
  const [updatesFilter, setUpdatesFilter] = useState<
    'all' | 'projects' | 'checklist' | 'tasks' | 'teams' | 'ops'
  >('all');
  const updatesSeenStorageKey = getScopedStorageKey(
    'wesphere_event_updates_seen_v1',
    firebaseUser?.uid || null
  );
  const [lastSeenUpdatesAt, setLastSeenUpdatesAt] = useState<string>(() => {
    try {
      return (
        localStorage.getItem(updatesSeenStorageKey) ||
        new Date().toISOString()
      );
    } catch {
      return new Date().toISOString();
    }
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(updatesSeenStorageKey);
      setLastSeenUpdatesAt(saved || new Date().toISOString());
    } catch {
      setLastSeenUpdatesAt(new Date().toISOString());
    }
  }, [updatesSeenStorageKey]);

  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('wesphere_event_sidebar_open_v1', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
  const [currencySymbol, setCurrencySymbol] = useState<'₹' | '$'>('₹');
  const [quickChatInput, setQuickChatInput] = useState('');

  // Live clock tick (every 30s) for checklist deadline & overdue reminder monitoring
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Checklist state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskProjectId, setNewTaskProjectId] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [newTaskTimePreset, setNewTaskTimePreset] =
    useState<ChecklistTimePreset>('');
  const [newTaskCustomDeadline, setNewTaskCustomDeadline] = useState('');
  const [checklistFilter, setChecklistFilter] = useState<
    'all' | 'mine' | 'pending' | 'overdue' | 'completed'
  >('all');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTaskTitle, setEditTaskTitle] = useState('');
  const [editTaskProjectId, setEditTaskProjectId] = useState('');
  const [editTaskAssignee, setEditTaskAssignee] = useState('');
  const [editTaskTimePreset, setEditTaskTimePreset] =
    useState<ChecklistTimePreset>('');
  const [editTaskCustomDeadline, setEditTaskCustomDeadline] = useState('');

  // Assigned Tasks channel state
  const [newAssignedTitle, setNewAssignedTitle] = useState('');
  const [newAssignedOwner, setNewAssignedOwner] = useState('');
  const [newAssignedPriority, setNewAssignedPriority] = useState<
    'High' | 'Medium' | 'Low'
  >('High');
  const [assignedFilter, setAssignedFilter] = useState<
    'All' | 'To Do' | 'In Progress' | 'Done'
  >('All');

  // Projects channel state
  const [showAddProjectModal, setShowAddProjectModal] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectLead, setProjectLead] = useState('Aarav Mehta');
  const [projectWorkers, setProjectWorkers] = useState<string[]>([
    'Rohan Verma',
  ]);
  const [projectDeadline, setProjectDeadline] = useState('Dec 20');
  const [projectSummary, setProjectSummary] = useState('');
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editProjName, setEditProjName] = useState('');
  const [editProjDeadline, setEditProjDeadline] = useState('');
  const [editProjSummary, setEditProjSummary] = useState('');
  const [editProjManager, setEditProjManager] = useState('');
  const [editProjWorkers, setEditProjWorkers] = useState<string[]>([]);
  const [projectTeamNotifiedId, setProjectTeamNotifiedId] = useState<
    string | null
  >(null);

  // Teams channel state (includes corner Lock / Unlock state)
  const [isTeamsLocked, setIsTeamsLocked] = useState<boolean>(true);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState('');
  const [memberCategory, setMemberCategory] = useState('Workers');
  const [memberDept, setMemberDept] = useState('Operations');
  const [memberPhone, setMemberPhone] = useState('');
  const [selectedTeamCategoryTab, setSelectedTeamCategoryTab] =
    useState<string>('All');
  const [showNewCategoryInput, setShowNewCategoryInput] = useState(false);
  const [newTeamCategoryName, setNewTeamCategoryName] = useState('');
  const [quickWorkerName, setQuickWorkerName] = useState('');
  const [quickWorkerRole, setQuickWorkerRole] = useState('');
  const [quickWorkerCategory, setQuickWorkerCategory] = useState('Workers');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editMemberRole, setEditMemberRole] = useState('');
  const [editMemberCategory, setEditMemberCategory] = useState('Workers');
  const autoSyncedJoinedMembersRef = useRef<Set<string>>(new Set());

  // Garage (Tools & Equipment) channel state (includes delete-protection Lock / Unlock state)
  const [isGarageLocked, setIsGarageLocked] = useState<boolean>(true);
  const [newToolName, setNewToolName] = useState('');
  const [newToolCategory, setNewToolCategory] = useState('Equipment');
  const [newToolQuantity, setNewToolQuantity] = useState('1');
  const [newToolHealth, setNewToolHealth] =
    useState<EventGarageToolHealth>('Good');
  const [garageFilter, setGarageFilter] = useState<
    'all' | 'available' | 'in-use'
  >('all');
  const [garageHealthFilter, setGarageHealthFilter] = useState<
    'all' | 'issues' | EventGarageToolHealth
  >('all');
  const [reqProjectId, setReqProjectId] = useState<string>('');
  const [reqCart, setReqCart] = useState<Record<string, number>>({});
  const [reqNote, setReqNote] = useState<string>('');
  const [reqFeedback, setReqFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [showReqHistory, setShowReqHistory] = useState<boolean>(false);
  const [pendingSendSubEvent, setPendingSendSubEvent] =
    useState<SubEventItem | null>(null);
  const [sendMgrSelection, setSendMgrSelection] = useState<string>('');
  const [sendWorkerSelections, setSendWorkerSelections] = useState<string[]>(
    []
  );
  const [editingToolReqId, setEditingToolReqId] = useState<string | null>(null);
  const [editReqItems, setEditReqItems] = useState<EventToolRequestLineItem[]>(
    []
  );
  const [editReqNote, setEditReqNote] = useState<string>('');
  const [editReqAddToolId, setEditReqAddToolId] = useState<string>('');

  // Calendar / Sync state
  const [showAddSessionModal, setShowAddSessionModal] = useState(false);
  const [sessTitle, setSessTitle] = useState('');
  const [sessDate, setSessDate] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  });
  const [sessTime, setSessTime] = useState('17:00');
  const [sessEndTime, setSessEndTime] = useState('18:00');
  const [sessOwner, setSessOwner] = useState('');
  const [sessLocation, setSessLocation] = useState('Royal Hall');

  // Upcoming Events state (Event Giver + Advance & Balance Payment Registration)
  const [showAddSubEventModal, setShowAddSubEventModal] = useState(false);
  const [subTitle, setSubTitle] = useState('');
  const [subClientName, setSubClientName] = useState('');
  const [subType, setSubType] = useState('Wedding event');
  const [subDate, setSubDate] = useState('2026-12-20');
  const [subStartTime, setSubStartTime] = useState('11:00');
  const [subTime, setSubTime] = useState('11:00 AM');
  const [subVenue, setSubVenue] = useState('Royal Hall');
  const [subPlaceAddress, setSubPlaceAddress] = useState(
    'Royal Palace Grounds, MG Road'
  );
  const [subTotalAmount, setSubTotalAmount] = useState('');
  const [subAdvancePaid, setSubAdvancePaid] = useState('');
  const [subStatus, setSubStatus] = useState<'Confirmed' | 'Planning'>(
    'Confirmed'
  );
  const [subNotes, setSubNotes] = useState('');
  const [editingSubEventId, setEditingSubEventId] = useState<string | null>(
    null
  );

  // Google Calendar integration (in-memory OAuth token + double-booking detection + confirmed sync)
  const gcal = useGoogleCalendar();

  // Budget state
  const [showAddBudgetModal, setShowAddBudgetModal] = useState(false);
  const [budgetItemTitle, setBudgetItemTitle] = useState('');
  const [budgetCategory, setBudgetCategory] =
    useState<EventBudgetItem['category']>('Venue');
  const [budgetVendorName, setBudgetVendorName] = useState('');
  const [budgetVendorPhone, setBudgetVendorPhone] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [budgetLimitEdit, setBudgetLimitEdit] = useState(false);
  const [budgetLimitDraft, setBudgetLimitDraft] = useState('60000');

  // Venue state
  const [showAddVenueModal, setShowAddVenueModal] = useState(false);
  const [venueName, setVenueName] = useState('');
  const [venueAddress, setVenueAddress] = useState('');
  const [venueBookedDate, setVenueBookedDate] = useState('Dec 20');
  const [venueCapacity, setVenueCapacity] = useState('300');
  const [venueCost, setVenueCost] = useState('15000');
  const [venueContact] = useState('');
  const [venuePhone] = useState('');

  // Quick Add Action Sheet & Header Overflow Menu
  const [isQuickActionOpen, setIsQuickActionOpen] = useState(false);
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
  const headerMenuRef = useRef<HTMLDivElement>(null);

  // Live In-App Notifications Dropdown & Toast
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifMenuRef = useRef<HTMLDivElement>(null);
  const notifPanelRef = useRef<HTMLDivElement>(null);
  const [liveToast, setLiveToast] = useState<{
    id: string;
    kind: 'log' | 'invite';
    title: string;
    subtitle: string;
    channel?: EventChannelId;
    actorLabel?: string;
  } | null>(null);
  const toastInitializedEventIdRef = useRef<string>('');
  const seenToastLogIdsRef = useRef<Set<string>>(new Set());
  const inviteToastInitializedUidRef = useRef<string>('');
  const seenInviteCodesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!isHeaderMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        headerMenuRef.current &&
        !headerMenuRef.current.contains(e.target as Node)
      ) {
        setIsHeaderMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isHeaderMenuOpen]);

  useEffect(() => {
    if (!isNotifOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        notifMenuRef.current &&
        !notifMenuRef.current.contains(target) &&
        (!notifPanelRef.current || !notifPanelRef.current.contains(target))
      ) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isNotifOpen]);

  const ownedActiveEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) || events[0],
    [events, selectedEventId]
  );

  const teamAccess = useEventTeamAccess({
    activeEvent: ownedActiveEvent,
    normalizeEvents: normalizeManagedEvents,
    flushOwnerEventToCloud: flushEventToCloud,
  });

  const activeEvent = useMemo(
    () =>
      teamAccess.isJoinedSharedSession && teamAccess.sharedEventData
        ? teamAccess.sharedEventData
        : ownedActiveEvent,
    [
      teamAccess.isJoinedSharedSession,
      teamAccess.sharedEventData,
      ownedActiveEvent,
    ]
  );

  const canManageAdmin = teamAccess.effectiveRole === 'admin';
  const effectiveTeamsLocked = !canManageAdmin || isTeamsLocked;
  const effectiveGarageLocked = !canManageAdmin || isGarageLocked;

  const handleReturnToOwnWorkspace = () => {
    teamAccess.setActiveJoinedRef(null);
    teamAccess.clearSharedSyncError();
    setReqCart({});
    setReqProjectId('');
    setReqNote('');
    setReqFeedback(null);
    setEditingProjectId(null);
    setEditingTaskId(null);
    setChecklistFilter('all');
    setActiveChannel('dashboard');
  };

  const handleOpenSettingsInvites = () => {
    openSettingsWithTab('invites');
  };

  const handleSwitchToAdminFromSettings = () => {
    if (teamAccess.hasAdminPin) {
      openAccessModal('device');
    } else {
      teamAccess.updateDeviceRole('admin', '');
    }
  };

  const handleRemoveJoinedMember = async (
    eventId: string,
    memberUid: string,
    memberName: string
  ) => {
    const ok = await teamAccess.revokeMember(eventId, memberUid);
    if (!ok) return;
    autoSyncedJoinedMembersRef.current.delete(`${eventId}:${memberUid}`);
    if (ownedActiveEvent && ownedActiveEvent.id === eventId) {
      const updatedTarget: ManagedEventItem = {
        ...ownedActiveEvent,
        teamMembers: (ownedActiveEvent.teamMembers || DEFAULT_TEAM_MEMBERS).filter(
          (m) => m.memberUid !== memberUid && m.id !== `tm-joined-${memberUid}`
        ),
      };
      const changedKeys = diffEventChangedKeys(ownedActiveEvent, updatedTarget);
      const next = events.map((ev) =>
        ev.id === ownedActiveEvent.id ? updatedTarget : ev
      );
      commitEvents(next, {
        eventId: ownedActiveEvent.id,
        changedKeys,
        addedLogs: [
          {
            id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: new Date().toISOString(),
            actorRole: 'admin',
            actorName: getActorIdentity().actorName.slice(0, 80),
            channel: 'teams',
            action: 'deleted',
            title: `Revoked & removed ${memberName}`,
            detail: 'Cloud access revoked and removed from Teams',
          },
        ],
      });
    }
  };

  const openAccessModal = (_preferredTab?: AccessModalTab) => {
    openSettingsWithTab('invites');
  };

  const allowedChannelsForRole = useMemo<EventChannelId[]>(() => {
    if (teamAccess.effectiveRole === 'manager') {
      return [
        'dashboard',
        'checklist',
        'tasks',
        'projects',
        'teams',
        'garage',
        'calendar',
      ];
    }
    return [
      'dashboard',
      'checklist',
      'tasks',
      'projects',
      'teams',
      'garage',
      'calendar',
      'upcoming-events',
      'budget',
      'venues',
    ];
  }, [teamAccess.effectiveRole]);

  // Redirect back to dashboard if active channel is hidden for the active role
  useEffect(() => {
    if (!allowedChannelsForRole.includes(activeChannel)) {
      setActiveChannel('dashboard');
    }
  }, [allowedChannelsForRole, activeChannel]);

  const getActorIdentity = (): {
    actorRole: EventAccessRole;
    actorName: string;
  } => {
    const role = teamAccess.effectiveRole;
    if (role === 'admin') {
      const profileName = userProfile?.name?.trim();
      const name = profileName || userEmail?.split('@')[0] || 'Admin';
      return { actorRole: 'admin', actorName: name };
    }
    return {
      actorRole: 'manager',
      actorName: teamAccess.activeMemberLabel?.trim() || 'Manager',
    };
  };

  type ActivityLogSpec = {
    channel: EventChannelId;
    action: EventActivityAction;
    title: string;
    detail?: string;
  };

  const updateActiveEvent = (
    updater: (ev: ManagedEventItem) => ManagedEventItem,
    logSpec?:
      | ActivityLogSpec
      | ((prevEv: ManagedEventItem, nextEv: ManagedEventItem) => ActivityLogSpec | null)
  ) => {
    if (!activeEvent) return;
    let createdLogEntry: EventActivityLogEntry | null = null;
    const applyWithLog = (ev: ManagedEventItem): ManagedEventItem => {
      const nextEv = updater(ev);
      const resolved =
        typeof logSpec === 'function' ? logSpec(ev, nextEv) : logSpec;
      if (!resolved) return nextEv;
      const { actorRole, actorName } = getActorIdentity();
      const entry: EventActivityLogEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        actorRole,
        actorName: actorName.slice(0, 80),
        channel: resolved.channel,
        action: resolved.action,
        title: resolved.title.slice(0, 180),
        ...(resolved.detail ? { detail: resolved.detail.slice(0, 240) } : {}),
      };
      createdLogEntry = entry;
      return {
        ...nextEv,
        activityLogs: [entry, ...(nextEv.activityLogs || [])].slice(
          0,
          MAX_EVENT_ACTIVITY_LOGS
        ),
      };
    };

    if (teamAccess.isJoinedSharedSession) {
      const updated = applyWithLog(activeEvent);
      const changedKeys = diffEventChangedKeys(activeEvent, updated);
      teamAccess.commitSharedEvent(
        updated,
        changedKeys,
        createdLogEntry ? [createdLogEntry] : undefined
      );
      return;
    }
    const prevTarget = events.find((ev) => ev.id === activeEvent.id) || activeEvent;
    const updatedTarget = applyWithLog(prevTarget);
    const changedKeys = diffEventChangedKeys(prevTarget, updatedTarget);
    const next = events.map((ev) =>
      ev.id === activeEvent.id ? updatedTarget : ev
    );
    commitEvents(next, {
      eventId: activeEvent.id,
      changedKeys,
      addedLogs: createdLogEntry ? [createdLogEntry] : undefined,
    });
  };

  // Automatically add newly joined invite accounts into the event's Teams list
  // so the Admin can decide/edit their role or category later.
  useEffect(() => {
    if (
      !canManageAdmin ||
      teamAccess.isJoinedSharedSession ||
      !ownedActiveEvent ||
      teamAccess.workspaceMembers.length === 0
    ) {
      return;
    }
    const existingMembers = ownedActiveEvent.teamMembers || DEFAULT_TEAM_MEMBERS;
    const missing = teamAccess.workspaceMembers.filter((mem) => {
      const syncKey = `${ownedActiveEvent.id}:${mem.uid}`;
      if (autoSyncedJoinedMembersRef.current.has(syncKey)) return false;
      const memEmail = (mem.email || '').trim().toLowerCase();
      const alreadyExists = existingMembers.some(
        (m) =>
          m.memberUid === mem.uid ||
          m.id === `tm-joined-${mem.uid}` ||
          (memEmail && m.email && m.email.trim().toLowerCase() === memEmail)
      );
      if (alreadyExists) {
        autoSyncedJoinedMembersRef.current.add(syncKey);
        return false;
      }
      return true;
    });
    if (missing.length === 0) return;

    missing.forEach((mem) => {
      autoSyncedJoinedMembersRef.current.add(`${ownedActiveEvent.id}:${mem.uid}`);
    });

    const newEntries: EventTeamMemberItem[] = missing.map((mem) => ({
      id: `tm-joined-${mem.uid}`,
      name: (mem.name || mem.email?.split('@')[0] || 'Team Member').trim(),
      role: 'Joined Member',
      category: 'Managers',
      department: 'Operations',
      phone: '',
      availability: 'Available',
      memberUid: mem.uid,
      email: mem.email || '',
    }));

    const { actorRole, actorName } = getActorIdentity();
    const newLogs: EventActivityLogEntry[] = newEntries.map((entry) => ({
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actorRole,
      actorName: actorName.slice(0, 80),
      channel: 'teams',
      action: 'created',
      title: `Joined via invite: ${entry.name}`,
      detail: entry.email
        ? `${entry.email} · Added to Managers (edit role in Teams)`
        : 'Added to Managers (edit role in Teams)',
    }));

    const currentCats = ownedActiveEvent.teamCategories || DEFAULT_TEAM_CATEGORIES;
    const nextCats = currentCats.includes('Managers')
      ? currentCats
      : ['Managers', ...currentCats];
    const updatedTarget: ManagedEventItem = {
      ...ownedActiveEvent,
      teamCategories: nextCats,
      teamMembers: [...newEntries, ...existingMembers],
      activityLogs: [
        ...newLogs,
        ...(ownedActiveEvent.activityLogs || []),
      ].slice(0, MAX_EVENT_ACTIVITY_LOGS),
    };
    const changedKeys = diffEventChangedKeys(ownedActiveEvent, updatedTarget);
    const next = events.map((ev) =>
      ev.id === ownedActiveEvent.id ? updatedTarget : ev
    );
    commitEvents(next, {
      eventId: ownedActiveEvent.id,
      changedKeys,
      addedLogs: newLogs,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    canManageAdmin,
    teamAccess.isJoinedSharedSession,
    teamAccess.workspaceMembers,
    ownedActiveEvent?.id,
    ownedActiveEvent?.teamMembers,
  ]);

  const handleAddWorkerByName = (
    rawName: string,
    rawRole?: string,
    rawCategory?: string
  ) => {
    if (!canManageAdmin) return;
    const trimmed = rawName.trim();
    if (!trimmed || !activeEvent) return;
    const chosenCat = (rawCategory || 'Workers').trim() || 'Workers';
    const chosenRole =
      (rawRole || '').trim() ||
      (chosenCat === 'Managers' ? 'Event Manager' : 'Worker');
    const item: EventTeamMemberItem = {
      id: `tm-w-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: trimmed.slice(0, 120),
      role: chosenRole.slice(0, 80),
      category: chosenCat.slice(0, 60),
      department: 'Field',
      phone: '',
      availability: 'Available',
    };
    updateActiveEvent(
      (ev) => {
        const currentCats = ev.teamCategories || DEFAULT_TEAM_CATEGORIES;
        const nextCats = currentCats.includes(chosenCat)
          ? currentCats
          : [...currentCats, chosenCat];
        return {
          ...ev,
          teamCategories: nextCats,
          teamMembers: [item, ...(ev.teamMembers || DEFAULT_TEAM_MEMBERS)],
        };
      },
      {
        channel: 'teams',
        action: 'created',
        title: `Added worker: ${item.name}`,
        detail: 'Workers (name only · no account needed)',
      }
    );
  };

  const activityLogs = useMemo(
    () =>
      Array.isArray(activeEvent?.activityLogs) ? activeEvent.activityLogs : [],
    [activeEvent?.activityLogs]
  );

  const markAllUpdatesRead = () => {
    const nowIso = new Date().toISOString();
    setLastSeenUpdatesAt(nowIso);
    try {
      localStorage.setItem(updatesSeenStorageKey, nowIso);
    } catch {
      // ignore storage errors
    }
  };

  const unreadUpdatesCount = useMemo(() => {
    if (bottomTab === 'updates' && !mobileShowDetail) return 0;
    const seenMs = Date.parse(lastSeenUpdatesAt) || 0;
    return activityLogs.filter((entry) => (Date.parse(entry.timestamp) || 0) > seenMs)
      .length;
  }, [activityLogs, bottomTab, lastSeenUpdatesAt, mobileShowDetail]);

  const totalUnreadNotifications =
    unreadUpdatesCount + teamAccess.pendingEmailInvites.length;

  useEffect(() => {
    if (bottomTab !== 'updates' || mobileShowDetail) return;
    markAllUpdatesRead();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bottomTab, activityLogs.length, updatesSeenStorageKey, mobileShowDetail]);

  // Real-time in-app toast when new updates arrive from the other role (Admin -> Manager or Manager -> Admin)
  useEffect(() => {
    const eventKey = activeEvent?.id
      ? `${activeEvent.id}:${teamAccess.effectiveRole}`
      : '';
    if (!eventKey) {
      toastInitializedEventIdRef.current = '';
      seenToastLogIdsRef.current.clear();
      return;
    }

    if (toastInitializedEventIdRef.current !== eventKey) {
      toastInitializedEventIdRef.current = eventKey;
      seenToastLogIdsRef.current = new Set(activityLogs.map((l) => l.id));
      return;
    }

    const unseenFromOtherRole = activityLogs.filter(
      (entry) =>
        !seenToastLogIdsRef.current.has(entry.id) &&
        entry.actorRole !== teamAccess.effectiveRole
    );

    activityLogs.forEach((entry) => {
      seenToastLogIdsRef.current.add(entry.id);
    });

    if (unseenFromOtherRole.length > 0) {
      const latest = unseenFromOtherRole[0];
      setLiveToast({
        id: latest.id,
        kind: 'log',
        title: latest.title,
        subtitle: latest.detail || `${latest.actorName} updated this event`,
        channel: latest.channel,
        actorLabel: latest.actorRole === 'admin' ? 'Admin' : 'Manager',
      });
    }
  }, [activeEvent?.id, activityLogs, teamAccess.effectiveRole]);

  // Real-time in-app toast when a new pre-approved Gmail invite arrives while signed in
  useEffect(() => {
    const uid = firebaseUser?.uid || '';
    if (!uid || firebaseUser?.isAnonymous) {
      inviteToastInitializedUidRef.current = '';
      seenInviteCodesRef.current.clear();
      return;
    }
    const invites = teamAccess.pendingEmailInvites;
    if (inviteToastInitializedUidRef.current !== uid) {
      inviteToastInitializedUidRef.current = uid;
      seenInviteCodesRef.current = new Set(invites.map((i) => i.code));
      return;
    }
    const freshInvite = invites.find((i) => !seenInviteCodesRef.current.has(i.code));
    invites.forEach((i) => seenInviteCodesRef.current.add(i.code));
    if (freshInvite) {
      setLiveToast({
        id: `inv-${freshInvite.code}`,
        kind: 'invite',
        title: `New event invite: "${freshInvite.eventTitle}"`,
        subtitle: `Open Settings → Groups & Invites to Accept or Deny`,
        actorLabel: 'Invite',
      });
    }
  }, [firebaseUser?.uid, firebaseUser?.isAnonymous, teamAccess.pendingEmailInvites]);

  // Auto-dismiss live notification toast after 6 seconds
  useEffect(() => {
    if (!liveToast) return;
    const timer = window.setTimeout(() => {
      setLiveToast((prev) => (prev?.id === liveToast.id ? null : prev));
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [liveToast]);

  // Keep projectLead synced to a valid real Manager in the current event's Teams list
  useEffect(() => {
    if (!activeEvent) return;
    const members = activeEvent.teamMembers || [];
    if (members.length === 0) return;
    const hasExactMatch = members.some(
      (m) => m.name.trim().toLowerCase() === projectLead.trim().toLowerCase()
    );
    if (!hasExactMatch) {
      const firstMgr =
        members.find((m) => m.category === 'Managers' && m.memberUid) ||
        members.find((m) => m.category === 'Managers') ||
        members[0];
      if (firstMgr?.name) {
        setProjectLead(firstMgr.name);
      }
    }
  }, [activeEvent?.id, activeEvent?.teamMembers, projectLead]);

  const handleOpenNotificationChannel = (channel: EventChannelId) => {
    const target = allowedChannelsForRole.includes(channel)
      ? channel
      : 'dashboard';
    markAllUpdatesRead();
    setIsNotifOpen(false);
    setLiveToast(null);
    handleSelectChannel(target);
  };

  const myTeamMemberProfile = useMemo(() => {
    if (teamAccess.effectiveRole === 'admin') return undefined;
    const members = activeEvent?.teamMembers || DEFAULT_TEAM_MEMBERS;
    const currentUid = firebaseUser?.uid || '';
    if (currentUid) {
      const byUid = members.find((m) => m.memberUid && m.memberUid === currentUid);
      if (byUid) return byUid;
    }
    const currentEmail = (firebaseUser?.email || '').trim().toLowerCase();
    if (currentEmail) {
      const byEmail = members.find(
        (m) => m.email && m.email.trim().toLowerCase() === currentEmail
      );
      if (byEmail) return byEmail;
    }
    const label = teamAccess.activeMemberLabel.trim().toLowerCase();
    if (!label) return undefined;
    return members.find((m) => m.name.trim().toLowerCase() === label);
  }, [
    activeEvent?.teamMembers,
    firebaseUser?.uid,
    firebaseUser?.email,
    teamAccess.activeMemberLabel,
    teamAccess.effectiveRole,
  ]);

  const isProjectAssignedToCurrentManager = (proj: EventProjectItem): boolean => {
    if (canManageAdmin) return true;
    const currentUid = firebaseUser?.uid || '';
    if (proj.managerUid && currentUid) {
      return proj.managerUid === currentUid;
    }
    if (myTeamMemberProfile?.memberUid && proj.managerUid) {
      return proj.managerUid === myTeamMemberProfile.memberUid;
    }
    const mgrName = (proj.manager || proj.lead || '').trim().toLowerCase();
    if (!mgrName) return false;
    if (myTeamMemberProfile) {
      return mgrName === myTeamMemberProfile.name.trim().toLowerCase();
    }
    const label = teamAccess.activeMemberLabel.trim().toLowerCase();
    return Boolean(label) && mgrName === label;
  };

  const hasAssignedEventForManager = useMemo(() => {
    if (canManageAdmin) return true;
    const list = Array.isArray(activeEvent?.projects) ? activeEvent.projects : [];
    return list.some((proj) => isProjectAssignedToCurrentManager(proj));
  }, [
    canManageAdmin,
    activeEvent?.projects,
    firebaseUser?.uid,
    myTeamMemberProfile,
    teamAccess.activeMemberLabel,
  ]);

  // Managers automatically get View + Request Tools once an Event is assigned (never Edit/Add/Delete)
  const myGaragePermission: GaragePermission = canManageAdmin
    ? 'tools'
    : hasAssignedEventForManager
    ? 'tools'
    : 'view';

  const handleToggleMyShiftStatus = () => {
    if (!myTeamMemberProfile) return;
    const nextStatus =
      myTeamMemberProfile.availability === 'On Site' ? 'Available' : 'On Site';
    updateActiveEvent(
      (ev) => ({
        ...ev,
        teamMembers: (ev.teamMembers || DEFAULT_TEAM_MEMBERS).map((m) =>
          m.id === myTeamMemberProfile.id ? { ...m, availability: nextStatus } : m
        ),
      }),
      {
        channel: 'teams',
        action: 'status',
        title: `Updated shift status to ${nextStatus}`,
        detail: `${myTeamMemberProfile.name} · ${myTeamMemberProfile.role}`,
      }
    );
  };

  const myAssignedChecklistCount = useMemo(() => {
    const label = teamAccess.activeMemberLabel.trim().toLowerCase();
    if (!label || teamAccess.effectiveRole === 'admin') return 0;
    const firstToken = label.split(/\s+/)[0];
    return (activeEvent?.tasks || []).filter((t) => {
      if (t.completed) return false;
      const a = (t.assignee || '').toLowerCase();
      return a.includes(label) || (firstToken && a.includes(firstToken));
    }).length;
  }, [activeEvent?.tasks, teamAccess.activeMemberLabel, teamAccess.effectiveRole]);

  // Live computed summaries for all Event Channels (null-safe & memoized)
  const stats = useMemo(() => {
    const tasksList = Array.isArray(activeEvent?.tasks) ? activeEvent.tasks : [];
    const budgetList = Array.isArray(activeEvent?.budgetItems)
      ? activeEvent.budgetItems
      : [];
    const venuesList = Array.isArray(activeEvent?.venues) ? activeEvent.venues : [];
    const sessionsList = Array.isArray(activeEvent?.sessions)
      ? activeEvent.sessions
      : [];
    const subEventsList = Array.isArray(activeEvent?.subEvents)
      ? activeEvent.subEvents
      : [];
    const assignedList = Array.isArray(activeEvent?.assignedTasks)
      ? activeEvent.assignedTasks
      : [];
    const projectList = Array.isArray(activeEvent?.projects)
      ? activeEvent.projects
      : [];
    const teamList = Array.isArray(activeEvent?.teamMembers)
      ? activeEvent.teamMembers
      : [];
    const garageList = Array.isArray(activeEvent?.garageTools)
      ? activeEvent.garageTools
      : [];

    if (!activeEvent) {
      return {
        completedTasks: 0,
        totalTasks: 0,
        checklistPercent: 0,
        overdueTasksCount: 0,
        activeAssignedTasks: 0,
        doneAssignedTasks: 0,
        activeProjectsCount: 0,
        completedProjectsCount: 0,
        teamCount: 0,
        onSiteTeamCount: 0,
        availableGarageCount: 0,
        totalGarageCount: 0,
        garageIssuesCount: 0,
        confirmedSubEventsCount: 0,
        totalSubEventsCount: 0,
        upcomingTotalFee: 0,
        upcomingAdvanceTotal: 0,
        upcomingBalanceTotal: 0,
        spentBudget: 0,
        totalBudget: 0,
        budgetPercent: 0,
        primaryVenue: 'No event yet',
        primaryVenueDate: '—',
        latestSyncTitle: 'No sessions scheduled',
        upcomingSummary: '0 upcoming events scheduled',
      };
    }

    const scopedProjects = canManageAdmin
      ? projectList
      : projectList.filter((p) => isProjectAssignedToCurrentManager(p));
    const scopedProjectIds = new Set(scopedProjects.map((p) => p.id));
    const scopedTasks = canManageAdmin
      ? tasksList
      : tasksList.filter((t) => t.projectId && scopedProjectIds.has(t.projectId));
    const mgrLabel = teamAccess.activeMemberLabel.trim().toLowerCase();
    const mgrToken = mgrLabel.split(/\s+/)[0] || '';
    const scopedAssigned = canManageAdmin
      ? assignedList
      : assignedList.filter((t) => {
          const a = (t.assignee || '').toLowerCase();
          return (
            Boolean(mgrLabel) &&
            (a.includes(mgrLabel) || (Boolean(mgrToken) && a.includes(mgrToken)))
          );
        });

    const completedTasks = scopedTasks.filter((t) => t.completed).length;
    const totalTasks = scopedTasks.length;
    const checklistPercent =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    const overdueTasksCount = scopedTasks.filter(
      (t) => getTaskDeadlineStatus(t, nowTick).isOverdue
    ).length;

    const activeAssignedTasks = scopedAssigned.filter(
      (t) => t.status !== 'Done'
    ).length;
    const doneAssignedTasks = scopedAssigned.filter(
      (t) => t.status === 'Done'
    ).length;

    const activeProjectsCount = scopedProjects.filter(
      (p) => p.status !== 'Completed'
    ).length;
    const completedProjectsCount = scopedProjects.filter(
      (p) => p.status === 'Completed'
    ).length;

    const teamCount = teamList.length;
    const onSiteTeamCount = teamList.filter(
      (m) => m.availability === 'On Site'
    ).length;

    const availableGarageCount = garageList.filter(
      (g) => g.status === 'Available'
    ).length;
    const totalGarageCount = garageList.length;
    const garageIssuesCount = garageList.filter(
      (g) => (g.health || 'Good') !== 'Good'
    ).length;

    const confirmedSubEventsCount = subEventsList.filter(
      (s) => s.status === 'Confirmed'
    ).length;
    const totalSubEventsCount = subEventsList.length;

    const upcomingTotalFee = subEventsList.reduce(
      (sum, s) => sum + Math.max(0, Number(s.totalAmount) || 0),
      0
    );
    const upcomingAdvanceTotal = subEventsList.reduce(
      (sum, s) => sum + Math.max(0, Number(s.advancePaid) || 0),
      0
    );
    const upcomingBalanceTotal = subEventsList.reduce((sum, s) => {
      const total = Math.max(0, Number(s.totalAmount) || 0);
      const adv = Math.max(0, Number(s.advancePaid) || 0);
      return sum + Math.max(0, total - adv);
    }, 0);

    const spentBudget = budgetList.reduce(
      (sum, b) => sum + (Number(b.amount) || 0),
      0
    );
    const totalBudget = Math.max(1, Number(activeEvent.totalBudgetLimit) || 60000);
    const budgetPercent = Math.min(100, Math.round((spentBudget / totalBudget) * 100));

    const primaryVenueObj =
      venuesList.find((v) => v.isPrimary || v.status === 'Confirmed') ||
      venuesList[0];

    const primaryVenue = primaryVenueObj?.name || activeEvent.venueName || 'Royal Hall';
    const primaryVenueDate = primaryVenueObj?.bookedDate || activeEvent.date || 'Upcoming';

    const syncSession =
      sessionsList.find((s) =>
        s.title.toLowerCase().includes('sync')
      ) || sessionsList[sessionsList.length - 1];

    const latestSyncTitle = syncSession
      ? syncSession.title
      : 'No sessions scheduled';

    const upcomingSummary =
      totalSubEventsCount > 0
        ? `${confirmedSubEventsCount} confirmed · ${totalSubEventsCount} scheduled`
        : 'No upcoming events scheduled';

    return {
      completedTasks,
      totalTasks,
      checklistPercent,
      overdueTasksCount,
      activeAssignedTasks,
      doneAssignedTasks,
      activeProjectsCount,
      completedProjectsCount,
      teamCount,
      onSiteTeamCount,
      availableGarageCount,
      totalGarageCount,
      garageIssuesCount,
      confirmedSubEventsCount,
      totalSubEventsCount,
      upcomingTotalFee,
      upcomingAdvanceTotal,
      upcomingBalanceTotal,
      spentBudget,
      totalBudget,
      budgetPercent,
      primaryVenue,
      primaryVenueDate,
      latestSyncTitle,
      upcomingSummary,
    };
  }, [
    activeEvent,
    nowTick,
    canManageAdmin,
    firebaseUser?.uid,
    myTeamMemberProfile,
    teamAccess.activeMemberLabel,
  ]);

  // Precomputed metrics for the dedicated Garage Dashboard (Availability & Tool Health strictly separate)
  const garageDashboard = useMemo(() => {
    const tools = (
      Array.isArray(activeEvent?.garageTools) ? activeEvent.garageTools : []
    ).map((g) => {
      const counts = getGarageToolCounts(g);
      return {
        ...g,
        quantity: counts.total,
        inUseCount: counts.inUse,
        availableCount: counts.available,
        status: counts.available > 0 ? ('Available' as const) : ('In Use' as const),
        health: (g.health || 'Good') as EventGarageToolHealth,
      };
    });

    const totalTools = tools.length;
    const totalUnits = tools.reduce((sum, g) => sum + g.quantity, 0);
    const availableUnits = tools.reduce((sum, g) => sum + g.availableCount, 0);
    const inUseUnits = tools.reduce((sum, g) => sum + g.inUseCount, 0);
    const availableCount = tools.filter((g) => g.availableCount > 0).length;
    const inUseCount = tools.filter((g) => g.inUseCount > 0).length;
    const goodCount = tools.filter((g) => g.health === 'Good').length;
    const needServiceCount = tools.filter(
      (g) => g.health === 'Need Service'
    ).length;
    const dirtyCount = tools.filter((g) => g.health === 'Dirty').length;
    const brokenCount = tools.filter((g) => g.health === 'Broken').length;
    const issuesCount = needServiceCount + dirtyCount + brokenCount;
    const availabilityPercent =
      totalUnits > 0 ? Math.round((availableUnits / totalUnits) * 100) : 0;
    const healthPercent =
      totalTools > 0 ? Math.round((goodCount / totalTools) * 100) : 0;

    const healthSeverityRank: Record<EventGarageToolHealth, number> = {
      Broken: 0,
      'Need Service': 1,
      Dirty: 2,
      Good: 3,
    };

    const flaggedTools = tools
      .filter((g) => g.health !== 'Good')
      .sort(
        (a, b) => healthSeverityRank[a.health] - healthSeverityRank[b.health]
      );

    const categoryMap = new Map<
      string,
      { category: string; count: number; units: number; issues: number }
    >();
    tools.forEach((g) => {
      const key = g.category || 'Equipment';
      const prev = categoryMap.get(key) || {
        category: key,
        count: 0,
        units: 0,
        issues: 0,
      };
      prev.count += 1;
      prev.units += Math.max(1, Number(g.quantity) || 1);
      if (g.health !== 'Good') prev.issues += 1;
      categoryMap.set(key, prev);
    });
    const categories = Array.from(categoryMap.values()).sort(
      (a, b) => b.count - a.count
    );

    return {
      tools,
      totalTools,
      totalUnits,
      availableUnits,
      inUseUnits,
      availableCount,
      inUseCount,
      goodCount,
      needServiceCount,
      dirtyCount,
      brokenCount,
      issuesCount,
      availabilityPercent,
      healthPercent,
      flaggedTools,
      categories,
    };
  }, [activeEvent]);

  // Precomputed slices for the Kanso Dashboard so typing in search/inputs never recomputes
  const dashboardSlices = useMemo(() => {
    const allTasks = Array.isArray(activeEvent?.tasks) ? activeEvent.tasks : [];
    const incompleteTasks = allTasks.filter((t) => !t.completed);

    const overdueChecklist = incompleteTasks
      .filter((t) => getTaskDeadlineStatus(t, nowTick).isOverdue)
      .sort(
        (a, b) =>
          (Date.parse(a.deadlineAt || '') || 0) -
          (Date.parse(b.deadlineAt || '') || 0)
      );

    const activeTimedChecklist = incompleteTasks
      .filter((t) => {
        const status = getTaskDeadlineStatus(t, nowTick);
        return status.hasDeadline && !status.isOverdue;
      })
      .sort(
        (a, b) =>
          (Date.parse(a.deadlineAt || '') || 0) -
          (Date.parse(b.deadlineAt || '') || 0)
      )
      .slice(0, 3);

    const pendingChecklist = [...incompleteTasks]
      .sort((a, b) => {
        const aDeadline = a.deadlineAt ? Date.parse(a.deadlineAt) : Infinity;
        const bDeadline = b.deadlineAt ? Date.parse(b.deadlineAt) : Infinity;
        return aDeadline - bDeadline;
      })
      .slice(0, 4);

    const upcomingEventsPreview = (activeEvent?.subEvents || []).slice(0, 3);
    const activeProjectsPreview = (
      Array.isArray(activeEvent?.projects) ? activeEvent.projects : []
    ).slice(0, 4);

    return {
      overdueChecklist,
      activeTimedChecklist,
      pendingChecklist,
      upcomingEventsPreview,
      activeProjectsPreview,
    };
  }, [activeEvent, nowTick]);

  // All Event Channels (including Tasks, Projects, Teams, and Garage)
  const channelRows = useMemo(
    () => [
      {
        id: 'dashboard' as EventChannelId,
        title: 'Dashboard',
        verified: true,
        time: 'Live',
        hasBlueTicks: false,
        hasPhotoIcon: false,
        subtitle:
          stats.overdueTasksCount > 0
            ? `${stats.overdueTasksCount} overdue reminder${
                stats.overdueTasksCount > 1 ? 's' : ''
              } · ${stats.checklistPercent}% checklist`
            : stats.totalTasks > 0 && stats.completedTasks === stats.totalTasks
            ? 'All checklist tasks completed'
            : `${stats.checklistPercent}% checklist · ${stats.activeProjectsCount} active projects`,
        circleBg: 'bg-[#7c64f4]',
        icon: <BarChart3 className="w-6 h-6 text-white" />,
      },
      {
        id: 'checklist' as EventChannelId,
        title: 'Checklist',
        verified: false,
        time: '8:59 am',
        hasBlueTicks: true,
        hasPhotoIcon: true,
        subtitle:
          stats.overdueTasksCount > 0
            ? `${stats.overdueTasksCount} overdue · ${stats.completedTasks}/${stats.totalTasks} completed`
            : `${stats.completedTasks}/${stats.totalTasks} tasks completed`,
        circleBg: 'bg-[#43b554]',
        icon: <ListChecks className="w-6 h-6 text-white" />,
      },
      {
        id: 'tasks' as EventChannelId,
        title: 'Tasks',
        verified: false,
        time: '8:45 am',
        hasBlueTicks: true,
        hasPhotoIcon: false,
        subtitle: `${stats.activeAssignedTasks} active tasks · ${stats.doneAssignedTasks} completed`,
        circleBg: 'bg-[#0ea5e9]',
        icon: <ClipboardList className="w-6 h-6 text-white" />,
      },
      {
        id: 'projects' as EventChannelId,
        title: 'Events',
        verified: false,
        time: '8:30 am',
        hasBlueTicks: true,
        hasPhotoIcon: false,
        subtitle: `${stats.activeProjectsCount} active events on track`,
        circleBg: 'bg-[#6366f1]',
        icon: <FolderKanban className="w-6 h-6 text-white" />,
      },
      {
        id: 'teams' as EventChannelId,
        title: 'Teams',
        verified: false,
        time: '8:15 am',
        hasBlueTicks: true,
        hasPhotoIcon: false,
        subtitle: `${stats.teamCount} team members · ${stats.onSiteTeamCount} on site`,
        circleBg: 'bg-[#ec4899]',
        icon: <UsersRound className="w-6 h-6 text-white" />,
      },
      {
        id: 'garage' as EventChannelId,
        title: 'Garage',
        verified: false,
        time: '8:05 am',
        hasBlueTicks: true,
        hasPhotoIcon: false,
        subtitle:
          stats.garageIssuesCount > 0
            ? `${stats.availableGarageCount}/${stats.totalGarageCount} available · ${stats.garageIssuesCount} need attention`
            : `${stats.availableGarageCount}/${stats.totalGarageCount} tools & equipment ready`,
        circleBg: 'bg-[#f59e0b]',
        icon: <Wrench className="w-6 h-6 text-white" />,
      },
      {
        id: 'calendar' as EventChannelId,
        title: 'Calendar',
        verified: false,
        time: 'Yesterday',
        hasBlueTicks: true,
        hasPhotoIcon: false,
        subtitle: stats.latestSyncTitle,
        circleBg: 'bg-[#cc444b]',
        icon: <Calendar className="w-6 h-6 text-white" />,
      },
      {
        id: 'upcoming-events' as EventChannelId,
        title: 'Upcoming Events',
        verified: false,
        time: 'Yesterday',
        hasBlueTicks: true,
        hasPhotoIcon: false,
        subtitle:
          canManageAdmin && stats.upcomingBalanceTotal > 0
            ? `${stats.upcomingSummary} · Bal ${currencySymbol}${stats.upcomingBalanceTotal.toLocaleString('en-IN')}`
            : stats.upcomingSummary,
        circleBg: 'bg-[#e86333]',
        icon: <CalendarCheck2 className="w-6 h-6 text-white" />,
      },
      {
        id: 'budget' as EventChannelId,
        title: 'Budget',
        verified: false,
        time: 'Yesterday',
        hasBlueTicks: true,
        hasPhotoIcon: false,
        subtitle: `Spent ${currencySymbol}${stats.spentBudget.toLocaleString('en-IN')} of ${currencySymbol}${stats.totalBudget.toLocaleString('en-IN')} budget`,
        circleBg: 'bg-[#dfca48]',
        icon: <Banknote className="w-6 h-6 text-[#5c4f0a]" />,
      },
      {
        id: 'venues' as EventChannelId,
        title: 'Venues',
        verified: false,
        time: 'Yesterday',
        hasBlueTicks: true,
        hasPhotoIcon: false,
        subtitle: `${stats.primaryVenue} - confirmed for ${stats.primaryVenueDate}`,
        circleBg: 'bg-[#48b258]',
        icon: <MapPin className="w-6 h-6 text-white" />,
      },
    ].filter((row) => allowedChannelsForRole.includes(row.id)),
    [stats, currencySymbol, allowedChannelsForRole]
  );

  const filteredChannelRows = channelRows;

  const handleSelectChannel = (id: EventChannelId) => {
    setActiveChannel(id);
    setMobileShowDetail(true);
  };

  // Handlers for Checklist
  const handleToggleTask = (taskId: string) => {
    if (!canManageAdmin) {
      const target = (activeEvent?.tasks || []).find((t) => t.id === taskId);
      const allowedProjIds = new Set(visibleProjectsList.map((p) => p.id));
      if (!target?.projectId || !allowedProjIds.has(target.projectId)) return;
    }
    updateActiveEvent(
      (ev) => ({
        ...ev,
        tasks: ev.tasks.map((t) =>
          t.id === taskId ? { ...t, completed: !t.completed } : t
        ),
      }),
      (prevEv) => {
        const target = prevEv.tasks.find((t) => t.id === taskId);
        if (!target) return null;
        const willComplete = !target.completed;
        return {
          channel: 'checklist',
          action: willComplete ? 'completed' : 'reopened',
          title: willComplete
            ? `Completed checklist: "${target.title}"`
            : `Reopened checklist: "${target.title}"`,
          detail: [
            target.assignee ? `Assignee: ${target.assignee}` : '',
            target.projectName ? `Project: ${target.projectName}` : '',
          ]
            .filter(Boolean)
            .join(' · '),
        };
      }
    );
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdmin) return;
    if (!newTaskTitle.trim()) return;

    const currentProjects = activeEvent?.projects || DEFAULT_EVENT_PROJECTS;
    const currentTeam = activeEvent?.teamMembers || DEFAULT_TEAM_MEMBERS;
    const matchedProject = newTaskProjectId
      ? currentProjects.find((p) => p.id === newTaskProjectId)
      : undefined;
    const matchedMember = newTaskAssignee
      ? currentTeam.find((m) => m.name === newTaskAssignee)
      : undefined;
    const deadlineAt = computeDeadlineIso(
      newTaskTimePreset,
      newTaskCustomDeadline
    );

    const item: EventTaskItem = {
      id: `t-${Date.now()}`,
      title: newTaskTitle.trim(),
      assignee: matchedMember?.name || newTaskAssignee.trim() || 'Event Team',
      ...(matchedMember?.category
        ? { assigneeRole: matchedMember.category }
        : {}),
      ...(matchedProject
        ? { projectId: matchedProject.id, projectName: matchedProject.name }
        : {}),
      ...(deadlineAt ? { deadlineAt } : {}),
      dueTime: deadlineAt ? formatDeadlineDisplay(deadlineAt) : 'No limit',
      completed: false,
      category: matchedProject ? matchedProject.name : 'General',
    };
    updateActiveEvent(
      (ev) => ({
        ...ev,
        tasks: [item, ...ev.tasks],
      }),
      {
        channel: 'checklist',
        action: 'created',
        title: `Added checklist item: "${item.title}"`,
        detail: [
          `Assigned to ${item.assignee}`,
          matchedProject ? `Project: ${matchedProject.name}` : '',
          deadlineAt ? `Due: ${item.dueTime}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      }
    );
    setNewTaskTitle('');
    setNewTaskProjectId('');
    setNewTaskAssignee('');
    setNewTaskTimePreset('');
    setNewTaskCustomDeadline('');
    setNowTick(Date.now());
  };

  const handleStartEditTask = (task: EventTaskItem) => {
    if (!canManageAdmin) return;
    setEditingTaskId(task.id);
    setEditTaskTitle(task.title);
    setEditTaskProjectId(task.projectId || '');
    setEditTaskAssignee(
      task.assignee && task.assignee !== 'Event Team' ? task.assignee : ''
    );
    if (task.deadlineAt) {
      setEditTaskTimePreset('custom');
      setEditTaskCustomDeadline(toDatetimeLocalValue(task.deadlineAt));
    } else {
      setEditTaskTimePreset('');
      setEditTaskCustomDeadline('');
    }
  };

  const handleCancelEditTask = () => {
    setEditingTaskId(null);
    setEditTaskTitle('');
    setEditTaskProjectId('');
    setEditTaskAssignee('');
    setEditTaskTimePreset('');
    setEditTaskCustomDeadline('');
  };

  const handleSaveEditTask = (taskId: string) => {
    if (!canManageAdmin) return;
    if (!editTaskTitle.trim()) return;
    const currentProjects = activeEvent?.projects || DEFAULT_EVENT_PROJECTS;
    const currentTeam = activeEvent?.teamMembers || DEFAULT_TEAM_MEMBERS;
    const matchedProject = editTaskProjectId
      ? currentProjects.find((p) => p.id === editTaskProjectId)
      : undefined;
    const matchedMember = editTaskAssignee
      ? currentTeam.find((m) => m.name === editTaskAssignee)
      : undefined;
    const deadlineAt = computeDeadlineIso(
      editTaskTimePreset,
      editTaskCustomDeadline
    );
    const nextAssignee =
      matchedMember?.name || editTaskAssignee.trim() || 'Event Team';
    const nextTitle = editTaskTitle.trim();

    updateActiveEvent(
      (ev) => ({
        ...ev,
        tasks: ev.tasks.map((t) => {
          if (t.id !== taskId) return t;
          const updated: EventTaskItem = {
            id: t.id,
            title: nextTitle,
            assignee: nextAssignee,
            dueTime: deadlineAt ? formatDeadlineDisplay(deadlineAt) : 'No limit',
            completed: t.completed,
            category: matchedProject ? matchedProject.name : 'General',
          };
          if (matchedMember?.category) {
            updated.assigneeRole = matchedMember.category;
          }
          if (matchedProject) {
            updated.projectId = matchedProject.id;
            updated.projectName = matchedProject.name;
          }
          if (deadlineAt) {
            updated.deadlineAt = deadlineAt;
          }
          return updated;
        }),
      }),
      {
        channel: 'checklist',
        action: 'updated',
        title: `Updated checklist item: "${nextTitle}"`,
        detail: [
          `Assignee: ${nextAssignee}`,
          matchedProject ? `Project: ${matchedProject.name}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      }
    );
    handleCancelEditTask();
    setNowTick(Date.now());
  };

  const handleDeleteTask = (taskId: string) => {
    if (!canManageAdmin) return;
    if (editingTaskId === taskId) {
      handleCancelEditTask();
    }
    updateActiveEvent(
      (ev) => ({
        ...ev,
        tasks: ev.tasks.filter((t) => t.id !== taskId),
      }),
      (prevEv) => {
        const target = prevEv.tasks.find((t) => t.id === taskId);
        if (!target) return null;
        return {
          channel: 'checklist',
          action: 'deleted',
          title: `Removed checklist item: "${target.title}"`,
          detail: target.assignee ? `Assignee: ${target.assignee}` : undefined,
        };
      }
    );
  };

  // Handlers for Tasks Channel (Assigned Tasks)
  const handleAddAssignedTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdmin) return;
    if (!newAssignedTitle.trim()) return;
    const item: EventAssignedTaskItem = {
      id: `at-${Date.now()}`,
      title: newAssignedTitle.trim(),
      assignee: newAssignedOwner.trim() || 'Aarav Mehta',
      priority: newAssignedPriority,
      status: 'To Do',
      dueDate: 'Dec 20 · 10:00 AM',
    };
    updateActiveEvent(
      (ev) => ({
        ...ev,
        assignedTasks: [item, ...(ev.assignedTasks || DEFAULT_ASSIGNED_TASKS)],
      }),
      {
        channel: 'tasks',
        action: 'assigned',
        title: `Assigned task: "${item.title}"`,
        detail: `To ${item.assignee} · ${item.priority} priority`,
      }
    );
    setNewAssignedTitle('');
    setNewAssignedOwner('');
  };

  const handleCycleAssignedStatus = (id: string) => {
    if (!canManageAdmin) return;
    const order: EventAssignedTaskItem['status'][] = [
      'To Do',
      'In Progress',
      'Done',
    ];
    updateActiveEvent(
      (ev) => ({
        ...ev,
        assignedTasks: (ev.assignedTasks || DEFAULT_ASSIGNED_TASKS).map((t) => {
          if (t.id !== id) return t;
          const nextStatus =
            order[(order.indexOf(t.status) + 1) % order.length];
          return { ...t, status: nextStatus };
        }),
      }),
      (prevEv) => {
        const target = (prevEv.assignedTasks || DEFAULT_ASSIGNED_TASKS).find(
          (t) => t.id === id
        );
        if (!target) return null;
        const nextStatus =
          order[(order.indexOf(target.status) + 1) % order.length];
        return {
          channel: 'tasks',
          action: nextStatus === 'Done' ? 'completed' : 'status',
          title:
            nextStatus === 'Done'
              ? `Completed task: "${target.title}"`
              : `Moved task "${target.title}" to ${nextStatus}`,
          detail: `Assignee: ${target.assignee} · ${target.status} → ${nextStatus}`,
        };
      }
    );
  };

  const handleDeleteAssignedTask = (id: string) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        assignedTasks: (ev.assignedTasks || DEFAULT_ASSIGNED_TASKS).filter(
          (t) => t.id !== id
        ),
      }),
      (prevEv) => {
        const target = (prevEv.assignedTasks || DEFAULT_ASSIGNED_TASKS).find(
          (t) => t.id === id
        );
        if (!target) return null;
        return {
          channel: 'tasks',
          action: 'deleted',
          title: `Removed task: "${target.title}"`,
          detail: `Assignee: ${target.assignee}`,
        };
      }
    );
  };

  // Helper to build a Teams chat announcement when a project is created or updated
  const buildTeamsProjectAnnouncement = (proj: EventProjectItem): ChatNoteEntry => {
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const managerName = proj.manager || proj.lead || 'Aarav Mehta';
    const workerNames =
      proj.workers && proj.workers.length > 0
        ? proj.workers.join(', ')
        : 'All On-Site Workers';
    return {
      id: `cn-team-proj-${Date.now()}`,
      channel: 'teams',
      text: `📋 Project Active: "${proj.name}" (${proj.deadline}) — Manager: ${managerName} | Workers Assigned: ${workerNames}. Details: ${proj.summary}`,
      timestamp: nowTime,
    };
  };

  const resolveManagerMemberUid = (
    managerName: string,
    teamMembers: EventTeamMemberItem[]
  ): string | undefined => {
    const target = managerName.trim().toLowerCase();
    if (!target) return undefined;
    const fromTeam = teamMembers.find(
      (m) => m.name.trim().toLowerCase() === target && Boolean(m.memberUid)
    );
    if (fromTeam?.memberUid) return fromTeam.memberUid;
    const fromWorkspace = teamAccess.workspaceMembers.find(
      (wm) =>
        (wm.name || '').trim().toLowerCase() === target ||
        (wm.email || '').trim().toLowerCase() === target
    );
    if (fromWorkspace?.uid) return fromWorkspace.uid;
    return undefined;
  };

  const getDefaultManagerOption = (
    teamMembers: EventTeamMemberItem[]
  ): { name: string; uid?: string } => {
    const joinedInTeam = teamMembers.find(
      (m) => m.category === 'Managers' && Boolean(m.memberUid)
    );
    if (joinedInTeam) {
      return { name: joinedInTeam.name, uid: joinedInTeam.memberUid };
    }
    const workspaceMgr = teamAccess.workspaceMembers[0];
    if (workspaceMgr) {
      return {
        name:
          (workspaceMgr.name || workspaceMgr.email?.split('@')[0] || 'Manager').trim(),
        uid: workspaceMgr.uid,
      };
    }
    const firstMgr = teamMembers.find((m) => m.category === 'Managers');
    if (firstMgr) {
      return { name: firstMgr.name, uid: firstMgr.memberUid };
    }
    if (teamMembers[0]) {
      return { name: teamMembers[0].name, uid: teamMembers[0].memberUid };
    }
    return { name: 'Manager' };
  };

  // Handlers for Events Channel (internal key: projects)
  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdmin) return;
    if (!projectName.trim()) return;
    const currentMembers = activeEvent?.teamMembers || [];
    const fallbackMgr = getDefaultManagerOption(currentMembers);
    const assignedManager = projectLead.trim() || fallbackMgr.name;
    const matchedUid =
      resolveManagerMemberUid(assignedManager, currentMembers) ||
      (assignedManager === fallbackMgr.name ? fallbackMgr.uid : undefined);
    const defaultWorkerNames = currentMembers
      .filter((m) => m.category === 'Workers')
      .slice(0, 2)
      .map((m) => m.name);
    const assignedWorkers =
      projectWorkers.length > 0
        ? projectWorkers
        : defaultWorkerNames.length > 0
        ? defaultWorkerNames
        : [];
    const item: EventProjectItem = {
      id: `prj-${Date.now()}`,
      name: projectName.trim(),
      lead: assignedManager,
      manager: assignedManager,
      ...(matchedUid ? { managerUid: matchedUid } : {}),
      workers: assignedWorkers,
      status: 'Active',
      shippingStatus: 'preparing',
      progress: 25,
      deadline: projectDeadline.trim() || 'Dec 20',
      summary: projectSummary.trim() || 'Confirmed event',
    };
    const teamAnnouncement = buildTeamsProjectAnnouncement(item);
    updateActiveEvent(
      (ev) => ({
        ...ev,
        projects: [item, ...(ev.projects || DEFAULT_EVENT_PROJECTS)],
        chatNotes: [...(ev.chatNotes || []), teamAnnouncement],
      }),
      {
        channel: 'projects',
        action: 'assigned',
        title: `Assigned new event: "${item.name}"`,
        detail: `Manager: ${assignedManager} · Workers: ${
          assignedWorkers.length > 0 ? assignedWorkers.join(', ') : 'None yet'
        } · Due ${item.deadline}`,
      }
    );
    setProjectTeamNotifiedId(item.id);
    setProjectName('');
    setProjectSummary('');
    setShowAddProjectModal(false);
  };

  const handleStartEditProject = (proj: EventProjectItem) => {
    if (!canManageAdmin) return;
    const fallbackMgr = getDefaultManagerOption(activeEvent?.teamMembers || []);
    setEditingProjectId(proj.id);
    setEditProjName(proj.name);
    setEditProjDeadline(proj.deadline);
    setEditProjSummary(proj.summary);
    setEditProjManager(proj.manager || proj.lead || fallbackMgr.name);
    setEditProjWorkers(proj.workers || []);
  };

  const handleToggleEditProjWorker = (workerName: string) => {
    if (!canManageAdmin) return;
    setEditProjWorkers((prev) =>
      prev.includes(workerName)
        ? prev.filter((w) => w !== workerName)
        : [...prev, workerName]
    );
  };

  const handleToggleNewModalWorker = (workerName: string) => {
    if (!canManageAdmin) return;
    setProjectWorkers((prev) =>
      prev.includes(workerName)
        ? prev.filter((w) => w !== workerName)
        : [...prev, workerName]
    );
  };

  const handleSaveProjectEditsAndNotifyTeams = (projId: string) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => {
        let updatedProjObj: EventProjectItem | null = null;
        const nextProjects = (ev.projects || DEFAULT_EVENT_PROJECTS).map((p) => {
          if (p.id !== projId) return p;
          const nextManagerName = editProjManager.trim() || p.lead;
          const matchedUid = resolveManagerMemberUid(
            nextManagerName,
            ev.teamMembers || []
          );
          const nextP: EventProjectItem = {
            ...p,
            name: editProjName.trim() || p.name,
            deadline: editProjDeadline.trim() || p.deadline,
            summary: editProjSummary.trim() || p.summary,
            lead: nextManagerName,
            manager: nextManagerName,
            ...(matchedUid ? { managerUid: matchedUid } : { managerUid: undefined }),
            workers: editProjWorkers,
          };
          updatedProjObj = nextP;
          return nextP;
        });

        const nextChatNotes = updatedProjObj
          ? [
              ...(ev.chatNotes || []),
              buildTeamsProjectAnnouncement(updatedProjObj),
            ]
          : ev.chatNotes || [];

        return {
          ...ev,
          projects: nextProjects,
          chatNotes: nextChatNotes,
        };
      },
      (_prevEv, nextEv) => {
        const updatedProj = (nextEv.projects || []).find((p) => p.id === projId);
        if (!updatedProj) return null;
        const workerSummary =
          updatedProj.workers && updatedProj.workers.length > 0
            ? updatedProj.workers.join(', ')
            : 'All Workers';
        return {
          channel: 'projects',
          action: 'updated',
          title: `Updated project: "${updatedProj.name}"`,
          detail: `Manager: ${updatedProj.manager || updatedProj.lead} · Workers: ${workerSummary}`,
        };
      }
    );
    setProjectTeamNotifiedId(projId);
    setEditingProjectId(null);
  };

  const handleIncrementProjectProgress = (id: string) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        projects: (ev.projects || DEFAULT_EVENT_PROJECTS).map((p) => {
          if (p.id !== id) return p;
          const nextProg = p.progress >= 100 ? 25 : Math.min(100, p.progress + 15);
          return {
            ...p,
            progress: nextProg,
            status: nextProg === 100 ? 'Completed' : 'Active',
          };
        }),
      }),
      (prevEv) => {
        const target = (prevEv.projects || DEFAULT_EVENT_PROJECTS).find(
          (p) => p.id === id
        );
        if (!target) return null;
        const nextProg =
          target.progress >= 100 ? 25 : Math.min(100, target.progress + 15);
        return {
          channel: 'projects',
          action: nextProg === 100 ? 'completed' : 'status',
          title:
            nextProg === 100
              ? `Completed project: "${target.name}"`
              : `Updated progress on "${target.name}" to ${nextProg}%`,
          detail: `Lead: ${target.manager || target.lead} · ${target.progress}% → ${nextProg}%`,
        };
      }
    );
  };

  const handleDeleteProject = (id: string) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        projects: (ev.projects || DEFAULT_EVENT_PROJECTS).filter(
          (p) => p.id !== id
        ),
      }),
      (prevEv) => {
        const target = (prevEv.projects || DEFAULT_EVENT_PROJECTS).find(
          (p) => p.id === id
        );
        if (!target) return null;
        return {
          channel: 'projects',
          action: 'deleted',
          title: `Removed project: "${target.name}"`,
          detail: `Lead: ${target.manager || target.lead}`,
        };
      }
    );
  };

  // Handlers for Teams Channel
  const handleAddTeamCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdmin) return;
    const trimmed = newTeamCategoryName.trim();
    if (!trimmed) return;
    updateActiveEvent(
      (ev) => {
        const currentCats = ev.teamCategories || DEFAULT_TEAM_CATEGORIES;
        if (
          currentCats.some((c) => c.toLowerCase() === trimmed.toLowerCase())
        ) {
          return ev;
        }
        return {
          ...ev,
          teamCategories: [...currentCats, trimmed],
        };
      },
      (prevEv) => {
        const currentCats = prevEv.teamCategories || DEFAULT_TEAM_CATEGORIES;
        if (currentCats.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
          return null;
        }
        return {
          channel: 'teams',
          action: 'created',
          title: `Added team group: "${trimmed}"`,
        };
      }
    );
    setSelectedTeamCategoryTab(trimmed);
    setMemberCategory(trimmed);
    setNewTeamCategoryName('');
    setShowNewCategoryInput(false);
  };

  const handleAddTeamMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdmin) return;
    if (!memberName.trim()) return;
    const chosenCat = memberCategory.trim() || 'Workers';
    const item: EventTeamMemberItem = {
      id: `tm-${Date.now()}`,
      name: memberName.trim(),
      role:
        memberRole.trim() ||
        (chosenCat === 'Managers' ? 'Event Manager' : 'Worker'),
      category: chosenCat,
      department: memberDept.trim() || 'Operations',
      phone: memberPhone.trim(),
      availability: 'On Site',
    };
    updateActiveEvent(
      (ev) => {
        const currentCats = ev.teamCategories || DEFAULT_TEAM_CATEGORIES;
        const nextCats = currentCats.includes(chosenCat)
          ? currentCats
          : [...currentCats, chosenCat];
        return {
          ...ev,
          teamCategories: nextCats,
          teamMembers: [item, ...(ev.teamMembers || DEFAULT_TEAM_MEMBERS)],
        };
      },
      {
        channel: 'teams',
        action: 'created',
        title: `Added team member: ${item.name}`,
        detail: `${item.role} · ${item.category} (${item.department})`,
      }
    );
    setMemberName('');
    setMemberRole('');
    setMemberPhone('');
    setShowAddMemberModal(false);
  };

  const handleChangeMemberCategory = (memberId: string, newCat: string) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        teamMembers: (ev.teamMembers || DEFAULT_TEAM_MEMBERS).map((m) =>
          m.id === memberId ? { ...m, category: newCat } : m
        ),
      }),
      (prevEv) => {
        const target = (prevEv.teamMembers || DEFAULT_TEAM_MEMBERS).find(
          (m) => m.id === memberId
        );
        if (!target || target.category === newCat) return null;
        return {
          channel: 'teams',
          action: 'updated',
          title: `Moved ${target.name} to ${newCat}`,
          detail: `${target.category} → ${newCat}`,
        };
      }
    );
  };

  const handleStartEditMemberRole = (member: EventTeamMemberItem) => {
    if (!canManageAdmin) return;
    setEditingMemberId(member.id);
    setEditMemberRole(member.role || (member.category === 'Managers' ? 'Event Manager' : 'Worker'));
    setEditMemberCategory(member.category || 'Workers');
  };

  const handleSaveMemberRole = (memberId: string) => {
    if (!canManageAdmin) return;
    const nextCat = editMemberCategory.trim() || 'Workers';
    const nextRole =
      editMemberRole.trim() || (nextCat === 'Managers' ? 'Event Manager' : 'Worker');
    updateActiveEvent(
      (ev) => {
        const currentCats = ev.teamCategories || DEFAULT_TEAM_CATEGORIES;
        const nextCats = currentCats.includes(nextCat)
          ? currentCats
          : [...currentCats, nextCat];
        return {
          ...ev,
          teamCategories: nextCats,
          teamMembers: (ev.teamMembers || DEFAULT_TEAM_MEMBERS).map((m) =>
            m.id === memberId
              ? { ...m, role: nextRole.slice(0, 80), category: nextCat.slice(0, 60) }
              : m
          ),
        };
      },
      (prevEv) => {
        const target = (prevEv.teamMembers || DEFAULT_TEAM_MEMBERS).find(
          (m) => m.id === memberId
        );
        if (!target) return null;
        if (target.role === nextRole && target.category === nextCat) return null;
        return {
          channel: 'teams',
          action: 'updated',
          title: `Updated role for ${target.name}`,
          detail: `${target.role} (${target.category}) → ${nextRole} (${nextCat})`,
        };
      }
    );
    setEditingMemberId(null);
  };

  const handleToggleMemberAvailability = (id: string) => {
    if (!canManageAdmin) return;
    const states: EventTeamMemberItem['availability'][] = [
      'On Site',
      'Available',
      'Busy',
    ];
    updateActiveEvent(
      (ev) => ({
        ...ev,
        teamMembers: (ev.teamMembers || DEFAULT_TEAM_MEMBERS).map((m) => {
          if (m.id !== id) return m;
          const nextAvail =
            states[(states.indexOf(m.availability) + 1) % states.length];
          return { ...m, availability: nextAvail };
        }),
      }),
      (prevEv) => {
        const target = (prevEv.teamMembers || DEFAULT_TEAM_MEMBERS).find(
          (m) => m.id === id
        );
        if (!target) return null;
        const nextAvail =
          states[(states.indexOf(target.availability) + 1) % states.length];
        return {
          channel: 'teams',
          action: 'status',
          title: `Updated ${target.name} status to ${nextAvail}`,
          detail: `${target.availability} → ${nextAvail}`,
        };
      }
    );
  };

  const handleDeleteTeamMember = (id: string) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        teamMembers: (ev.teamMembers || DEFAULT_TEAM_MEMBERS).filter(
          (m) => m.id !== id
        ),
      }),
      (prevEv) => {
        const target = (prevEv.teamMembers || DEFAULT_TEAM_MEMBERS).find(
          (m) => m.id === id
        );
        if (!target) return null;
        return {
          channel: 'teams',
          action: 'deleted',
          title: `Removed team member: ${target.name}`,
          detail: `${target.role} · ${target.category}`,
        };
      }
    );
  };

  // Handlers for Calendar Syncs
  const handleOpenSessionForDate = (dateKey: string) => {
    if (!canManageAdmin) return;
    setSessDate(dateKey);
    setSessTitle('');
    setShowAddSessionModal(true);
  };

  const handleAddSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdmin) return;
    if (!sessTitle.trim()) return;
    const item: EventScheduleSession = {
      id: `cal-${Date.now()}`,
      time: sessTime,
      endTime: sessEndTime,
      title: sessTitle.trim(),
      owner: sessOwner.trim() || 'Event Team',
      location: sessLocation.trim() || 'Royal Hall',
      date: sessDate || activeEvent?.date || '2026-12-19',
    };
    updateActiveEvent(
      (ev) => ({
        ...ev,
        sessions: [...ev.sessions, item],
      }),
      {
        channel: 'calendar',
        action: 'created',
        title: `Scheduled session: "${item.title}"`,
        detail: `${item.date} · ${item.time} at ${item.location} (${item.owner})`,
      }
    );
    setSessTitle('');
    setSessOwner('');
    setShowAddSessionModal(false);
  };

  const handleDeleteSession = (id: string) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        sessions: ev.sessions.filter((s) => s.id !== id),
      }),
      (prevEv) => {
        const target = prevEv.sessions.find((s) => s.id === id);
        if (!target) return null;
        return {
          channel: 'calendar',
          action: 'deleted',
          title: `Removed session: "${target.title}"`,
          detail: `${target.date || ''} · ${target.time}`,
        };
      }
    );
  };

  // Helper to format 24h time string (e.g. "16:30") to 12h string ("04:30 PM")
  const formatTime12h = (time24: string): string => {
    if (!time24 || !time24.includes(':')) return time24 || '10:00 AM';
    const [hStr, mStr] = time24.split(':');
    const hNum = parseInt(hStr, 10);
    if (isNaN(hNum)) return time24;
    const period = hNum >= 12 ? 'PM' : 'AM';
    const h12 = hNum % 12 === 0 ? 12 : hNum % 12;
    return `${String(h12).padStart(2, '0')}:${mStr} ${period}`;
  };

  // Handlers for Upcoming Events (Owner-only: Event Giver Name, Advance Paid & Balance Tracking)
  const handleAddSubEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdmin) return;
    if (!subTitle.trim()) return;
    const formattedStart = formatTime12h(subStartTime);
    const totalAmt = Math.max(0, Number(subTotalAmount) || 0);
    const advanceAmt = Math.max(0, Number(subAdvancePaid) || 0);
    const balanceAmt = Math.max(0, totalAmt - advanceAmt);
    const cleanClient = subClientName.trim();

    const item: SubEventItem = {
      id: `sub-${Date.now()}`,
      title: subTitle.trim(),
      eventType: subType.trim() || 'Wedding event',
      clientName: cleanClient,
      date: subDate,
      startTime: subStartTime,
      time: formattedStart || subTime,
      venueName: subVenue.trim() || 'Royal Hall',
      placeAddress: subPlaceAddress.trim() || subVenue.trim() || 'Royal Hall',
      expectedGuests: 0,
      totalAmount: canManageAdmin ? totalAmt : 0,
      advancePaid: canManageAdmin ? advanceAmt : 0,
      status: subStatus,
      notes: subNotes.trim() || 'Scheduled event session',
    };

    const paymentDetail =
      canManageAdmin && (totalAmt > 0 || advanceAmt > 0)
        ? ` · Advance ${currencySymbol}${advanceAmt.toLocaleString('en-IN')} / Total ${currencySymbol}${totalAmt.toLocaleString('en-IN')} · Bal ${currencySymbol}${balanceAmt.toLocaleString('en-IN')}`
        : '';

    updateActiveEvent(
      (ev) => ({
        ...ev,
        subEvents: [...ev.subEvents, item],
      }),
      {
        channel: 'upcoming-events',
        action: 'created',
        title: `Added upcoming event: "${item.title}"`,
        detail: `${cleanClient ? `Event Giver: ${cleanClient} · ` : ''}${item.date} · ${item.time} at ${item.venueName}${paymentDetail}`,
      }
    );
    setSubTitle('');
    setSubClientName('');
    setSubTotalAmount('');
    setSubAdvancePaid('');
    setSubNotes('');
    setShowAddSubEventModal(false);
  };

  const handleUpdateSubEventDetails = (
    subId: string,
    patch: Partial<SubEventItem>
  ) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        subEvents: ev.subEvents.map((s) => {
          if (s.id !== subId) return s;
          const updated = { ...s, ...patch };
          if (patch.startTime !== undefined) {
            updated.time = formatTime12h(patch.startTime);
          }
          if (patch.totalAmount !== undefined) {
            updated.totalAmount = Math.max(0, Number(patch.totalAmount) || 0);
          }
          if (patch.advancePaid !== undefined) {
            updated.advancePaid = Math.max(0, Number(patch.advancePaid) || 0);
          }
          return updated;
        }),
      }),
      (prevEv) => {
        const target = prevEv.subEvents.find((s) => s.id === subId);
        if (!target) return null;
        if (patch.status && patch.status !== target.status) {
          return {
            channel: 'upcoming-events',
            action: 'status',
            title: `Marked "${target.title}" as ${patch.status}`,
            detail: `${target.status} → ${patch.status} · ${target.date}`,
          };
        }
        if (patch.advancePaid !== undefined || patch.totalAmount !== undefined) {
          const nextTotal = Math.max(
            0,
            Number(patch.totalAmount ?? target.totalAmount) || 0
          );
          const nextAdv = Math.max(
            0,
            Number(patch.advancePaid ?? target.advancePaid) || 0
          );
          const nextBal = Math.max(0, nextTotal - nextAdv);
          return {
            channel: 'upcoming-events',
            action: nextBal === 0 && nextTotal > 0 ? 'completed' : 'updated',
            title:
              nextBal === 0 && nextTotal > 0
                ? `Settled full payment for "${target.title}"`
                : `Updated payment for "${target.title}"`,
            detail: `Advance ${currencySymbol}${nextAdv.toLocaleString('en-IN')} · Total ${currencySymbol}${nextTotal.toLocaleString('en-IN')} · Balance ${currencySymbol}${nextBal.toLocaleString('en-IN')}`,
          };
        }
        return {
          channel: 'upcoming-events',
          action: 'updated',
          title: `Updated upcoming event: "${patch.title || target.title}"`,
          detail: `${patch.clientName ?? target.clientName ? `Event Giver: ${patch.clientName ?? target.clientName} · ` : ''}${patch.date || target.date} · ${patch.venueName || target.venueName}`,
        };
      }
    );
  };

  const handleCollectSubEventBalance = (sub: SubEventItem) => {
    if (!canManageAdmin) return;
    const total = Math.max(0, Number(sub.totalAmount) || 0);
    const adv = Math.max(0, Number(sub.advancePaid) || 0);
    const bal = Math.max(0, total - adv);
    if (bal <= 0) return;
    handleUpdateSubEventDetails(sub.id, { advancePaid: total });
  };

  const handleOpenSendEventToManagerModal = (sub: SubEventItem) => {
    if (!canManageAdmin) return;
    if (sub.status !== 'Confirmed') return;
    if (sub.movedToProjectId) {
      handleSelectChannel('projects');
      return;
    }

    const currentMembers = activeEvent?.teamMembers || DEFAULT_TEAM_MEMBERS;
    const defaultMgrOption = getDefaultManagerOption(currentMembers);
    const defaultWrk = currentMembers
      .filter((m) => m.category === 'Workers')
      .slice(0, 2)
      .map((m) => m.name);

    setSendMgrSelection(defaultMgrOption.name);
    setSendWorkerSelections(defaultWrk);
    setPendingSendSubEvent(sub);
  };

  const handleToggleSendWorker = (name: string) => {
    setSendWorkerSelections((prev) =>
      prev.includes(name) ? prev.filter((w) => w !== name) : [...prev, name]
    );
  };

  const handleConfirmSendSubEventToManager = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdmin || !pendingSendSubEvent) return;
    const sub = pendingSendSubEvent;
    if (sub.status !== 'Confirmed' || sub.movedToProjectId) {
      setPendingSendSubEvent(null);
      return;
    }

    const currentMembers = activeEvent?.teamMembers || DEFAULT_TEAM_MEMBERS;
    const defaultMgrOption = getDefaultManagerOption(currentMembers);
    const chosenMgrName = sendMgrSelection.trim() || defaultMgrOption.name;
    const chosenMgrUid =
      resolveManagerMemberUid(chosenMgrName, currentMembers) ||
      (chosenMgrName === defaultMgrOption.name
        ? defaultMgrOption.uid
        : undefined);

    const newProjId = `prj-from-${sub.id}-${Date.now()}`;
    const formattedDate = sub.date || 'Dec 20';
    const newProject: EventProjectItem = {
      id: newProjId,
      name: sub.title,
      lead: chosenMgrName,
      manager: chosenMgrName,
      ...(chosenMgrUid ? { managerUid: chosenMgrUid } : {}),
      workers: sendWorkerSelections,
      status: 'Active',
      shippingStatus: 'preparing',
      progress: 30,
      deadline: `${formattedDate} · ${sub.time}`,
      summary: `${sub.clientName ? `Event Giver: ${sub.clientName} · ` : ''}Place: ${sub.venueName}${
        sub.placeAddress && sub.placeAddress !== sub.venueName
          ? ` (${sub.placeAddress})`
          : ''
      } · Starts: ${sub.time} on ${sub.date}. ${sub.notes || ''}`,
    };

    const teamAnnouncement = buildTeamsProjectAnnouncement(newProject);

    updateActiveEvent(
      (ev) => ({
        ...ev,
        projects: [newProject, ...(ev.projects || DEFAULT_EVENT_PROJECTS)],
        chatNotes: [...(ev.chatNotes || []), teamAnnouncement],
        subEvents: ev.subEvents.map((s) =>
          s.id === sub.id ? { ...s, movedToProjectId: newProjId } : s
        ),
      }),
      {
        channel: 'projects',
        action: 'assigned',
        title: `Sent "${sub.title}" to Manager ${chosenMgrName}`,
        detail: `${sub.clientName ? `Event Giver: ${sub.clientName} · ` : ''}Manager: ${chosenMgrName} · Garage unlocked for tool requests${
          sendWorkerSelections.length > 0
            ? ` · Workers: ${sendWorkerSelections.join(', ')}`
            : ''
        }`,
      }
    );

    setPendingSendSubEvent(null);
    // Switch to Events tab (assigned event is locked from editing after assignment)
    handleSelectChannel('projects');
    setEditingProjectId(null);
    setProjectTeamNotifiedId(newProjId);
  };

  const handleDeleteSubEvent = (id: string) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        subEvents: ev.subEvents.filter((s) => s.id !== id),
      }),
      (prevEv) => {
        const target = prevEv.subEvents.find((s) => s.id === id);
        if (!target) return null;
        return {
          channel: 'upcoming-events',
          action: 'deleted',
          title: `Removed upcoming event: "${target.title}"`,
          detail: `${target.clientName ? `Event Giver: ${target.clientName} · ` : ''}${target.date} · ${target.venueName}`,
        };
      }
    );
  };

  // Google Calendar Confirmed Sync Handlers for Upcoming Events (Owner-only)
  const handleRequestSyncSubEventToGoogle = (sub: SubEventItem) => {
    if (!canManageAdmin) return;
    const isUpdate = Boolean(sub.googleCalendarEventId);
    const payload = buildEventManagementCalendarPayload(sub);
    gcal.requestConfirm({
      mode: isUpdate ? 'update' : 'create',
      title: isUpdate
        ? 'Update Booking in Google Calendar'
        : 'Sync Booking to Google Calendar',
      description: isUpdate
        ? 'Confirm updating this booking on your primary Google Calendar. Payment totals remain private in WeSphere.'
        : 'Confirm creating this booking on your primary Google Calendar with automatic 1-day & 2-hour reminders. Payment totals remain private in WeSphere.',
      items: [
        {
          title: payload.summary,
          date: sub.date,
          time: sub.time || sub.startTime,
          location: payload.location,
          reminderNote: 'Reminders: 1 day & 2 hours before event',
        },
      ],
      confirmLabel: isUpdate ? 'Update in Google' : 'Add to Google Calendar',
      onConfirm: async () => {
        const synced =
          isUpdate && sub.googleCalendarEventId
            ? await updateGoogleCalendarEvent(sub.googleCalendarEventId, payload)
            : await createGoogleCalendarEvent(payload);

        handleUpdateSubEventDetails(sub.id, {
          googleCalendarEventId: synced.id,
          googleCalendarHtmlLink: synced.htmlLink,
        });
        gcal.setStatusMessage(
          isUpdate
            ? `Updated "${sub.title}" in Google Calendar.`
            : `Synced "${sub.title}" to Google Calendar.`
        );
      },
    });
  };

  const handleRequestRemoveSubEventFromGoogle = (sub: SubEventItem) => {
    if (!canManageAdmin || !sub.googleCalendarEventId) return;
    const gEventId = sub.googleCalendarEventId;
    gcal.requestConfirm({
      mode: 'delete',
      title: 'Remove Booking from Google Calendar',
      description:
        'This deletes the calendar entry from your Google Calendar while keeping the booking safely inside WeSphere Event Management.',
      items: [
        {
          title: sub.title,
          date: sub.date,
          time: sub.time || sub.startTime,
          location: sub.venueName,
        },
      ],
      confirmLabel: 'Remove from Google',
      onConfirm: async () => {
        await deleteGoogleCalendarEvent(gEventId);
        handleUpdateSubEventDetails(sub.id, {
          googleCalendarEventId: undefined,
          googleCalendarHtmlLink: undefined,
        });
        gcal.setStatusMessage(`Removed "${sub.title}" from Google Calendar.`);
      },
    });
  };

  const handleRequestBulkSyncConfirmedToGoogle = () => {
    if (!canManageAdmin) return;
    const targets = (activeEvent?.subEvents || []).filter(
      (s) => s.status === 'Confirmed' && !s.googleCalendarEventId
    );
    if (targets.length === 0) return;

    gcal.requestConfirm({
      mode: 'bulk-create',
      title: `Sync ${targets.length} Confirmed ${targets.length === 1 ? 'Booking' : 'Bookings'} to Google Calendar`,
      description:
        'Confirm pushing all unsynced Confirmed bookings to your primary Google Calendar with reminders. Private payment figures are never sent.',
      items: targets.map((sub) => ({
        title: sub.eventType ? `${sub.title} · ${sub.eventType}` : sub.title,
        date: sub.date,
        time: sub.time || sub.startTime,
        location: sub.venueName,
        reminderNote: 'Reminders: 1 day & 2 hours before',
      })),
      confirmLabel: `Sync ${targets.length} to Google`,
      onConfirm: async () => {
        const syncedMap = new Map<string, { id: string; htmlLink?: string }>();
        for (const sub of targets) {
          const payload = buildEventManagementCalendarPayload(sub);
          const created = await createGoogleCalendarEvent(payload);
          syncedMap.set(sub.id, { id: created.id, htmlLink: created.htmlLink });
        }

        updateActiveEvent(
          (ev) => ({
            ...ev,
            subEvents: ev.subEvents.map((s) => {
              const match = syncedMap.get(s.id);
              if (!match) return s;
              return {
                ...s,
                googleCalendarEventId: match.id,
                googleCalendarHtmlLink: match.htmlLink,
              };
            }),
          }),
          {
            channel: 'upcoming-events',
            action: 'updated',
            title: `Synced ${syncedMap.size} confirmed bookings to Google Calendar`,
            detail: targets.map((t) => t.title).join(', '),
          }
        );
        gcal.setStatusMessage(
          `Synced ${syncedMap.size} confirmed ${syncedMap.size === 1 ? 'booking' : 'bookings'} to Google Calendar.`
        );
      },
    });
  };

  // Handlers for Budget
  const handleAddBudget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdmin) return;
    if (!budgetItemTitle.trim()) return;
    const amt = Math.max(0, Number(budgetAmount) || 0);
    const item: EventBudgetItem = {
      id: `b-${Date.now()}`,
      item: budgetItemTitle.trim(),
      category: budgetCategory,
      vendorName: budgetVendorName.trim() || 'Event Vendor',
      vendorPhone: budgetVendorPhone.trim() || '+91 98200 00000',
      amount: amt,
      paidAmount: amt,
      status: 'Paid',
    };
    updateActiveEvent(
      (ev) => ({
        ...ev,
        budgetItems: [...ev.budgetItems, item],
      }),
      {
        channel: 'budget',
        action: 'created',
        title: `Logged expense: "${item.item}"`,
        detail: `${currencySymbol}${amt.toLocaleString()} · ${item.vendorName} (${item.category})`,
      }
    );
    setBudgetItemTitle('');
    setBudgetVendorName('');
    setBudgetAmount('');
    setShowAddBudgetModal(false);
  };

  const handleSaveBudgetCeiling = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdmin) return;
    const nextLimit = Math.max(1000, Number(budgetLimitDraft) || 60000);
    updateActiveEvent(
      (ev) => ({
        ...ev,
        totalBudgetLimit: nextLimit,
      }),
      {
        channel: 'budget',
        action: 'updated',
        title: `Updated budget limit to ${currencySymbol}${nextLimit.toLocaleString()}`,
      }
    );
    setBudgetLimitEdit(false);
  };

  const handleDeleteBudget = (id: string) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        budgetItems: ev.budgetItems.filter((b) => b.id !== id),
      }),
      (prevEv) => {
        const target = prevEv.budgetItems.find((b) => b.id === id);
        if (!target) return null;
        return {
          channel: 'budget',
          action: 'deleted',
          title: `Removed expense: "${target.item}"`,
          detail: `${currencySymbol}${target.amount.toLocaleString()} · ${target.vendorName}`,
        };
      }
    );
  };

  // Handlers for Venues
  const handleAddVenue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdmin) return;
    if (!venueName.trim()) return;
    const item: EventVenueItem = {
      id: `v-${Date.now()}`,
      name: venueName.trim(),
      city: 'Central District',
      address: venueAddress.trim() || 'Main Event Avenue',
      capacity: Math.max(10, Number(venueCapacity) || 300),
      bookedDate: venueBookedDate.trim() || 'Dec 20',
      contactPerson: venueContact.trim() || 'Venue Manager',
      contactPhone: venuePhone.trim() || '+91 98200 11001',
      rentalCost: Math.max(0, Number(venueCost) || 15000),
      status: 'Confirmed',
      isPrimary: false,
    };
    updateActiveEvent(
      (ev) => ({
        ...ev,
        venues: [...ev.venues, item],
      }),
      {
        channel: 'venues',
        action: 'created',
        title: `Added venue: "${item.name}"`,
        detail: `${item.bookedDate} · Capacity ${item.capacity}`,
      }
    );
    setVenueName('');
    setVenueAddress('');
    setShowAddVenueModal(false);
  };

  const handleSetPrimaryVenue = (venueId: string) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        venues: ev.venues.map((v) => ({
          ...v,
          isPrimary: v.id === venueId,
          status: v.id === venueId ? 'Confirmed' : v.status,
        })),
      }),
      (prevEv) => {
        const target = prevEv.venues.find((v) => v.id === venueId);
        if (!target) return null;
        return {
          channel: 'venues',
          action: 'status',
          title: `Set primary venue to "${target.name}"`,
          detail: target.address,
        };
      }
    );
  };

  const handleDeleteVenue = (id: string) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        venues: ev.venues.filter((v) => v.id !== id),
      }),
      (prevEv) => {
        const target = prevEv.venues.find((v) => v.id === id);
        if (!target) return null;
        return {
          channel: 'venues',
          action: 'deleted',
          title: `Removed venue: "${target.name}"`,
        };
      }
    );
  };

  // Handlers for Garage (Tools & Equipment) — Master inventory is Admin-only;
  // Managers submit tool requests via the toolRequests subcollection.
  const handleAddGarageTool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdmin) return;
    if (!newToolName.trim()) return;
    const qty = Math.max(1, Math.floor(Number(newToolQuantity) || 1));
    const item: EventGarageToolItem = {
      id: `gt-${Date.now()}`,
      name: newToolName.trim(),
      category: newToolCategory.trim() || 'Equipment',
      quantity: qty,
      inUseCount: 0,
      status: 'Available',
      health: newToolHealth,
    };
    updateActiveEvent(
      (ev) => ({
        ...ev,
        garageTools: [item, ...(ev.garageTools || DEFAULT_GARAGE_TOOLS)],
      }),
      {
        channel: 'garage',
        action: 'created',
        title: `Added garage item: "${item.name}"`,
        detail: `Qty ${item.quantity} · ${item.category} · Health: ${item.health}`,
      }
    );
    setNewToolName('');
    setNewToolQuantity('1');
    setNewToolHealth('Good');
  };

  const handleToggleGarageToolStatus = (toolId: string) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        garageTools: (ev.garageTools || DEFAULT_GARAGE_TOOLS).map((g) => {
          if (g.id !== toolId) return g;
          const counts = getGarageToolCounts(g);
          const nextInUse = counts.available > 0 ? counts.total : 0;
          return {
            ...g,
            quantity: counts.total,
            inUseCount: nextInUse,
            status: nextInUse >= counts.total ? 'In Use' : 'Available',
          };
        }),
      }),
      (prevEv) => {
        const target = (prevEv.garageTools || DEFAULT_GARAGE_TOOLS).find(
          (g) => g.id === toolId
        );
        if (!target) return null;
        const counts = getGarageToolCounts(target);
        const nextStatus = counts.available > 0 ? 'In Use' : 'Available';
        return {
          channel: 'garage',
          action: 'status',
          title: `Marked "${target.name}" as ${nextStatus}`,
          detail: `${target.status} → ${nextStatus} · Qty ${counts.total}`,
        };
      }
    );
  };

  const handleUpdateGarageToolHealth = (
    toolId: string,
    nextHealth: EventGarageToolHealth
  ) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        garageTools: (ev.garageTools || DEFAULT_GARAGE_TOOLS).map((g) =>
          g.id === toolId
            ? {
                ...g,
                health: nextHealth,
              }
            : g
        ),
      }),
      (prevEv) => {
        const target = (prevEv.garageTools || DEFAULT_GARAGE_TOOLS).find(
          (g) => g.id === toolId
        );
        if (!target || (target.health || 'Good') === nextHealth) return null;
        return {
          channel: 'garage',
          action: 'status',
          title: `Updated "${target.name}" health to ${nextHealth}`,
          detail: `${target.health || 'Good'} → ${nextHealth}`,
        };
      }
    );
  };

  const handleDeleteGarageTool = (toolId: string) => {
    if (!canManageAdmin || effectiveGarageLocked) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        garageTools: (ev.garageTools || DEFAULT_GARAGE_TOOLS).filter(
          (g) => g.id !== toolId
        ),
      }),
      (prevEv) => {
        const target = (prevEv.garageTools || DEFAULT_GARAGE_TOOLS).find(
          (g) => g.id === toolId
        );
        if (!target) return null;
        return {
          channel: 'garage',
          action: 'deleted',
          title: `Removed garage item: "${target.name}"`,
          detail: target.category,
        };
      }
    );
  };

  // Toggle Manager Garage Permission (View Only vs Request Tools) — Admin only
  const handleToggleMemberGaragePermission = (memberId: string) => {
    if (!canManageAdmin) return;
    updateActiveEvent(
      (ev) => ({
        ...ev,
        teamMembers: (ev.teamMembers || DEFAULT_TEAM_MEMBERS).map((m) =>
          m.id === memberId
            ? {
                ...m,
                garagePermission:
                  m.garagePermission === 'tools' ? 'view' : 'tools',
              }
            : m
        ),
      }),
      (prevEv) => {
        const target = (prevEv.teamMembers || DEFAULT_TEAM_MEMBERS).find(
          (m) => m.id === memberId
        );
        if (!target) return null;
        const nextPerm = target.garagePermission === 'tools' ? 'view' : 'tools';
        return {
          channel: 'teams',
          action: 'status',
          title: `Garage access for ${target.name}: ${
            nextPerm === 'tools' ? 'Request Tools' : 'View Only'
          }`,
          detail: `Permission updated in Teams`,
        };
      }
    );
  };

  // Update Event Shipping Status (Preparing → Ready to Ship → Shipped) — Admin only
  const handleSetEventShippingStatus = (
    projId: string,
    nextStatus: EventShippingStatus
  ) => {
    if (!canManageAdmin) return;
    const labels: Record<EventShippingStatus, string> = {
      preparing: 'Preparing',
      ready: 'Ready to Ship',
      shipped: 'Shipped to Location',
    };
    updateActiveEvent(
      (ev) => ({
        ...ev,
        projects: (ev.projects || DEFAULT_EVENT_PROJECTS).map((p) =>
          p.id === projId ? { ...p, shippingStatus: nextStatus } : p
        ),
      }),
      (prevEv) => {
        const target = (prevEv.projects || DEFAULT_EVENT_PROJECTS).find(
          (p) => p.id === projId
        );
        if (!target) return null;
        return {
          channel: 'projects',
          action: 'status',
          title: `"${target.name}" → ${labels[nextStatus]}`,
          detail: `Shipping status updated by Admin`,
        };
      }
    );
  };

  // Tool Request Cart & Approval Handlers
  const handleAdjustReqCartQty = (toolId: string, nextQty: number, maxAvail: number) => {
    setReqCart((prev) => {
      const clamped = Math.max(0, Math.min(maxAvail, Math.floor(nextQty)));
      if (clamped <= 0) {
        const copy = { ...prev };
        delete copy[toolId];
        return copy;
      }
      return { ...prev, [toolId]: clamped };
    });
  };

  const handleSubmitToolRequest = () => {
    if (myGaragePermission !== 'tools') {
      setReqFeedback({
        type: 'error',
        text: 'You only have View permission. Ask the Admin to enable Request Tools.',
      });
      return;
    }
    const targetProj = visibleProjectsList.find((p) => p.id === reqProjectId) || visibleProjectsList[0];
    if (!targetProj) {
      setReqFeedback({
        type: 'error',
        text: 'No assigned Event found. Ask the Admin to assign an Event first.',
      });
      return;
    }
    const toolsById = new Map(
      (activeEvent?.garageTools || []).map((t) => [t.id, t])
    );
    const items: EventToolRequestLineItem[] = [];
    for (const [toolId, rawQty] of Object.entries(reqCart)) {
      const tool = toolsById.get(toolId);
      if (!tool || rawQty <= 0) continue;
      const counts = getGarageToolCounts(tool);
      const qty = Math.min(rawQty, counts.available);
      if (qty > 0) {
        items.push({
          toolId: tool.id,
          toolName: tool.name,
          quantity: qty,
          category: tool.category,
        });
      }
    }
    if (items.length === 0) {
      setReqFeedback({
        type: 'error',
        text: 'Add at least 1 available tool to send a request.',
      });
      return;
    }
    const { actorRole, actorName } = getActorIdentity();
    const nowIso = new Date().toISOString();
    const request: EventToolRequestItem = {
      id: `treq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      projectId: targetProj.id,
      projectName: targetProj.name,
      requestedByUid: firebaseUser?.uid || 'local-user',
      requestedByName: actorName.slice(0, 120),
      status: 'pending',
      items,
      ...(reqNote.trim() ? { note: reqNote.trim().slice(0, 500) } : {}),
      createdAt: nowIso,
    };
    const summary = items.map((i) => `${i.toolName} ×${i.quantity}`).join(', ');
    const logEntry: EventActivityLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowIso,
      actorRole,
      actorName: actorName.slice(0, 80),
      channel: 'garage',
      action: 'created',
      title: `Requested tools for "${targetProj.name}"`,
      detail: `${actorName}: ${summary}`,
    };

    if (teamAccess.isJoinedSharedSession) {
      void (async () => {
        const res = await teamAccess.createManagerToolRequest(request, logEntry);
        if (res.success) {
          setReqCart({});
          setReqNote('');
          setReqFeedback({
            type: 'success',
            text: `Request sent for "${targetProj.name}" — waiting for Admin approval.`,
          });
        } else {
          setReqFeedback({
            type: 'error',
            text: res.error || 'Could not send tool request.',
          });
        }
      })();
      return;
    }

    updateActiveEvent(
      (ev) => ({
        ...ev,
        toolRequests: [request, ...(ev.toolRequests || [])],
      }),
      {
        channel: 'garage',
        action: 'created',
        title: `Requested tools for "${targetProj.name}"`,
        detail: `${actorName}: ${summary}`,
      }
    );
    setReqCart({});
    setReqNote('');
    setReqFeedback({
      type: 'success',
      text: `Request sent for "${targetProj.name}" — waiting for Admin approval.`,
    });
  };

  const handleStartEditToolRequest = (req: EventToolRequestItem) => {
    if (!canManageAdmin || req.status !== 'pending') return;
    setEditingToolReqId(req.id);
    setEditReqItems(req.items.map((it) => ({ ...it })));
    setEditReqNote(req.note || '');
    setEditReqAddToolId('');
    setReqFeedback(null);
  };

  const handleCancelEditToolRequest = () => {
    setEditingToolReqId(null);
    setEditReqItems([]);
    setEditReqNote('');
    setEditReqAddToolId('');
  };

  const handleAdjustEditReqQty = (toolId: string, nextQty: number) => {
    const tool = (activeEvent?.garageTools || []).find((t) => t.id === toolId);
    const maxAvail = tool ? getGarageToolCounts(tool).available : nextQty;
    const clamped = Math.max(1, Math.min(maxAvail > 0 ? maxAvail : 1, Math.floor(nextQty) || 1));
    setEditReqItems((prev) =>
      prev.map((it) => (it.toolId === toolId ? { ...it, quantity: clamped } : it))
    );
  };

  const handleRemoveToolFromEditReq = (toolId: string) => {
    setEditReqItems((prev) => prev.filter((it) => it.toolId !== toolId));
  };

  const handleAddToolToEditReq = (toolId: string) => {
    if (!toolId) return;
    const tool = (activeEvent?.garageTools || []).find((t) => t.id === toolId);
    if (!tool) return;
    const counts = getGarageToolCounts(tool);
    if (counts.available <= 0) return;
    setEditReqItems((prev) => {
      if (prev.some((it) => it.toolId === toolId)) return prev;
      return [
        ...prev,
        {
          toolId: tool.id,
          toolName: tool.name,
          quantity: 1,
          category: tool.category,
        },
      ];
    });
    setEditReqAddToolId('');
  };

  const handleSaveEditedToolRequest = (
    req: EventToolRequestItem,
    approveAfterSave: boolean
  ) => {
    if (!canManageAdmin || !activeEvent || req.status !== 'pending') return;
    const cleanedItems = editReqItems.filter((it) => it.quantity > 0);
    if (cleanedItems.length === 0) {
      setReqFeedback({
        type: 'error',
        text: 'Keep at least 1 tool in the request, or reject it.',
      });
      return;
    }

    const toolsList = activeEvent.garageTools || [];
    const shortages: string[] = [];
    for (const item of cleanedItems) {
      const tool = toolsList.find((t) => t.id === item.toolId);
      if (!tool) {
        if (approveAfterSave) {
          shortages.push(`${item.toolName} (removed)`);
        }
        continue;
      }
      const counts = getGarageToolCounts(tool);
      if (counts.available < item.quantity) {
        shortages.push(
          `${item.toolName} (need ${item.quantity}, only ${counts.available} avail)`
        );
      }
    }
    if (shortages.length > 0) {
      setReqFeedback({
        type: 'error',
        text: `Not enough stock: ${shortages.join(', ')}.`,
      });
      return;
    }

    const { actorName } = getActorIdentity();
    const nowIso = new Date().toISOString();
    const trimmedNote = editReqNote.trim().slice(0, 500);
    const summary = cleanedItems
      .map((i) => `${i.toolName} ×${i.quantity}`)
      .join(', ');

    if (!approveAfterSave) {
      updateActiveEvent(
        (ev) => ({
          ...ev,
          toolRequests: (ev.toolRequests || []).map((r) => {
            if (r.id !== req.id) return r;
            const nextReq: EventToolRequestItem = {
              ...r,
              items: cleanedItems,
              updatedAt: nowIso,
            };
            if (trimmedNote) {
              nextReq.note = trimmedNote;
            } else {
              delete nextReq.note;
            }
            return nextReq;
          }),
        }),
        {
          channel: 'garage',
          action: 'updated',
          title: `Updated tool request for "${req.projectName}"`,
          detail: `${actorName} edited items: ${summary}`,
        }
      );
      handleCancelEditToolRequest();
      setReqFeedback({
        type: 'success',
        text: `Saved edits to "${req.projectName}" request. Review and grant Final Approval when ready.`,
      });
      return;
    }

    const reqByTool = new Map<string, number>();
    cleanedItems.forEach((it) => {
      reqByTool.set(it.toolId, (reqByTool.get(it.toolId) || 0) + it.quantity);
    });

    updateActiveEvent(
      (ev) => ({
        ...ev,
        projects: (ev.projects || DEFAULT_EVENT_PROJECTS).map((p) =>
          p.id === req.projectId
            ? {
                ...p,
                shippingStatus:
                  p.shippingStatus === 'shipped' ? 'shipped' : 'ready',
              }
            : p
        ),
        garageTools: (ev.garageTools || []).map((g) => {
          const addQty = reqByTool.get(g.id) || 0;
          if (addQty <= 0) return g;
          const counts = getGarageToolCounts(g);
          const nextInUse = Math.min(counts.total, counts.inUse + addQty);
          return {
            ...g,
            quantity: counts.total,
            inUseCount: nextInUse,
            status: nextInUse >= counts.total ? 'In Use' : 'Available',
          };
        }),
        toolRequests: (ev.toolRequests || []).map((r) => {
          if (r.id !== req.id) return r;
          const nextReq: EventToolRequestItem = {
            ...r,
            items: cleanedItems,
            status: 'approved',
            updatedAt: nowIso,
            decidedAt: nowIso,
            decidedBy: actorName,
          };
          if (trimmedNote) {
            nextReq.note = trimmedNote;
          } else {
            delete nextReq.note;
          }
          return nextReq;
        }),
      }),
      {
        channel: 'projects',
        action: 'status',
        title: `Final Approved — "${req.projectName}" is Ready to Ship`,
        detail: `${summary} · Granted to ${req.requestedByName} · Manager can proceed to next step`,
      }
    );
    handleCancelEditToolRequest();
    setReqFeedback({
      type: 'success',
      text: `Final Approved! Saved edits & "${req.projectName}" is now Ready to Ship.`,
    });
  };

  const handleApproveToolRequest = (req: EventToolRequestItem) => {
    if (!canManageAdmin || !activeEvent || req.status !== 'pending') return;
    const toolsList = activeEvent.garageTools || [];
    const shortages: string[] = [];
    for (const item of req.items) {
      const tool = toolsList.find((t) => t.id === item.toolId);
      if (!tool) {
        shortages.push(`${item.toolName} (removed)`);
        continue;
      }
      const counts = getGarageToolCounts(tool);
      if (counts.available < item.quantity) {
        shortages.push(`${item.toolName} (need ${item.quantity}, only ${counts.available} avail)`);
      }
    }
    if (shortages.length > 0) {
      setReqFeedback({
        type: 'error',
        text: `Not enough stock to approve: ${shortages.join(', ')}.`,
      });
      return;
    }
    const { actorName } = getActorIdentity();
    const nowIso = new Date().toISOString();
    const reqByTool = new Map<string, number>();
    req.items.forEach((it) => {
      reqByTool.set(it.toolId, (reqByTool.get(it.toolId) || 0) + it.quantity);
    });
    const summary = req.items.map((i) => `${i.toolName} ×${i.quantity}`).join(', ');
    updateActiveEvent(
      (ev) => ({
        ...ev,
        projects: (ev.projects || DEFAULT_EVENT_PROJECTS).map((p) =>
          p.id === req.projectId
            ? {
                ...p,
                shippingStatus:
                  p.shippingStatus === 'shipped' ? 'shipped' : 'ready',
              }
            : p
        ),
        garageTools: (ev.garageTools || []).map((g) => {
          const addQty = reqByTool.get(g.id) || 0;
          if (addQty <= 0) return g;
          const counts = getGarageToolCounts(g);
          const nextInUse = Math.min(counts.total, counts.inUse + addQty);
          return {
            ...g,
            quantity: counts.total,
            inUseCount: nextInUse,
            status: nextInUse >= counts.total ? 'In Use' : 'Available',
          };
        }),
        toolRequests: (ev.toolRequests || []).map((r) =>
          r.id === req.id
            ? { ...r, status: 'approved', decidedAt: nowIso, decidedBy: actorName }
            : r
        ),
      }),
      {
        channel: 'projects',
        action: 'status',
        title: `Approved tools — "${req.projectName}" is Ready to Ship`,
        detail: `${summary} · Granted to ${req.requestedByName} · Ready to ship to location`,
      }
    );
    if (editingToolReqId === req.id) {
      handleCancelEditToolRequest();
    }
    setReqFeedback({
      type: 'success',
      text: `Approved! Tools issued & "${req.projectName}" is now Ready to Ship to the location.`,
    });
  };

  const handleRejectToolRequest = (req: EventToolRequestItem) => {
    if (!canManageAdmin || req.status !== 'pending') return;
    const { actorName } = getActorIdentity();
    const nowIso = new Date().toISOString();
    updateActiveEvent(
      (ev) => ({
        ...ev,
        toolRequests: (ev.toolRequests || []).map((r) =>
          r.id === req.id
            ? { ...r, status: 'rejected', decidedAt: nowIso, decidedBy: actorName }
            : r
        ),
      }),
      {
        channel: 'garage',
        action: 'status',
        title: `Rejected tool request for "${req.projectName}"`,
        detail: `Requested by ${req.requestedByName}`,
      }
    );
    setReqFeedback({
      type: 'success',
      text: `Rejected request for "${req.projectName}".`,
    });
  };

  const handleReturnToolRequest = (req: EventToolRequestItem) => {
    if (!canManageAdmin || req.status !== 'approved') return;
    const nowIso = new Date().toISOString();
    const retByTool = new Map<string, number>();
    req.items.forEach((it) => {
      retByTool.set(it.toolId, (retByTool.get(it.toolId) || 0) + it.quantity);
    });
    const summary = req.items.map((i) => `${i.toolName} ×${i.quantity}`).join(', ');
    updateActiveEvent(
      (ev) => ({
        ...ev,
        garageTools: (ev.garageTools || []).map((g) => {
          const retQty = retByTool.get(g.id) || 0;
          if (retQty <= 0) return g;
          const counts = getGarageToolCounts(g);
          const nextInUse = Math.max(0, counts.inUse - retQty);
          return {
            ...g,
            quantity: counts.total,
            inUseCount: nextInUse,
            status: nextInUse >= counts.total ? 'In Use' : 'Available',
          };
        }),
        toolRequests: (ev.toolRequests || []).map((r) =>
          r.id === req.id ? { ...r, status: 'returned', returnedAt: nowIso } : r
        ),
      }),
      {
        channel: 'garage',
        action: 'status',
        title: `Returned tools from "${req.projectName}"`,
        detail: `${summary} · Back in Garage Available stock`,
      }
    );
    setReqFeedback({
      type: 'success',
      text: `Marked returned — counts restored to Available for "${req.projectName}".`,
    });
  };

  const handleCancelToolRequest = (req: EventToolRequestItem) => {
    if (req.status !== 'pending') return;
    if (!canManageAdmin && req.requestedByUid !== (firebaseUser?.uid || 'local-user')) {
      return;
    }
    if (teamAccess.isJoinedSharedSession) {
      const { actorRole, actorName } = getActorIdentity();
      const logEntry: EventActivityLogEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        actorRole,
        actorName: actorName.slice(0, 80),
        channel: 'garage',
        action: 'deleted',
        title: `Cancelled tool request for "${req.projectName}"`,
        detail: req.requestedByName,
      };
      void (async () => {
        const res = await teamAccess.cancelManagerToolRequest(req.id, logEntry);
        if (!res.success) {
          setReqFeedback({
            type: 'error',
            text: res.error || 'Could not cancel tool request.',
          });
        }
      })();
      return;
    }
    updateActiveEvent(
      (ev) => ({
        ...ev,
        toolRequests: (ev.toolRequests || []).filter((r) => r.id !== req.id),
      }),
      {
        channel: 'garage',
        action: 'deleted',
        title: `Cancelled tool request for "${req.projectName}"`,
        detail: req.requestedByName,
      }
    );
  };

  // Send a quick WhatsApp message inside any channel thread
  const handleSendQuickChatMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickChatInput.trim();
    if (!text) return;

    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (activeChannel === 'checklist' && canManageAdmin) {
      const assignedProj = !canManageAdmin ? visibleProjectsList[0] : undefined;
      if (!canManageAdmin && !assignedProj) {
        setQuickChatInput('');
        return;
      }
      const item: EventTaskItem = {
        id: `t-${Date.now()}`,
        title: text,
        assignee: canManageAdmin ? 'You' : teamAccess.activeMemberLabel || 'Manager',
        ...(assignedProj
          ? { projectId: assignedProj.id, projectName: assignedProj.name }
          : {}),
        dueTime: `Today · ${nowTime}`,
        completed: false,
        category: assignedProj ? assignedProj.name : 'Quick Task',
      };
      updateActiveEvent(
        (ev) => ({
          ...ev,
          tasks: [...ev.tasks, item],
        }),
        {
          channel: 'checklist',
          action: 'created',
          title: `Added checklist item: "${item.title}"`,
          detail: `Quick add · Due ${item.dueTime}`,
        }
      );
    } else if (activeChannel === 'tasks' && canManageAdmin) {
      const item: EventAssignedTaskItem = {
        id: `at-${Date.now()}`,
        title: text,
        assignee: 'Aarav Mehta',
        priority: 'Medium',
        status: 'To Do',
        dueDate: `Today · ${nowTime}`,
      };
      updateActiveEvent(
        (ev) => ({
          ...ev,
          assignedTasks: [item, ...(ev.assignedTasks || DEFAULT_ASSIGNED_TASKS)],
        }),
        {
          channel: 'tasks',
          action: 'assigned',
          title: `Assigned task: "${item.title}"`,
          detail: `To ${item.assignee} · Medium priority`,
        }
      );
    } else if (activeChannel === 'garage' && canManageAdmin) {
      const item: EventGarageToolItem = {
        id: `gt-${Date.now()}`,
        name: text,
        category: 'Equipment',
        quantity: 1,
        status: 'Available',
        health: 'Good',
      };
      updateActiveEvent(
        (ev) => ({
          ...ev,
          garageTools: [item, ...(ev.garageTools || DEFAULT_GARAGE_TOOLS)],
        }),
        {
          channel: 'garage',
          action: 'created',
          title: `Added garage item: "${item.name}"`,
          detail: 'Qty 1 · Equipment · Health: Good',
        }
      );
    } else {
      const authorPrefix =
        teamAccess.effectiveRole !== 'admin' && teamAccess.activeMemberLabel
          ? `${teamAccess.activeMemberLabel}: `
          : '';
      const note: ChatNoteEntry = {
        id: `cn-${Date.now()}`,
        channel: activeChannel,
        text: `${authorPrefix}${text}`,
        timestamp: nowTime,
      };
      const channelLabel =
        channelRows.find((c) => c.id === activeChannel)?.title || activeChannel;
      updateActiveEvent(
        (ev) => ({
          ...ev,
          chatNotes: [...(ev.chatNotes || []), note],
        }),
        {
          channel: activeChannel,
          action: 'created',
          title: `Posted note in ${channelLabel}`,
          detail: text,
        }
      );
    }

    setQuickChatInput('');
  };

  const activeChannelMeta =
    channelRows.find((c) => c.id === activeChannel) || channelRows[0];

  const channelNotes = useMemo(
    () =>
      (activeEvent?.chatNotes || []).filter((n) => n.channel === activeChannel),
    [activeEvent, activeChannel]
  );

  const assignedTasksList = useMemo(() => {
    const raw = Array.isArray(activeEvent?.assignedTasks)
      ? activeEvent.assignedTasks
      : [];
    const mgrLabel = teamAccess.activeMemberLabel.trim().toLowerCase();
    const mgrToken = mgrLabel.split(/\s+/)[0] || '';
    const scoped = canManageAdmin
      ? raw
      : raw.filter((t) => {
          const a = (t.assignee || '').toLowerCase();
          return (
            Boolean(mgrLabel) &&
            (a.includes(mgrLabel) || (Boolean(mgrToken) && a.includes(mgrToken)))
          );
        });
    if (assignedFilter === 'All') return scoped;
    return scoped.filter((t) => t.status === assignedFilter);
  }, [activeEvent, assignedFilter, canManageAdmin, teamAccess.activeMemberLabel]);

  const projectsList = Array.isArray(activeEvent?.projects)
    ? activeEvent.projects
    : [];
  const visibleProjectsList = useMemo(
    () => projectsList.filter((p) => isProjectAssignedToCurrentManager(p)),
    [
      projectsList,
      canManageAdmin,
      firebaseUser?.uid,
      myTeamMemberProfile,
      teamAccess.activeMemberLabel,
    ]
  );
  const allToolRequestsList = Array.isArray(activeEvent?.toolRequests)
    ? activeEvent.toolRequests
    : [];
  const toolRequestsList = useMemo(() => {
    if (canManageAdmin) return allToolRequestsList;
    const myUid = firebaseUser?.uid || 'local-user';
    const assignedIds = new Set(visibleProjectsList.map((p) => p.id));
    return allToolRequestsList.filter(
      (r) => r.requestedByUid === myUid || assignedIds.has(r.projectId)
    );
  }, [allToolRequestsList, canManageAdmin, firebaseUser?.uid, visibleProjectsList]);
  const pendingToolRequestsCount = toolRequestsList.filter(
    (r) => r.status === 'pending'
  ).length;
  const teamMembersList = Array.isArray(activeEvent?.teamMembers)
    ? activeEvent.teamMembers
    : [];
  const teamCategoriesList = useMemo(() => {
    const base = activeEvent?.teamCategories || DEFAULT_TEAM_CATEGORIES;
    const fromMembers = teamMembersList
      .map((m) => m.category)
      .filter(Boolean);
    return Array.from(new Set(['Managers', 'Workers', ...base, ...fromMembers]));
  }, [activeEvent, teamMembersList]);

  const sendManagerOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: { key: string; name: string; label: string; isLinked: boolean }[] = [];
    const managersFirst = [
      ...teamMembersList.filter((m) => m.category === 'Managers'),
      ...teamMembersList.filter((m) => m.category !== 'Managers'),
    ];
    for (const m of managersFirst) {
      const norm = m.name.trim().toLowerCase();
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      options.push({
        key: `tm-${m.id}`,
        name: m.name,
        label: `${m.name} (${m.category}${m.memberUid ? ' · Google Linked' : ''})`,
        isLinked: Boolean(m.memberUid),
      });
    }
    for (const wm of teamAccess.workspaceMembers) {
      const wmName = (wm.name || wm.email?.split('@')[0] || 'Manager').trim();
      const norm = wmName.toLowerCase();
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      options.push({
        key: `wm-${wm.uid}`,
        name: wmName,
        label: `${wmName} (Joined Manager · Google Linked)`,
        isLinked: true,
      });
    }
    return options;
  }, [teamMembersList, teamAccess.workspaceMembers]);

  const renderToolRequestRow = (req: EventToolRequestItem) => {
    const isPending = req.status === 'pending';
    const isApproved = req.status === 'approved';
    const isReturned = req.status === 'returned';
    const isEditingThis = canManageAdmin && isPending && editingToolReqId === req.id;
    const garageToolsNow = activeEvent?.garageTools || [];
    const toolsNotInEdit = garageToolsNow.filter((t) => {
      const counts = getGarageToolCounts(t);
      return (
        counts.available > 0 && !editReqItems.some((it) => it.toolId === t.id)
      );
    });

    return (
      <div key={req.id} className="px-4 py-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-900">
                {req.projectName}
              </span>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                  isPending
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : isApproved
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : isReturned
                    ? 'bg-slate-100 text-slate-600 border-slate-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {isPending
                  ? 'Waiting for Admin Approval'
                  : isApproved
                  ? 'Final Approved · Ready to Ship'
                  : isReturned
                  ? 'Returned'
                  : 'Rejected'}
              </span>
              {req.updatedAt && isPending && (
                <span className="text-[10px] font-semibold text-indigo-600">
                  Edited by Admin
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-600">
              {req.items
                .map((it) => `${it.toolName} ×${it.quantity}`)
                .join(', ')}
            </div>
            <div className="text-[10px] text-slate-400">
              By {req.requestedByName}
              {req.note ? ` · "${req.note}"` : ''}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {canManageAdmin && isPending && !isEditingThis && (
              <>
                <button
                  type="button"
                  onClick={() => handleStartEditToolRequest(req)}
                  className="px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  <span>Edit &amp; Review</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleApproveToolRequest(req)}
                  className="px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-[11px] font-bold cursor-pointer"
                >
                  Approve &amp; Ready to Ship
                </button>
                <button
                  type="button"
                  onClick={() => handleRejectToolRequest(req)}
                  className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold cursor-pointer"
                >
                  Reject
                </button>
              </>
            )}
            {canManageAdmin && isApproved && (
              <button
                type="button"
                onClick={() => handleReturnToolRequest(req)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-[11px] font-semibold cursor-pointer"
              >
                Mark Returned
              </button>
            )}
            {!canManageAdmin &&
              isPending &&
              req.requestedByUid === (firebaseUser?.uid || 'local-user') && (
                <button
                  type="button"
                  onClick={() => handleCancelToolRequest(req)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-[11px] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              )}
          </div>
        </div>

        {isEditingThis && (
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-indigo-900">
                Edit Tool Request before Final Approval
              </span>
              <span className="text-[10px] text-indigo-700">
                Adjust qty, add/remove tools, or update note
              </span>
            </div>

            {editReqItems.length === 0 ? (
              <div className="text-[11px] text-rose-600 font-medium">
                No tools left in this request. Add a tool below or reject the request.
              </div>
            ) : (
              <div className="space-y-1.5">
                {editReqItems.map((it) => {
                  const matchedTool = garageToolsNow.find(
                    (g) => g.id === it.toolId
                  );
                  const counts = matchedTool
                    ? getGarageToolCounts(matchedTool)
                    : null;
                  const maxAvail = counts ? counts.available : 0;
                  const overStock = !matchedTool || maxAvail < it.quantity;
                  return (
                    <div
                      key={it.toolId}
                      className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-slate-900 truncate">
                          {it.toolName}
                        </div>
                        <div
                          className={`text-[10px] ${
                            overStock
                              ? 'text-rose-600 font-semibold'
                              : 'text-slate-400'
                          }`}
                        >
                          {!matchedTool
                            ? 'Tool removed from Garage'
                            : `${maxAvail} available in Garage`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleAdjustEditReqQty(it.toolId, it.quantity - 1)
                          }
                          disabled={it.quantity <= 1}
                          className="w-6 h-6 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center text-slate-700 cursor-pointer"
                          aria-label={`Decrease ${it.toolName}`}
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={maxAvail > 0 ? maxAvail : 99}
                          value={it.quantity}
                          onChange={(e) =>
                            handleAdjustEditReqQty(
                              it.toolId,
                              Number(e.target.value)
                            )
                          }
                          aria-label={`Quantity for ${it.toolName}`}
                          className="w-12 h-6 px-1 text-center text-[11px] font-mono font-bold rounded-lg border border-slate-200 bg-white text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleAdjustEditReqQty(it.toolId, it.quantity + 1)
                          }
                          disabled={!matchedTool || it.quantity >= maxAvail}
                          className="w-6 h-6 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center text-slate-700 cursor-pointer"
                          aria-label={`Increase ${it.toolName}`}
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveToolFromEditReq(it.toolId)}
                          className="w-6 h-6 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 flex items-center justify-center text-rose-600 cursor-pointer ml-1"
                          aria-label={`Remove ${it.toolName}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {toolsNotInEdit.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={editReqAddToolId}
                  onChange={(e) => setEditReqAddToolId(e.target.value)}
                  className="flex-1 min-w-[160px] px-2.5 py-1.5 text-[11px] rounded-xl bg-white border border-slate-200 text-slate-800"
                >
                  <option value="">+ Add another Garage tool...</option>
                  {toolsNotInEdit.map((t) => {
                    const counts = getGarageToolCounts(t);
                    return (
                      <option key={t.id} value={t.id}>
                        {t.name} ({counts.available} avail)
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  disabled={!editReqAddToolId}
                  onClick={() => handleAddToolToEditReq(editReqAddToolId)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-40 text-white text-[11px] font-semibold cursor-pointer"
                >
                  Add
                </button>
              </div>
            )}

            <input
              type="text"
              value={editReqNote}
              onChange={(e) => setEditReqNote(e.target.value)}
              placeholder="Admin note or shipping instruction for Manager..."
              className="w-full px-3 py-1.5 text-[11px] rounded-xl bg-white border border-slate-200 text-slate-900"
            />

            <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
              <button
                type="button"
                onClick={handleCancelEditToolRequest}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-[11px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSaveEditedToolRequest(req, false)}
                className="px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold cursor-pointer"
              >
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => handleSaveEditedToolRequest(req, true)}
                className="px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-[11px] font-bold cursor-pointer"
              >
                Save &amp; Final Approve
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen h-screen w-full glass-canvas text-slate-900 dark:text-slate-100 flex flex-col overflow-hidden select-none">
      {/* Main Responsive Split View: Left Frosted Glass Channels Sidebar + Right Glassmorphic Channel Workspace */}
      <div className="flex-1 flex overflow-hidden max-w-7xl w-full mx-auto lg:border-x lg:border-white/60 lg:dark:border-white/10">
        {/* LEFT COLUMN: Collapsible Frosted Glass Channels Sidebar */}
        <aside
          className={`w-full lg:w-[268px] xl:w-[284px] shrink-0 bg-white/70 dark:bg-slate-950/75 backdrop-blur-2xl backdrop-saturate-180 lg:border-r lg:border-white/75 lg:dark:border-white/10 flex-col h-full relative overflow-hidden ${
            mobileShowDetail ? 'hidden' : 'flex'
          } ${isSidebarOpen ? 'lg:flex' : 'lg:hidden'}`}
        >
          {/* Top Frosted Glass Header Bar */}
          <header className="relative z-30 px-3 pt-[max(12px,env(safe-area-inset-top,0px))] pb-2 flex items-center justify-between gap-1.5 shrink-0 glass-header">
            <h1 className="text-[16px] lg:text-[15px] font-bold tracking-tight text-[#1daa61] dark:text-emerald-400 truncate min-w-0">
              Event Management
            </h1>

            <div className="flex items-center gap-0.5 sm:gap-1 text-slate-700 dark:text-slate-200 shrink-0">
              {/* Camera Icon */}
              <button
                type="button"
                onClick={() => handleSelectChannel('venues')}
                title="Venue Photos & Media"
                className="w-9 h-9 sm:w-8 sm:h-8 rounded-full flex items-center justify-center hover:bg-slate-100/80 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>

              {/* More Vertical Overflow Menu (Cloud Sync, Currency, Team Access & Quick Actions) */}
              <div className="relative" ref={headerMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsHeaderMenuOpen((prev) => !prev)}
                  title="More options"
                  aria-label="More options"
                  aria-expanded={isHeaderMenuOpen}
                  className="w-9 h-9 sm:w-8 sm:h-8 rounded-full flex items-center justify-center hover:bg-slate-100/80 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {isHeaderMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-60 rounded-2xl glass-popover py-1.5 z-50">
                    {/* Cloud Sync */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        if (isCloudAccount) {
                          openSettingsWithTab('account');
                        } else {
                          setIsAuthModalOpen(true);
                        }
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-white/60 dark:hover:bg-white/10 transition-colors flex items-center gap-2.5 cursor-pointer"
                    >
                      <Cloud
                        className={`w-4 h-4 shrink-0 ${
                          isCloudAccount ? 'text-[#1daa61] dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Cloud Sync
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {isCloudAccount
                            ? userEmail || 'Synced across devices'
                            : 'Sign in to sync'}
                        </div>
                      </div>
                    </button>

                    {/* Currency Toggle (₹ / $) */}
                    <div className="px-3.5 py-2 flex items-center justify-between gap-2 border-t border-slate-200/50 dark:border-white/10">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Currency
                      </span>
                      <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg glass-inset">
                        {(['₹', '$'] as const).map((sym) => (
                          <button
                            key={sym}
                            type="button"
                            onClick={() => setCurrencySymbol(sym)}
                            className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                              currencySymbol === sym
                                ? 'bg-white dark:bg-white/20 text-slate-900 dark:text-white shadow-2xs'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {sym}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Groups & Gmail Invites */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        openSettingsWithTab('invites');
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-white/60 dark:hover:bg-white/10 transition-colors flex items-center justify-between gap-2.5 border-t border-slate-200/50 dark:border-white/10 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <UserPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          Groups &amp; Invites
                        </span>
                      </span>
                      {teamAccess.pendingEmailInvites.length > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                          {teamAccess.pendingEmailInvites.length}
                        </span>
                      )}
                    </button>

                    {/* Display & Theme */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        openSettingsWithTab('display');
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-white/60 dark:hover:bg-white/10 transition-colors flex items-center gap-2.5 border-t border-slate-200/50 dark:border-white/10 cursor-pointer"
                    >
                      <Palette className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Display &amp; Theme
                      </span>
                    </button>

                    {/* Quick Event Actions (Admin only) */}
                    {canManageAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsHeaderMenuOpen(false);
                          setIsQuickActionOpen(true);
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-white/60 dark:hover:bg-white/10 transition-colors flex items-center gap-2.5 border-t border-slate-200/50 dark:border-white/10 cursor-pointer"
                      >
                        <Plus className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Quick Event Action
                        </span>
                      </button>
                    )}
                    {/* Log Out (Google Account) */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        void signOutUser();
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-rose-50/90 dark:hover:bg-rose-500/15 transition-colors flex items-center gap-2.5 border-t border-slate-200/50 dark:border-white/10 cursor-pointer text-rose-600 dark:text-rose-400"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-bold">
                        Log Out
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Scrollable List of Event Channels */}
          <div className="flex-1 overflow-y-auto pb-40 bg-transparent">
            {bottomTab === 'chats' && (
              <>
                {!activeEvent &&
                  !teamAccess.isJoinedSharedSession &&
                  !isInitialCloudLoading && (
                    <div className="mx-3 mt-3 mb-2 p-4 rounded-2xl glass-surface border border-slate-200/70 dark:border-white/10 space-y-2.5">
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        No events yet
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        Start fresh to save cloud storage, or load a sample event to explore.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleCreateBlankEvent()}
                          className="px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          + Create Blank Event
                        </button>
                        <button
                          type="button"
                          disabled={isSeedingSample}
                          onClick={() => {
                            void loadSampleEvents();
                            setMobileShowDetail(true);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {isSeedingSample ? 'Loading...' : 'Load Sample'}
                        </button>
                      </div>
                    </div>
                  )}
                <div className="divide-y divide-slate-900/[0.06] dark:divide-white/10">
                {filteredChannelRows.map((row) => {
                  const isActive = activeChannel === row.id;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => handleSelectChannel(row.id)}
                      className={`w-full px-3.5 py-2.5 lg:px-3 lg:py-2.5 flex items-center gap-3 lg:gap-2.5 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-white/85 dark:bg-white/14 shadow-2xs'
                          : 'hover:bg-white/55 dark:hover:bg-white/8 active:bg-white/75 dark:active:bg-white/12'
                      }`}
                    >
                      {/* Left Colored Circular Avatar */}
                      <div
                        className={`w-[46px] h-[46px] lg:w-10 lg:h-10 rounded-full ${row.circleBg} flex items-center justify-center shrink-0 shadow-2xs`}
                      >
                        {row.icon}
                      </div>

                      {/* Middle Title + Blue Double-Check Status Subtitle */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="text-[14.5px] lg:text-[13.5px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {row.title}
                            </span>
                            {row.verified && (
                              <BadgeCheck className="w-3.5 h-3.5 text-[#3b82f6] fill-[#3b82f6] stroke-white shrink-0" />
                            )}
                          </div>
                          <span className="text-[11px] lg:text-[10px] text-slate-500 dark:text-slate-400 shrink-0 font-normal">
                            {row.time}
                          </span>
                        </div>

                        <div className="mt-0.5 flex items-center gap-1 text-[12.5px] lg:text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
                          {row.hasBlueTicks && (
                            <CheckCheck className="w-3.5 h-3.5 text-[#0284c7] dark:text-sky-400 shrink-0" />
                          )}
                          {row.hasPhotoIcon && (
                            <ImageIcon className="w-3 h-3 text-slate-400 shrink-0" />
                          )}
                          <span className="truncate">{row.subtitle}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
                </div>
              </>
            )}

            {bottomTab === 'updates' && (() => {
              const filteredLogs = activityLogs.filter((entry) => {
                if (updatesFilter === 'all') return true;
                if (updatesFilter === 'projects') return entry.channel === 'projects';
                if (updatesFilter === 'checklist') return entry.channel === 'checklist';
                if (updatesFilter === 'tasks') return entry.channel === 'tasks';
                if (updatesFilter === 'teams') return entry.channel === 'teams';
                return (
                  entry.channel === 'garage' ||
                  entry.channel === 'guests' ||
                  entry.channel === 'budget' ||
                  entry.channel === 'venues' ||
                  entry.channel === 'calendar' ||
                  entry.channel === 'upcoming-events' ||
                  entry.channel === 'dashboard'
                );
              });

              const roleLabelMap: Record<string, string> = {
                admin: 'Admin',
                manager: 'Manager',
              };

              const roleToneMap: Record<string, string> = {
                admin: 'text-indigo-700 dark:text-indigo-300',
                manager: 'text-[#1daa61] dark:text-emerald-400',
              };

              const actionDotMap: Record<EventActivityAction, string> = {
                completed: 'bg-emerald-500',
                assigned: 'bg-blue-500',
                created: 'bg-sky-500',
                updated: 'bg-indigo-500',
                status: 'bg-amber-500',
                reopened: 'bg-orange-500',
                deleted: 'bg-rose-500',
              };

              const channelLabelMap: Record<EventChannelId, string> = {
                dashboard: 'Dashboard',
                checklist: 'Checklist',
                tasks: 'Tasks',
                projects: 'Events',
                teams: 'Teams',
                garage: 'Garage',
                calendar: 'Calendar',
                'upcoming-events': 'Upcoming',
                guests: 'Guests',
                budget: 'Budget',
                venues: 'Venues',
              };

              return (
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Live Event Updates
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Automatic change log across Admin &amp; Manager
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums font-semibold text-slate-500 dark:text-slate-400">
                      {activityLogs.length}
                    </span>
                  </div>

                  {/* Calm Kanso Category Filter */}
                  <div className="flex items-center gap-1 overflow-x-auto p-1 rounded-xl glass-inset">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'projects', label: 'Events' },
                        { id: 'checklist', label: 'Checklist' },
                        { id: 'tasks', label: 'Tasks' },
                        { id: 'teams', label: 'Team' },
                        { id: 'ops', label: 'Ops' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setUpdatesFilter(f.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          updatesFilter === f.id
                            ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {filteredLogs.length === 0 ? (
                    <div className="p-5 rounded-2xl glass-inset text-center space-y-1.5">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {activityLogs.length === 0
                          ? 'No changes logged yet'
                          : 'No updates in this category'}
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        Every project assignment, checklist completion, task update, and team or equipment change is automatically recorded here in real time.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredLogs.map((entry) => {
                        const canOpenChannel = allowedChannelsForRole.includes(
                          entry.channel
                        );
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => {
                              if (!canOpenChannel) return;
                              setBottomTab('chats');
                              handleSelectChannel(entry.channel);
                            }}
                            className={`w-full text-left p-3.5 rounded-2xl glass-surface space-y-1 transition-all ${
                              canOpenChannel
                                ? 'hover:bg-white/85 dark:hover:bg-white/12 cursor-pointer'
                                : 'cursor-default'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`w-2 h-2 rounded-full shrink-0 ${actionDotMap[entry.action]}`}
                                />
                                <span
                                  className={`text-[11px] font-bold shrink-0 ${roleToneMap[entry.actorRole]}`}
                                >
                                  {roleLabelMap[entry.actorRole]}
                                </span>
                                {entry.actorName &&
                                  entry.actorName.toLowerCase() !==
                                    roleLabelMap[entry.actorRole].toLowerCase() && (
                                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                                      · {entry.actorName}
                                    </span>
                                  )}
                              </div>
                              <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                                {formatActivityTimestamp(entry.timestamp, nowTick)}
                              </span>
                            </div>

                            <div className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                              {entry.title}
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {entry.detail || 'Workspace updated'}
                              </span>
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 shrink-0">
                                {channelLabelMap[entry.channel]}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {bottomTab === 'communities' && (
              <div className="p-4 space-y-3">
                <h2 className="text-sm font-bold text-slate-900">
                  Event Squads &amp; Working Groups
                </h2>
                <div className="space-y-2">
                  {[
                    {
                      name: 'Event Core Planning Team',
                      members: `${stats.teamCount} Members · ${stats.onSiteTeamCount} On Site`,
                      target: 'teams' as EventChannelId,
                    },
                    {
                      name: 'Events Hub',
                      members: `${stats.activeProjectsCount} Active Events`,
                      target: 'projects' as EventChannelId,
                    },
                    ...(canManageAdmin
                      ? [
                          {
                            name: 'Upcoming Events & Bookings',
                            members: `${stats.confirmedSubEventsCount} Confirmed · ${stats.totalSubEventsCount} Scheduled`,
                            target: 'upcoming-events' as EventChannelId,
                          },
                        ]
                      : []),
                  ].map((grp) => (
                    <button
                      key={grp.name}
                      type="button"
                      onClick={() => {
                        setBottomTab('chats');
                        handleSelectChannel(grp.target);
                      }}
                      className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 flex items-center justify-between text-left cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {grp.name}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {grp.members}
                        </div>
                      </div>
                      <UsersRound className="w-5 h-5 text-[#1daa61]" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {bottomTab === 'calls' && (
              <div className="p-4 space-y-3">
                <h2 className="text-sm font-bold text-slate-900">
                  Team &amp; Vendor Hotlines
                </h2>
                <div className="space-y-2">
                  {teamMembersList.map((member) => (
                    <div
                      key={member.id}
                      className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {member.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {member.role} · {member.phone}
                        </div>
                      </div>
                      <a
                        href={`tel:${member.phone}`}
                        className="w-9 h-9 rounded-full bg-emerald-50 text-[#1daa61] flex items-center justify-center"
                        title="Call team member"
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Floating Quick Summary + New Action FAB (positioned cleanly above floating nav pill) */}
          <div className="absolute bottom-[max(92px,calc(80px+env(safe-area-inset-bottom,0px)))] right-3 sm:bottom-24 sm:right-4 flex flex-col items-center gap-2.5 sm:gap-3 z-20">
            <button
              type="button"
              onClick={() => handleSelectChannel('dashboard')}
              title="Event Smart Summary"
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/78 hover:bg-white/95 backdrop-blur-2xl backdrop-saturate-150 border border-slate-200/70 ring-1 ring-inset ring-white/85 shadow-[0_8px_22px_rgba(15,23,42,0.12)] flex items-center justify-center hover:scale-105 transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-600" />
            </button>

            <button
              type="button"
              onClick={() => setIsQuickActionOpen(true)}
              title="Quick Add Task, Project, Team Member, Upcoming Event, or Expense"
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#249be5] hover:bg-[#1989cf] text-white shadow-[0_8px_22px_rgba(36,155,229,0.4)] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
            >
              <MessageSquarePlus className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.2]" />
            </button>
          </div>

          {/* Telegram-Style Floating Pill Navigation Bar (Chats | Updates | Team | Calls) */}
          <FloatingPillNav
            positioning="absolute"
            ariaLabel="Event Workspace Navigation"
            activeId={bottomTab}
            items={[
              {
                id: 'chats',
                label: 'Workspace',
                icon: <MessageSquare className="w-[20px] h-[20px] stroke-[1.9]" />,
                badge: activeEvent
                  ? activeEvent.tasks.filter((t) => !t.completed).length
                  : undefined,
                onClick: () => setBottomTab('chats'),
              },
              {
                id: 'updates',
                label: 'Updates',
                icon: <CircleDot className="w-[20px] h-[20px] stroke-[1.9]" />,
                badge: unreadUpdatesCount > 0 ? unreadUpdatesCount : undefined,
                onClick: () => setBottomTab('updates'),
              },
              {
                id: 'communities',
                label: 'Team',
                icon: <UsersRound className="w-[20px] h-[20px] stroke-[1.9]" />,
                onClick: () => setBottomTab('communities'),
              },
              {
                id: 'calls',
                label: 'Contacts',
                icon: <Phone className="w-[20px] h-[20px] stroke-[1.9]" />,
                onClick: () => setBottomTab('calls'),
              },
            ]}
          />
        </aside>

        {/* RIGHT COLUMN: Active Event Channel Glassmorphic Workspace */}
        <main
          className={`flex-1 min-w-0 bg-transparent flex flex-col h-full overflow-hidden ${
            mobileShowDetail ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Active Channel Frosted Glass Header (Optimized for mobile: zero button/title collision) */}
          <header className="min-h-[60px] px-2.5 sm:px-4 py-2 pt-[max(8px,env(safe-area-inset-top,0px))] glass-header flex items-center justify-between gap-2 sm:gap-3 shrink-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
              {/* Mobile Sidebar Drawer Back Button */}
              <button
                type="button"
                onClick={() => setMobileShowDetail(false)}
                className="lg:hidden w-9 h-9 -ml-1 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer shrink-0"
                title="Show Channels Sidebar"
                aria-label="Show Channels Sidebar"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              {/* Desktop Collapsible Sidebar Toggle */}
              <button
                type="button"
                onClick={toggleSidebar}
                className="hidden lg:inline-flex items-center justify-center w-9 h-9 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                title={
                  isSidebarOpen
                    ? 'Hide sidebar (Ctrl/Cmd + B)'
                    : 'Show sidebar (Ctrl/Cmd + B)'
                }
                aria-label={isSidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
                aria-expanded={isSidebarOpen}
              >
                {isSidebarOpen ? (
                  <PanelLeftClose className="w-4 h-4" />
                ) : (
                  <PanelLeftOpen className="w-4 h-4" />
                )}
              </button>

              <div
                className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full ${activeChannelMeta.circleBg} flex items-center justify-center shrink-0 [&>svg]:w-4 [&>svg]:h-4 sm:[&>svg]:w-6 sm:[&>svg]:h-6`}
              >
                {activeChannelMeta.icon}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                    {activeChannelMeta.title}
                  </h2>
                  {activeChannelMeta.verified && (
                    <BadgeCheck className="w-4 h-4 text-[#3b82f6] fill-[#3b82f6] stroke-white shrink-0" />
                  )}
                </div>
                <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                  {activeChannelMeta.subtitle}
                </p>
              </div>
            </div>

            {/* Channel Contextual Primary Button + Kanso Role & Access Control */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {activeChannel === 'projects' && canManageAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAddProjectModal(true)}
                  className="min-h-[34px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="New Event"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">New Event</span>
                  <span className="sm:hidden">New</span>
                </button>
              )}
              {activeChannel === 'teams' && canManageAdmin && (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  {!effectiveTeamsLocked && (
                    <button
                      type="button"
                      onClick={() => setShowAddMemberModal(true)}
                      className="min-h-[34px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      aria-label="Add Member"
                    >
                      <UserPlus className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden sm:inline">Add Member</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setIsTeamsLocked((prev) => {
                        const nextLocked = !prev;
                        if (nextLocked) {
                          setShowNewCategoryInput(false);
                        }
                        return nextLocked;
                      });
                    }}
                    title={
                      effectiveTeamsLocked
                        ? 'Teams is Locked — Tap to Unlock for editing'
                        : 'Teams is Unlocked — Tap to Lock'
                    }
                    className={`min-h-[34px] px-2 sm:px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      effectiveTeamsLocked
                        ? 'bg-slate-800 hover:bg-slate-900 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {effectiveTeamsLocked ? (
                      <>
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden sm:inline">Locked</span>
                      </>
                    ) : (
                      <>
                        <LockOpen className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden sm:inline">Unlocked</span>
                      </>
                    )}
                  </button>
                </div>
              )}
              {activeChannel === 'garage' && canManageAdmin && (
                <button
                  type="button"
                  onClick={() => setIsGarageLocked((prev) => !prev)}
                  title={
                    effectiveGarageLocked
                      ? 'Garage delete protection is Locked — Click to Unlock'
                      : 'Garage is Unlocked — Click to Lock delete protection'
                  }
                  className={`min-h-[34px] px-2 sm:px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    effectiveGarageLocked
                      ? 'bg-slate-900 hover:bg-slate-800 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {effectiveGarageLocked ? (
                    <>
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden sm:inline">Locked</span>
                    </>
                  ) : (
                    <>
                      <LockOpen className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden sm:inline">Unlocked</span>
                    </>
                  )}
                </button>
              )}
              {activeChannel === 'calendar' && canManageAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAddSessionModal(true)}
                  className="min-h-[34px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="Schedule Sync"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Schedule Sync</span>
                  <span className="sm:hidden">Sync</span>
                </button>
              )}
              {activeChannel === 'upcoming-events' && canManageAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAddSubEventModal(true)}
                  className="min-h-[34px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="Add Event"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Add Event</span>
                  <span className="sm:hidden">Add</span>
                </button>
              )}
              {activeChannel === 'budget' && canManageAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAddBudgetModal(true)}
                  className="min-h-[34px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="Log Expense"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Log Expense</span>
                  <span className="sm:hidden">Add</span>
                </button>
              )}
              {activeChannel === 'venues' && canManageAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAddVenueModal(true)}
                  className="min-h-[34px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="Add Venue"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Add Venue</span>
                  <span className="sm:hidden">Add</span>
                </button>
              )}

              {/* Live In-App Notifications Bell & Dropdown */}
              <div className="relative shrink-0" ref={notifMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setIsNotifOpen((prev) => !prev);
                  }}
                  title="Notifications & Live Updates"
                  aria-label="Notifications"
                  aria-expanded={isNotifOpen}
                  className="relative w-9 h-9 sm:w-8 sm:h-8 rounded-lg border border-slate-200/80 dark:border-white/15 bg-white/90 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {totalUnreadNotifications > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center shadow-sm">
                      {totalUnreadNotifications > 99
                        ? '99+'
                        : totalUnreadNotifications}
                    </span>
                  )}
                </button>
              </div>

              {/* Role & Groups / Invites Button (opens Settings -> Groups & Invites) */}
              <button
                type="button"
                onClick={() => openSettingsWithTab('invites')}
                title="Open Groups & Gmail Invites in Settings"
                className={`relative min-h-[34px] inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  teamAccess.effectiveRole === 'admin'
                    ? 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    : 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100/70'
                }`}
              >
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden min-[400px]:inline capitalize">
                  {teamAccess.effectiveRole}
                </span>
                {teamAccess.effectiveRole !== 'admin' &&
                  teamAccess.activeMemberLabel && (
                    <span className="hidden md:inline font-normal opacity-80 max-w-[90px] truncate">
                      · {teamAccess.activeMemberLabel}
                    </span>
                  )}
                {teamAccess.pendingEmailInvites.length > 0 && (
                  <span className="min-w-[16px] h-4 px-1 rounded-full bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center shrink-0">
                    {teamAccess.pendingEmailInvites.length}
                  </span>
                )}
              </button>
            </div>
          </header>

          {/* Scrollable Channel Conversation / Interactive Light Workspace */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-5 space-y-3.5 sm:space-y-4">
            {isInitialCloudLoading && !activeEvent ? (
              <div className="max-w-md mx-auto my-20 p-6 rounded-3xl glass-surface text-center space-y-2">
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Loading your workspace...
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Checking your synced events in Firebase.
                </p>
              </div>
            ) : !activeEvent && !teamAccess.isJoinedSharedSession ? (
              <div className="max-w-lg mx-auto my-8 sm:my-16 p-6 sm:p-8 rounded-3xl glass-surface space-y-5">
                <div className="space-y-2">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-[#1daa61] dark:text-emerald-400 flex items-center justify-center">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    Start Your Event Workspace
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    New accounts start clean with zero sample data saved to Firebase. Create your first event below, or load a sample event only if you want to explore.
                  </p>
                </div>

                <form onSubmit={handleCreateBlankEvent} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                      Event Name
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      value={newEventTitleInput}
                      onChange={(e) => setNewEventTitleInput(e.target.value)}
                      placeholder="e.g., Arjun & Priya Wedding"
                      className="w-full px-3.5 py-2.5 text-sm glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1daa61]/40"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                      Category
                    </label>
                    <select
                      value={newEventCategoryInput}
                      onChange={(e) =>
                        setNewEventCategoryInput(e.target.value as EventCategory)
                      }
                      className="w-full px-3.5 py-2.5 text-sm glass-inset text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1daa61]/40"
                    >
                      <option value="Wedding">Wedding</option>
                      <option value="Reception">Reception</option>
                      <option value="Corporate">Corporate</option>
                      <option value="Conference">Conference</option>
                      <option value="Concert & Show">Concert &amp; Show</option>
                      <option value="Workshop">Workshop</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-xl bg-[#1daa61] hover:bg-[#178f51] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Blank Event</span>
                  </button>
                </form>

                <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    disabled={isSeedingSample}
                    onClick={() => void loadSampleEvents()}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isSeedingSample ? 'Loading sample...' : 'Load Sample Event'}
                  </button>

                  {!isCloudAccount && (
                    <button
                      type="button"
                      onClick={() => setIsAuthModalOpen(true)}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      <span>Sign in with Google to save</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
            {/* Date Header */}
            <div className="flex justify-center">
              <span className="text-[11px] text-slate-500 font-medium text-center px-2">
                {activeEvent?.title} · {activeEvent?.date || stats.primaryVenueDate}
              </span>
            </div>

            {/* Pending Gmail Invite Strip (opens Settings to Accept or Deny) */}
            {teamAccess.pendingEmailInvites.length > 0 && (
              <div className="max-w-4xl mx-auto rounded-xl border border-emerald-200 bg-white p-3 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-800 min-w-0 flex-1">
                  <MailCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="min-w-0 leading-snug">
                    You have{' '}
                    <strong className="font-semibold">
                      {teamAccess.pendingEmailInvites.length}
                    </strong>{' '}
                    pending Gmail invite
                    {teamAccess.pendingEmailInvites.length > 1 ? 's' : ''} — open Settings to Accept or Deny.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => openSettingsWithTab('invites')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Open Settings
                </button>
              </div>
            )}

            {/* Active Shared Group Strip (Manager joined via Gmail invite) */}
            {teamAccess.isJoinedSharedSession && teamAccess.activeJoinedRef && (
              <div className="max-w-4xl mx-auto rounded-xl border border-slate-200 bg-white p-3 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-700 min-w-0">
                  <Users className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="truncate">
                    Group ·{' '}
                    <strong className="font-semibold capitalize text-slate-900">
                      {teamAccess.activeJoinedRef.role}
                    </strong>{' '}
                    ({teamAccess.activeJoinedRef.memberName})
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openSettingsWithTab('invites')}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
                  >
                    Groups / Exit
                  </button>
                  <button
                    type="button"
                    onClick={handleReturnToOwnWorkspace}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    My Workspace
                  </button>
                </div>
              </div>
            )}

            {/* Shared Sync / Revocation Notice */}
            {teamAccess.sharedSyncError && (
              <div className="max-w-4xl mx-auto rounded-xl border border-rose-200 bg-rose-50 p-3 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-800">
                <span className="flex-1 min-w-[180px]">{teamAccess.sharedSyncError}</span>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => teamAccess.clearSharedSyncError()}
                    className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white text-rose-700 font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={handleReturnToOwnWorkspace}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-700 text-white font-semibold cursor-pointer whitespace-nowrap"
                  >
                    My Workspace
                  </button>
                </div>
              </div>
            )}

            {/* Owner Cloud Sync Error Notice */}
            {syncError && !teamAccess.isJoinedSharedSession && (
              <div className="max-w-4xl mx-auto rounded-xl border border-amber-200 bg-amber-50 p-3 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Cloud sync error: {syncError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => clearSyncError()}
                  className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-amber-900 font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* 1. KANSO OPTIMIZED DASHBOARD VIEW */}
            {activeChannel === 'dashboard' && (
              <div className="space-y-4 max-w-4xl mx-auto">
                {/* Unified Event Overview & Readiness Strip */}
                <section className="glass-surface rounded-3xl overflow-hidden">
                  <div className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100">
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 truncate">
                        {activeEvent?.title || 'Event Workspace'}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-1">
                        <span>{stats.primaryVenue}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {activeEvent?.date || stats.primaryVenueDate}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{activeEvent?.status || 'Upcoming'}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      {canManageAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => setShowAddSubEventModal(true)}
                            className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            + Upcoming
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAddProjectModal(true)}
                            className="px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            + Event
                          </button>
                          <button
                            type="button"
                            onClick={handleOpenSettingsInvites}
                            className="px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Invite Team
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSelectChannel('garage')}
                        className="px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Garage
                      </button>
                    </div>
                  </div>

                  {/* Manager Personal Shift Check-In & My Tasks Strip */}
                  {!canManageAdmin && (
                    <div className="px-5 py-3 bg-[#F7F8F9] border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2 text-xs text-slate-700">
                        <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          My Work ·{' '}
                          <strong className="font-semibold text-slate-900">
                            {teamAccess.activeMemberLabel}
                          </strong>
                        </span>
                        <span className="text-slate-300">·</span>
                        <button
                          type="button"
                          onClick={() => {
                            setChecklistFilter('mine');
                            handleSelectChannel('checklist');
                          }}
                          className="font-mono tabular-nums font-semibold text-emerald-700 hover:underline cursor-pointer"
                        >
                          {myAssignedChecklistCount} pending task
                          {myAssignedChecklistCount === 1 ? '' : 's'}
                        </button>
                      </div>

                      {myTeamMemberProfile ? (
                        <span
                          className={`px-3 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 ${
                            myTeamMemberProfile.availability === 'On Site'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          Status: {myTeamMemberProfile.availability}
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-amber-700">
                          Waiting for Admin to add you in Teams &amp; assign an Event
                        </span>
                      )}
                    </div>
                  )}

                  {/* Clean Readiness Progress Bar */}
                  <div className="px-5 py-3.5 bg-slate-50/50 border-b border-slate-100">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-slate-600">
                        Checklist Readiness
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {stats.checklistPercent}% ({stats.completedTasks}/{stats.totalTasks})
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className="h-full bg-[#1daa61] rounded-full transition-all duration-200"
                        style={{ width: `${stats.checklistPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* 4-Column Tabular KPI Strip (Admin vs Manager, Single Surface, Hairline Dividers) */}
                  <div className="grid grid-cols-2 xl:grid-cols-4 divide-y xl:divide-y-0 divide-x divide-slate-100">
                    <button
                      type="button"
                      onClick={() => handleSelectChannel('tasks')}
                      className="p-3 sm:p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer min-w-0"
                    >
                      <div className="text-[11px] font-medium text-slate-500 truncate">
                        Assigned Tasks
                      </div>
                      <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                        {stats.activeAssignedTasks}
                      </div>
                      <div className="text-[10.5px] sm:text-[11px] text-slate-500 font-mono tabular-nums mt-0.5 truncate">
                        {stats.doneAssignedTasks} completed
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectChannel('projects')}
                      className="p-3 sm:p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer min-w-0"
                    >
                      <div className="text-[11px] font-medium text-slate-500 truncate">
                        Projects
                      </div>
                      <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                        {stats.activeProjectsCount}
                      </div>
                      <div className="text-[10.5px] sm:text-[11px] text-slate-500 font-mono tabular-nums mt-0.5 truncate">
                        {canManageAdmin
                          ? `${stats.confirmedSubEventsCount}/${stats.totalSubEventsCount} confirmed`
                          : 'assigned to you'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectChannel('teams')}
                      className="p-3 sm:p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer min-w-0"
                    >
                      <div className="text-[11px] font-medium text-slate-500 truncate">
                        Team &amp; Garage
                      </div>
                      <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                        {stats.onSiteTeamCount}/{stats.teamCount}
                      </div>
                      <div className="text-[10.5px] sm:text-[11px] text-slate-500 font-mono tabular-nums mt-0.5 truncate">
                        {`${stats.availableGarageCount}/${stats.totalGarageCount} ready${
                          stats.garageIssuesCount > 0
                            ? ` · ${stats.garageIssuesCount} alert${
                                stats.garageIssuesCount > 1 ? 's' : ''
                              }`
                            : ''
                        }`}
                      </div>
                    </button>

                    {canManageAdmin ? (
                      <button
                        type="button"
                        onClick={() => handleSelectChannel('budget')}
                        className="p-3 sm:p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer min-w-0"
                      >
                        <div className="text-[11px] font-medium text-slate-500 truncate">
                          Budget Spent
                        </div>
                        <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 mt-1 truncate">
                          {currencySymbol}
                          {stats.spentBudget.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[10.5px] sm:text-[11px] text-slate-500 font-mono tabular-nums mt-0.5 truncate">
                          {stats.budgetPercent}% of {currencySymbol}
                          {stats.totalBudget.toLocaleString('en-IN')}
                        </div>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSelectChannel('calendar')}
                        className="p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <div className="text-[11px] font-medium text-slate-500">
                          Event Schedule
                        </div>
                        <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                          {activeEvent?.sessions?.length || 0}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          Calendar &amp; sync timeline
                        </div>
                      </button>
                    )}
                  </div>
                </section>

                {/* Admin Dashboard: Pending Manager Tool Requests (Edit & Final Approval) */}
                {canManageAdmin && pendingToolRequestsCount > 0 && (
                  <section className="bg-white rounded-2xl border border-amber-200 overflow-hidden shadow-2xs">
                    <div className="px-4 py-3 border-b border-amber-100 bg-amber-50/70 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Wrench className="w-4 h-4 text-amber-700 shrink-0" />
                        <h3 className="text-xs font-bold text-amber-950 truncate">
                          Manager Tool Requests Waiting Approval
                        </h3>
                        <span className="px-2 py-0.5 rounded-md bg-amber-200/80 text-amber-900 text-[10px] font-bold shrink-0">
                          {pendingToolRequestsCount} pending
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectChannel('garage')}
                        className="text-xs font-semibold text-amber-800 hover:underline cursor-pointer shrink-0"
                      >
                        Open Garage →
                      </button>
                    </div>
                    {reqFeedback && (
                      <div
                        className={`mx-4 mt-3 px-3 py-2 rounded-xl text-[11px] font-medium flex items-center justify-between gap-2 ${
                          reqFeedback.type === 'success'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        <span>{reqFeedback.text}</span>
                        <button
                          type="button"
                          onClick={() => setReqFeedback(null)}
                          className="opacity-70 hover:opacity-100 cursor-pointer"
                          aria-label="Dismiss message"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    <div className="divide-y divide-amber-100/70">
                      {toolRequestsList
                        .filter((r) => r.status === 'pending')
                        .map((req) => renderToolRequestRow(req))}
                    </div>
                  </section>
                )}

                {/* Manager Dashboard: Final Approved / Ready to Ship Next-Step Notice */}
                {!canManageAdmin && (() => {
                  const approvedReadyEvents = visibleProjectsList.filter(
                    (p) =>
                      p.shippingStatus === 'ready' ||
                      p.shippingStatus === 'shipped'
                  );
                  if (approvedReadyEvents.length === 0) return null;
                  return (
                    <section className="bg-emerald-50/90 rounded-2xl border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Truck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                        <div className="min-w-0 space-y-0.5">
                          <h3 className="text-xs font-bold text-emerald-950">
                            Final Approved — Ready to Ship
                          </h3>
                          <p className="text-[11px] text-emerald-800 leading-snug">
                            Admin approved your tool request for{' '}
                            <strong className="font-semibold">
                              {approvedReadyEvents
                                .map((p) => p.name)
                                .join(', ')}
                            </strong>
                            . You can proceed to the next step.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectChannel('projects')}
                        className="px-3.5 py-1.5 rounded-xl bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        Open Events →
                      </button>
                    </section>
                  );
                })()}

                {/* Admin Overdue & Timed Deadlines Monitor (Kanso clarity) */}
                {dashboardSlices.overdueChecklist.length > 0 && (
                  <section className="bg-white rounded-2xl border border-rose-200 overflow-hidden">
                    <div className="px-4 py-3 border-b border-rose-100 bg-rose-50/50 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                        <h3 className="text-xs font-bold text-rose-950 truncate">
                          Overdue Reminders
                        </h3>
                        <span className="text-[11px] font-mono tabular-nums font-semibold text-rose-700 shrink-0">
                          {dashboardSlices.overdueChecklist.length} missed
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setChecklistFilter('overdue');
                          handleSelectChannel('checklist');
                        }}
                        className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer shrink-0"
                      >
                        Open Checklist
                      </button>
                    </div>

                    <div className="divide-y divide-rose-100/70">
                      {dashboardSlices.overdueChecklist.map((task) => {
                        const status = getTaskDeadlineStatus(task, nowTick);
                        return (
                          <div
                            key={task.id}
                            className="px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 hover:bg-rose-50/30 transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-slate-900 leading-snug">
                                {task.title}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                <span className="font-medium text-slate-700">
                                  {task.assignee}
                                  {task.assigneeRole ? ` (${task.assigneeRole})` : ''}
                                </span>
                                {task.projectName && (
                                  <>
                                    <span className="text-slate-300">·</span>
                                    <span>{task.projectName}</span>
                                  </>
                                )}
                                {task.deadlineAt && (
                                  <>
                                    <span className="text-slate-300">·</span>
                                    <span className="font-mono tabular-nums">
                                      Due {formatDeadlineDisplay(task.deadlineAt)}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-2.5 sm:gap-3 shrink-0">
                              <span className="text-[11px] font-mono tabular-nums font-semibold text-rose-700">
                                {status.label}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleToggleTask(task.id)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#1daa61] hover:text-[#1daa61] text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                Mark Done
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {dashboardSlices.overdueChecklist.length === 0 &&
                  dashboardSlices.activeTimedChecklist.length > 0 && (
                    <section className="glass-surface rounded-3xl overflow-hidden">
                      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                          <h3 className="text-xs font-bold text-slate-900 truncate">
                            Active Deadlines
                          </h3>
                          <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                            {dashboardSlices.activeTimedChecklist.length} tracked
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setChecklistFilter('pending');
                            handleSelectChannel('checklist');
                          }}
                          className="text-xs font-semibold text-[#1daa61] hover:underline cursor-pointer shrink-0"
                        >
                          Checklist
                        </button>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {dashboardSlices.activeTimedChecklist.map((task) => {
                          const status = getTaskDeadlineStatus(task, nowTick);
                          return (
                            <div
                              key={task.id}
                              className="px-3.5 sm:px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 hover:bg-slate-50/70 transition-colors"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-medium text-slate-900 leading-snug">
                                  {task.title}
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                  {task.assignee}
                                  {task.assigneeRole ? ` (${task.assigneeRole})` : ''}
                                  {task.projectName ? ` · ${task.projectName}` : ''}
                                </div>
                              </div>
                              <div className="flex items-center justify-between sm:justify-end gap-2.5 sm:gap-3 shrink-0">
                                <span
                                  className={`text-[11px] font-mono tabular-nums font-medium ${
                                    status.isDueSoon
                                      ? 'text-amber-700'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  {status.label}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleTask(task.id)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#1daa61] hover:text-[#1daa61] text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  Done
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                {/* Two-Column Actionable Focus Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                  {/* Left: Pending Checklist (Inline Check-Off) + Upcoming Events */}
                  <section className="glass-surface rounded-3xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                      <h3 className="text-xs font-bold text-slate-900">
                        Up Next · Checklist
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleSelectChannel('checklist')}
                        className="text-xs font-semibold text-[#1daa61] hover:underline cursor-pointer"
                      >
                        View all
                      </button>
                    </div>

                    {dashboardSlices.pendingChecklist.length === 0 ? (
                      <div className="px-4 py-5 text-xs text-slate-500">
                        All checklist tasks are complete.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {dashboardSlices.pendingChecklist.map((task) => {
                          const status = getTaskDeadlineStatus(task, nowTick);
                          return (
                            <button
                              key={task.id}
                              type="button"
                              onClick={() => handleToggleTask(task.id)}
                              className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors cursor-pointer group"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <span className="mt-0.5 w-4 h-4 rounded-full border border-slate-300 group-hover:border-[#1daa61] shrink-0 flex items-center justify-center transition-colors" />
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-slate-800 truncate">
                                    {task.title}
                                  </div>
                                  {(task.projectName || task.assigneeRole) && (
                                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                      {task.projectName ? task.projectName : ''}
                                      {task.projectName && task.assigneeRole ? ' · ' : ''}
                                      {task.assigneeRole ? task.assigneeRole : ''}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-[11px] text-slate-500 font-medium">
                                  {task.assignee}
                                </div>
                                {status.hasDeadline && (
                                  <div
                                    className={`text-[10px] font-mono tabular-nums ${
                                      status.isOverdue
                                        ? 'text-rose-700 font-semibold'
                                        : status.isDueSoon
                                        ? 'text-amber-700 font-medium'
                                        : 'text-slate-400'
                                    }`}
                                  >
                                    {status.label}
                                  </div>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {canManageAdmin && (
                      <>
                        <div className="px-4 py-3 border-t border-b border-slate-100 bg-slate-50/40 flex items-center justify-between">
                          <h3 className="text-xs font-bold text-slate-900">
                            Upcoming Events
                          </h3>
                          <button
                            type="button"
                            onClick={() => handleSelectChannel('upcoming-events')}
                            className="text-xs font-semibold text-[#1daa61] hover:underline cursor-pointer"
                          >
                            Manage
                          </button>
                        </div>

                        {dashboardSlices.upcomingEventsPreview.length === 0 ? (
                          <div className="px-4 py-5 text-xs text-slate-500">
                            No upcoming events scheduled yet.
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-100">
                            {dashboardSlices.upcomingEventsPreview.map((sub) => (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => handleSelectChannel('upcoming-events')}
                                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 truncate">
                                    {sub.title}
                                  </div>
                                  <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5 truncate">
                                    {sub.date} · {sub.startTime || sub.time} · {sub.venueName}
                                  </div>
                                </div>
                                <span
                                  className={`text-[11px] font-semibold shrink-0 ${
                                    sub.status === 'Confirmed'
                                      ? 'text-emerald-700'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  {sub.status}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </section>

                  {/* Right: Active Events + Channel Directory */}
                  <section className="glass-surface rounded-3xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                      <h3 className="text-xs font-bold text-slate-900">
                        Active Events
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleSelectChannel('projects')}
                        className="text-xs font-semibold text-[#1daa61] hover:underline cursor-pointer"
                      >
                        Open Events
                      </button>
                    </div>

                    {dashboardSlices.activeProjectsPreview.length === 0 ? (
                      <div className="px-4 py-5 text-xs text-slate-500">
                        No events yet. Confirm an upcoming event or create an event.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {dashboardSlices.activeProjectsPreview.map((proj) => {
                          const workersCount = proj.workers?.length || 0;
                          const managerLabel = proj.manager || proj.lead || 'Unassigned';
                          return (
                            <button
                              key={proj.id}
                              type="button"
                              onClick={() => handleSelectChannel('projects')}
                              className="w-full px-4 py-3 text-left hover:bg-slate-50 transition-colors cursor-pointer space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-900 truncate">
                                  {proj.name}
                                </span>
                                <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-600 shrink-0">
                                  {proj.progress}%
                                </span>
                              </div>
                              <div className="w-full h-1 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full bg-[#1daa61] rounded-full"
                                  style={{ width: `${Math.min(100, Math.max(0, proj.progress))}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] text-slate-500">
                                <span className="truncate">
                                  Manager: {managerLabel}
                                  {workersCount > 0 ? ` · ${workersCount} workers` : ''}
                                </span>
                                <span className="font-mono tabular-nums shrink-0">
                                  {proj.deadline}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Clean Compact Channel Directory */}
                    <div className="px-4 py-3 border-t border-b border-slate-100 bg-slate-50/40">
                      <h3 className="text-xs font-bold text-slate-900">
                        Channels
                      </h3>
                    </div>
                    <div className="grid grid-cols-2 divide-y divide-slate-100">
                      {channelRows
                        .filter((c) => c.id !== 'dashboard')
                        .map((item, idx) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectChannel(item.id)}
                            className={`min-h-[44px] px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50 transition-colors cursor-pointer ${
                              idx % 2 === 0 ? 'border-r border-slate-100' : ''
                            }`}
                          >
                            <span className="text-xs font-medium text-slate-800 truncate">
                              {item.title}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono tabular-nums truncate max-w-[90px]">
                              {item.id === 'checklist' && `${stats.completedTasks}/${stats.totalTasks}`}
                              {item.id === 'tasks' && `${stats.activeAssignedTasks}`}
                              {item.id === 'projects' && `${stats.activeProjectsCount}`}
                              {item.id === 'teams' && `${stats.teamCount}`}
                              {item.id === 'garage' && `${stats.availableGarageCount}/${stats.totalGarageCount}`}
                              {item.id === 'calendar' && `${(activeEvent?.sessions || []).length}`}
                              {item.id === 'upcoming-events' && `${stats.totalSubEventsCount}`}
                              {item.id === 'budget' && `${stats.budgetPercent}%`}
                              {item.id === 'venues' && `${(activeEvent?.venues || []).length}`}
                            </span>
                          </button>
                        ))}
                    </div>
                  </section>
                </div>
              </div>
            )}

            {/* 2. CHECKLIST CHANNEL VIEW (Kanso Assignment & Time Limit Monitoring) */}
            {activeChannel === 'checklist' && (() => {
              const memberLabelLower = teamAccess.activeMemberLabel
                .trim()
                .toLowerCase();
              const memberFirstToken = memberLabelLower.split(/\s+/)[0] || '';
              const visibleProjectIds = new Set(
                visibleProjectsList.map((p) => p.id)
              );
              const filteredChecklistTasks = (activeEvent?.tasks || []).filter(
                (t) => {
                  // Managers only see checklist items linked to their assigned Events
                  // (Admin's personal checklists without a projectId stay Admin-only)
                  if (!canManageAdmin) {
                    if (!t.projectId || !visibleProjectIds.has(t.projectId)) {
                      return false;
                    }
                  }
                  if (checklistFilter === 'mine') {
                    const a = (t.assignee || '').toLowerCase();
                    return (
                      Boolean(memberLabelLower) &&
                      (a.includes(memberLabelLower) ||
                        (Boolean(memberFirstToken) &&
                          a.includes(memberFirstToken)))
                    );
                  }
                  if (checklistFilter === 'pending') return !t.completed;
                  if (checklistFilter === 'overdue')
                    return getTaskDeadlineStatus(t, nowTick).isOverdue;
                  if (checklistFilter === 'completed') return t.completed;
                  return true;
                }
              );

              const checklistFilterTabs: Array<{
                id: 'all' | 'mine' | 'pending' | 'overdue' | 'completed';
                label: string;
              }> = [
                { id: 'all', label: 'All' },
                ...(!canManageAdmin
                  ? [{ id: 'mine' as const, label: 'My Tasks' }]
                  : []),
                { id: 'pending', label: 'To Do' },
                { id: 'overdue', label: 'Overdue' },
                { id: 'completed', label: 'Done' },
              ];

              return (
                <div className="max-w-2xl mx-auto space-y-3">
                  <div className="glass-surface rounded-3xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <h3 className="text-sm font-bold text-slate-900">
                          Checklist
                        </h3>
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          {stats.completedTasks}/{stats.totalTasks} completed
                        </span>
                        {stats.overdueTasksCount > 0 && (
                          <span className="text-xs font-mono tabular-nums font-semibold text-rose-700">
                            · {stats.overdueTasksCount} overdue
                          </span>
                        )}
                      </div>

                      <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100">
                        {checklistFilterTabs.map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setChecklistFilter(tab.id)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              checklistFilter === tab.id
                                ? 'bg-white text-slate-900 shadow-2xs'
                                : tab.id === 'overdue' &&
                                  stats.overdueTasksCount > 0
                                ? 'text-rose-700 hover:text-rose-900'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {tab.label}
                            {tab.id === 'overdue' &&
                              stats.overdueTasksCount > 0 && (
                                <span className="ml-1 font-mono tabular-nums">
                                  {stats.overdueTasksCount}
                                </span>
                              )}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-[#25d366] rounded-full transition-all duration-200"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (stats.completedTasks /
                                Math.max(1, stats.totalTasks)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>

                    {canManageAdmin && (
                      <form
                        onSubmit={handleAddTask}
                        className="space-y-2 pt-0.5"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={newTaskTitle}
                            onChange={(e) => setNewTaskTitle(e.target.value)}
                            placeholder="Add a checklist task..."
                          className="flex-1 min-w-0 px-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#25d366]"
                        />
                        <button
                          type="submit"
                          disabled={!newTaskTitle.trim()}
                          className="px-3.5 py-2 rounded-xl bg-[#25d366] hover:bg-[#1daa61] disabled:opacity-40 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                        >
                          Add
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          aria-label="Assign to project"
                          value={newTaskProjectId}
                          onChange={(e) => setNewTaskProjectId(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-700 focus:bg-white focus:outline-none focus:border-[#25d366]"
                        >
                          <option value="">No project</option>
                          {projectsList.map((proj) => (
                            <option key={proj.id} value={proj.id}>
                              Project: {proj.name}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Assign to manager or worker"
                          value={newTaskAssignee}
                          onChange={(e) => setNewTaskAssignee(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-700 focus:bg-white focus:outline-none focus:border-[#25d366]"
                        >
                          <option value="">Assign: Event Team</option>
                          {teamCategoriesList.map((cat) => {
                            const membersInCat = teamMembersList.filter(
                              (m) => (m.category || 'Workers') === cat
                            );
                            if (membersInCat.length === 0) return null;
                            return (
                              <optgroup key={cat} label={cat}>
                                {membersInCat.map((member) => (
                                  <option key={member.id} value={member.name}>
                                    {member.name}
                                    {member.role ? ` — ${member.role}` : ''}
                                  </option>
                                ))}
                              </optgroup>
                            );
                          })}
                        </select>

                        <select
                          aria-label="Set time limit"
                          value={newTaskTimePreset}
                          onChange={(e) =>
                            setNewTaskTimePreset(
                              e.target.value as ChecklistTimePreset
                            )
                          }
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-700 focus:bg-white focus:outline-none focus:border-[#25d366]"
                        >
                          <option value="">No time limit</option>
                          <option value="15m">Time limit: 15 min</option>
                          <option value="30m">Time limit: 30 min</option>
                          <option value="60m">Time limit: 1 hour</option>
                          <option value="120m">Time limit: 2 hours</option>
                          <option value="240m">Time limit: 4 hours</option>
                          <option value="custom">Custom date &amp; time</option>
                        </select>
                      </div>

                      {newTaskTimePreset === 'custom' && (
                        <div className="flex items-center gap-2">
                          <label className="text-[11px] font-medium text-slate-500 shrink-0">
                            Deadline
                          </label>
                          <input
                            type="datetime-local"
                            value={newTaskCustomDeadline}
                            onChange={(e) =>
                              setNewTaskCustomDeadline(e.target.value)
                            }
                            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:bg-white focus:outline-none focus:border-[#25d366]"
                          />
                        </div>
                      )}
                      </form>
                    )}
                  </div>

                  <div className="glass-surface rounded-3xl divide-y divide-slate-900/[0.06] overflow-hidden">
                    {filteredChecklistTasks.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-slate-500">
                        {checklistFilter === 'overdue'
                          ? 'No overdue tasks — everything with a time limit is on schedule.'
                          : checklistFilter === 'completed'
                          ? 'No completed checklist tasks yet.'
                          : checklistFilter === 'pending'
                          ? 'All checklist tasks are completed.'
                          : 'Add a task above and optionally assign a project, manager or worker, and time limit.'}
                      </div>
                    ) : (
                      filteredChecklistTasks.map((task) => {
                        const status = getTaskDeadlineStatus(task, nowTick);
                        const isEditing = editingTaskId === task.id;

                        if (isEditing) {
                          return (
                            <div
                              key={task.id}
                              className="px-4 py-3 bg-slate-50/70 space-y-2.5"
                            >
                              <input
                                type="text"
                                value={editTaskTitle}
                                onChange={(e) =>
                                  setEditTaskTitle(e.target.value)
                                }
                                placeholder="Task title..."
                                className="w-full px-3 py-1.5 text-xs rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#25d366]"
                              />
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <select
                                  aria-label="Edit project"
                                  value={editTaskProjectId}
                                  onChange={(e) =>
                                    setEditTaskProjectId(e.target.value)
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-white border border-slate-200 text-slate-700 focus:outline-none focus:border-[#25d366]"
                                >
                                  <option value="">No project</option>
                                  {projectsList.map((proj) => (
                                    <option key={proj.id} value={proj.id}>
                                      Project: {proj.name}
                                    </option>
                                  ))}
                                </select>

                                <select
                                  aria-label="Edit assignee"
                                  value={editTaskAssignee}
                                  onChange={(e) =>
                                    setEditTaskAssignee(e.target.value)
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-white border border-slate-200 text-slate-700 focus:outline-none focus:border-[#25d366]"
                                >
                                  <option value="">Assign: Event Team</option>
                                  {teamCategoriesList.map((cat) => {
                                    const membersInCat = teamMembersList.filter(
                                      (m) => (m.category || 'Workers') === cat
                                    );
                                    if (membersInCat.length === 0) return null;
                                    return (
                                      <optgroup key={cat} label={cat}>
                                        {membersInCat.map((member) => (
                                          <option
                                            key={member.id}
                                            value={member.name}
                                          >
                                            {member.name}
                                            {member.role
                                              ? ` — ${member.role}`
                                              : ''}
                                          </option>
                                        ))}
                                      </optgroup>
                                    );
                                  })}
                                </select>

                                <select
                                  aria-label="Edit time limit"
                                  value={editTaskTimePreset}
                                  onChange={(e) =>
                                    setEditTaskTimePreset(
                                      e.target.value as ChecklistTimePreset
                                    )
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs rounded-xl bg-white border border-slate-200 text-slate-700 focus:outline-none focus:border-[#25d366]"
                                >
                                  <option value="">No time limit</option>
                                  <option value="15m">15 min from now</option>
                                  <option value="30m">30 min from now</option>
                                  <option value="60m">1 hour from now</option>
                                  <option value="120m">2 hours from now</option>
                                  <option value="240m">4 hours from now</option>
                                  <option value="custom">
                                    Custom date &amp; time
                                  </option>
                                </select>
                              </div>

                              {editTaskTimePreset === 'custom' && (
                                <div className="flex items-center gap-2">
                                  <label className="text-[11px] font-medium text-slate-500 shrink-0">
                                    Deadline
                                  </label>
                                  <input
                                    type="datetime-local"
                                    value={editTaskCustomDeadline}
                                    onChange={(e) =>
                                      setEditTaskCustomDeadline(e.target.value)
                                    }
                                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-xl bg-white border border-slate-200 text-slate-800 focus:outline-none focus:border-[#25d366]"
                                  />
                                </div>
                              )}

                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={handleCancelEditTask}
                                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveEditTask(task.id)}
                                  disabled={!editTaskTitle.trim()}
                                  className="px-3 py-1.5 rounded-lg bg-[#25d366] hover:bg-[#1daa61] disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          );
                        }

                        const hasMeta =
                          (task.assignee && task.assignee !== 'Event Team') ||
                          Boolean(task.projectName) ||
                          status.hasDeadline;

                        return (
                          <div
                            key={task.id}
                            className={`group px-4 py-3 flex items-start justify-between gap-3 transition-colors ${
                              status.isOverdue
                                ? 'bg-rose-50/30 border-l-2 border-l-rose-500 hover:bg-rose-50/50'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleTask(task.id)}
                              className="flex items-start gap-3 text-left flex-1 min-w-0 cursor-pointer"
                            >
                              <span
                                className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                                  task.completed
                                    ? 'bg-[#25d366] border-[#25d366] text-white'
                                    : status.isOverdue
                                    ? 'border-rose-400 group-hover:border-[#25d366]'
                                    : 'border-slate-300 group-hover:border-[#25d366]'
                                }`}
                              >
                                {task.completed && (
                                  <Check className="w-3 h-3 stroke-[3]" />
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div
                                  className={`text-xs sm:text-sm leading-snug ${
                                    task.completed
                                      ? 'line-through text-slate-400'
                                      : 'text-slate-900 font-medium'
                                  }`}
                                >
                                  {task.title}
                                </div>
                                {hasMeta && (
                                  <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500">
                                    {task.assignee &&
                                      task.assignee !== 'Event Team' && (
                                        <span className="text-slate-600">
                                          {task.assignee}
                                          {task.assigneeRole
                                            ? ` (${task.assigneeRole})`
                                            : ''}
                                        </span>
                                      )}
                                    {task.projectName && (
                                      <>
                                        {task.assignee &&
                                          task.assignee !== 'Event Team' && (
                                            <span className="text-slate-300">
                                              ·
                                            </span>
                                          )}
                                        <span>{task.projectName}</span>
                                      </>
                                    )}
                                    {status.hasDeadline && (
                                      <>
                                        {((task.assignee &&
                                          task.assignee !== 'Event Team') ||
                                          task.projectName) && (
                                          <span className="text-slate-300">
                                            ·
                                          </span>
                                        )}
                                        <span
                                          className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                                            task.completed
                                              ? 'text-slate-400'
                                              : status.isOverdue
                                              ? 'text-rose-700 font-semibold'
                                              : status.isDueSoon
                                              ? 'text-amber-700 font-medium'
                                              : 'text-slate-500'
                                          }`}
                                        >
                                          {status.isOverdue ? (
                                            <AlertTriangle className="w-3 h-3 shrink-0" />
                                          ) : (
                                            <Clock className="w-3 h-3 shrink-0" />
                                          )}
                                          {task.completed
                                            ? `Due ${status.label}`
                                            : status.label}
                                          {!task.completed &&
                                            task.deadlineAt && (
                                              <span className="text-slate-400 font-normal">
                                                (
                                                {formatDeadlineDisplay(
                                                  task.deadlineAt
                                                )}
                                                )
                                              </span>
                                            )}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                )}
                              </div>
                            </button>

                            {canManageAdmin && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleStartEditTask(task)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 opacity-80 group-hover:opacity-100 transition-opacity cursor-pointer"
                                  title="Assign project, member, or time limit"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTask(task.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 opacity-80 group-hover:opacity-100 transition-opacity cursor-pointer"
                                  title="Remove task"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 3. NEW CHAT: TASKS CHANNEL VIEW (Action items with Owner, Priority & Status) */}
            {activeChannel === 'tasks' && (
              <div className="max-w-2xl mx-auto space-y-3">
                <div className="glass-surface rounded-3xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Assigned Event Tasks
                      </h3>
                      <p className="text-xs text-slate-500">
                        {stats.activeAssignedTasks} active tasks · {stats.doneAssignedTasks} completed (click status to advance)
                      </p>
                    </div>

                    <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100">
                      {(['All', 'To Do', 'In Progress', 'Done'] as const).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setAssignedFilter(st)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                              assignedFilter === st
                                ? 'bg-white text-slate-900 shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {st}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {canManageAdmin && (
                    <form
                      onSubmit={handleAddAssignedTask}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1"
                    >
                      <input
                        type="text"
                        value={newAssignedTitle}
                        onChange={(e) => setNewAssignedTitle(e.target.value)}
                        placeholder="New assigned task..."
                        className="sm:col-span-6 px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white focus:outline-none"
                      />
                      <input
                        type="text"
                        value={newAssignedOwner}
                        onChange={(e) => setNewAssignedOwner(e.target.value)}
                        placeholder="Assignee name"
                        className="sm:col-span-3 px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white focus:outline-none"
                      />
                      <select
                        value={newAssignedPriority}
                        onChange={(e) =>
                          setNewAssignedPriority(
                            e.target.value as 'High' | 'Medium' | 'Low'
                          )
                        }
                        className="sm:col-span-1 px-2 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-700"
                      >
                        <option value="High">High</option>
                        <option value="Medium">Med</option>
                        <option value="Low">Low</option>
                      </select>
                      <button
                        type="submit"
                        disabled={!newAssignedTitle.trim()}
                        className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0ea5e9] hover:bg-sky-600 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                      >
                        Assign
                      </button>
                    </form>
                  )}
                </div>

                <div className="glass-surface rounded-3xl divide-y divide-slate-900/[0.06] overflow-hidden">
                  {assignedTasksList.map((task) => (
                    <div
                      key={task.id}
                      className="px-3.5 sm:px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-xs sm:text-sm font-semibold leading-snug ${
                            task.status === 'Done'
                              ? 'line-through text-slate-400'
                              : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="font-medium text-slate-700">
                            {task.assignee}
                          </span>
                          <span>·</span>
                          <span>Due {task.dueDate}</span>
                          <span>·</span>
                          <span
                            className={
                              task.priority === 'High'
                                ? 'text-rose-600 font-semibold'
                                : task.priority === 'Medium'
                                ? 'text-amber-600 font-semibold'
                                : 'text-slate-500'
                            }
                          >
                            {task.priority} Priority
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                        {canManageAdmin ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCycleAssignedStatus(task.id)}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                                task.status === 'Done'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : task.status === 'In Progress'
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {task.status}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAssignedTask(task.id)}
                              className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer"
                              title="Delete task"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <span
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                              task.status === 'Done'
                                ? 'bg-emerald-100 text-emerald-800'
                                : task.status === 'In Progress'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {task.status}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. EVENTS CHANNEL VIEW (Renamed from Projects; Manager sees ONLY assigned Events) */}
            {activeChannel === 'projects' && (
              <div className="max-w-2xl mx-auto space-y-3">
                <div className="glass-surface rounded-3xl p-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {canManageAdmin ? 'Confirmed Events' : 'My Assigned Events'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {canManageAdmin
                        ? 'Assign a Manager & Workers from Teams, manage checklists, and confirm Ready to Ship'
                        : 'Showing only Events assigned to your account · request Garage tools when permitted'}
                    </p>
                  </div>
                  {canManageAdmin && (
                    <button
                      type="button"
                      onClick={() => setShowAddProjectModal(true)}
                      className="px-3 py-1.5 rounded-xl bg-[#6366f1] hover:bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                    >
                      + New Event
                    </button>
                  )}
                </div>

                {visibleProjectsList.length === 0 && (
                  <div className="glass-surface rounded-3xl p-6 text-center space-y-1.5">
                    <p className="text-xs font-bold text-slate-700">
                      {canManageAdmin
                        ? 'No confirmed Events yet.'
                        : 'No Events assigned to you yet.'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {canManageAdmin
                        ? 'Confirm an entry in Upcoming Events or tap + New Event.'
                        : 'Ask the Event Admin to assign you as Manager on an Event.'}
                    </p>
                  </div>
                )}

                <div className="space-y-3">
                  {visibleProjectsList.map((proj) => {
                    const isEditingProj = editingProjectId === proj.id;
                    const assignedManager =
                      proj.manager || proj.lead || 'Aarav Mehta';
                    const assignedWorkers = proj.workers || [];
                    const managersFromTeams = teamMembersList.filter(
                      (m) => m.category === 'Managers'
                    );
                    const workersFromTeams = teamMembersList.filter(
                      (m) => m.category !== 'Managers'
                    );
                    const projToolReqs = toolRequestsList.filter(
                      (r) => r.projectId === proj.id
                    );
                    const projPendingReqs = projToolReqs.filter(
                      (r) => r.status === 'pending'
                    ).length;
                    const projApprovedReqs = projToolReqs.filter(
                      (r) => r.status === 'approved'
                    ).length;
                    const shipStatus: EventShippingStatus =
                      proj.shippingStatus || 'preparing';

                    return (
                      <div
                        key={proj.id}
                        className="glass-surface rounded-3xl p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm sm:text-base font-bold text-slate-900">
                                {proj.name}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                                {proj.status}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                  shipStatus === 'shipped'
                                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                                    : shipStatus === 'ready'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                              >
                                {shipStatus === 'shipped'
                                  ? 'Shipped to Location'
                                  : shipStatus === 'ready'
                                  ? 'Ready to Ship'
                                  : 'Preparing'}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              Target: <span className="font-semibold text-slate-700">{proj.deadline}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {canManageAdmin ? (
                              <>
                                <span
                                  className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-semibold inline-flex items-center gap-1"
                                  title="Assigned events are locked from editing"
                                >
                                  <Lock className="w-3 h-3" />
                                  <span>Locked</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleIncrementProjectProgress(proj.id)
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-mono tabular-nums font-bold cursor-pointer"
                                  title="Click to advance progress"
                                >
                                  {proj.progress}%
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProject(proj.id)}
                                  className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                  title="Remove event"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-mono tabular-nums font-semibold">
                                {proj.progress}%
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="text-xs text-slate-600">{proj.summary}</p>

                        {/* Assigned Manager & Workers Summary Row */}
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-800 font-bold">
                              Manager: {assignedManager}
                            </span>
                            {assignedWorkers.length > 0 ? (
                              assignedWorkers.map((wName) => (
                                <span
                                  key={wName}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-semibold"
                                >
                                  Worker: {wName}
                                </span>
                              ))
                            ) : (
                              <span className="text-slate-400">
                                No workers assigned yet
                              </span>
                            )}
                          </div>

                          {projectTeamNotifiedId === proj.id && (
                            <button
                              type="button"
                              onClick={() => handleSelectChannel('teams')}
                              className="text-[11px] font-bold text-[#1daa61] hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCheck className="w-3.5 h-3.5 text-[#0284c7]" />
                              <span>Updated to Teams Chat · View →</span>
                            </button>
                          )}
                        </div>

                        {/* Garage Tools & Shipping Readiness Row */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {projPendingReqs > 0 && (
                              <button
                                type="button"
                                onClick={() => handleSelectChannel('garage')}
                                className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 font-semibold cursor-pointer"
                              >
                                {projPendingReqs} tool request{projPendingReqs > 1 ? 's' : ''} awaiting approval
                              </button>
                            )}
                            {projApprovedReqs > 0 && (
                              <button
                                type="button"
                                onClick={() => handleSelectChannel('garage')}
                                className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold cursor-pointer"
                              >
                                {projApprovedReqs} tool batch{projApprovedReqs > 1 ? 'es' : ''} issued (In Use)
                              </button>
                            )}
                            {!canManageAdmin && myGaragePermission === 'tools' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReqProjectId(proj.id);
                                  handleSelectChannel('garage');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
                              >
                                Request Tools in Garage →
                              </button>
                            )}
                          </div>

                          {canManageAdmin && (
                            <div className="flex items-center gap-1.5">
                              {shipStatus === 'preparing' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSetEventShippingStatus(proj.id, 'ready')
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                                >
                                  Mark Ready to Ship
                                </button>
                              )}
                              {shipStatus === 'ready' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSetEventShippingStatus(proj.id, 'shipped')
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold cursor-pointer"
                                >
                                  Confirm Shipped
                                </button>
                              )}
                              {shipStatus === 'shipped' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSetEventShippingStatus(proj.id, 'preparing')
                                  }
                                  className="px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-semibold cursor-pointer"
                                >
                                  Reset Status
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Inline Editor disabled once assigned (Admin only safety guard) */}
                        {canManageAdmin && isEditingProj && (
                          <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-200 space-y-3">
                            <div className="text-xs font-bold text-indigo-950">
                              Edit Event &amp; Assign Manager / Workers from Teams
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div className="sm:col-span-2">
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                                  Event Title
                                </label>
                                <input
                                  type="text"
                                  value={editProjName}
                                  onChange={(e) =>
                                    setEditProjName(e.target.value)
                                  }
                                  className="w-full px-3 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-900"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                                  Date &amp; Starting Time
                                </label>
                                <input
                                  type="text"
                                  value={editProjDeadline}
                                  onChange={(e) =>
                                    setEditProjDeadline(e.target.value)
                                  }
                                  className="w-full px-3 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-900 font-mono"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                                Place, Deliverables &amp; Event Details
                              </label>
                              <input
                                type="text"
                                value={editProjSummary}
                                onChange={(e) =>
                                  setEditProjSummary(e.target.value)
                                }
                                className="w-full px-3 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-900"
                              />
                            </div>

                            {/* Select Manager from Teams */}
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                                Assign Manager (from Teams · Managers)
                              </label>
                              <select
                                value={editProjManager}
                                onChange={(e) =>
                                  setEditProjManager(e.target.value)
                                }
                                className="w-full px-3 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-900 font-semibold"
                              >
                                {managersFromTeams.map((m) => (
                                  <option key={m.id} value={m.name}>
                                    {m.name} ({m.role})
                                  </option>
                                ))}
                                {workersFromTeams.map((m) => (
                                  <option key={m.id} value={m.name}>
                                    {m.name} ({m.category} · {m.role})
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* Select Workers from Teams */}
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                                Assign Workers (Tap to select from Teams)
                              </label>
                              <div className="flex flex-wrap gap-1.5">
                                {teamMembersList.map((member) => {
                                  const isPicked = editProjWorkers.includes(
                                    member.name
                                  );
                                  return (
                                    <button
                                      key={member.id}
                                      type="button"
                                      onClick={() =>
                                        handleToggleEditProjWorker(member.name)
                                      }
                                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                        isPicked
                                          ? 'bg-emerald-600 border-emerald-600 text-white'
                                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                                      }`}
                                    >
                                      {isPicked ? '✓ ' : '+ '}
                                      {member.name}{' '}
                                      <span className="opacity-75 text-[10px]">
                                        ({member.category})
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setEditingProjectId(null)}
                                className="px-3 py-1.5 rounded-lg text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleSaveProjectEditsAndNotifyTeams(proj.id)
                                }
                                className="px-3.5 py-1.5 rounded-xl bg-[#6366f1] hover:bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                              >
                                Save &amp; Update Teams Chat
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-[#6366f1] rounded-full transition-all duration-200"
                            style={{ width: `${proj.progress}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. NEW CHAT: TEAMS CHANNEL VIEW (Separated Managers, Workers, Custom Categories & Corner Lock Option) */}
            {activeChannel === 'teams' && (
              <div className="max-w-2xl mx-auto space-y-3">
                <div className="glass-surface rounded-3xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Event Teams · Managers, Workers &amp; Custom Squads
                      </h3>
                      <p className="text-xs text-slate-500">
                        {stats.teamCount} members across {teamCategoriesList.length} categories · {stats.onSiteTeamCount} currently On Site
                      </p>
                    </div>

                    {/* Corner Lock / Unlock Option + Invite & Edit Buttons (Admin only) */}
                    {canManageAdmin && (
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          onClick={() => openSettingsWithTab('invites')}
                          className="px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <UserPlus className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Invite</span>
                          <span className="hidden sm:inline">by Gmail</span>
                        </button>

                        {!effectiveTeamsLocked && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setShowNewCategoryInput((prev) => !prev)
                              }
                              className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              + Category
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (selectedTeamCategoryTab !== 'All') {
                                  setMemberCategory(selectedTeamCategoryTab);
                                }
                                setShowAddMemberModal(true);
                              }}
                              className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#ec4899] hover:bg-pink-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              + Member
                            </button>
                          </>
                        )}

                        {/* Corner Lock / Unlock Button */}
                        <button
                          type="button"
                          onClick={() => {
                            setIsTeamsLocked((prev) => {
                              const next = !prev;
                              if (next) setShowNewCategoryInput(false);
                              return next;
                            });
                          }}
                          className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                            effectiveTeamsLocked
                              ? 'bg-slate-900 hover:bg-slate-800 text-white'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                          title={
                            effectiveTeamsLocked
                              ? 'Unlock Teams to edit members or categories'
                              : 'Lock Teams to prevent accidental edits'
                          }
                        >
                          {effectiveTeamsLocked ? (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              <span className="sm:hidden">Locked</span>
                              <span className="hidden sm:inline">Locked · Unlock</span>
                            </>
                          ) : (
                            <>
                              <LockOpen className="w-3.5 h-3.5" />
                              <span className="sm:hidden">Unlocked</span>
                              <span className="hidden sm:inline">Unlocked · Lock</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Lock Banner Notice when Locked */}
                  {effectiveTeamsLocked && (
                    <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>
                          {canManageAdmin
                            ? 'Teams editing is locked. Unlock in the corner to add members, create categories, or change roles.'
                            : 'Team directory is read-only for Managers. Contact the Event Admin to edit members or send invites.'}
                        </span>
                      </div>
                      {canManageAdmin && (
                        <button
                          type="button"
                          onClick={() => setIsTeamsLocked(false)}
                          className="text-xs font-bold text-[#ec4899] hover:underline shrink-0 cursor-pointer"
                        >
                          Unlock
                        </button>
                      )}
                    </div>
                  )}

                  {/* Quick Add Worker / Member (Name + Role + Category — no account needed) */}
                  {canManageAdmin && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!quickWorkerName.trim()) return;
                        handleAddWorkerByName(
                          quickWorkerName,
                          quickWorkerRole,
                          quickWorkerCategory
                        );
                        setQuickWorkerName('');
                        setQuickWorkerRole('');
                      }}
                      className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80"
                    >
                      <div className="flex-1 min-w-[140px] flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-emerald-200/80">
                        <UserPlus className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <input
                          type="text"
                          value={quickWorkerName}
                          onChange={(e) => setQuickWorkerName(e.target.value)}
                          placeholder="Worker name *"
                          className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        value={quickWorkerRole}
                        onChange={(e) => setQuickWorkerRole(e.target.value)}
                        placeholder="Role (e.g. Sound Tech, Driver)"
                        className="flex-1 min-w-[130px] bg-white px-2.5 py-1.5 rounded-lg border border-emerald-200/80 text-xs text-slate-900 placeholder:text-slate-400 outline-none"
                      />
                      <select
                        value={quickWorkerCategory}
                        onChange={(e) => setQuickWorkerCategory(e.target.value)}
                        aria-label="New worker category"
                        className="bg-white px-2.5 py-1.5 rounded-lg border border-emerald-200/80 text-xs font-semibold text-slate-700 cursor-pointer outline-none"
                      >
                        {teamCategoriesList.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        disabled={!quickWorkerName.trim()}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        + Add Worker
                      </button>
                    </form>
                  )}

                  {/* Create New Team Category Input Row (Only when Unlocked) */}
                  {!effectiveTeamsLocked && showNewCategoryInput && (
                    <form
                      onSubmit={handleAddTeamCategory}
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-pink-50/70 border border-pink-200"
                    >
                      <input
                        type="text"
                        value={newTeamCategoryName}
                        onChange={(e) => setNewTeamCategoryName(e.target.value)}
                        placeholder="New category name (e.g. Vendors, Security, Volunteers, VIP Hosts)..."
                        className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-white border border-pink-200 text-slate-900 focus:outline-none focus:border-[#ec4899]"
                      />
                      <button
                        type="submit"
                        disabled={!newTeamCategoryName.trim()}
                        className="px-3 py-1.5 rounded-lg bg-[#ec4899] hover:bg-pink-600 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                      >
                        Create Category
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowNewCategoryInput(false);
                          setNewTeamCategoryName('');
                        }}
                        className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </form>
                  )}

                  {/* Category Filter Tabs (All | Managers | Workers | Custom Categories) */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {(['All', ...teamCategoriesList] as string[]).map((cat) => {
                      const count =
                        cat === 'All'
                          ? teamMembersList.length
                          : teamMembersList.filter(
                              (m) => (m.category || 'Workers') === cat
                            ).length;
                      const isSelected = selectedTeamCategoryTab === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedTeamCategoryTab(cat)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                            isSelected
                              ? 'bg-[#ec4899] text-white shadow-2xs'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                          }`}
                        >
                          <span>{cat}</span>
                          <span
                            className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono tabular-nums ${
                              isSelected
                                ? 'bg-white/20 text-white'
                                : 'bg-white text-slate-600'
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Project Assignments Feed in Teams Chat */}
                <div className="glass-surface rounded-3xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                      Active Event Assignments (Synced from Events)
                    </h4>
                    <button
                      type="button"
                      onClick={() => handleSelectChannel('projects')}
                      className="text-xs font-bold text-[#6366f1] hover:underline cursor-pointer"
                    >
                      Manage in Events →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {projectsList.map((proj) => (
                      <div
                        key={proj.id}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {proj.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Target: {proj.deadline} · {proj.progress}% complete
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 font-bold">
                            Manager: {proj.manager || proj.lead}
                          </span>
                          {(proj.workers || []).map((w) => (
                            <span
                              key={w}
                              className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-semibold"
                            >
                              Worker: {w}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Separated Team Category Sections (Managers, Workers, and Custom Categories) */}
                {(selectedTeamCategoryTab === 'All'
                  ? teamCategoriesList
                  : [selectedTeamCategoryTab]
                ).map((categoryName) => {
                  const categoryMembers = teamMembersList.filter(
                    (m) => (m.category || 'Workers') === categoryName
                  );
                  const isManagerCat = categoryName === 'Managers';
                  const isWorkerCat = categoryName === 'Workers';

                  return (
                    <div
                      key={categoryName}
                      className="glass-surface rounded-3xl overflow-hidden"
                    >
                      {/* Section Header for Managers / Workers / Custom Category */}
                      <div
                        className={`px-4 py-2.5 border-b border-slate-100 flex items-center justify-between ${
                          isManagerCat
                            ? 'bg-indigo-50/70'
                            : isWorkerCat
                            ? 'bg-emerald-50/70'
                            : 'bg-pink-50/60'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              isManagerCat
                                ? 'bg-indigo-600'
                                : isWorkerCat
                                ? 'bg-emerald-600'
                                : 'bg-pink-600'
                            }`}
                          />
                          <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                            {categoryName}
                          </h4>
                          <span className="text-[11px] font-mono tabular-nums text-slate-500">
                            ({categoryMembers.length}{' '}
                            {categoryMembers.length === 1
                              ? 'member'
                              : 'members'}
                            )
                          </span>
                        </div>

                        {!effectiveTeamsLocked && (
                          <button
                            type="button"
                            onClick={() => {
                              setMemberCategory(categoryName);
                              setShowAddMemberModal(true);
                            }}
                            className="text-xs font-bold text-[#ec4899] hover:underline cursor-pointer"
                          >
                            + Add to {categoryName}
                          </button>
                        )}
                      </div>

                      {categoryMembers.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-400">
                          No team members in {categoryName} yet.{' '}
                          {effectiveTeamsLocked
                            ? canManageAdmin
                              ? 'Unlock Teams in the corner to add one.'
                              : ''
                            : `Click "+ Add to ${categoryName}" to assign one.`}
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {categoryMembers.map((member) => {
                            // Find projects this member is currently working on (scoped by role)
                            const memberProjects = visibleProjectsList.filter(
                              (p) =>
                                (p.manager || p.lead) === member.name ||
                                (p.workers || []).includes(member.name)
                            );

                            return (
                              <div
                                key={member.id}
                                className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                              >
                                <div className="flex items-start gap-3 min-w-0">
                                  <div
                                    className={`w-10 h-10 rounded-full text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 ${
                                      isManagerCat
                                        ? 'bg-indigo-600'
                                        : isWorkerCat
                                        ? 'bg-emerald-600'
                                        : 'bg-pink-500'
                                    }`}
                                  >
                                    {member.name
                                      .split(' ')
                                      .map((n) => n[0])
                                      .join('')
                                      .slice(0, 2)}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-sm font-bold text-slate-900 truncate">
                                        {member.name}
                                      </span>
                                        <span
                                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                            isManagerCat
                                              ? 'bg-indigo-100 text-indigo-800'
                                              : isWorkerCat
                                              ? 'bg-emerald-100 text-emerald-800'
                                              : 'bg-pink-100 text-pink-800'
                                          }`}
                                        >
                                          {member.category || 'Workers'}
                                        </span>
                                        {member.memberUid && (
                                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                            Joined
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-xs text-slate-500 truncate mt-0.5">
                                        {[member.role, member.department, member.phone]
                                          .filter(Boolean)
                                          .join(' · ')}
                                      </div>
                                      {member.email && (
                                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                          {member.email}
                                        </div>
                                      )}
                                    {memberProjects.length > 0 && (
                                      <div className="mt-1 flex flex-wrap items-center gap-1">
                                        {memberProjects.map((mp) => (
                                          <span
                                            key={mp.id}
                                            className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200/80 text-indigo-700 text-[10px] font-semibold"
                                          >
                                            Working on: {mp.name}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 self-end sm:self-center shrink-0">
                                  {/* Manager Garage Permission Toggle (View Only vs Request Tools) — Admin only */}
                                  {isManagerCat && canManageAdmin && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleToggleMemberGaragePermission(member.id)
                                      }
                                      className={`px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                                        member.garagePermission === 'tools'
                                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                      }`}
                                      title="Control whether this Manager can only view Garage or request tools"
                                    >
                                      {member.garagePermission === 'tools'
                                        ? 'Garage: Request Tools'
                                        : 'Garage: View Only'}
                                    </button>
                                  )}

                                  {/* Edit Role & Category (Admin only — inline editor) */}
                                  {canManageAdmin && editingMemberId === member.id ? (
                                    <form
                                      onSubmit={(e) => {
                                        e.preventDefault();
                                        handleSaveMemberRole(member.id);
                                      }}
                                      className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-indigo-50/80 border border-indigo-200"
                                    >
                                      <input
                                        type="text"
                                        value={editMemberRole}
                                        onChange={(e) => setEditMemberRole(e.target.value)}
                                        placeholder="Role title"
                                        className="w-32 sm:w-36 px-2 py-1 rounded-lg bg-white border border-indigo-200 text-[11px] text-slate-900 focus:outline-none"
                                      />
                                      <select
                                        value={editMemberCategory}
                                        onChange={(e) => setEditMemberCategory(e.target.value)}
                                        aria-label={`Change category for ${member.name}`}
                                        className="px-2 py-1 rounded-lg bg-white border border-indigo-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
                                      >
                                        {teamCategoriesList.map((cat) => (
                                          <option key={cat} value={cat}>
                                            {cat}
                                          </option>
                                        ))}
                                      </select>
                                      <button
                                        type="submit"
                                        className="px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
                                      >
                                        Save
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingMemberId(null)}
                                        className="px-1.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </form>
                                  ) : (
                                    canManageAdmin && (
                                      <button
                                        type="button"
                                        onClick={() => handleStartEditMemberRole(member)}
                                        className="px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 text-[11px] font-semibold text-slate-700 hover:text-indigo-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                        title="Change role title or category"
                                      >
                                        <Pencil className="w-3 h-3" />
                                        <span>Change Role</span>
                                      </button>
                                    )
                                  )}

                                  {/* Category Switcher (Enabled only when Unlocked) */}
                                  {!effectiveTeamsLocked && editingMemberId !== member.id && (
                                    <select
                                      value={member.category || 'Workers'}
                                      onChange={(e) =>
                                        handleChangeMemberCategory(
                                          member.id,
                                          e.target.value
                                        )
                                      }
                                      className="px-2 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
                                      title="Switch category (Managers / Workers / Custom)"
                                    >
                                      {teamCategoriesList.map((cat) => (
                                        <option key={cat} value={cat}>
                                          {cat}
                                        </option>
                                      ))}
                                    </select>
                                  )}

                                  <button
                                    type="button"
                                    disabled={effectiveTeamsLocked}
                                    onClick={() => {
                                      if (!effectiveTeamsLocked) {
                                        handleToggleMemberAvailability(
                                          member.id
                                        );
                                      }
                                    }}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                                      effectiveTeamsLocked
                                        ? 'cursor-not-allowed opacity-85'
                                        : 'cursor-pointer'
                                    } ${
                                      member.availability === 'On Site'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : member.availability === 'Available'
                                        ? 'bg-sky-100 text-sky-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {member.availability}
                                  </button>

                                  {!effectiveTeamsLocked && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteTeamMember(member.id)
                                      }
                                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* 5B. GARAGE DASHBOARD & TOOLS INVENTORY (Kanso: Availability and Tool Health strictly separate) */}
            {activeChannel === 'garage' && (() => {
              const filteredTools = garageDashboard.tools.filter((item) => {
                if (garageFilter === 'available' && item.availableCount <= 0)
                  return false;
                if (garageFilter === 'in-use' && item.inUseCount <= 0)
                  return false;
                if (garageHealthFilter === 'issues' && item.health === 'Good')
                  return false;
                if (
                  garageHealthFilter !== 'all' &&
                  garageHealthFilter !== 'issues' &&
                  item.health !== garageHealthFilter
                )
                  return false;
                return true;
              });

              const hasActiveGarageFilters =
                garageFilter !== 'all' || garageHealthFilter !== 'all';

              const totalForBar = Math.max(1, garageDashboard.totalTools);
              const goodPct = Math.round(
                (garageDashboard.goodCount / totalForBar) * 100
              );
              const servicePct = Math.round(
                (garageDashboard.needServiceCount / totalForBar) * 100
              );
              const dirtyPct = Math.round(
                (garageDashboard.dirtyCount / totalForBar) * 100
              );
              const brokenPct = Math.max(
                0,
                100 - goodPct - servicePct - dirtyPct
              );

              return (
                <div className="max-w-4xl mx-auto space-y-4">
                  {/* 1. Garage Dashboard Overview Card */}
                  <section className="glass-surface rounded-3xl overflow-hidden">
                    <div className="p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                            Garage Dashboard
                          </h2>
                          <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                            {garageDashboard.totalTools} tools ·{' '}
                            {garageDashboard.totalUnits} total units ·{' '}
                            {garageDashboard.categories.length} categories
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          {hasActiveGarageFilters && (
                            <button
                              type="button"
                              onClick={() => {
                                setGarageFilter('all');
                                setGarageHealthFilter('all');
                              }}
                              className="text-xs font-semibold text-[#1daa61] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                            >
                              Reset filters
                            </button>
                          )}

                          {canManageAdmin && (
                            <button
                              type="button"
                              onClick={() => setIsGarageLocked((prev) => !prev)}
                              title={
                                effectiveGarageLocked
                                  ? 'Delete protection is locked — click to unlock tool removal'
                                  : 'Unlocked — click to lock tool deletion'
                              }
                              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                effectiveGarageLocked
                                  ? 'border-slate-900 bg-slate-900 hover:bg-slate-800 text-white'
                                  : 'border-emerald-600 bg-emerald-600 hover:bg-emerald-700 text-white'
                              }`}
                            >
                              {effectiveGarageLocked ? (
                                <>
                                  <Lock className="w-3.5 h-3.5" />
                                  <span className="sm:hidden">Locked</span>
                                  <span className="hidden sm:inline">Delete Locked · Unlock</span>
                                </>
                              ) : (
                                <>
                                  <LockOpen className="w-3.5 h-3.5" />
                                  <span className="sm:hidden">Unlocked</span>
                                  <span className="hidden sm:inline">Unlocked · Lock</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Dual Progress Strips: Availability vs. Tool Health */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-600">
                              Availability
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-slate-900">
                              {garageDashboard.availabilityPercent}% (
                              {garageDashboard.availableUnits} avail ·{' '}
                              {garageDashboard.inUseUnits} in use)
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-[#1daa61] rounded-full transition-all duration-200"
                              style={{
                                width: `${garageDashboard.availabilityPercent}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-600">
                              Tool Health
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-slate-900">
                              {garageDashboard.healthPercent}% good
                              {garageDashboard.issuesCount > 0
                                ? ` · ${garageDashboard.issuesCount} flagged`
                                : ''}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden flex">
                            {garageDashboard.goodCount > 0 && (
                              <div
                                className="h-full bg-[#1daa61] transition-all duration-200"
                                style={{ width: `${goodPct}%` }}
                              />
                            )}
                            {garageDashboard.needServiceCount > 0 && (
                              <div
                                className="h-full bg-amber-500 transition-all duration-200"
                                style={{ width: `${servicePct}%` }}
                              />
                            )}
                            {garageDashboard.dirtyCount > 0 && (
                              <div
                                className="h-full bg-orange-400 transition-all duration-200"
                                style={{ width: `${dirtyPct}%` }}
                              />
                            )}
                            {garageDashboard.brokenCount > 0 && (
                              <div
                                className="h-full bg-rose-500 transition-all duration-200"
                                style={{ width: `${brokenPct}%` }}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 4-Column Tabular KPI Strip */}
                    <div className="grid grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setGarageFilter('all');
                          setGarageHealthFilter('all');
                        }}
                        className="p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <div className="text-[11px] font-medium text-slate-500">
                          Total Inventory
                        </div>
                        <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                          {garageDashboard.totalTools}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {garageDashboard.totalUnits} total units
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setGarageFilter(
                            garageFilter === 'available' ? 'all' : 'available'
                          );
                        }}
                        className={`p-4 text-left transition-colors cursor-pointer ${
                          garageFilter === 'available'
                            ? 'bg-emerald-50/40'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <div className="text-[11px] font-medium text-slate-500">
                          Available Now
                        </div>
                        <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                          {garageDashboard.availableCount}/
                          {garageDashboard.totalTools}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {garageDashboard.inUseCount} currently in use
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setGarageHealthFilter(
                            garageHealthFilter === 'Good' ? 'all' : 'Good'
                          );
                        }}
                        className={`p-4 text-left transition-colors cursor-pointer ${
                          garageHealthFilter === 'Good'
                            ? 'bg-emerald-50/40'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <div className="text-[11px] font-medium text-slate-500">
                          Good Condition
                        </div>
                        <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-1">
                          {garageDashboard.goodCount}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {garageDashboard.healthPercent}% healthy tools
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setGarageHealthFilter(
                            garageHealthFilter === 'issues' ? 'all' : 'issues'
                          );
                        }}
                        className={`p-4 text-left transition-colors cursor-pointer ${
                          garageHealthFilter === 'issues'
                            ? 'bg-rose-50/40'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <div className="text-[11px] font-medium text-slate-500">
                          Needs Attention
                        </div>
                        <div
                          className={`text-lg font-bold font-mono tabular-nums mt-1 ${
                            garageDashboard.brokenCount > 0
                              ? 'text-rose-700'
                              : garageDashboard.issuesCount > 0
                              ? 'text-amber-700'
                              : 'text-slate-900'
                          }`}
                        >
                          {garageDashboard.issuesCount}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5 truncate">
                          {garageDashboard.brokenCount} broken ·{' '}
                          {garageDashboard.needServiceCount} service ·{' '}
                          {garageDashboard.dirtyCount} dirty
                        </div>
                      </button>
                    </div>
                  </section>

                  {/* 2. Health Attention Queue (Only shown when Broken / Need Service / Dirty tools exist) */}
                  {garageDashboard.flaggedTools.length > 0 && (
                    <section
                      className={`bg-white rounded-2xl border overflow-hidden ${
                        garageDashboard.brokenCount > 0
                          ? 'border-rose-200'
                          : 'border-amber-200'
                      }`}
                    >
                      <div
                        className={`px-4 py-3 border-b flex items-center justify-between gap-3 ${
                          garageDashboard.brokenCount > 0
                            ? 'border-rose-100 bg-rose-50/40'
                            : 'border-amber-100 bg-amber-50/40'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <AlertTriangle
                            className={`w-4 h-4 shrink-0 ${
                              garageDashboard.brokenCount > 0
                                ? 'text-rose-600'
                                : 'text-amber-600'
                            }`}
                          />
                          <h3 className="text-xs font-bold text-slate-900 truncate">
                            Health Attention Queue
                          </h3>
                          <span className="text-[11px] font-mono tabular-nums text-slate-600 shrink-0">
                            {garageDashboard.flaggedTools.length} tool
                            {garageDashboard.flaggedTools.length > 1 ? 's' : ''}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 hidden sm:inline">
                          Tracked independently from availability
                        </span>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {garageDashboard.flaggedTools.map((tool) => {
                          const healthMeta = getGarageHealthMeta(tool.health);
                          return (
                            <div
                              key={tool.id}
                              className="px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-slate-900 truncate">
                                  {tool.name}
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                  <span>{tool.category}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    ×{tool.quantity}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>Availability: {tool.status}</span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2.5 shrink-0">
                                <span
                                  className={`text-[11px] font-semibold whitespace-nowrap ${healthMeta.textClass}`}
                                >
                                  {tool.health}
                                </span>
                                {canManageAdmin && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateGarageToolHealth(
                                        tool.id,
                                        'Good'
                                      )
                                    }
                                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-[#1daa61] hover:text-[#1daa61] text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                  >
                                    Mark Good
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* 2B. Feedback Banner for Tool Requests / Approvals */}
                  {reqFeedback && (
                    <div
                      className={`px-4 py-2.5 rounded-2xl border flex items-center justify-between gap-2 text-xs font-medium ${
                        reqFeedback.type === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-rose-50 border-rose-200 text-rose-800'
                      }`}
                    >
                      <span>{reqFeedback.text}</span>
                      <button
                        type="button"
                        onClick={() => setReqFeedback(null)}
                        className="p-0.5 hover:opacity-70 cursor-pointer"
                        aria-label="Dismiss message"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* 2C. Manager Permission Banner & Request Cart (Only for Managers) */}
                  {!canManageAdmin && (
                    <section className="glass-surface rounded-3xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {myGaragePermission === 'tools'
                              ? 'View & Request Tools for Your Assigned Event'
                              : 'Garage View Access Only'}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {myGaragePermission === 'tools'
                              ? 'Browse tools (read-only), tap + Request to add items, then submit to the Admin. Once approved, your event is Ready to Ship to the location.'
                              : 'Waiting for the Admin to assign an Event to you. Once assigned, you can view and request tools here.'}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                            myGaragePermission === 'tools'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {myGaragePermission === 'tools'
                            ? 'View & Request Tools'
                            : 'View Only'}
                        </span>
                      </div>

                      {myGaragePermission === 'tools' && (
                        <div className="space-y-2.5 pt-1 border-t border-slate-100">
                          {visibleProjectsList.length === 0 ? (
                            <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                              No Events are assigned to you yet. Ask the Admin to assign an Event before requesting tools.
                            </div>
                          ) : (
                            <>
                              <div className="flex flex-wrap items-center gap-2">
                                <label
                                  htmlFor="garage-req-event"
                                  className="text-[11px] font-semibold text-slate-600 shrink-0"
                                >
                                  Assigned Event:
                                </label>
                                <select
                                  id="garage-req-event"
                                  value={
                                    visibleProjectsList.some((p) => p.id === reqProjectId)
                                      ? reqProjectId
                                      : visibleProjectsList[0]?.id || ''
                                  }
                                  onChange={(e) => setReqProjectId(e.target.value)}
                                  className="flex-1 min-w-[180px] px-3 py-1.5 text-xs rounded-xl bg-white border border-slate-200 text-slate-900 font-semibold"
                                >
                                  {visibleProjectsList.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.name} ({p.deadline})
                                    </option>
                                  ))}
                                </select>
                              </div>

                              {Object.keys(reqCart).length > 0 && (
                                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                                  <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                                    Selected Tools ({Object.values(reqCart).reduce((a, b) => a + b, 0)} units)
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {Object.entries(reqCart).map(([toolId, qty]) => {
                                      const t = garageDashboard.tools.find((g) => g.id === toolId);
                                      if (!t) return null;
                                      return (
                                        <span
                                          key={toolId}
                                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs text-slate-800 font-medium"
                                        >
                                          {t.name} ×{qty}
                                          <button
                                            type="button"
                                            onClick={() => handleAdjustReqCartQty(toolId, 0, t.availableCount)}
                                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                            aria-label={`Remove ${t.name}`}
                                          >
                                            <X className="w-3 h-3" />
                                          </button>
                                        </span>
                                      );
                                    })}
                                  </div>
                                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                                    <input
                                      type="text"
                                      value={reqNote}
                                      onChange={(e) => setReqNote(e.target.value)}
                                      placeholder="Optional note (e.g., pickup time or stage)..."
                                      className="flex-1 min-w-[160px] px-3 py-1.5 text-xs rounded-xl bg-white border border-slate-200 text-slate-900"
                                    />
                                    <button
                                      type="button"
                                      onClick={handleSubmitToolRequest}
                                      className="px-3.5 py-1.5 rounded-xl bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                                    >
                                      Submit Request to Admin
                                    </button>
                                  </div>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </section>
                  )}

                  {/* 2D. Tool Requests Queue (Admin Approval + Manager Request Tracking) */}
                  {(canManageAdmin || toolRequestsList.length > 0) && (() => {
                    const activeReqs = toolRequestsList.filter(
                      (r) => r.status === 'pending' || r.status === 'approved'
                    );
                    const historyReqs = toolRequestsList.filter(
                      (r) => r.status === 'rejected' || r.status === 'returned'
                    );
                    const visibleReqs = showReqHistory ? toolRequestsList : activeReqs;
                    if (!canManageAdmin && visibleReqs.length === 0 && historyReqs.length === 0) {
                      return null;
                    }
                    return (
                      <section className="glass-surface rounded-3xl overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <h3 className="text-xs font-bold text-slate-900">
                              {canManageAdmin
                                ? 'Garage Tool Requests & Approvals'
                                : 'My Tool Requests'}
                            </h3>
                            {pendingToolRequestsCount > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                                {pendingToolRequestsCount} waiting
                              </span>
                            )}
                          </div>
                          {historyReqs.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setShowReqHistory((p) => !p)}
                              className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                            >
                              {showReqHistory
                                ? 'Hide history'
                                : `Show history (${historyReqs.length})`}
                            </button>
                          )}
                        </div>

                        {visibleReqs.length === 0 ? (
                          <div className="px-4 py-4 text-xs text-slate-500">
                            No pending or issued tool requests right now.
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-100">
                            {visibleReqs.map((req) => renderToolRequestRow(req))}
                          </div>
                        )}
                      </section>
                    );
                  })()}

                  {/* 3. Tool Inventory Card (Add Tool [Admin Only] + Separate Availability & Health Filters + Rows) */}
                  <section className="glass-surface rounded-3xl overflow-hidden">
                    {/* Add Tool Form — ADMIN ONLY */}
                    {canManageAdmin && (
                      <form
                        onSubmit={handleAddGarageTool}
                        className="p-4 border-b border-slate-100 space-y-2.5"
                      >
                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                          <input
                            type="text"
                            value={newToolName}
                            onChange={(e) => setNewToolName(e.target.value)}
                            placeholder="Add new tool or equipment..."
                            className="flex-1 min-w-[180px] px-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#25d366]"
                          />
                          <input
                            type="text"
                            value={newToolCategory}
                            onChange={(e) => setNewToolCategory(e.target.value)}
                            placeholder="Category"
                            className="w-28 sm:w-32 px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#25d366]"
                          />
                          <input
                            type="number"
                            min="1"
                            value={newToolQuantity}
                            onChange={(e) => setNewToolQuantity(e.target.value)}
                            placeholder="Qty"
                            aria-label="Quantity"
                            className="w-16 px-2.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono tabular-nums text-center focus:bg-white focus:outline-none focus:border-[#25d366]"
                          />
                          <select
                            aria-label="Initial tool health"
                            value={newToolHealth}
                            onChange={(e) =>
                              setNewToolHealth(
                                e.target.value as EventGarageToolHealth
                              )
                            }
                            className="w-32 px-2.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-700 focus:bg-white focus:outline-none focus:border-[#25d366]"
                          >
                            {GARAGE_HEALTH_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                Health: {opt}
                              </option>
                            ))}
                          </select>
                          <button
                            type="submit"
                            disabled={!newToolName.trim()}
                            className="px-3.5 py-2 rounded-xl bg-[#25d366] hover:bg-[#1daa61] disabled:opacity-40 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Add Tool
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Independent Availability & Health Filter Bar */}
                    <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/40 flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-medium text-slate-500">
                            Availability
                          </span>
                          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100">
                            {(
                              [
                                { id: 'all', label: 'All' },
                                { id: 'available', label: 'Available' },
                                { id: 'in-use', label: 'In Use' },
                              ] as const
                            ).map((tab) => (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() => setGarageFilter(tab.id)}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                  garageFilter === tab.id
                                    ? 'bg-white text-slate-900 shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {tab.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <label
                            htmlFor="garage-health-filter"
                            className="text-[11px] font-medium text-slate-500"
                          >
                            Health
                          </label>
                          <select
                            id="garage-health-filter"
                            value={garageHealthFilter}
                            onChange={(e) =>
                              setGarageHealthFilter(
                                e.target.value as
                                  | 'all'
                                  | 'issues'
                                  | EventGarageToolHealth
                              )
                            }
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-white border border-slate-200 text-slate-700 focus:outline-none focus:border-[#25d366]"
                          >
                            <option value="all">All Health</option>
                            <option value="issues">
                              Needs Attention ({garageDashboard.issuesCount})
                            </option>
                            <option value="Good">
                              Good ({garageDashboard.goodCount})
                            </option>
                            <option value="Need Service">
                              Need Service ({garageDashboard.needServiceCount})
                            </option>
                            <option value="Dirty">
                              Dirty ({garageDashboard.dirtyCount})
                            </option>
                            <option value="Broken">
                              Broken ({garageDashboard.brokenCount})
                            </option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Desktop Column Labels for Crystal-Clear Separation */}
                    <div className="hidden sm:grid sm:grid-cols-[1fr_110px_144px_32px] items-center gap-3 px-4 py-2 border-b border-slate-100 text-[11px] font-medium text-slate-400">
                      <span>Tool &amp; Category</span>
                      <span>Availability</span>
                      <span>Tool Health</span>
                      <span className="sr-only">Actions</span>
                    </div>

                    {/* Tools List */}
                    {filteredTools.length === 0 ? (
                      <div className="px-4 py-8 text-center space-y-2">
                        <div className="text-xs text-slate-500">
                          No tools match the current filter.
                        </div>
                        {hasActiveGarageFilters && (
                          <button
                            type="button"
                            onClick={() => {
                              setGarageFilter('all');
                              setGarageHealthFilter('all');
                            }}
                            className="text-xs font-semibold text-[#1daa61] hover:underline cursor-pointer"
                          >
                            Clear filters
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {filteredTools.map((tool) => {
                          const isAvailable = tool.availableCount > 0;
                          const healthMeta = getGarageHealthMeta(tool.health);
                          const inCartQty = reqCart[tool.id] || 0;
                          const myAssignedEventIds = new Set(
                            visibleProjectsList.map((p) => p.id)
                          );
                          const issuedForMyEvent = toolRequestsList.some(
                            (r) =>
                              r.status === 'approved' &&
                              myAssignedEventIds.has(r.projectId) &&
                              r.items.some((it) => it.toolId === tool.id)
                          );
                          return (
                            <div
                              key={tool.id}
                              className="group px-4 py-3 flex flex-col sm:grid sm:grid-cols-[1fr_148px_144px_32px] sm:items-center gap-2.5 sm:gap-3 hover:bg-slate-50/70 transition-colors"
                            >
                              {/* Tool Name + Live Unit Counts */}
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs sm:text-sm text-slate-900 font-medium truncate">
                                    {tool.name}
                                  </span>
                                  {!canManageAdmin && issuedForMyEvent && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                                      In Use (Your Event)
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5">
                                  <span className="truncate">
                                    {tool.category}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums shrink-0 text-slate-700 font-semibold">
                                    {tool.availableCount} avail
                                  </span>
                                  {tool.inUseCount > 0 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-mono tabular-nums shrink-0 text-amber-700 font-semibold">
                                        {tool.inUseCount} in use
                                      </span>
                                    </>
                                  )}
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums shrink-0 text-slate-400">
                                    {tool.quantity} total
                                  </span>
                                </div>
                              </div>

                              {/* Control 1: Admin Availability Toggle OR Manager Tool Request Stepper */}
                              <div className="flex items-center justify-between sm:justify-start gap-2">
                                <span className="text-[11px] text-slate-400 sm:hidden">
                                  {canManageAdmin ? 'Availability' : 'Request'}
                                </span>
                                {canManageAdmin ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleGarageToolStatus(tool.id)
                                    }
                                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                      isAvailable
                                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/70'
                                        : 'border-slate-200 bg-slate-100/80 text-slate-700 hover:bg-slate-200/70'
                                    }`}
                                    title="Toggle availability (Available / All In Use)"
                                  >
                                    {isAvailable ? `${tool.availableCount} Available` : 'All In Use'}
                                  </button>
                                ) : myGaragePermission === 'tools' && isAvailable && visibleProjectsList.length > 0 ? (
                                  inCartQty > 0 ? (
                                    <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-emerald-50 border border-emerald-200">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleAdjustReqCartQty(tool.id, inCartQty - 1, tool.availableCount)
                                        }
                                        className="w-6 h-6 rounded-md bg-white text-slate-800 text-xs font-bold cursor-pointer"
                                      >
                                        −
                                      </button>
                                      <span className="w-6 text-center text-xs font-mono font-bold text-emerald-800">
                                        {inCartQty}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleAdjustReqCartQty(tool.id, inCartQty + 1, tool.availableCount)
                                        }
                                        className="w-6 h-6 rounded-md bg-white text-slate-800 text-xs font-bold cursor-pointer"
                                      >
                                        +
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleAdjustReqCartQty(tool.id, 1, tool.availableCount)
                                      }
                                      className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                    >
                                      + Request
                                    </button>
                                  )
                                ) : (
                                  <span
                                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${
                                      isAvailable
                                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                                        : 'border-slate-200 bg-slate-100/80 text-slate-600'
                                    }`}
                                  >
                                    {isAvailable ? 'Available' : 'In Use'}
                                  </span>
                                )}
                              </div>

                              {/* Control 2: Tool Health (Admin edits, Manager views) */}
                              <div className="flex items-center justify-between sm:justify-start gap-2">
                                <span className="text-[11px] text-slate-400 sm:hidden">
                                  Tool Health
                                </span>
                                {canManageAdmin ? (
                                  <select
                                    aria-label={`Tool health for ${tool.name}`}
                                    value={tool.health}
                                    onChange={(e) =>
                                      handleUpdateGarageToolHealth(
                                        tool.id,
                                        e.target.value as EventGarageToolHealth
                                      )
                                    }
                                    className={`w-full sm:w-[138px] px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer focus:outline-none focus:border-[#25d366] transition-colors ${healthMeta.selectClass}`}
                                    title="Update tool health independently of availability"
                                  >
                                    {GARAGE_HEALTH_OPTIONS.map((opt) => (
                                      <option key={opt} value={opt}>
                                        {opt}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <span
                                    className={`w-full sm:w-[138px] px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold text-center ${healthMeta.selectClass}`}
                                  >
                                    {tool.health}
                                  </span>
                                )}
                              </div>

                              {/* Delete Action (Admin Only & Protected by Garage Lock) */}
                              <div className="flex justify-end">
                                {!canManageAdmin || effectiveGarageLocked ? (
                                  <span
                                    className="p-1.5 rounded-lg text-slate-300 cursor-not-allowed"
                                    title={
                                      canManageAdmin
                                        ? 'Locked — unlock Garage in the corner to delete tools'
                                        : 'Admin only'
                                    }
                                    aria-label="Delete locked"
                                  >
                                    <Lock className="w-3.5 h-3.5" />
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteGarageTool(tool.id)
                                    }
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 opacity-80 group-hover:opacity-100 transition-opacity cursor-pointer"
                                    title="Remove tool"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
              );
            })()}

            {/* 6. CALENDAR CHANNEL VIEW (Trello-Style Vertical Agenda Calendar + Google Calendar Overlay) */}
            {activeChannel === 'calendar' && (() => {
              const syncedGoogleIds = new Set(
                (activeEvent?.subEvents || [])
                  .map((s) => s.googleCalendarEventId)
                  .filter(Boolean)
              );

              const eventAgendaItems: AgendaTimelineItem[] = [
                ...(activeEvent?.sessions || []).map((sess) => ({
                  id: sess.id,
                  date: sess.date,
                  title: sess.title,
                  timeLabel: sess.endTime
                    ? `${sess.time} – ${sess.endTime}`
                    : sess.time,
                  meta: [sess.owner, sess.location].filter(Boolean).join(' · '),
                  canDelete: canManageAdmin,
                })),
                ...(canManageAdmin
                  ? (activeEvent?.subEvents || []).map((sub) => ({
                      id: `sub-${sub.id}`,
                      date: sub.date,
                      title: sub.title,
                      timeLabel: sub.time || sub.startTime,
                      meta: [
                        sub.venueName,
                        sub.status,
                        sub.googleCalendarEventId ? 'Google Calendar' : '',
                      ]
                        .filter(Boolean)
                        .join(' · '),
                      notes: sub.notes,
                      canDelete: false,
                    }))
                  : []),
                ...(gcal.authState.isConnected
                  ? gcal.googleEvents
                      .filter((ge) => !syncedGoogleIds.has(ge.id))
                      .map((ge) => ({
                        id: `gcal-ext-${ge.id}`,
                        date: ge.date,
                        title: ge.summary,
                        timeLabel: ge.isAllDay ? 'All day' : ge.startTime,
                        meta: ['Google Calendar', ge.location]
                          .filter(Boolean)
                          .join(' · '),
                        notes: ge.description,
                        canDelete: false,
                      }))
                  : []),
              ];

              return (
                <div className="max-w-2xl mx-auto space-y-3">
                  {/* Kanso Google Calendar Unified Timeline Strip */}
                  <div className="bg-white rounded-2xl px-4 py-3 border border-slate-200/90 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">
                        Google Calendar
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {gcal.authState.isConnected
                          ? `${gcal.authState.accountEmail || 'Connected'} · Showing ${gcal.googleEvents.length} Google Calendar events alongside bookings`
                          : 'Sign in with Google to view your personal & work schedule alongside event bookings.'}
                      </p>
                    </div>
                    {!gcal.authState.isConnected ? (
                      <GoogleCalendarConnectButton
                        onClick={() => void gcal.connect()}
                        loading={gcal.isConnecting}
                        label="Sign in with Google"
                        compact
                      />
                    ) : (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={gcal.isRefreshing}
                          onClick={() => void gcal.refreshEvents()}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                        >
                          <RefreshCw className={`w-3 h-3 ${gcal.isRefreshing ? 'animate-spin' : ''}`} />
                          <span>Refresh</span>
                        </button>
                        <button
                          type="button"
                          onClick={gcal.disconnect}
                          className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          Disconnect
                        </button>
                      </div>
                    )}
                  </div>

                  <AgendaCalendarTimeline
                    items={eventAgendaItems}
                    canCreate={canManageAdmin}
                    onTapCreate={(dateKey) => handleOpenSessionForDate(dateKey)}
                    onDeleteItem={(id) => {
                      if (!id.startsWith('sub-') && !id.startsWith('gcal-ext-')) {
                        handleDeleteSession(id);
                      }
                    }}
                    maxHeightClass="max-h-[calc(100vh-280px)]"
                    extraMenuActions={
                      canManageAdmin
                        ? [
                            {
                              label: 'Open Upcoming Events',
                              onClick: () =>
                                handleSelectChannel('upcoming-events'),
                            },
                          ]
                        : undefined
                    }
                  />
                </div>
              );
            })()}

            {/* 7. UPCOMING EVENTS CHANNEL VIEW (Owner-Only: Event Giver, Advance & Balance, Schedule & Move to Project) */}
            {activeChannel === 'upcoming-events' && canManageAdmin && (() => {
              const unsyncedConfirmedCount = (activeEvent?.subEvents || []).filter(
                (s) => s.status === 'Confirmed' && !s.googleCalendarEventId
              ).length;

              return (
              <div className="space-y-3 max-w-2xl mx-auto">
                <div className="bg-white rounded-2xl p-4 border border-slate-200/90 space-y-3 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Upcoming Events &amp; Bookings
                      </h3>
                      <p className="text-xs text-slate-500">
                        Track event giver, advance received &amp; balance due · move confirmed events into Projects
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddSubEventModal(true)}
                      className="px-3 py-1.5 rounded-xl bg-[#25d366] hover:bg-[#1daa61] text-white text-xs font-bold cursor-pointer"
                    >
                      + New Event
                    </button>
                  </div>

                  {/* Google Calendar Conflict Detection & Confirmed Sync Strip (Kanso) */}
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-slate-800">
                          Google Calendar Sync &amp; Conflict Check
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">
                          {gcal.authState.isConnected
                            ? `${gcal.authState.accountEmail || 'Connected'} · ${gcal.googleEvents.length} calendar events checked for date conflicts`
                            : 'Detect double-bookings automatically and sync confirmed events with reminders.'}
                        </p>
                      </div>
                      {!gcal.authState.isConnected ? (
                        <GoogleCalendarConnectButton
                          onClick={() => void gcal.connect()}
                          loading={gcal.isConnecting}
                          label="Sign in with Google"
                          compact
                        />
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={gcal.isRefreshing}
                            onClick={() => void gcal.refreshEvents()}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                          >
                            <RefreshCw className={`w-3 h-3 ${gcal.isRefreshing ? 'animate-spin' : ''}`} />
                            <span>Refresh</span>
                          </button>
                          {unsyncedConfirmedCount > 0 && (
                            <button
                              type="button"
                              onClick={handleRequestBulkSyncConfirmedToGoogle}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#3a4149] hover:bg-black text-white text-[11px] font-semibold cursor-pointer"
                            >
                              <Upload className="w-3 h-3" />
                              <span>Sync Confirmed ({unsyncedConfirmedCount})</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={gcal.disconnect}
                            className="px-1.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                          >
                            Disconnect
                          </button>
                        </div>
                      )}
                    </div>

                    {gcal.errorMessage && (
                      <div className="flex items-start justify-between gap-2 text-[11px] text-rose-700 bg-rose-50/90 border border-rose-200 rounded-xl px-3 py-2">
                        <span>{gcal.errorMessage}</span>
                        <button
                          type="button"
                          onClick={gcal.clearFeedback}
                          className="text-rose-500 hover:text-rose-800 shrink-0 cursor-pointer"
                          aria-label="Dismiss"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {gcal.statusMessage && !gcal.errorMessage && (
                      <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-800 bg-emerald-50/80 border border-emerald-200/80 rounded-xl px-3 py-1.5">
                        <span>{gcal.statusMessage}</span>
                        <button
                          type="button"
                          onClick={gcal.clearFeedback}
                          className="text-emerald-600 hover:text-emerald-900 shrink-0 cursor-pointer"
                          aria-label="Dismiss"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Owner-Only Booking Payment Summary (Total, Advance Received, Balance to Collect) */}
                  {canManageAdmin && (stats.upcomingTotalFee > 0 || stats.upcomingAdvanceTotal > 0) && (
                    <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-slate-100">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Total Booked
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                          {currencySymbol}
                          {stats.upcomingTotalFee.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                          Advance Received
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-emerald-800 mt-0.5">
                          {currencySymbol}
                          {stats.upcomingAdvanceTotal.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200/70">
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                          Balance After Event
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-amber-900 mt-0.5">
                          {currencySymbol}
                          {stats.upcomingBalanceTotal.toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  {activeEvent?.subEvents.map((sub) => {
                    const isEditing = editingSubEventId === sub.id;
                    const isConfirmed = sub.status === 'Confirmed';
                    const totalAmt = Math.max(0, Number(sub.totalAmount) || 0);
                    const advAmt = Math.max(0, Number(sub.advancePaid) || 0);
                    const balanceAmt = Math.max(0, totalAmt - advAmt);
                    const hasPaymentData = totalAmt > 0 || advAmt > 0;
                    const dateConflicts = gcal.authState.isConnected
                      ? findDateConflicts(
                          gcal.googleEvents,
                          sub.date,
                          sub.googleCalendarEventId
                        )
                      : [];

                    return (
                      <div
                        key={sub.id}
                        className="p-4 rounded-2xl bg-white border border-slate-200/90 space-y-3 shadow-2xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-bold text-[#e86333]">
                                {sub.eventType}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateSubEventDetails(sub.id, {
                                    status: isConfirmed
                                      ? 'Planning'
                                      : 'Confirmed',
                                  })
                                }
                                className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                                  isConfirmed
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                                title="Click to toggle Confirmed / Planning status"
                              >
                                {isConfirmed ? '✓ Confirmed' : 'Planning (Tap to Confirm)'}
                              </button>
                            </div>
                            <h4 className="text-sm sm:text-base font-bold text-slate-900 mt-1">
                              {sub.title}
                            </h4>
                            {sub.clientName && (
                              <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                                <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span>Event Giver: {sub.clientName}</span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingSubEventId(
                                  isEditing ? null : sub.id
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                              {isEditing ? 'Done' : 'Edit Details'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSubEvent(sub.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600">{sub.notes}</p>

                        {/* Automatic Google Calendar Double-Booking Conflict Warning */}
                        {dateConflicts.length > 0 && (
                          <div className="flex items-start gap-2 rounded-xl bg-amber-50/90 border border-amber-200/90 px-3 py-2 text-[11px] text-amber-900">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <span className="font-bold">
                                Schedule conflict on {sub.date}:
                              </span>{' '}
                              <span>
                                {dateConflicts
                                  .slice(0, 3)
                                  .map(
                                    (c) =>
                                      `${c.summary} (${c.isAllDay ? 'All day' : c.startTime})`
                                  )
                                  .join(' · ')}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Owner Payment & Balance Strip (Advance Registered vs Balance After Event) */}
                        {canManageAdmin && hasPaymentData && (
                          <div className="p-3 rounded-xl bg-slate-50/90 border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
                              <div>
                                <span className="block text-[10px] font-sans font-semibold uppercase tracking-wide text-slate-500">
                                  Total Amount
                                </span>
                                <span className="font-bold text-slate-900">
                                  {currencySymbol}
                                  {totalAmt.toLocaleString('en-IN')}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[10px] font-sans font-semibold uppercase tracking-wide text-emerald-700">
                                  Advance Paid
                                </span>
                                <span className="font-bold text-emerald-700">
                                  {currencySymbol}
                                  {advAmt.toLocaleString('en-IN')}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[10px] font-sans font-semibold uppercase tracking-wide text-amber-700">
                                  Balance Due (After Event)
                                </span>
                                <span
                                  className={`font-bold ${
                                    balanceAmt > 0
                                      ? 'text-amber-800'
                                      : 'text-emerald-700'
                                  }`}
                                >
                                  {balanceAmt > 0
                                    ? `${currencySymbol}${balanceAmt.toLocaleString('en-IN')}`
                                    : 'Settled ✓'}
                                </span>
                              </div>
                            </div>

                            {balanceAmt > 0 && (
                              <button
                                type="button"
                                onClick={() => handleCollectSubEventBalance(sub)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                              >
                                Mark Balance Received
                              </button>
                            )}
                          </div>
                        )}

                        {/* Inline Event Giver, Schedule & Payment Editor */}
                        {isEditing && (
                          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/90 space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                                  Event Giver Name
                                </label>
                                <input
                                  type="text"
                                  value={sub.clientName || ''}
                                  onChange={(e) =>
                                    handleUpdateSubEventDetails(sub.id, {
                                      clientName: e.target.value,
                                    })
                                  }
                                  placeholder="Client / Host name..."
                                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-900"
                                />
                              </div>

                              <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                                  Place / Venue
                                </label>
                                <input
                                  type="text"
                                  value={sub.venueName}
                                  onChange={(e) =>
                                    handleUpdateSubEventDetails(sub.id, {
                                      venueName: e.target.value,
                                      placeAddress: e.target.value,
                                    })
                                  }
                                  placeholder="Enter event place..."
                                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-900"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                                  Event Date
                                </label>
                                <input
                                  type="date"
                                  value={sub.date}
                                  onChange={(e) =>
                                    handleUpdateSubEventDetails(sub.id, {
                                      date: e.target.value,
                                    })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-900 font-mono"
                                />
                              </div>

                              <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                                  Event Starting Time
                                </label>
                                <input
                                  type="time"
                                  value={sub.startTime || '10:00'}
                                  onChange={(e) =>
                                    handleUpdateSubEventDetails(sub.id, {
                                      startTime: e.target.value,
                                    })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-900 font-mono"
                                />
                              </div>
                            </div>

                            {canManageAdmin && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-slate-200/70">
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                                    Total Event Amount ({currencySymbol})
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    value={sub.totalAmount || ''}
                                    onChange={(e) =>
                                      handleUpdateSubEventDetails(sub.id, {
                                        totalAmount: Math.max(
                                          0,
                                          Number(e.target.value) || 0
                                        ),
                                      })
                                    }
                                    placeholder="0"
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-900 font-mono"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-emerald-700 uppercase mb-1">
                                    Advance Paid ({currencySymbol})
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    value={sub.advancePaid || ''}
                                    onChange={(e) =>
                                      handleUpdateSubEventDetails(sub.id, {
                                        advancePaid: Math.max(
                                          0,
                                          Number(e.target.value) || 0
                                        ),
                                      })
                                    }
                                    placeholder="0"
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-900 font-mono"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Event Schedule Summary + Move Confirmed Event to Project */}
                        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 font-mono tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-[#e86333]" />
                              <span>Date: {sub.date}</span>
                            </span>
                            <span>·</span>
                            <span className="font-bold text-slate-900">
                              Start Time: {sub.time}
                            </span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Place: {sub.venueName}</span>
                            </span>
                          </div>

                          {/* Confirmed Event -> Move to Project Action */}
                          <div className="flex flex-wrap items-center gap-2">
                            {gcal.authState.isConnected && (
                              !sub.googleCalendarEventId ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRequestSyncSubEventToGoogle(sub)
                                  }
                                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                  title="Add this booking to Google Calendar"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>Sync to Calendar</span>
                                </button>
                              ) : (
                                <div className="inline-flex items-center gap-2 text-[11px] text-slate-600">
                                  <span className="font-semibold text-emerald-700">
                                    In Google Calendar
                                  </span>
                                  <span>·</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRequestSyncSubEventToGoogle(sub)
                                    }
                                    className="font-semibold hover:text-slate-900 cursor-pointer"
                                  >
                                    Update
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRequestRemoveSubEventFromGoogle(sub)
                                    }
                                    className="font-semibold text-slate-400 hover:text-rose-600 inline-flex items-center gap-0.5 cursor-pointer"
                                    title="Remove from Google Calendar"
                                  >
                                    <Unlink className="w-3 h-3" />
                                  </button>
                                  {sub.googleCalendarHtmlLink && (
                                    <a
                                      href={sub.googleCalendarHtmlLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-slate-400 hover:text-slate-900 inline-flex items-center"
                                      title="Open in Google Calendar"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              )
                            )}

                            {!isConfirmed ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateSubEventDetails(sub.id, {
                                    status: 'Confirmed',
                                  })
                                }
                                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                              >
                                Confirm Event
                              </button>
                            ) : sub.movedToProjectId ? (
                              <button
                                type="button"
                                onClick={() => handleSelectChannel('projects')}
                                className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                              >
                                <FolderKanban className="w-3.5 h-3.5" />
                                <span>Sent to Events · Open Events →</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenSendEventToManagerModal(sub)
                                }
                                className="px-3 py-1.5 rounded-xl bg-[#6366f1] hover:bg-indigo-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer"
                              >
                                <FolderKanban className="w-3.5 h-3.5" />
                                <span>Send to Manager</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              );
            })()}

            {/* 9. BUDGET CHANNEL VIEW */}
            {activeChannel === 'budget' && (
              <div className="space-y-3 max-w-2xl mx-auto">
                <div className="bg-white rounded-2xl p-4 border border-slate-200/90 space-y-3 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Spent {currencySymbol}
                        {stats.spentBudget.toLocaleString('en-IN')} of{' '}
                        {currencySymbol}
                        {stats.totalBudget.toLocaleString('en-IN')} budget
                      </h3>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        Remaining Balance: {currencySymbol}
                        {(stats.totalBudget - stats.spentBudget).toLocaleString(
                          'en-IN'
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setBudgetLimitDraft(String(stats.totalBudget));
                          setBudgetLimitEdit((v) => !v);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        Edit Budget
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddBudgetModal(true)}
                        className="px-3 py-1.5 rounded-xl bg-[#25d366] text-white text-xs font-bold cursor-pointer"
                      >
                        + Add Expense
                      </button>
                    </div>
                  </div>

                  {budgetLimitEdit && (
                    <form
                      onSubmit={handleSaveBudgetCeiling}
                      className="flex gap-2 pt-1"
                    >
                      <input
                        type="number"
                        value={budgetLimitDraft}
                        onChange={(e) => setBudgetLimitDraft(e.target.value)}
                        className="flex-1 px-3 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono"
                      />
                      <button
                        type="submit"
                        className="px-4 py-1.5 rounded-xl bg-[#25d366] text-white text-xs font-bold cursor-pointer"
                      >
                        Update Ceiling
                      </button>
                    </form>
                  )}

                  <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (stats.spentBudget /
                              Math.max(1, stats.totalBudget)) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="glass-surface rounded-3xl divide-y divide-slate-900/[0.06] overflow-hidden">
                  {activeEvent?.budgetItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {item.item}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {item.category} · {item.vendorName} ({item.vendorPhone})
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-sm font-bold text-slate-900">
                            {currencySymbol}
                            {item.amount.toLocaleString('en-IN')}
                          </div>
                          <div className="text-[11px] text-emerald-700 font-semibold">
                            {item.status}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteBudget(item.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 10. VENUES CHANNEL VIEW */}
            {activeChannel === 'venues' && (
              <div className="space-y-3 max-w-2xl mx-auto">
                <div className="bg-white rounded-2xl p-4 border border-slate-200/90 flex items-center justify-between shadow-2xs">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Confirmed &amp; Shortlisted Venues
                    </h3>
                    <p className="text-xs text-slate-500">
                      Primary: {stats.primaryVenue} - confirmed for{' '}
                      {stats.primaryVenueDate}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddVenueModal(true)}
                    className="px-3 py-1.5 rounded-xl bg-[#25d366] text-white text-xs font-bold cursor-pointer"
                  >
                    + Add Venue
                  </button>
                </div>

                <div className="space-y-2.5">
                  {activeEvent?.venues.map((v) => (
                    <div
                      key={v.id}
                      className={`p-4 rounded-2xl border space-y-2.5 shadow-2xs ${
                        v.isPrimary
                          ? 'bg-emerald-50/70 border-emerald-400'
                          : 'bg-white border-slate-200/90'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-base font-bold text-slate-900">
                              {v.name}
                            </h4>
                            <span className="text-xs font-semibold text-emerald-700">
                              · {v.status} for {v.bookedDate}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {v.address}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {!v.isPrimary && (
                            <button
                              type="button"
                              onClick={() => handleSetPrimaryVenue(v.id)}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                            >
                              Set Primary
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteVenue(v.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 font-mono tabular-nums">
                        <span>Capacity: {v.capacity} Guests</span>
                        <span>Contact: {v.contactPerson}</span>
                        <span>
                          Rental: {currencySymbol}
                          {v.rentalCost.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* User Chat Notes Sent in Current Channel */}
            {channelNotes.length > 0 && (
              <div className="space-y-2 max-w-2xl mx-auto pt-2">
                {channelNotes.map((note) => (
                  <div
                    key={note.id}
                    className="bg-[#d9fdd3] text-slate-900 rounded-2xl rounded-tr-xs px-4 py-2.5 ml-auto max-w-md border border-emerald-200/80 shadow-2xs"
                  >
                    <p className="text-xs sm:text-sm leading-relaxed">
                      {note.text}
                    </p>
                    <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-500">
                      <span>{note.timestamp}</span>
                      <CheckCheck className="w-3.5 h-3.5 text-[#0284c7]" />
                    </div>
                  </div>
                ))}
              </div>
            )}
              </>
            )}
          </div>

          {/* Bottom Frosted Glass Message Composer Bar */}
          {(activeEvent || teamAccess.isJoinedSharedSession) && (
          <footer className="p-2.5 sm:p-3 pb-[max(12px,env(safe-area-inset-bottom,0px))] glass-header border-t border-white/70 dark:border-white/10 border-b-0 shrink-0">
            <form
              onSubmit={handleSendQuickChatMessage}
              className="max-w-2xl mx-auto flex items-center gap-2"
            >
              <input
                type="text"
                value={quickChatInput}
                onChange={(e) => setQuickChatInput(e.target.value)}
                placeholder={
                  activeChannel === 'checklist' && canManageAdmin
                    ? 'Type a new task and press Enter to add to Checklist...'
                    : activeChannel === 'tasks' && canManageAdmin
                    ? 'Type a new action item and press Enter to assign...'
                    : activeChannel === 'garage' && canManageAdmin
                    ? 'Type a new tool or equipment name and press Enter to add...'
                    : `Message ${activeChannelMeta.title} channel...`
                }
                className="flex-1 min-w-0 px-3.5 sm:px-4 py-2.5 rounded-full glass-inset text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#25d366]"
              />
              <button
                type="submit"
                className="w-10 h-10 rounded-full bg-[#25d366] hover:bg-[#1daa61] text-white flex items-center justify-center shrink-0 cursor-pointer"
                title="Send"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </footer>
          )}
        </main>
      </div>

      {/* Quick Action Sheet Modal */}
      {isQuickActionOpen && canManageAdmin && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsQuickActionOpen(false)}
        >
          <div
            className="glass-modal rounded-3xl w-full max-w-sm p-5 space-y-3 text-slate-900 dark:text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-white/10 pb-3">
              <h3 className="text-sm font-bold">Quick Event Action</h3>
              <button
                type="button"
                onClick={() => setIsQuickActionOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsQuickActionOpen(false);
                  handleSelectChannel('tasks');
                }}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 flex items-center gap-3 text-left cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full bg-[#0ea5e9] flex items-center justify-center">
                  <ClipboardList className="w-4 h-4 text-white" />
                </div>
                <div>
                  <div className="text-xs font-bold">Assign New Task</div>
                  <div className="text-[11px] text-slate-500">
                    {stats.activeAssignedTasks} active tasks
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsQuickActionOpen(false);
                  handleSelectChannel('projects');
                  setShowAddProjectModal(true);
                }}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 flex items-center gap-3 text-left cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full bg-[#6366f1] flex items-center justify-center">
                  <FolderKanban className="w-4 h-4 text-white" />
                </div>
                <div>
                  <div className="text-xs font-bold">Create Event</div>
                  <div className="text-[11px] text-slate-500">
                    {stats.activeProjectsCount} active event projects
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsQuickActionOpen(false);
                  handleSelectChannel('teams');
                  setShowAddMemberModal(true);
                }}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 flex items-center gap-3 text-left cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full bg-[#ec4899] flex items-center justify-center">
                  <UsersRound className="w-4 h-4 text-white" />
                </div>
                <div>
                  <div className="text-xs font-bold">Add Team Member</div>
                  <div className="text-[11px] text-slate-500">
                    {stats.teamCount} members · {stats.onSiteTeamCount} on site
                  </div>
                </div>
              </button>

              {canManageAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setIsQuickActionOpen(false);
                    handleSelectChannel('upcoming-events');
                    setShowAddSubEventModal(true);
                  }}
                  className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 flex items-center gap-3 text-left cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-full bg-[#e86333] flex items-center justify-center">
                    <CalendarCheck2 className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <div className="text-xs font-bold">Add Upcoming Event</div>
                    <div className="text-[11px] text-slate-500">
                      {stats.confirmedSubEventsCount} confirmed · register advance &amp; balance
                    </div>
                  </div>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add Event Project (Assign Manager & Workers from Teams and Auto-Update Teams Chat) */}
      {showAddProjectModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setShowAddProjectModal(false)}
        >
          <form
            onSubmit={handleAddProject}
            onClick={(e) => e.stopPropagation()}
            className="glass-modal rounded-3xl w-full max-w-md p-5 space-y-3 text-slate-900 dark:text-slate-100"
          >
            <h3 className="text-sm font-bold">
              Create Event &amp; Assign Team
            </h3>
            <input
              type="text"
              required
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Project / Workstream Name *"
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Assign Manager (from Teams)
                </label>
                <select
                  value={projectLead}
                  onChange={(e) => setProjectLead(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                >
                  {teamMembersList.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name} ({m.category})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Target Date &amp; Time
                </label>
                <input
                  type="text"
                  value={projectDeadline}
                  onChange={(e) => setProjectDeadline(e.target.value)}
                  placeholder="Target Date (e.g. Dec 20)"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Assign Workers from Teams (Tap to select)
              </label>
              <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-200">
                {teamMembersList.map((member) => {
                  const isPicked = projectWorkers.includes(member.name);
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => handleToggleNewModalWorker(member.name)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        isPicked
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {isPicked ? '✓ ' : '+ '}
                      {member.name} ({member.category})
                    </button>
                  );
                })}
              </div>
            </div>

            <input
              type="text"
              value={projectSummary}
              onChange={(e) => setProjectSummary(e.target.value)}
              placeholder="Deliverables summary..."
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddProjectModal(false)}
                className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-[#6366f1] text-white text-xs font-bold cursor-pointer"
              >
                Create &amp; Notify Teams Chat
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add Team Member (With Managers / Workers / Custom Category selector) */}
      {showAddMemberModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setShowAddMemberModal(false)}
        >
          <form
            onSubmit={handleAddTeamMember}
            onClick={(e) => e.stopPropagation()}
            className="glass-modal rounded-3xl w-full max-w-md p-5 space-y-3 text-slate-900 dark:text-slate-100"
          >
            <h3 className="text-sm font-bold">Add Event Team Member</h3>
            <input
              type="text"
              required
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder="Full Name *"
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
            />
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Team Category (Managers / Workers / Custom)
              </label>
              <select
                value={memberCategory}
                onChange={(e) => setMemberCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800"
              >
                {teamCategoriesList.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value)}
                placeholder="Role (e.g. Floor Manager / Crew)"
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
              />
              <input
                type="text"
                value={memberDept}
                onChange={(e) => setMemberDept(e.target.value)}
                placeholder="Department"
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
              />
            </div>
            <input
              type="text"
              value={memberPhone}
              onChange={(e) => setMemberPhone(e.target.value)}
              placeholder="Phone Number"
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddMemberModal(false)}
                className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-[#ec4899] text-white text-xs font-bold cursor-pointer"
              >
                Add Member
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Schedule Calendar Sync */}
      {showAddSessionModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setShowAddSessionModal(false)}
        >
          <form
            onSubmit={handleAddSession}
            onClick={(e) => e.stopPropagation()}
            className="glass-modal rounded-3xl w-full max-w-md p-5 space-y-3 text-slate-900 dark:text-slate-100"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-bold">
                  Schedule Event / Team Sync
                </h3>
                <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                  {sessDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddSessionModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              autoFocus
              value={sessTitle}
              onChange={(e) => setSessTitle(e.target.value)}
              placeholder="e.g. Team sync scheduled for 5PM"
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-[#8e44ad]"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="date"
                required
                value={sessDate}
                onChange={(e) => setSessDate(e.target.value)}
                className="px-2.5 py-2 text-xs font-mono rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-[#8e44ad]"
              />
              <input
                type="time"
                value={sessTime}
                onChange={(e) => setSessTime(e.target.value)}
                className="px-2.5 py-2 text-xs font-mono rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-[#8e44ad]"
              />
              <input
                type="time"
                value={sessEndTime}
                onChange={(e) => setSessEndTime(e.target.value)}
                className="px-2.5 py-2 text-xs font-mono rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-[#8e44ad]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={sessOwner}
                onChange={(e) => setSessOwner(e.target.value)}
                placeholder="Coordinator / Team"
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-[#8e44ad]"
              />
              <input
                type="text"
                value={sessLocation}
                onChange={(e) => setSessLocation(e.target.value)}
                placeholder="Venue / Location"
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-[#8e44ad]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddSessionModal(false)}
                className="px-3 py-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-[#8e44ad] hover:bg-[#7b3799] text-white text-xs font-bold cursor-pointer"
              >
                Save to Calendar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add Upcoming Event (Event Giver Name, Schedule, Advance & Balance Payment) */}
      {showAddSubEventModal && (() => {
        const previewTotal = Math.max(0, Number(subTotalAmount) || 0);
        const previewAdvance = Math.max(0, Number(subAdvancePaid) || 0);
        const previewBalance = Math.max(0, previewTotal - previewAdvance);

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowAddSubEventModal(false)}
          >
            <form
              onSubmit={handleAddSubEvent}
              onClick={(e) => e.stopPropagation()}
              className="glass-modal rounded-3xl w-full max-w-md p-5 space-y-3 text-slate-900 dark:text-slate-100 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  New Upcoming Event
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddSubEventModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Event Title *
                </label>
                <input
                  type="text"
                  required
                  value={subTitle}
                  onChange={(e) => setSubTitle(e.target.value)}
                  placeholder="e.g. Wedding Reception · Sangeet Night"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Event Giver Name (Client / Host)
                </label>
                <input
                  type="text"
                  value={subClientName}
                  onChange={(e) => setSubClientName(e.target.value)}
                  placeholder="e.g. Karthik Sundaram"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    Event Date
                  </label>
                  <input
                    type="date"
                    required
                    value={subDate}
                    onChange={(e) => setSubDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    Event Starting Time
                  </label>
                  <input
                    type="time"
                    required
                    value={subStartTime}
                    onChange={(e) => {
                      setSubStartTime(e.target.value);
                      setSubTime(formatTime12h(e.target.value));
                    }}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono"
                  />
                </div>
              </div>

              {gcal.authState.isConnected && (() => {
                const modalConflicts = findDateConflicts(gcal.googleEvents, subDate);
                if (modalConflicts.length === 0) return null;
                return (
                  <div className="flex items-start gap-2 rounded-xl bg-amber-50/90 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="font-bold">
                        Google Calendar busy on {subDate}:
                      </span>{' '}
                      <span>
                        {modalConflicts
                          .slice(0, 3)
                          .map(
                            (c) =>
                              `${c.summary} (${c.isAllDay ? 'All day' : c.startTime})`
                          )
                          .join(' · ')}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    Place / Venue Name
                  </label>
                  <input
                    type="text"
                    required
                    value={subVenue}
                    onChange={(e) => setSubVenue(e.target.value)}
                    placeholder="e.g. Royal Hall"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    Location / Hall Details
                  </label>
                  <input
                    type="text"
                    value={subPlaceAddress}
                    onChange={(e) => setSubPlaceAddress(e.target.value)}
                    placeholder="Hall / Lawn / Address"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={subType}
                    onChange={(e) => setSubType(e.target.value)}
                    placeholder="Wedding / Corporate"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    Booking Status
                  </label>
                  <select
                    value={subStatus}
                    onChange={(e) =>
                      setSubStatus(e.target.value as 'Confirmed' | 'Planning')
                    }
                    className="w-full px-2.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-semibold"
                  >
                    <option value="Confirmed">Confirmed</option>
                    <option value="Planning">Planning</option>
                  </select>
                </div>
              </div>

              {/* Owner Advance & Balance Payment Registration */}
              {canManageAdmin && (
                <div className="p-3 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-800">
                      Payment &amp; Advance (Optional)
                    </span>
                    {(previewTotal > 0 || previewAdvance > 0) && (
                      <span
                        className={`text-[11px] font-mono font-bold ${
                          previewBalance > 0
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {previewBalance > 0
                          ? `Balance: ${currencySymbol}${previewBalance.toLocaleString('en-IN')}`
                          : 'Fully Paid ✓'}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">
                        Total Amount ({currencySymbol})
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={subTotalAmount}
                        onChange={(e) => setSubTotalAmount(e.target.value)}
                        placeholder="e.g. 50000"
                        className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-slate-200 text-slate-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-emerald-700 uppercase mb-1">
                        Advance Received ({currencySymbol})
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={subAdvancePaid}
                        onChange={(e) => setSubAdvancePaid(e.target.value)}
                        placeholder="e.g. 15000"
                        className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-slate-200 text-slate-900 font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              <input
                type="text"
                value={subNotes}
                onChange={(e) => setSubNotes(e.target.value)}
                placeholder="Notes / Highlights (optional)"
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddSubEventModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-[#25d366] hover:bg-[#1daa61] text-white text-xs font-bold cursor-pointer"
                >
                  Save Event
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* Modal: Log Budget Expense */}
      {showAddBudgetModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setShowAddBudgetModal(false)}
        >
          <form
            onSubmit={handleAddBudget}
            onClick={(e) => e.stopPropagation()}
            className="glass-modal rounded-3xl w-full max-w-md p-5 space-y-3 text-slate-900 dark:text-slate-100"
          >
            <h3 className="text-sm font-bold">Log Event Budget Expense</h3>
            <input
              type="text"
              required
              value={budgetItemTitle}
              onChange={(e) => setBudgetItemTitle(e.target.value)}
              placeholder="Expense Description *"
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={budgetCategory}
                onChange={(e) =>
                  setBudgetCategory(
                    e.target.value as EventBudgetItem['category']
                  )
                }
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
              >
                <option value="Venue">Venue</option>
                <option value="Catering">Catering</option>
                <option value="Decor & Lighting">Decor &amp; Lighting</option>
                <option value="Photography">Photography</option>
                <option value="Music & Entertainment">
                  Music &amp; Entertainment
                </option>
                <option value="Logistics">Logistics</option>
              </select>
              <input
                type="number"
                required
                min="0"
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(e.target.value)}
                placeholder={`Amount (${currencySymbol}) *`}
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 font-mono"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={budgetVendorName}
                onChange={(e) => setBudgetVendorName(e.target.value)}
                placeholder="Vendor Name"
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
              />
              <input
                type="text"
                value={budgetVendorPhone}
                onChange={(e) => setBudgetVendorPhone(e.target.value)}
                placeholder="Vendor Phone"
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddBudgetModal(false)}
                className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-[#25d366] text-white text-xs font-bold cursor-pointer"
              >
                Add Expense
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add Venue */}
      {showAddVenueModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setShowAddVenueModal(false)}
        >
          <form
            onSubmit={handleAddVenue}
            onClick={(e) => e.stopPropagation()}
            className="glass-modal rounded-3xl w-full max-w-md p-5 space-y-3 text-slate-900 dark:text-slate-100"
          >
            <h3 className="text-sm font-bold">Add Event Venue</h3>
            <input
              type="text"
              required
              value={venueName}
              onChange={(e) => setVenueName(e.target.value)}
              placeholder="Venue Name (e.g. Royal Hall) *"
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
            />
            <input
              type="text"
              value={venueAddress}
              onChange={(e) => setVenueAddress(e.target.value)}
              placeholder="Location / Street Address"
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={venueBookedDate}
                onChange={(e) => setVenueBookedDate(e.target.value)}
                placeholder="Date (Dec 20)"
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
              />
              <input
                type="number"
                value={venueCapacity}
                onChange={(e) => setVenueCapacity(e.target.value)}
                placeholder="Capacity"
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
              />
              <input
                type="number"
                value={venueCost}
                onChange={(e) => setVenueCost(e.target.value)}
                placeholder={`Cost (${currencySymbol})`}
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddVenueModal(false)}
                className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-[#25d366] text-white text-xs font-bold cursor-pointer"
              >
                Confirm Venue
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Send Confirmed Upcoming Event to Specific Manager */}
      {pendingSendSubEvent && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setPendingSendSubEvent(null)}
        >
          <form
            onSubmit={handleConfirmSendSubEventToManager}
            onClick={(e) => e.stopPropagation()}
            className="glass-modal rounded-3xl w-full max-w-md p-5 space-y-3 text-slate-900 dark:text-slate-100"
          >
            <div className="space-y-1">
              <h3 className="text-sm font-bold">
                Send Event to Manager
              </h3>
              <p className="text-[11px] text-slate-500">
                <strong className="font-semibold text-slate-800 dark:text-slate-200">
                  {pendingSendSubEvent.title}
                </strong>{' '}
                · {pendingSendSubEvent.date} · {pendingSendSubEvent.time}
              </p>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Select Manager (Gets instant Garage access)
              </label>
              <select
                required
                value={sendMgrSelection}
                onChange={(e) => setSendMgrSelection(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-900"
              >
                {sendManagerOptions.length === 0 ? (
                  <option value="Manager">Manager</option>
                ) : (
                  sendManagerOptions.map((opt) => (
                    <option key={opt.key} value={opt.name}>
                      {opt.label}
                    </option>
                  ))
                )}
              </select>
            </div>

            {teamMembersList.length > 0 && (
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Assign Workers (Optional — Tap to select)
                </label>
                <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-200 max-h-36 overflow-y-auto">
                  {teamMembersList.map((member) => {
                    const isPicked = sendWorkerSelections.includes(member.name);
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => handleToggleSendWorker(member.name)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          isPicked
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {isPicked ? '✓ ' : '+ '}
                        {member.name} ({member.category})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 leading-snug">
              Once sent, this Event is locked from editing and the selected Manager immediately gets Garage access to request tools for Admin approval.
            </p>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingSendSubEvent(null)}
                className="px-3 py-1.5 text-xs text-slate-500 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-bold cursor-pointer"
              >
                Send Event &amp; Unlock Garage
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Team Access, Invites, Join Code, Email Pre-Approval & Shared Device Role/PIN */}
      <EventAccessModal
        isOpen={isAccessModalOpen}
        onClose={() => setIsAccessModalOpen(false)}
        initialTab={accessModalTab}
        activeEvent={activeEvent}
        teamMembers={teamMembersList}
        onOpenAuthModal={() =>
          isCloudAccount ? openSettingsWithTab('account') : setIsAuthModalOpen(true)
        }
        teamAccess={teamAccess}
        onOpenSettingsInvites={handleOpenSettingsInvites}
        onRemoveJoinedMember={handleRemoveJoinedMember}
        onReturnToOwnWorkspace={handleReturnToOwnWorkspace}
      />

      {/* Explicit Confirmation Modal for Google Calendar Create / Update / Delete */}
      <GoogleCalendarConfirmModal
        request={gcal.pendingConfirm}
        accountEmail={gcal.authState.accountEmail}
        isSubmitting={gcal.isConfirmSubmitting}
        errorMessage={gcal.confirmError}
        onCancel={gcal.cancelConfirm}
        onConfirm={gcal.executeConfirm}
      />

      {/* Settings Modal (Account, Team Invites by Gmail + Name-only Workers, Display & Theme) */}
      <HomeSettingsModal
        inviteControls={{
          activeEvent: ownedActiveEvent,
          canManageAdmin,
          isCloudAccount,
          onOpenAuthModal: () =>
            isCloudAccount ? openSettingsWithTab('account') : setIsAuthModalOpen(true),
          teamAccess,
          onAddWorkerByName: handleAddWorkerByName,
          onOpenTeamsChannel: () => handleSelectChannel('teams'),
          onRemoveJoinedMember: handleRemoveJoinedMember,
          onSwitchToAdmin: handleSwitchToAdminFromSettings,
          onReturnToOwnWorkspace: handleReturnToOwnWorkspace,
        }}
      />

      {/* Root-Level Frosted Glass Notifications Panel (outside header backdrop-filter so blur never fails) */}
      {isNotifOpen && (
        <>
          <div
            className="fixed inset-0 z-[60] bg-slate-950/18 dark:bg-slate-950/45 backdrop-blur-[4px]"
            onClick={() => setIsNotifOpen(false)}
            aria-hidden="true"
          />
          <div
            ref={notifPanelRef}
            role="dialog"
            aria-label="Notifications"
            className="fixed right-3 sm:right-5 top-[max(64px,calc(env(safe-area-inset-top,0px)+58px))] w-[min(calc(100vw-1.5rem),360px)] max-h-[72vh] rounded-3xl glass-popover flex flex-col overflow-hidden z-[65]"
          >
            <div className="px-4 py-3 border-b border-slate-200/75 dark:border-white/12 flex items-center justify-between gap-2 shrink-0 bg-white/45 dark:bg-slate-900/45">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                  Notifications
                </div>
                {totalUnreadNotifications > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold leading-none">
                    {totalUnreadNotifications > 99 ? '99+' : totalUnreadNotifications}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {unreadUpdatesCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllUpdatesRead}
                    className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsNotifOpen(false)}
                  aria-label="Close notifications"
                  className="w-6 h-6 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-200/70 dark:divide-white/10">
              {teamAccess.pendingEmailInvites.map((inv) => (
                <button
                  key={inv.code}
                  type="button"
                  onClick={() => {
                    setIsNotifOpen(false);
                    openAccessModal('join');
                  }}
                  className="w-full px-4 py-3 text-left bg-emerald-50/90 dark:bg-emerald-500/15 hover:bg-emerald-100/80 dark:hover:bg-emerald-500/20 transition-colors flex items-start gap-2.5 cursor-pointer"
                >
                  <MailCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      Invite: {inv.eventTitle}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                      Tap to Accept or Deny in Settings
                    </div>
                  </div>
                </button>
              ))}

              {activityLogs.length === 0 &&
              teamAccess.pendingEmailInvites.length === 0 ? (
                <div className="px-4 py-10 text-center space-y-1">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    No notifications yet
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    New events, assignments, and team updates appear here live.
                  </p>
                </div>
              ) : (
                activityLogs.slice(0, 15).map((entry) => {
                  const seenMs = Date.parse(lastSeenUpdatesAt) || 0;
                  const isUnread =
                    (Date.parse(entry.timestamp) || 0) > seenMs;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() =>
                        handleOpenNotificationChannel(entry.channel)
                      }
                      className={`w-full px-4 py-3 text-left hover:bg-slate-100/80 dark:hover:bg-white/10 transition-colors flex items-start gap-2.5 cursor-pointer ${
                        isUnread
                          ? 'bg-emerald-50/70 dark:bg-emerald-500/12'
                          : ''
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                          isUnread
                            ? 'bg-emerald-500'
                            : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            {entry.actorRole === 'admin'
                              ? 'Admin'
                              : 'Manager'}{' '}
                            · {entry.actorName}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                            {formatActivityTimestamp(entry.timestamp, nowTick)}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {entry.title}
                        </div>
                        {entry.detail && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                            {entry.detail}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}

      {/* Live Real-Time In-App Notification Toast */}
      {liveToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[max(14px,env(safe-area-inset-top,0px))] left-3 right-3 sm:left-auto sm:right-4 sm:w-[348px] z-[70] rounded-3xl glass-toast border border-emerald-300/70 dark:border-emerald-400/35 p-3.5 flex items-start gap-2.5"
        >
          <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
            {liveToast.kind === 'invite' ? (
              <MailCheck className="w-4 h-4" />
            ) : (
              <Bell className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            {liveToast.actorLabel && (
              <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                {liveToast.actorLabel} · Live Update
              </div>
            )}
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
              {liveToast.title}
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
              {liveToast.subtitle}
            </div>
            <div className="pt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (liveToast.kind === 'invite') {
                    setLiveToast(null);
                    openAccessModal('join');
                  } else if (liveToast.channel) {
                    handleOpenNotificationChannel(liveToast.channel);
                  } else {
                    setLiveToast(null);
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-[11px] font-semibold cursor-pointer"
              >
                {liveToast.kind === 'invite' ? 'Open Settings' : 'View'}
              </button>
              <button
                type="button"
                onClick={() => setLiveToast(null)}
                className="px-2 py-1 rounded-lg text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            aria-label="Close notification"
            className="w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
