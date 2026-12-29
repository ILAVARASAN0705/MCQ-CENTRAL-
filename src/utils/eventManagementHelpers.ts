import {
  clearLegacyUnscopedCaches,
  getScopedStorageKey,
} from './accountCacheScope';
import { DEFAULT_TEAM_CATEGORIES } from '../data/eventManagementDefaults';
import type {
  ChecklistTimePreset,
  EventGarageToolHealth,
  EventGarageToolItem,
  EventTaskItem,
  ManagedEventItem,
} from '../types/eventManagement';

export const MAX_EVENT_ACTIVITY_LOGS = 200;
export const EVENT_MANAGEMENT_STORAGE_KEY = 'wesphere_event_management_v3';

export const GARAGE_HEALTH_OPTIONS: EventGarageToolHealth[] = [
  'Good',
  'Need Service',
  'Dirty',
  'Broken',
];

export const formatDurationShort = (ms: number): string => {
  const totalMinutes = Math.max(1, Math.floor(ms / 60_000));
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours < 24) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
};

export const formatDeadlineDisplay = (iso: string): string => {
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

export const toDatetimeLocalValue = (iso?: string): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const computeDeadlineIso = (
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

export const getTaskDeadlineStatus = (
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

export const formatActivityTimestamp = (iso: string, nowMs: number): string => {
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

export function getGarageToolCounts(tool: EventGarageToolItem): {
  total: number;
  inUse: number;
  available: number;
} {
  const total = Math.max(1, Math.floor(Number(tool.quantity) || 1));
  const rawInUse =
    typeof tool.inUseCount === 'number'
      ? Math.floor(tool.inUseCount)
      : tool.status === 'In Use'
      ? total
      : 0;
  const inUse = Math.max(0, Math.min(total, rawInUse));
  return { total, inUse, available: total - inUse };
}

export const getGarageHealthMeta = (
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

export function normalizeManagedEvents(
  rawEvents: ManagedEventItem[]
): ManagedEventItem[] {
  if (!Array.isArray(rawEvents) || rawEvents.length === 0) {
    return [];
  }
  return rawEvents.map((ev: ManagedEventItem) => {
    const loadedMembers = (Array.isArray(ev.teamMembers) ? ev.teamMembers : []).map(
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
      assignedTasks: Array.isArray(ev.assignedTasks) ? ev.assignedTasks : [],
      projects: Array.isArray(ev.projects) ? ev.projects : [],
      teamMembers: loadedMembers,
      teamCategories: existingCats,
      garageTools: (Array.isArray(ev.garageTools) ? ev.garageTools : []).map(
        (g) => {
          const total = Math.max(1, Math.floor(Number(g.quantity) || 1));
          const rawInUse =
            typeof g.inUseCount === 'number'
              ? Math.floor(g.inUseCount)
              : g.status === 'In Use'
              ? total
              : 0;
          const inUseCount = Math.max(0, Math.min(total, rawInUse));
          return {
            ...g,
            quantity: total,
            inUseCount,
            status: inUseCount >= total ? ('In Use' as const) : ('Available' as const),
            health: g.health || 'Good',
          };
        }
      ),
      toolRequests: Array.isArray(ev.toolRequests) ? ev.toolRequests : [],
      subEvents: (Array.isArray(ev.subEvents) ? ev.subEvents : []).map((s) => ({
        ...s,
        clientName: typeof s.clientName === 'string' ? s.clientName : '',
        startTime: s.startTime || '10:00',
        placeAddress: s.placeAddress || s.venueName || '',
        totalAmount: Math.max(0, Number(s.totalAmount) || 0),
        advancePaid: Math.max(0, Number(s.advancePaid) || 0),
      })),
    };
  });
}

export function loadManagedEvents(uid?: string | null): ManagedEventItem[] {
  clearLegacyUnscopedCaches();
  try {
    const raw = localStorage.getItem(
      getScopedStorageKey(EVENT_MANAGEMENT_STORAGE_KEY, uid)
    );
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return normalizeManagedEvents(parsed);
      }
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function saveManagedEvents(
  events: ManagedEventItem[],
  uid?: string | null
): void {
  try {
    localStorage.setItem(
      getScopedStorageKey(EVENT_MANAGEMENT_STORAGE_KEY, uid),
      JSON.stringify(events)
    );
  } catch {
    // ignore storage errors
  }
}
