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
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { useEventWorkspaceSync } from '../hooks/useEventWorkspaceSync';
import {
  useEventTeamAccess,
  type EventAccessRole,
} from '../hooks/useEventTeamAccess';
import { diffEventChangedKeys } from '../utils/eventSyncMerge';
import { EventAccessModal, type AccessModalTab } from './EventAccessModal';
import {
  AgendaCalendarTimeline,
  type AgendaTimelineItem,
} from './AgendaCalendarTimeline';
import { FloatingPillNav } from './FloatingPillNav';
import { PWAInstallButton } from './PWAInstallButton';

export type EventCategory =
  | 'Wedding'
  | 'Conference'
  | 'Reception'
  | 'Corporate'
  | 'Concert & Show'
  | 'Workshop';

export type EventStatus = 'Upcoming' | 'Live' | 'Completed' | 'Draft';

export interface EventScheduleSession {
  id: string;
  time: string;
  endTime: string;
  title: string;
  owner: string;
  location: string;
  date: string;
}

export interface EventGuestAttendee {
  id: string;
  name: string;
  phone: string;
  email: string;
  group: string;
  rsvpStatus: 'Confirmed' | 'Pending' | 'Declined';
  guestsCount: number;
  checkedIn: boolean;
  checkedInAt?: string;
  ticketCode: string;
}

export interface EventBudgetItem {
  id: string;
  item: string;
  category:
    | 'Venue'
    | 'Catering'
    | 'Decor & Lighting'
    | 'Photography'
    | 'Music & Entertainment'
    | 'Logistics';
  vendorName: string;
  vendorPhone: string;
  amount: number;
  paidAmount: number;
  status: 'Paid' | 'Advance Paid' | 'Pending';
}

export type ChecklistTimePreset =
  | ''
  | '15m'
  | '30m'
  | '60m'
  | '120m'
  | '240m'
  | 'custom';

export interface EventTaskItem {
  id: string;
  title: string;
  assignee: string;
  assigneeRole?: string;
  projectId?: string;
  projectName?: string;
  dueTime: string;
  deadlineAt?: string;
  completed: boolean;
  category: string;
}

const formatDurationShort = (ms: number): string => {
  const totalMinutes = Math.max(1, Math.floor(ms / 60_000));
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours < 24) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
};

const formatDeadlineDisplay = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Scheduled';
  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const timeStr = date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  if (isToday) return `Today, ${timeStr}`;
  const dateStr = date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
  return `${dateStr}, ${timeStr}`;
};

const toDatetimeLocalValue = (iso?: string): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const computeDeadlineIso = (
  preset: ChecklistTimePreset,
  customLocalValue: string
): string | undefined => {
  if (!preset) return undefined;
  if (preset === 'custom') {
    if (!customLocalValue) return undefined;
    const parsed = new Date(customLocalValue);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
  }
  const minutesMap: Record<Exclude<ChecklistTimePreset, '' | 'custom'>, number> =
    {
      '15m': 15,
      '30m': 30,
      '60m': 60,
      '120m': 120,
      '240m': 240,
    };
  return new Date(Date.now() + minutesMap[preset] * 60_000).toISOString();
};

const getTaskDeadlineStatus = (
  task: EventTaskItem,
  nowMs: number
): {
  hasDeadline: boolean;
  isOverdue: boolean;
  isDueSoon: boolean;
  overdueMs: number;
  remainingMs: number;
  label: string;
} => {
  if (!task.deadlineAt) {
    return {
      hasDeadline: false,
      isOverdue: false,
      isDueSoon: false,
      overdueMs: 0,
      remainingMs: 0,
      label: '',
    };
  }
  const deadlineMs = Date.parse(task.deadlineAt);
  if (Number.isNaN(deadlineMs)) {
    return {
      hasDeadline: false,
      isOverdue: false,
      isDueSoon: false,
      overdueMs: 0,
      remainingMs: 0,
      label: '',
    };
  }
  if (task.completed) {
    return {
      hasDeadline: true,
      isOverdue: false,
      isDueSoon: false,
      overdueMs: 0,
      remainingMs: 0,
      label: formatDeadlineDisplay(task.deadlineAt),
    };
  }
  const diff = deadlineMs - nowMs;
  if (diff <= 0) {
    const overdueMs = Math.abs(diff);
    return {
      hasDeadline: true,
      isOverdue: true,
      isDueSoon: false,
      overdueMs,
      remainingMs: 0,
      label: `Overdue by ${formatDurationShort(overdueMs)}`,
    };
  }
  return {
    hasDeadline: true,
    isOverdue: false,
    isDueSoon: diff <= 60 * 60_000,
    overdueMs: 0,
    remainingMs: diff,
    label: `Due in ${formatDurationShort(diff)}`,
  };
};

export interface EventAssignedTaskItem {
  id: string;
  title: string;
  assignee: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'To Do' | 'In Progress' | 'Done';
  dueDate: string;
}

export interface EventProjectItem {
  id: string;
  name: string;
  lead: string;
  manager?: string;
  workers?: string[];
  status: 'Active' | 'Planning' | 'Completed';
  progress: number;
  deadline: string;
  summary: string;
}

export interface EventTeamMemberItem {
  id: string;
  name: string;
  role: string;
  category: string;
  department: string;
  phone: string;
  availability: 'On Site' | 'Available' | 'Busy';
}

export interface EventVenueItem {
  id: string;
  name: string;
  city: string;
  address: string;
  capacity: number;
  bookedDate: string;
  contactPerson: string;
  contactPhone: string;
  rentalCost: number;
  status: 'Confirmed' | 'Shortlisted' | 'Visited';
  isPrimary?: boolean;
}

export interface SubEventItem {
  id: string;
  title: string;
  eventType: string;
  clientName?: string;
  date: string;
  startTime: string;
  time: string;
  venueName: string;
  placeAddress?: string;
  expectedGuests: number;
  totalAmount?: number;
  advancePaid?: number;
  status: 'Confirmed' | 'Planning' | 'Completed';
  notes: string;
  movedToProjectId?: string;
}

export interface ChatNoteEntry {
  id: string;
  channel: EventChannelId;
  text: string;
  timestamp: string;
}

export type EventActivityAction =
  | 'assigned'
  | 'completed'
  | 'reopened'
  | 'created'
  | 'updated'
  | 'status'
  | 'deleted';

export interface EventActivityLogEntry {
  id: string;
  timestamp: string;
  actorRole: EventAccessRole;
  actorName: string;
  channel: EventChannelId;
  action: EventActivityAction;
  title: string;
  detail?: string;
}

const MAX_EVENT_ACTIVITY_LOGS = 200;

const formatActivityTimestamp = (iso: string, nowMs: number): string => {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso || 'Recently';
  const diffSec = Math.floor((nowMs - ts) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;

  const date = new Date(ts);
  const now = new Date(nowMs);
  const timeStr = date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (isSameDay) return `Today · ${timeStr}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return `Yesterday · ${timeStr}`;

  const shortDate = date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
  return `${shortDate} · ${timeStr}`;
};

export type EventGarageToolHealth =
  | 'Good'
  | 'Need Service'
  | 'Dirty'
  | 'Broken';

export const GARAGE_HEALTH_OPTIONS: EventGarageToolHealth[] = [
  'Good',
  'Need Service',
  'Dirty',
  'Broken',
];

export interface EventGarageToolItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  status: 'Available' | 'In Use';
  health?: EventGarageToolHealth;
}

const getGarageHealthMeta = (
  health: EventGarageToolHealth
): { textClass: string; selectClass: string; barClass: string } => {
  switch (health) {
    case 'Broken':
      return {
        textClass: 'text-rose-700',
        selectClass: 'border-rose-200 bg-rose-50/70 text-rose-800',
        barClass: 'bg-rose-500',
      };
    case 'Need Service':
      return {
        textClass: 'text-amber-700',
        selectClass: 'border-amber-200 bg-amber-50/70 text-amber-800',
        barClass: 'bg-amber-500',
      };
    case 'Dirty':
      return {
        textClass: 'text-orange-700',
        selectClass: 'border-orange-200 bg-orange-50/70 text-orange-800',
        barClass: 'bg-orange-400',
      };
    case 'Good':
    default:
      return {
        textClass: 'text-emerald-700',
        selectClass: 'border-slate-200 bg-white text-slate-700',
        barClass: 'bg-[#1daa61]',
      };
  }
};

export interface ManagedEventItem {
  id: string;
  title: string;
  subtitle: string;
  category: EventCategory;
  status: EventStatus;
  date: string;
  startTime: string;
  endTime: string;
  venueName: string;
  addressOrLink: string;
  organizer: string;
  totalCapacity: number;
  totalBudgetLimit: number;
  sessions: EventScheduleSession[];
  guests: EventGuestAttendee[];
  budgetItems: EventBudgetItem[];
  tasks: EventTaskItem[];
  assignedTasks?: EventAssignedTaskItem[];
  projects?: EventProjectItem[];
  teamMembers?: EventTeamMemberItem[];
  teamCategories?: string[];
  garageTools?: EventGarageToolItem[];
  venues: EventVenueItem[];
  subEvents: SubEventItem[];
  chatNotes: ChatNoteEntry[];
  activityLogs?: EventActivityLogEntry[];
  createdAt: string;
}

export type EventChannelId =
  | 'dashboard'
  | 'checklist'
  | 'tasks'
  | 'projects'
  | 'teams'
  | 'garage'
  | 'calendar'
  | 'upcoming-events'
  | 'guests'
  | 'budget'
  | 'venues';

type BottomNavTab = 'chats' | 'updates' | 'communities' | 'calls';

const EVENT_MANAGEMENT_STORAGE_KEY = 'wesphere_event_management_v3';

const DEFAULT_ASSIGNED_TASKS: EventAssignedTaskItem[] = [
  {
    id: 'at-1',
    title: 'Coordinate Royal Hall stage floral installation & mandap setup',
    assignee: 'Aarav Mehta',
    priority: 'High',
    status: 'In Progress',
    dueDate: 'Dec 19 · 6:00 PM',
  },
  {
    id: 'at-2',
    title: 'Verify VIP table seating cards & welcome hostess briefing',
    assignee: 'Priya Sharma',
    priority: 'High',
    status: 'In Progress',
    dueDate: 'Dec 19 · 8:00 PM',
  },
  {
    id: 'at-3',
    title: 'Inspect valet parking lanes & security gate passes',
    assignee: 'Rohan Verma',
    priority: 'Medium',
    status: 'To Do',
    dueDate: 'Dec 20 · 7:30 AM',
  },
  {
    id: 'at-4',
    title: 'Test wireless microphones, LED wall & live stream audio',
    assignee: 'Vikram Nair',
    priority: 'High',
    status: 'Done',
    dueDate: 'Dec 19 · 4:00 PM',
  },
  {
    id: 'at-5',
    title: 'Confirm bridal suite refreshments & makeup room lighting',
    assignee: 'Ananya Rao',
    priority: 'Medium',
    status: 'Done',
    dueDate: 'Dec 19 · 2:00 PM',
  },
];

const DEFAULT_EVENT_PROJECTS: EventProjectItem[] = [
  {
    id: 'prj-1',
    name: 'Royal Hall Main Stage & Floral Architecture',
    lead: 'Aarav Mehta',
    manager: 'Aarav Mehta',
    workers: ['Vikram Nair', 'Ananya Rao'],
    status: 'Active',
    progress: 85,
    deadline: 'Dec 19',
    summary: 'Mandap structure, chandelier trusses, and fresh floral entry walkway',
  },
  {
    id: 'prj-2',
    name: 'Banquet Catering & Live Counters Operation',
    lead: 'Priya Sharma',
    manager: 'Priya Sharma',
    workers: ['Ananya Rao', 'Rohan Verma'],
    status: 'Active',
    progress: 90,
    deadline: 'Dec 20',
    summary: 'Welcome drinks, 5 live counters, main dining buffet & VIP service',
  },
  {
    id: 'prj-3',
    name: 'Guest Hospitality, Hotel Transfers & QR Check-In',
    lead: 'Karan Kapoor',
    manager: 'Karan Kapoor',
    workers: ['Rohan Verma'],
    status: 'Active',
    progress: 75,
    deadline: 'Dec 20',
    summary: 'Airport pickups, hotel room hampers & front-gate QR badge scanning',
  },
  {
    id: 'prj-4',
    name: 'Sangeet Night AV, Sound & Choreography Cues',
    lead: 'Aarav Mehta',
    manager: 'Aarav Mehta',
    workers: ['Vikram Nair'],
    status: 'Planning',
    progress: 65,
    deadline: 'Dec 20',
    summary: '4K LED backdrop animations, family track playlist & stage lighting',
  },
];

const DEFAULT_TEAM_CATEGORIES: string[] = ['Managers', 'Workers'];

const DEFAULT_TEAM_MEMBERS: EventTeamMemberItem[] = [
  {
    id: 'tm-1',
    name: 'Aarav Mehta',
    role: 'Lead Event Director',
    category: 'Managers',
    department: 'Production & Decor',
    phone: '+91 98201 11220',
    availability: 'On Site',
  },
  {
    id: 'tm-2',
    name: 'Priya Sharma',
    role: 'F&B & Catering Manager',
    category: 'Managers',
    department: 'Hospitality',
    phone: '+91 98201 33441',
    availability: 'On Site',
  },
  {
    id: 'tm-6',
    name: 'Karan Kapoor',
    role: 'Transport & Fleet Manager',
    category: 'Managers',
    department: 'Logistics',
    phone: '+91 98111 22335',
    availability: 'On Site',
  },
  {
    id: 'tm-3',
    name: 'Rohan Verma',
    role: 'Front Desk QR Check-In Worker',
    category: 'Workers',
    department: 'Guest Relations',
    phone: '+91 98201 55662',
    availability: 'On Site',
  },
  {
    id: 'tm-4',
    name: 'Vikram Nair',
    role: 'Stage & Sound Rigging Technician',
    category: 'Workers',
    department: 'Technical',
    phone: '+91 98201 77883',
    availability: 'On Site',
  },
  {
    id: 'tm-5',
    name: 'Ananya Rao',
    role: 'Hospitality & Suite Setup Worker',
    category: 'Workers',
    department: 'Hospitality',
    phone: '+91 98201 99004',
    availability: 'Available',
  },
];

const DEFAULT_GARAGE_TOOLS: EventGarageToolItem[] = [
  {
    id: 'gt-1',
    name: 'JBL Line Array Speakers & Digital Audio Mixer',
    category: 'Sound & AV',
    quantity: 4,
    status: 'Available',
    health: 'Good',
  },
  {
    id: 'gt-2',
    name: '65kVA Silent Diesel Power Generator & Cable Reels',
    category: 'Power & Electrical',
    quantity: 2,
    status: 'In Use',
    health: 'Need Service',
  },
  {
    id: 'gt-3',
    name: 'Aluminum Truss Ladders & Stage Rigging Tool Kit',
    category: 'Stage & Decor',
    quantity: 6,
    status: 'Available',
    health: 'Dirty',
  },
  {
    id: 'gt-4',
    name: 'Handheld QR Gate Check-In Scanners',
    category: 'Check-In Gear',
    quantity: 8,
    status: 'Available',
    health: 'Good',
  },
  {
    id: 'gt-5',
    name: 'Warm White LED Par Lights & DMX Controller',
    category: 'Lighting',
    quantity: 24,
    status: 'In Use',
    health: 'Good',
  },
  {
    id: 'gt-6',
    name: 'Two-Way Walkie-Talkie Radio Headsets',
    category: 'Crew Comms',
    quantity: 12,
    status: 'Available',
    health: 'Good',
  },
];

const DEFAULT_MANAGED_EVENTS: ManagedEventItem[] = [
  {
    id: 'evt-royal-wedding-2026',
    title: 'Wedding Event · Royal Hall Celebration',
    subtitle: 'All tasks on track for Saturday · Grand Wedding & Reception Suite',
    category: 'Wedding',
    status: 'Upcoming',
    date: '2026-12-20',
    startTime: '09:00',
    endTime: '23:00',
    venueName: 'Royal Hall',
    addressOrLink: 'Royal Heritage Palace Grounds, MG Road',
    organizer: 'Event Operations Team',
    totalCapacity: 250,
    totalBudgetLimit: 60000,
    createdAt: '2026-12-01',
    assignedTasks: DEFAULT_ASSIGNED_TASKS,
    projects: DEFAULT_EVENT_PROJECTS,
    teamMembers: DEFAULT_TEAM_MEMBERS,
    teamCategories: DEFAULT_TEAM_CATEGORIES,
    garageTools: DEFAULT_GARAGE_TOOLS,
    tasks: [
      {
        id: 't-1',
        title: 'Confirm Royal Hall main stage floral arch & backdrop',
        assignee: 'Aarav',
        dueTime: 'Today · 10:00 AM',
        completed: true,
        category: 'Decor',
      },
      {
        id: 't-2',
        title: 'Finalize banquet menu tasting & welcome drinks counter',
        assignee: 'Priya',
        dueTime: 'Today · 11:30 AM',
        completed: true,
        category: 'Catering',
      },
      {
        id: 't-3',
        title: 'Send WhatsApp digital QR passes to confirmed guests',
        assignee: 'Rohan',
        dueTime: 'Today · 01:00 PM',
        completed: true,
        category: 'Guests',
      },
      {
        id: 't-4',
        title: 'Verify sound system & wireless microphones at Royal Hall',
        assignee: 'Vikram',
        dueTime: 'Today · 02:30 PM',
        completed: true,
        category: 'AV & Music',
      },
      {
        id: 't-5',
        title: 'Book VIP guest airport pickup vehicles & hotel check-in',
        assignee: 'Karan',
        dueTime: 'Today · 03:15 PM',
        completed: true,
        category: 'Logistics',
      },
      {
        id: 't-6',
        title: 'Approve wedding photography & drone shot list',
        assignee: 'Meera',
        dueTime: 'Today · 04:00 PM',
        completed: true,
        category: 'Photography',
      },
      {
        id: 't-7',
        title: 'Arrange welcome gift hampers in guest suites',
        assignee: 'Ananya',
        dueTime: 'Today · 04:45 PM',
        completed: true,
        category: 'Hospitality',
      },
      {
        id: 't-8',
        title: 'Confirm bridal makeup artist & dressing room lighting',
        assignee: 'Neha',
        dueTime: 'Today · 05:30 PM',
        completed: true,
        category: 'Styling',
      },
      {
        id: 't-9',
        title: 'Check power generator backup & valet parking signs',
        assignee: 'Arjun',
        dueTime: 'Today · 06:00 PM',
        completed: true,
        category: 'Venue',
      },
      {
        id: 't-10',
        title: 'Print VIP table numbers & seating chart boards',
        assignee: 'Priya',
        dueTime: 'Today · 06:30 PM',
        completed: true,
        category: 'Decor',
      },
      {
        id: 't-11',
        title: 'Settle catering 2nd milestone payment receipt',
        assignee: 'Aarav',
        dueTime: 'Today · 07:00 PM',
        completed: true,
        category: 'Budget',
      },
      {
        id: 't-12',
        title: 'Brief security & front-desk QR check-in volunteers',
        assignee: 'Rohan',
        dueTime: 'Today · 08:00 PM',
        completed: true,
        category: 'Operations',
      },
      {
        id: 't-13',
        title: 'Final stage lighting walkthrough with Royal Hall manager',
        assignee: 'Vikram',
        dueTime: 'Tomorrow · 11:00 AM',
        completed: false,
        category: 'AV & Music',
      },
      {
        id: 't-14',
        title: 'Follow up with 12 pending RSVP guests for seating count',
        assignee: 'Ananya',
        dueTime: 'Tomorrow · 02:00 PM',
        completed: false,
        category: 'Guests',
      },
      {
        id: 't-15',
        title: 'Collect live band playlist & ceremony entry cues',
        assignee: 'Meera',
        dueTime: 'Tomorrow · 05:00 PM',
        completed: false,
        category: 'Entertainment',
      },
    ],
    sessions: [
      {
        id: 'cal-1',
        time: '10:30',
        endTime: '11:30',
        title: 'Venue Walkthrough & Decor Alignment at Royal Hall',
        owner: 'Aarav & Decor Team',
        location: 'Royal Hall Main Ballroom',
        date: '2026-12-19',
      },
      {
        id: 'cal-2',
        time: '14:00',
        endTime: '15:00',
        title: 'Catering & Live Counters Setup Inspection',
        owner: 'Chef Kabir & Priya',
        location: 'Royal Lawn Dining Pavilion',
        date: '2026-12-19',
      },
      {
        id: 'cal-3',
        time: '17:00',
        endTime: '18:00',
        title: 'Team sync scheduled for 5PM',
        owner: 'All Event Leads & Coordinators',
        location: 'Royal Hall Control Room / Video Call',
        date: '2026-12-19',
      },
      {
        id: 'cal-4',
        time: '19:30',
        endTime: '21:00',
        title: 'Soundcheck & Stage Rehearsal',
        owner: 'DJ & AV Production Crew',
        location: 'Main Stage',
        date: '2026-12-19',
      },
    ],
    subEvents: [
      {
        id: 'sub-1',
        title: 'Wedding event - Morning Haldi & Welcome Brunch',
        eventType: 'Wedding Event · Tomorrow (1 of 3)',
        clientName: 'Suresh & Meena Sharma',
        date: '2026-12-20',
        startTime: '10:00',
        time: '10:00 AM',
        venueName: 'Royal Courtyard Garden',
        placeAddress: 'East Wing Lawn, Royal Palace Grounds',
        expectedGuests: 110,
        totalAmount: 45000,
        advancePaid: 15000,
        status: 'Confirmed',
        notes: 'Yellow marigold theme, live dhol & brunch counters ready',
      },
      {
        id: 'sub-2',
        title: 'Wedding event - Grand Muhurtham & Varmala Ceremony',
        eventType: 'Wedding Event · Tomorrow (2 of 3)',
        clientName: 'Suresh & Meena Sharma',
        date: '2026-12-20',
        startTime: '16:30',
        time: '04:30 PM',
        venueName: 'Royal Hall Mandap',
        placeAddress: 'Main Heritage Ballroom, Gate 2',
        expectedGuests: 140,
        totalAmount: 85000,
        advancePaid: 35000,
        status: 'Confirmed',
        notes: 'Classical instrumental ensemble & floral petal shower',
      },
      {
        id: 'sub-3',
        title: 'Wedding event - Gala Reception & Sangeet Night',
        eventType: 'Wedding Event · Tomorrow (3 of 3)',
        clientName: 'Karthik & Ananya Nair',
        date: '2026-12-20',
        startTime: '19:30',
        time: '07:30 PM',
        venueName: 'Royal Hall Grand Ballroom',
        placeAddress: 'Grand Banquet Wing, Royal Hall',
        expectedGuests: 140,
        totalAmount: 120000,
        advancePaid: 40000,
        status: 'Planning',
        notes: 'LED stage wall, family performances & gala dinner',
      },
    ],
    guests: [
      {
        id: 'g-1',
        name: 'Rajeshwar Singhania & Family',
        phone: '+91 98201 44510',
        email: 'rajeshwar@singhania.in',
        group: 'VIP Family',
        rsvpStatus: 'Confirmed',
        guestsCount: 32,
        checkedIn: true,
        checkedInAt: '08:50 AM',
        ticketCode: 'ROY-VIP-101',
      },
      {
        id: 'g-2',
        name: 'Vikramaditya & Bride Side Delegation',
        phone: '+91 98112 77890',
        email: 'vikram.family@gmail.com',
        group: 'Bride Family',
        rsvpStatus: 'Confirmed',
        guestsCount: 40,
        checkedIn: true,
        checkedInAt: '09:01 AM',
        ticketCode: 'ROY-FAM-102',
      },
      {
        id: 'g-3',
        name: 'Siddharth Malhotra & Groom Friends Group',
        phone: '+91 99001 33219',
        email: 'siddharth.m@outlook.com',
        group: 'Groom Friends',
        rsvpStatus: 'Confirmed',
        guestsCount: 30,
        checkedIn: false,
        ticketCode: 'ROY-GRP-103',
      },
      {
        id: 'g-4',
        name: 'Dr. Kavita Nair & Executive Colleagues',
        phone: '+91 97400 61234',
        email: 'kavita.nair@apollo.org',
        group: 'Special Guests',
        rsvpStatus: 'Confirmed',
        guestsCount: 26,
        checkedIn: false,
        ticketCode: 'ROY-EXE-104',
      },
      {
        id: 'g-5',
        name: 'Aravind Swamy & Bangalore Guests',
        phone: '+91 98450 11902',
        email: 'aravind@techpark.co',
        group: 'Outstation Guests',
        rsvpStatus: 'Pending',
        guestsCount: 7,
        checkedIn: false,
        ticketCode: 'ROY-PND-105',
      },
      {
        id: 'g-6',
        name: 'Meenakshi Sundaram & Family',
        phone: '+91 94440 88210',
        email: 'meenakshi.s@yahoo.com',
        group: 'Extended Family',
        rsvpStatus: 'Pending',
        guestsCount: 5,
        checkedIn: false,
        ticketCode: 'ROY-PND-106',
      },
    ],
    budgetItems: [
      {
        id: 'b-1',
        item: 'Royal Hall Main Ballroom & Lawn Booking (Dec 20)',
        category: 'Venue',
        vendorName: 'Royal Hall Heritage Hospitality',
        vendorPhone: '+91 98200 11001',
        amount: 18500,
        paidAmount: 18500,
        status: 'Paid',
      },
      {
        id: 'b-2',
        item: 'Royal Banquet Catering & Live Chaat/Dessert Counters',
        category: 'Catering',
        vendorName: 'Shahi Dawat Caterers',
        vendorPhone: '+91 98200 22004',
        amount: 14200,
        paidAmount: 14200,
        status: 'Paid',
      },
      {
        id: 'b-3',
        item: 'Fresh Floral Mandap, Stage LED & Chandelier Lighting',
        category: 'Decor & Lighting',
        vendorName: 'Aura Floral & Stage Studio',
        vendorPhone: '+91 98200 33009',
        amount: 7500,
        paidAmount: 7500,
        status: 'Advance Paid',
      },
      {
        id: 'b-4',
        item: 'Candid Wedding Photography, Cinematic Film & Drone',
        category: 'Photography',
        vendorName: 'LensCraft Wedding Stories',
        vendorPhone: '+91 98200 44012',
        amount: 5000,
        paidAmount: 5000,
        status: 'Advance Paid',
      },
    ],
    venues: [
      {
        id: 'v-1',
        name: 'Royal Hall',
        city: 'Central Heritage District',
        address: 'Royal Palace Grounds, Gate 2, MG Road',
        capacity: 350,
        bookedDate: 'Dec 20',
        contactPerson: 'Mr. Harshvardhan (Venue Director)',
        contactPhone: '+91 98200 11001',
        rentalCost: 18500,
        status: 'Confirmed',
        isPrimary: true,
      },
      {
        id: 'v-2',
        name: 'Royal Courtyard Garden Lawn',
        city: 'Central Heritage District',
        address: 'Adjacent to Royal Hall East Wing',
        capacity: 180,
        bookedDate: 'Dec 20',
        contactPerson: 'Ms. Radhika Sharma',
        contactPhone: '+91 98200 11005',
        rentalCost: 6500,
        status: 'Confirmed',
      },
      {
        id: 'v-3',
        name: 'Grand Emerald Convention Center',
        city: 'Business Bay',
        address: 'Plot 42, Financial District',
        capacity: 500,
        bookedDate: 'Dec 27',
        contactPerson: 'Mr. Naveen Kapoor',
        contactPhone: '+91 98111 90211',
        rentalCost: 22000,
        status: 'Shortlisted',
      },
    ],
    chatNotes: [
      {
        id: 'cn-1',
        channel: 'dashboard',
        text: 'All tasks on track for Saturday. Royal Hall confirmed for Dec 20 and catering menu locked.',
        timestamp: '9:02 am',
      },
    ],
  },
];

export function normalizeManagedEvents(
  rawEvents: ManagedEventItem[]
): ManagedEventItem[] {
  if (!Array.isArray(rawEvents) || rawEvents.length === 0) {
    return DEFAULT_MANAGED_EVENTS;
  }
  return rawEvents.map((ev: ManagedEventItem) => {
    const loadedMembers = (ev.teamMembers || DEFAULT_TEAM_MEMBERS).map(
      (m, idx) => ({
        ...m,
        category:
          m.category ||
          (m.role.toLowerCase().includes('director') ||
          m.role.toLowerCase().includes('head') ||
          m.role.toLowerCase().includes('manager') ||
          idx < 2
            ? 'Managers'
            : 'Workers'),
      })
    );
    const existingCats = Array.from(
      new Set([
        ...(ev.teamCategories || DEFAULT_TEAM_CATEGORIES),
        ...loadedMembers.map((m) => m.category),
      ])
    );
    return {
      ...ev,
      tasks: Array.isArray(ev.tasks) ? ev.tasks : [],
      guests: Array.isArray(ev.guests) ? ev.guests : [],
      budgetItems: Array.isArray(ev.budgetItems) ? ev.budgetItems : [],
      venues: Array.isArray(ev.venues) ? ev.venues : [],
      sessions: Array.isArray(ev.sessions) ? ev.sessions : [],
      chatNotes: Array.isArray(ev.chatNotes) ? ev.chatNotes : [],
      activityLogs: Array.isArray(ev.activityLogs)
        ? ev.activityLogs.slice(0, MAX_EVENT_ACTIVITY_LOGS)
        : [],
      assignedTasks: Array.isArray(ev.assignedTasks)
        ? ev.assignedTasks
        : DEFAULT_ASSIGNED_TASKS,
      projects: Array.isArray(ev.projects)
        ? ev.projects
        : DEFAULT_EVENT_PROJECTS,
      teamMembers: loadedMembers,
      teamCategories: existingCats,
      garageTools: (Array.isArray(ev.garageTools)
        ? ev.garageTools
        : DEFAULT_GARAGE_TOOLS
      ).map((g) => ({
        ...g,
        health: g.health || 'Good',
      })),
      subEvents: (Array.isArray(ev.subEvents) ? ev.subEvents : []).map((s) => ({
        ...s,
        clientName: typeof s.clientName === 'string' ? s.clientName : '',
        startTime: s.startTime || '10:00',
        placeAddress: s.placeAddress || s.venueName || 'Royal Hall',
        totalAmount: Math.max(0, Number(s.totalAmount) || 0),
        advancePaid: Math.max(0, Number(s.advancePaid) || 0),
      })),
    };
  });
}

export function loadManagedEvents(): ManagedEventItem[] {
  try {
    const raw = localStorage.getItem(EVENT_MANAGEMENT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return normalizeManagedEvents(parsed);
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_MANAGED_EVENTS;
}

export function saveManagedEvents(events: ManagedEventItem[]): void {
  try {
    localStorage.setItem(EVENT_MANAGEMENT_STORAGE_KEY, JSON.stringify(events));
  } catch {
    // ignore storage errors
  }
}

export const EventManagementAppView: React.FC = () => {
  const { setIsAuthModalOpen, userProfile } = useMCQ();

  const initialEvents = useMemo(() => loadManagedEvents(), []);
  const { events, commitEvents, flushEventToCloud, isCloudAccount, userEmail } =
    useEventWorkspaceSync({
      initialEvents,
      normalizeEvents: normalizeManagedEvents,
      saveLocal: saveManagedEvents,
    });
  const [selectedEventId] = useState<string>(() => {
    return initialEvents[0]?.id || '';
  });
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
  const [lastSeenUpdatesAt, setLastSeenUpdatesAt] = useState<string>(() => {
    try {
      return (
        localStorage.getItem('wesphere_event_updates_seen_v1') ||
        new Date().toISOString()
      );
    } catch {
      return new Date().toISOString();
    }
  });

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
  const canManageOps =
    teamAccess.effectiveRole === 'admin' ||
    teamAccess.effectiveRole === 'manager';
  const isEmployeeRole = teamAccess.effectiveRole === 'employee';
  const effectiveTeamsLocked = !canManageAdmin || isTeamsLocked;
  const effectiveGarageLocked = !canManageAdmin || isGarageLocked;

  const openAccessModal = (preferredTab?: AccessModalTab) => {
    if (preferredTab) {
      setAccessModalTab(preferredTab);
    } else if (teamAccess.isJoinedSharedSession) {
      setAccessModalTab('join');
    } else if (canManageAdmin) {
      setAccessModalTab('invite');
    } else {
      setAccessModalTab('device');
    }
    setIsAccessModalOpen(true);
  };

  // Auto-open Join modal when landing via a shared /?join=EVT-XXXX invite link
  useEffect(() => {
    if (teamAccess.urlJoinCode) {
      setAccessModalTab('join');
      setIsAccessModalOpen(true);
    }
  }, [teamAccess.urlJoinCode]);

  const allowedChannelsForRole = useMemo<EventChannelId[]>(() => {
    if (teamAccess.effectiveRole === 'employee') {
      return ['dashboard', 'checklist', 'projects', 'garage'];
    }
    if (teamAccess.effectiveRole === 'manager') {
      return [
        'dashboard',
        'checklist',
        'tasks',
        'projects',
        'teams',
        'garage',
        'calendar',
        'upcoming-events',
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
      const name =
        profileName && profileName !== 'Competitive Aspirant'
          ? profileName
          : userEmail?.split('@')[0] || 'Admin';
      return { actorRole: 'admin', actorName: name };
    }
    const fallback = role === 'manager' ? 'Manager' : 'Employee';
    return {
      actorRole: role,
      actorName: teamAccess.activeMemberLabel?.trim() || fallback,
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

  const activityLogs = useMemo(
    () =>
      Array.isArray(activeEvent?.activityLogs) ? activeEvent.activityLogs : [],
    [activeEvent?.activityLogs]
  );

  const unreadUpdatesCount = useMemo(() => {
    if (bottomTab === 'updates') return 0;
    const seenMs = Date.parse(lastSeenUpdatesAt) || 0;
    return activityLogs.filter((entry) => (Date.parse(entry.timestamp) || 0) > seenMs)
      .length;
  }, [activityLogs, bottomTab, lastSeenUpdatesAt]);

  useEffect(() => {
    if (bottomTab !== 'updates') return;
    const nowIso = new Date().toISOString();
    setLastSeenUpdatesAt(nowIso);
    try {
      localStorage.setItem('wesphere_event_updates_seen_v1', nowIso);
    } catch {
      // ignore storage errors
    }
  }, [bottomTab, activityLogs.length]);

  const myTeamMemberProfile = useMemo(() => {
    const label = teamAccess.activeMemberLabel.trim().toLowerCase();
    if (!label || teamAccess.effectiveRole === 'admin') return undefined;
    const members = activeEvent?.teamMembers || DEFAULT_TEAM_MEMBERS;
    const firstToken = label.split(/\s+/)[0];
    return members.find((m) => {
      const n = m.name.toLowerCase();
      return n === label || n.includes(label) || (firstToken && n.includes(firstToken));
    });
  }, [activeEvent?.teamMembers, teamAccess.activeMemberLabel, teamAccess.effectiveRole]);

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
      : DEFAULT_ASSIGNED_TASKS;
    const projectList = Array.isArray(activeEvent?.projects)
      ? activeEvent.projects
      : DEFAULT_EVENT_PROJECTS;
    const teamList = Array.isArray(activeEvent?.teamMembers)
      ? activeEvent.teamMembers
      : DEFAULT_TEAM_MEMBERS;
    const garageList = Array.isArray(activeEvent?.garageTools)
      ? activeEvent.garageTools
      : DEFAULT_GARAGE_TOOLS;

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
        totalBudget: 60000,
        budgetPercent: 0,
        primaryVenue: 'Royal Hall',
        primaryVenueDate: 'Upcoming',
        latestSyncTitle: 'No sessions scheduled',
        upcomingSummary: '0 upcoming events scheduled',
      };
    }

    const completedTasks = tasksList.filter((t) => t.completed).length;
    const totalTasks = tasksList.length;
    const checklistPercent =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    const overdueTasksCount = tasksList.filter(
      (t) => getTaskDeadlineStatus(t, nowTick).isOverdue
    ).length;

    const activeAssignedTasks = assignedList.filter(
      (t) => t.status !== 'Done'
    ).length;
    const doneAssignedTasks = assignedList.filter(
      (t) => t.status === 'Done'
    ).length;

    const activeProjectsCount = projectList.filter(
      (p) => p.status !== 'Completed'
    ).length;
    const completedProjectsCount = projectList.filter(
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
  }, [activeEvent, nowTick]);

  // Precomputed metrics for the dedicated Garage Dashboard (Availability & Tool Health strictly separate)
  const garageDashboard = useMemo(() => {
    const tools = (
      Array.isArray(activeEvent?.garageTools)
        ? activeEvent.garageTools
        : DEFAULT_GARAGE_TOOLS
    ).map((g) => ({
      ...g,
      health: (g.health || 'Good') as EventGarageToolHealth,
    }));

    const totalTools = tools.length;
    const totalUnits = tools.reduce(
      (sum, g) => sum + Math.max(1, Number(g.quantity) || 1),
      0
    );
    const availableCount = tools.filter((g) => g.status === 'Available').length;
    const inUseCount = totalTools - availableCount;
    const goodCount = tools.filter((g) => g.health === 'Good').length;
    const needServiceCount = tools.filter(
      (g) => g.health === 'Need Service'
    ).length;
    const dirtyCount = tools.filter((g) => g.health === 'Dirty').length;
    const brokenCount = tools.filter((g) => g.health === 'Broken').length;
    const issuesCount = needServiceCount + dirtyCount + brokenCount;
    const availabilityPercent =
      totalTools > 0 ? Math.round((availableCount / totalTools) * 100) : 0;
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
      activeEvent?.projects || DEFAULT_EVENT_PROJECTS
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
        title: 'Projects',
        verified: false,
        time: '8:30 am',
        hasBlueTicks: true,
        hasPhotoIcon: false,
        subtitle: `${stats.activeProjectsCount} active event workstreams on track`,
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

  // Handlers for Projects Channel
  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) return;
    const assignedManager = projectLead.trim() || 'Aarav Mehta';
    const assignedWorkers =
      projectWorkers.length > 0 ? projectWorkers : ['Rohan Verma'];
    const item: EventProjectItem = {
      id: `prj-${Date.now()}`,
      name: projectName.trim(),
      lead: assignedManager,
      manager: assignedManager,
      workers: assignedWorkers,
      status: 'Active',
      progress: 25,
      deadline: projectDeadline.trim() || 'Dec 20',
      summary: projectSummary.trim() || 'Event workstream track',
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
        title: `Assigned new project: "${item.name}"`,
        detail: `Manager: ${assignedManager} · Workers: ${assignedWorkers.join(', ')} · Due ${item.deadline}`,
      }
    );
    setProjectTeamNotifiedId(item.id);
    setProjectName('');
    setProjectSummary('');
    setShowAddProjectModal(false);
  };

  const handleStartEditProject = (proj: EventProjectItem) => {
    setEditingProjectId(proj.id);
    setEditProjName(proj.name);
    setEditProjDeadline(proj.deadline);
    setEditProjSummary(proj.summary);
    setEditProjManager(proj.manager || proj.lead || 'Aarav Mehta');
    setEditProjWorkers(proj.workers || []);
  };

  const handleToggleEditProjWorker = (workerName: string) => {
    setEditProjWorkers((prev) =>
      prev.includes(workerName)
        ? prev.filter((w) => w !== workerName)
        : [...prev, workerName]
    );
  };

  const handleToggleNewModalWorker = (workerName: string) => {
    setProjectWorkers((prev) =>
      prev.includes(workerName)
        ? prev.filter((w) => w !== workerName)
        : [...prev, workerName]
    );
  };

  const handleSaveProjectEditsAndNotifyTeams = (projId: string) => {
    updateActiveEvent(
      (ev) => {
        let updatedProjObj: EventProjectItem | null = null;
        const nextProjects = (ev.projects || DEFAULT_EVENT_PROJECTS).map((p) => {
          if (p.id !== projId) return p;
          const nextP: EventProjectItem = {
            ...p,
            name: editProjName.trim() || p.name,
            deadline: editProjDeadline.trim() || p.deadline,
            summary: editProjSummary.trim() || p.summary,
            lead: editProjManager.trim() || p.lead,
            manager: editProjManager.trim() || p.lead,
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
    if (!memberName.trim()) return;
    const chosenCat = memberCategory.trim() || 'Workers';
    const item: EventTeamMemberItem = {
      id: `tm-${Date.now()}`,
      name: memberName.trim(),
      role:
        memberRole.trim() ||
        (chosenCat === 'Managers' ? 'Event Manager' : 'Field Worker'),
      category: chosenCat,
      department: memberDept.trim() || 'Operations',
      phone: memberPhone.trim() || '+91 98201 00000',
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

  const handleToggleMemberAvailability = (id: string) => {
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
    setSessDate(dateKey);
    setSessTitle('');
    setShowAddSessionModal(true);
  };

  const handleAddSession = (e: React.FormEvent) => {
    e.preventDefault();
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

  // Handlers for Upcoming Events (with Event Giver Name, Advance Paid & Balance Tracking)
  const handleAddSubEvent = (e: React.FormEvent) => {
    e.preventDefault();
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

  const handleMoveSubEventToProject = (sub: SubEventItem) => {
    if (sub.status !== 'Confirmed') return;
    const existingProjectId = sub.movedToProjectId;
    if (existingProjectId) {
      handleSelectChannel('projects');
      return;
    }

    const defaultMgr =
      (activeEvent?.teamMembers || DEFAULT_TEAM_MEMBERS).find(
        (m) => m.category === 'Managers'
      )?.name || 'Aarav Mehta';
    const defaultWrk = (activeEvent?.teamMembers || DEFAULT_TEAM_MEMBERS)
      .filter((m) => m.category === 'Workers')
      .slice(0, 2)
      .map((m) => m.name);

    const newProjId = `prj-from-${sub.id}-${Date.now()}`;
    const formattedDate = sub.date || 'Dec 20';
    const newProject: EventProjectItem = {
      id: newProjId,
      name: sub.title,
      lead: defaultMgr,
      manager: defaultMgr,
      workers: defaultWrk.length > 0 ? defaultWrk : ['Rohan Verma'],
      status: 'Active',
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
        title: `Moved "${sub.title}" to active Projects`,
        detail: `${sub.clientName ? `Event Giver: ${sub.clientName} · ` : ''}Manager: ${defaultMgr} · Workers: ${(newProject.workers || []).join(', ')}`,
      }
    );

    // Switch to Projects and open the Edit Event & Assign Manager/Workers panel immediately
    handleSelectChannel('projects');
    handleStartEditProject(newProject);
    setProjectTeamNotifiedId(newProjId);
  };

  const handleDeleteSubEvent = (id: string) => {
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

  // Handlers for Budget
  const handleAddBudget = (e: React.FormEvent) => {
    e.preventDefault();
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

  // Handlers for Garage (Tools & Equipment) — Availability and Tool Health are kept strictly separate
  const handleAddGarageTool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newToolName.trim()) return;
    const item: EventGarageToolItem = {
      id: `gt-${Date.now()}`,
      name: newToolName.trim(),
      category: newToolCategory.trim() || 'Equipment',
      quantity: Math.max(1, Number(newToolQuantity) || 1),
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
    updateActiveEvent(
      (ev) => ({
        ...ev,
        garageTools: (ev.garageTools || DEFAULT_GARAGE_TOOLS).map((g) =>
          g.id === toolId
            ? {
                ...g,
                status: g.status === 'Available' ? 'In Use' : 'Available',
              }
            : g
        ),
      }),
      (prevEv) => {
        const target = (prevEv.garageTools || DEFAULT_GARAGE_TOOLS).find(
          (g) => g.id === toolId
        );
        if (!target) return null;
        const nextStatus = target.status === 'Available' ? 'In Use' : 'Available';
        return {
          channel: 'garage',
          action: 'status',
          title: `Marked "${target.name}" as ${nextStatus}`,
          detail: `${target.status} → ${nextStatus} · Qty ${target.quantity}`,
        };
      }
    );
  };

  const handleUpdateGarageToolHealth = (
    toolId: string,
    nextHealth: EventGarageToolHealth
  ) => {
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
    if (effectiveGarageLocked) return;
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

  // Send a quick WhatsApp message inside any channel thread
  const handleSendQuickChatMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickChatInput.trim();
    if (!text) return;

    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (activeChannel === 'checklist' && canManageOps) {
      const item: EventTaskItem = {
        id: `t-${Date.now()}`,
        title: text,
        assignee: 'You',
        dueTime: `Today · ${nowTime}`,
        completed: false,
        category: 'Quick Task',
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
    } else if (activeChannel === 'tasks' && canManageOps) {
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
    } else if (activeChannel === 'garage' && canManageOps) {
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
    const list = activeEvent?.assignedTasks || DEFAULT_ASSIGNED_TASKS;
    if (assignedFilter === 'All') return list;
    return list.filter((t) => t.status === assignedFilter);
  }, [activeEvent, assignedFilter]);

  const projectsList = activeEvent?.projects || DEFAULT_EVENT_PROJECTS;
  const teamMembersList = activeEvent?.teamMembers || DEFAULT_TEAM_MEMBERS;
  const teamCategoriesList = useMemo(() => {
    const base = activeEvent?.teamCategories || DEFAULT_TEAM_CATEGORIES;
    const fromMembers = teamMembersList
      .map((m) => m.category)
      .filter(Boolean);
    return Array.from(new Set(['Managers', 'Workers', ...base, ...fromMembers]));
  }, [activeEvent, teamMembersList]);

  return (
    <div className="min-h-screen h-screen w-full glass-canvas text-slate-900 dark:text-slate-100 flex flex-col overflow-hidden select-none">
      {/* Main Responsive Split View: Left Frosted Glass Channels Sidebar + Right Glassmorphic Channel Workspace */}
      <div className="flex-1 flex overflow-hidden max-w-7xl w-full mx-auto lg:border-x lg:border-white/60 lg:dark:border-white/10">
        {/* LEFT COLUMN: Collapsible Frosted Glass Channels Sidebar */}
        <aside
          className={`w-full lg:w-[360px] xl:w-[380px] shrink-0 bg-white/55 dark:bg-slate-950/60 backdrop-blur-2xl backdrop-saturate-150 lg:border-r lg:border-white/70 lg:dark:border-white/10 flex-col h-full relative overflow-hidden ${
            mobileShowDetail ? 'hidden' : 'flex'
          } ${isSidebarOpen ? 'lg:flex' : 'lg:hidden'}`}
        >
          {/* Top Frosted Glass Header Bar */}
          <header className="relative z-30 px-3.5 pt-3 pb-2 flex items-center justify-between gap-2 shrink-0 glass-header">
            <h1 className="text-[18px] font-bold tracking-tight text-[#1daa61] dark:text-emerald-400 truncate min-w-0">
              Event Management
            </h1>

            <div className="flex items-center gap-1 text-slate-700 dark:text-slate-200 shrink-0">
              <PWAInstallButton compact />

              {/* Camera Icon */}
              <button
                type="button"
                onClick={() => handleSelectChannel('venues')}
                title="Venue Photos & Media"
                className="p-1.5 rounded-full hover:bg-slate-100/80 dark:hover:bg-white/10 transition-colors cursor-pointer"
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
                  className="p-1.5 rounded-full hover:bg-slate-100/80 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {isHeaderMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-60 rounded-2xl glass-chrome py-1.5 z-50">
                    {/* Cloud Sync */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        setIsAuthModalOpen(true);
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

                    {/* Team Access & Invites */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderMenuOpen(false);
                        openAccessModal();
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-white/60 dark:hover:bg-white/10 transition-colors flex items-center gap-2.5 border-t border-slate-200/50 dark:border-white/10 cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Team Access &amp; Invites
                      </span>
                    </button>

                    {/* Quick Event Actions */}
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
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Scrollable List of Event Channels */}
          <div className="flex-1 overflow-y-auto pb-32 bg-transparent">
            {bottomTab === 'chats' && (
              <div className="divide-y divide-slate-900/[0.06] dark:divide-white/10">
                {filteredChannelRows.map((row) => {
                  const isActive = activeChannel === row.id;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => handleSelectChannel(row.id)}
                      className={`w-full px-4 py-3 flex items-center gap-3.5 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-white/75 dark:bg-white/12 shadow-2xs'
                          : 'hover:bg-white/45 dark:hover:bg-white/6 active:bg-white/65 dark:active:bg-white/10'
                      }`}
                    >
                      {/* Left Colored Circular Avatar */}
                      <div
                        className={`w-[50px] h-[50px] rounded-full ${row.circleBg} flex items-center justify-center shrink-0 shadow-2xs`}
                      >
                        {row.icon}
                      </div>

                      {/* Middle Title + Blue Double-Check Status Subtitle */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {row.title}
                            </span>
                            {row.verified && (
                              <BadgeCheck className="w-4 h-4 text-[#3b82f6] fill-[#3b82f6] stroke-white shrink-0" />
                            )}
                          </div>
                          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0 font-normal">
                            {row.time}
                          </span>
                        </div>

                        <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-slate-500 dark:text-slate-400 truncate">
                          {row.hasBlueTicks && (
                            <CheckCheck className="w-4 h-4 text-[#0284c7] dark:text-sky-400 shrink-0" />
                          )}
                          {row.hasPhotoIcon && (
                            <ImageIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <span className="truncate">{row.subtitle}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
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

              const roleLabelMap: Record<EventAccessRole, string> = {
                admin: 'Admin',
                manager: 'Manager',
                employee: 'Employee',
              };

              const roleToneMap: Record<EventAccessRole, string> = {
                admin: 'text-indigo-700 dark:text-indigo-300',
                manager: 'text-[#1daa61] dark:text-emerald-400',
                employee: 'text-sky-700 dark:text-sky-300',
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
                projects: 'Projects',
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
                        Automatic change log across Admin, Manager &amp; Team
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
                        { id: 'projects', label: 'Projects' },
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
                      name: 'Projects & Workstreams Hub',
                      members: `${stats.activeProjectsCount} Active Event Projects`,
                      target: 'projects' as EventChannelId,
                    },
                    {
                      name: 'Upcoming Events & Bookings',
                      members: `${stats.confirmedSubEventsCount} Confirmed · ${stats.totalSubEventsCount} Scheduled`,
                      target: 'upcoming-events' as EventChannelId,
                    },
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
          <div className="absolute bottom-24 right-4 flex flex-col items-center gap-3 z-20">
            <button
              type="button"
              onClick={() => handleSelectChannel('dashboard')}
              title="Event Smart Summary"
              className="w-11 h-11 rounded-full bg-white/78 hover:bg-white/95 backdrop-blur-2xl backdrop-saturate-150 border border-slate-200/70 ring-1 ring-inset ring-white/85 shadow-[0_8px_22px_rgba(15,23,42,0.12)] flex items-center justify-center hover:scale-105 transition-all cursor-pointer"
            >
              <Sparkles className="w-5 h-5 text-indigo-600" />
            </button>

            <button
              type="button"
              onClick={() => setIsQuickActionOpen(true)}
              title="Quick Add Task, Project, Team Member, Upcoming Event, or Expense"
              className="w-14 h-14 rounded-full bg-[#249be5] hover:bg-[#1989cf] text-white shadow-[0_8px_22px_rgba(36,155,229,0.4)] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
            >
              <MessageSquarePlus className="w-6 h-6 stroke-[2.2]" />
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
                label: 'Chats',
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
                label: 'Calls',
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
          {/* Active Channel Frosted Glass Header */}
          <header className="h-15 px-4 glass-header flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              {/* Mobile Sidebar Drawer Back Button */}
              <button
                type="button"
                onClick={() => setMobileShowDetail(false)}
                className="lg:hidden p-1.5 -ml-1 rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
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
                className={`w-10 h-10 rounded-full ${activeChannelMeta.circleBg} flex items-center justify-center shrink-0`}
              >
                {activeChannelMeta.icon}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                    {activeChannelMeta.title}
                  </h2>
                  {activeChannelMeta.verified && (
                    <BadgeCheck className="w-4 h-4 text-[#3b82f6] fill-[#3b82f6] stroke-white shrink-0" />
                  )}
                </div>
                <p className="text-xs text-slate-500 truncate">
                  {activeChannelMeta.subtitle}
                </p>
              </div>
            </div>

            {/* Channel Contextual Primary Button + Kanso Role & Access Control */}
            <div className="flex items-center gap-2 shrink-0">
              {activeChannel === 'projects' && canManageOps && (
                <button
                  type="button"
                  onClick={() => setShowAddProjectModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Project</span>
                </button>
              )}
              {activeChannel === 'teams' && canManageAdmin && (
                <div className="flex items-center gap-2">
                  {!effectiveTeamsLocked && (
                    <button
                      type="button"
                      onClick={() => setShowAddMemberModal(true)}
                      className="px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Add Member</span>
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      effectiveTeamsLocked
                        ? 'bg-slate-800 hover:bg-slate-900 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {effectiveTeamsLocked ? (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Locked</span>
                      </>
                    ) : (
                      <>
                        <LockOpen className="w-3.5 h-3.5" />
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
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    effectiveGarageLocked
                      ? 'bg-slate-900 hover:bg-slate-800 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {effectiveGarageLocked ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Locked</span>
                    </>
                  ) : (
                    <>
                      <LockOpen className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Unlocked</span>
                    </>
                  )}
                </button>
              )}
              {activeChannel === 'calendar' && canManageOps && (
                <button
                  type="button"
                  onClick={() => setShowAddSessionModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Schedule Sync</span>
                </button>
              )}
              {activeChannel === 'upcoming-events' && canManageOps && (
                <button
                  type="button"
                  onClick={() => setShowAddSubEventModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Event</span>
                </button>
              )}
              {activeChannel === 'budget' && canManageAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAddBudgetModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log Expense</span>
                </button>
              )}
              {activeChannel === 'venues' && canManageAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAddVenueModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Venue</span>
                </button>
              )}

              {/* Unified Role, Invite & Join Access Button */}
              <button
                type="button"
                onClick={() => openAccessModal()}
                title="Manage Team Invites, Join Code, or Switch Device Role"
                className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  teamAccess.effectiveRole === 'admin'
                    ? 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    : teamAccess.effectiveRole === 'manager'
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100/70'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/70'
                }`}
              >
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span className="capitalize">
                  {teamAccess.effectiveRole}
                </span>
                {teamAccess.effectiveRole !== 'admin' &&
                  teamAccess.activeMemberLabel && (
                    <span className="hidden md:inline font-normal opacity-80 max-w-[90px] truncate">
                      · {teamAccess.activeMemberLabel}
                    </span>
                  )}
                {teamAccess.pendingEmailInvites.length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                )}
              </button>
            </div>
          </header>

          {/* Scrollable Channel Conversation / Interactive Light Workspace */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-5 space-y-4">
            {/* Date Header */}
            <div className="flex justify-center">
              <span className="text-[11px] text-slate-500 font-medium">
                {activeEvent?.title} · {activeEvent?.date || stats.primaryVenueDate}
              </span>
            </div>

            {/* Method 2 Auto-Discovered Pending Email Invite Strip */}
            {teamAccess.pendingEmailInvites.length > 0 && (
              <div className="max-w-4xl mx-auto rounded-xl border border-emerald-200 bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-800 min-w-0">
                  <MailCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="truncate">
                    You have{' '}
                    <strong className="font-semibold">
                      {teamAccess.pendingEmailInvites.length}
                    </strong>{' '}
                    pre-approved event invite
                    {teamAccess.pendingEmailInvites.length > 1 ? 's' : ''} ready
                    to join.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => openAccessModal('join')}
                  className="px-3 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Review &amp; Join
                </button>
              </div>
            )}

            {/* Active Shared Cloud Session Strip (Manager / Employee joined via Invite) */}
            {teamAccess.isJoinedSharedSession && teamAccess.activeJoinedRef && (
              <div className="max-w-4xl mx-auto rounded-xl border border-slate-200 bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-700 min-w-0">
                  <KeyRound className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="truncate">
                    Shared Event · Signed in as{' '}
                    <strong className="font-semibold capitalize text-slate-900">
                      {teamAccess.activeJoinedRef.role}
                    </strong>{' '}
                    ({teamAccess.activeJoinedRef.memberName})
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openAccessModal('join')}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
                  >
                    Workspaces
                  </button>
                  <button
                    type="button"
                    onClick={() => teamAccess.setActiveJoinedRef(null)}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    Return to My Workspace
                  </button>
                </div>
              </div>
            )}

            {/* Shared Sync / Revocation Notice */}
            {teamAccess.sharedSyncError && (
              <div className="max-w-4xl mx-auto rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-800">
                <span>{teamAccess.sharedSyncError}</span>
                <button
                  type="button"
                  onClick={() => teamAccess.setActiveJoinedRef(null)}
                  className="px-2.5 py-1 rounded-lg bg-rose-700 text-white font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Return to My Workspace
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

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canManageOps && (
                        <>
                          <button
                            type="button"
                            onClick={() => setShowAddSubEventModal(true)}
                            className="px-3 py-1.5 rounded-lg bg-[#1daa61] hover:bg-[#178f51] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            + Event
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAddProjectModal(true)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            + Project
                          </button>
                        </>
                      )}
                      {canManageAdmin && (
                        <button
                          type="button"
                          onClick={() => openAccessModal('invite')}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Invite Team
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSelectChannel('garage')}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Garage
                      </button>
                    </div>
                  </div>

                  {/* Employee / Manager Personal Shift Check-In & My Tasks Strip */}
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

                      {myTeamMemberProfile && (
                        <button
                          type="button"
                          onClick={handleToggleMyShiftStatus}
                          className={`px-3 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            myTeamMemberProfile.availability === 'On Site'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/70'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Shift: {myTeamMemberProfile.availability} · Tap to{' '}
                          {myTeamMemberProfile.availability === 'On Site'
                            ? 'Check Out'
                            : 'Check In On Site'}
                        </button>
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

                  {/* 4-Column Tabular KPI Strip (Role-Aware, Single Surface, Hairline Dividers) */}
                  <div className="grid grid-cols-2 xl:grid-cols-4 divide-y xl:divide-y-0 divide-x divide-slate-100">
                    <button
                      type="button"
                      onClick={() =>
                        handleSelectChannel(isEmployeeRole ? 'checklist' : 'tasks')
                      }
                      className="p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      <div className="text-[11px] font-medium text-slate-500">
                        {isEmployeeRole ? 'My Pending Tasks' : 'Assigned Tasks'}
                      </div>
                      <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                        {isEmployeeRole
                          ? myAssignedChecklistCount
                          : stats.activeAssignedTasks}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                        {isEmployeeRole
                          ? `${stats.completedTasks}/${stats.totalTasks} checklist done`
                          : `${stats.doneAssignedTasks} completed`}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectChannel('projects')}
                      className="p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      <div className="text-[11px] font-medium text-slate-500">
                        Projects
                      </div>
                      <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                        {stats.activeProjectsCount}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                        {stats.confirmedSubEventsCount}/{stats.totalSubEventsCount} events confirmed
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleSelectChannel(isEmployeeRole ? 'garage' : 'teams')
                      }
                      className="p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      <div className="text-[11px] font-medium text-slate-500">
                        {isEmployeeRole ? 'Garage Tools' : 'Team & Garage'}
                      </div>
                      <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                        {isEmployeeRole
                          ? `${stats.availableGarageCount}/${stats.totalGarageCount}`
                          : `${stats.onSiteTeamCount}/${stats.teamCount}`}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                        {isEmployeeRole
                          ? stats.garageIssuesCount > 0
                            ? `${stats.garageIssuesCount} need attention`
                            : 'All tools healthy'
                          : `${stats.availableGarageCount}/${stats.totalGarageCount} tools ready${
                              stats.garageIssuesCount > 0
                                ? ` · ${stats.garageIssuesCount} health alert${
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
                        className="p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <div className="text-[11px] font-medium text-slate-500">
                          Budget Spent
                        </div>
                        <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                          {currencySymbol}
                          {stats.spentBudget.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {stats.budgetPercent}% of {currencySymbol}
                          {stats.totalBudget.toLocaleString('en-IN')}
                          {stats.upcomingBalanceTotal > 0
                            ? ` · Bal ${currencySymbol}${stats.upcomingBalanceTotal.toLocaleString('en-IN')}`
                            : ''}
                        </div>
                      </button>
                    ) : teamAccess.effectiveRole === 'manager' ? (
                      <button
                        type="button"
                        onClick={() => handleSelectChannel('upcoming-events')}
                        className="p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <div className="text-[11px] font-medium text-slate-500">
                          Upcoming Events
                        </div>
                        <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                          {stats.totalSubEventsCount}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {stats.confirmedSubEventsCount} confirmed · ready to run
                        </div>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setChecklistFilter('overdue');
                          handleSelectChannel('checklist');
                        }}
                        className="p-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <div className="text-[11px] font-medium text-slate-500">
                          Overdue Deadlines
                        </div>
                        <div
                          className={`text-lg font-bold font-mono tabular-nums mt-1 ${
                            stats.overdueTasksCount > 0
                              ? 'text-rose-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {stats.overdueTasksCount}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {stats.overdueTasksCount > 0
                            ? 'Needs immediate action'
                            : 'All deadlines on track'}
                        </div>
                      </button>
                    )}
                  </div>
                </section>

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
                            className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-rose-50/30 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate">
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

                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-[11px] font-mono tabular-nums font-semibold text-rose-700">
                                {status.label}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleToggleTask(task.id)}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-[#1daa61] hover:text-[#1daa61] text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer"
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
                              className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-slate-900 truncate">
                                  {task.title}
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                  {task.assignee}
                                  {task.assigneeRole ? ` (${task.assigneeRole})` : ''}
                                  {task.projectName ? ` · ${task.projectName}` : ''}
                                </div>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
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
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-[#1daa61] hover:text-[#1daa61] text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer"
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
                  </section>

                  {/* Right: Active Projects + Channel Directory */}
                  <section className="glass-surface rounded-3xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                      <h3 className="text-xs font-bold text-slate-900">
                        Active Projects
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleSelectChannel('projects')}
                        className="text-xs font-semibold text-[#1daa61] hover:underline cursor-pointer"
                      >
                        Open Projects
                      </button>
                    </div>

                    {dashboardSlices.activeProjectsPreview.length === 0 ? (
                      <div className="px-4 py-5 text-xs text-slate-500">
                        No projects yet. Confirm an upcoming event or create a project.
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
                        .map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectChannel(item.id)}
                            className="px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50 transition-colors cursor-pointer border-r border-slate-100 last:border-r-0"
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
              const filteredChecklistTasks = (activeEvent?.tasks || []).filter(
                (t) => {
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

                    {canManageOps && (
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

                            {canManageOps && (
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
                </div>

                <div className="glass-surface rounded-3xl divide-y divide-slate-900/[0.06] overflow-hidden">
                  {assignedTasksList.map((task) => (
                    <div
                      key={task.id}
                      className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-xs sm:text-sm font-semibold ${
                            task.status === 'Done'
                              ? 'line-through text-slate-400'
                              : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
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

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCycleAssignedStatus(task.id)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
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
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Delete task"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. NEW CHAT: PROJECTS CHANNEL VIEW (Edit Event, Assign Manager & Workers from Teams, Update Teams Chat) */}
            {activeChannel === 'projects' && (
              <div className="max-w-2xl mx-auto space-y-3">
                <div className="glass-surface rounded-3xl p-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Event Projects &amp; Workstreams
                    </h3>
                    <p className="text-xs text-slate-500">
                      Edit any project to assign a Manager &amp; Workers from Teams and auto-update the Teams chat
                    </p>
                  </div>
                  {canManageOps && (
                    <button
                      type="button"
                      onClick={() => setShowAddProjectModal(true)}
                      className="px-3 py-1.5 rounded-xl bg-[#6366f1] hover:bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                    >
                      + New Project
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {projectsList.map((proj) => {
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
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              Target: <span className="font-semibold text-slate-700">{proj.deadline}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {canManageOps ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    isEditingProj
                                      ? setEditingProjectId(null)
                                      : handleStartEditProject(proj)
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>
                                    {isEditingProj
                                      ? 'Close'
                                      : 'Edit & Assign Team'}
                                  </span>
                                </button>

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

                        {/* Inline Editor: Edit Event Details + Select Manager & Workers from Teams */}
                        {isEditingProj && (
                          <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-200 space-y-3">
                            <div className="text-xs font-bold text-indigo-950">
                              Edit Event Project &amp; Assign Manager / Workers from Teams
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div className="sm:col-span-2">
                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                                  Event / Project Title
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
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openAccessModal('invite')}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Invite &amp; Roles</span>
                        </button>

                        {!effectiveTeamsLocked && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setShowNewCategoryInput((prev) => !prev)
                              }
                              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              + New Category
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (selectedTeamCategoryTab !== 'All') {
                                  setMemberCategory(selectedTeamCategoryTab);
                                }
                                setShowAddMemberModal(true);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#ec4899] hover:bg-pink-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              + Add Member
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
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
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
                              <span>Locked · Unlock</span>
                            </>
                          ) : (
                            <>
                              <LockOpen className="w-3.5 h-3.5" />
                              <span>Unlocked · Lock</span>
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
                      Active Project Assignments (Synced from Projects)
                    </h4>
                    <button
                      type="button"
                      onClick={() => handleSelectChannel('projects')}
                      className="text-xs font-bold text-[#6366f1] hover:underline cursor-pointer"
                    >
                      Manage in Projects →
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
                            // Find projects this member is currently working on
                            const memberProjects = projectsList.filter(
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
                                    </div>
                                    <div className="text-xs text-slate-500 truncate mt-0.5">
                                      {member.role} · {member.department} ·{' '}
                                      {member.phone}
                                    </div>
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

                                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                                  {/* Category Switcher (Enabled only when Unlocked) */}
                                  {!effectiveTeamsLocked && (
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
                if (garageFilter === 'available' && item.status !== 'Available')
                  return false;
                if (garageFilter === 'in-use' && item.status !== 'In Use')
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
                                  <span>Delete Locked · Unlock</span>
                                </>
                              ) : (
                                <>
                                  <LockOpen className="w-3.5 h-3.5" />
                                  <span>Unlocked · Lock</span>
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
                              {garageDashboard.availableCount} available ·{' '}
                              {garageDashboard.inUseCount} in use)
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
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* 3. Tool Inventory Card (Add Tool + Separate Availability & Health Filters + Rows) */}
                  <section className="glass-surface rounded-3xl overflow-hidden">
                    {/* Add Tool Form (Admin & Manager only; Employees toggle Availability & report Tool Health) */}
                    {canManageOps && (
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
                          const isAvailable = tool.status === 'Available';
                          const healthMeta = getGarageHealthMeta(tool.health);
                          return (
                            <div
                              key={tool.id}
                              className="group px-4 py-3 flex flex-col sm:grid sm:grid-cols-[1fr_110px_144px_32px] sm:items-center gap-2.5 sm:gap-3 hover:bg-slate-50/70 transition-colors"
                            >
                              {/* Tool Name + Unboxed Metadata */}
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm text-slate-900 font-medium truncate">
                                  {tool.name}
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-500 flex items-center gap-1.5">
                                  <span className="truncate">
                                    {tool.category}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums shrink-0">
                                    ×{tool.quantity}
                                  </span>
                                </div>
                              </div>

                              {/* Independent Control 1: Availability Toggle */}
                              <div className="flex items-center justify-between sm:justify-start gap-2">
                                <span className="text-[11px] text-slate-400 sm:hidden">
                                  Availability
                                </span>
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
                                  title="Toggle availability (Available / In Use)"
                                >
                                  {tool.status}
                                </button>
                              </div>

                              {/* Independent Control 2: Tool Health Selector */}
                              <div className="flex items-center justify-between sm:justify-start gap-2">
                                <span className="text-[11px] text-slate-400 sm:hidden">
                                  Tool Health
                                </span>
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
                              </div>

                              {/* Delete Action (Protected by Garage Lock & Admin Role) */}
                              <div className="flex justify-end">
                                {effectiveGarageLocked ? (
                                  <span
                                    className="p-1.5 rounded-lg text-slate-300 cursor-not-allowed"
                                    title={
                                      canManageAdmin
                                        ? 'Locked — unlock Garage in the corner to delete tools'
                                        : 'Delete protected — Admin only'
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

            {/* 6. CALENDAR CHANNEL VIEW (Trello-Style Vertical Agenda Calendar) */}
            {activeChannel === 'calendar' && (() => {
              const eventAgendaItems: AgendaTimelineItem[] = [
                ...(activeEvent?.sessions || []).map((sess) => ({
                  id: sess.id,
                  date: sess.date,
                  title: sess.title,
                  timeLabel: sess.endTime
                    ? `${sess.time} – ${sess.endTime}`
                    : sess.time,
                  meta: [sess.owner, sess.location].filter(Boolean).join(' · '),
                  canDelete: canManageOps,
                })),
                ...(activeEvent?.subEvents || []).map((sub) => ({
                  id: `sub-${sub.id}`,
                  date: sub.date,
                  title: sub.title,
                  timeLabel: sub.time || sub.startTime,
                  meta: [sub.venueName, sub.status].filter(Boolean).join(' · '),
                  notes: sub.notes,
                  canDelete: false,
                })),
              ];

              return (
                <div className="max-w-2xl mx-auto">
                  <AgendaCalendarTimeline
                    items={eventAgendaItems}
                    canCreate={canManageOps}
                    onTapCreate={(dateKey) => handleOpenSessionForDate(dateKey)}
                    onDeleteItem={(id) => {
                      if (!id.startsWith('sub-')) {
                        handleDeleteSession(id);
                      }
                    }}
                    maxHeightClass="max-h-[calc(100vh-220px)]"
                    extraMenuActions={
                      canManageOps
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

            {/* 7. UPCOMING EVENTS CHANNEL VIEW (Event Giver, Advance & Balance, Schedule & Move to Project) */}
            {activeChannel === 'upcoming-events' && (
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
                          <div className="flex items-center gap-2">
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
                                <span>Moved to Project · Open Projects →</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  handleMoveSubEventToProject(sub)
                                }
                                className="px-3 py-1.5 rounded-xl bg-[#6366f1] hover:bg-indigo-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer"
                              >
                                <FolderKanban className="w-3.5 h-3.5" />
                                <span>Move to Project</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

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
          </div>

          {/* Bottom Frosted Glass Message Composer Bar */}
          <footer className="p-3 glass-header border-t border-white/70 dark:border-white/10 border-b-0 shrink-0">
            <form
              onSubmit={handleSendQuickChatMessage}
              className="max-w-2xl mx-auto flex items-center gap-2"
            >
              <input
                type="text"
                value={quickChatInput}
                onChange={(e) => setQuickChatInput(e.target.value)}
                placeholder={
                  activeChannel === 'checklist' && canManageOps
                    ? 'Type a new task and press Enter to add to Checklist...'
                    : activeChannel === 'tasks' && canManageOps
                    ? 'Type a new action item and press Enter to assign...'
                    : activeChannel === 'garage' && canManageOps
                    ? 'Type a new tool or equipment name and press Enter to add...'
                    : `Message ${activeChannelMeta.title} channel...`
                }
                className="flex-1 px-4 py-2.5 rounded-full glass-inset text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#25d366]"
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
        </main>
      </div>

      {/* Quick Action Sheet Modal */}
      {isQuickActionOpen && (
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
                  <div className="text-xs font-bold">Create Event Project</div>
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
              Create Event Project &amp; Assign Team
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

      {/* Modal: Team Access, Invites, Join Code, Email Pre-Approval & Shared Device Role/PIN */}
      <EventAccessModal
        isOpen={isAccessModalOpen}
        onClose={() => setIsAccessModalOpen(false)}
        initialTab={accessModalTab}
        activeEvent={activeEvent}
        teamMembers={teamMembersList}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        teamAccess={teamAccess}
      />
    </div>
  );
};
