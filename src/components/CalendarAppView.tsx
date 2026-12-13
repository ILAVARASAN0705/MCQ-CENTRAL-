import React, { useState, useMemo, useEffect } from 'react';
import {
  LayoutGrid,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  CheckCircle2,
  Circle,
  Clock,
  Trash2,
  Target,
  Briefcase,
  Bell,
  Users,
  X,
  Search,
  Cloud,
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { useUserMiniAppSync } from '../hooks/useUserMiniAppSync';
import {
  AgendaCalendarTimeline,
  type AgendaTimelineItem,
} from './AgendaCalendarTimeline';

export type CalendarEventCategory = 'exam' | 'study' | 'mcq' | 'personal';

export interface CalendarEventItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // e.g. "09:00"
  category: CalendarEventCategory;
  notes?: string;
  completed: boolean;
  createdAt: number;
}

export const CALENDAR_STORAGE_KEY = 'wesphere_calendar_events_v1';

export const formatDateKey = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getDefaultEvents = (): CalendarEventItem[] => {
  const today = new Date();
  const inThreeDays = new Date(today);
  inThreeDays.setDate(today.getDate() + 3);
  const inSevenDays = new Date(today);
  inSevenDays.setDate(today.getDate() + 7);

  return [
    {
      id: 'default-evt-1',
      title: 'Morning Planning & Daily Priorities',
      date: formatDateKey(today),
      time: '09:00',
      category: 'study',
      notes: 'Review key tasks and schedule for the day.',
      completed: false,
      createdAt: Date.now() - 3600000,
    },
    {
      id: 'default-evt-2',
      title: 'Team Sync & Project Catch-up',
      date: formatDateKey(today),
      time: '17:30',
      category: 'mcq',
      notes: 'Check updates and pending deliverables.',
      completed: false,
      createdAt: Date.now() - 1800000,
    },
    {
      id: 'default-evt-3',
      title: 'Important Milestone Deadline',
      date: formatDateKey(inThreeDays),
      time: '10:00',
      category: 'exam',
      notes: 'Complete final review before submission.',
      completed: false,
      createdAt: Date.now() - 1200000,
    },
    {
      id: 'default-evt-4',
      title: 'Weekly Documents & Personal Backup',
      date: formatDateKey(inSevenDays),
      time: '16:00',
      category: 'personal',
      notes: 'Organize uploaded files and upcoming plans.',
      completed: false,
      createdAt: Date.now() - 600000,
    },
  ];
};

export const loadCalendarEvents = (): CalendarEventItem[] => {
  try {
    const raw = localStorage.getItem(CALENDAR_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  const defaults = getDefaultEvents();
  try {
    localStorage.setItem(CALENDAR_STORAGE_KEY, JSON.stringify(defaults));
  } catch {
    // ignore
  }
  return defaults;
};

export const saveCalendarEvents = (events: CalendarEventItem[]) => {
  try {
    localStorage.setItem(CALENDAR_STORAGE_KEY, JSON.stringify(events));
  } catch {
    // ignore
  }
};

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const CATEGORY_META: Record<
  CalendarEventCategory,
  { label: string; dotClass: string; badgeClass: string }
> = {
  exam: {
    label: 'Deadline',
    dotClass: 'bg-rose-600',
    badgeClass: 'text-rose-700 bg-rose-50 border-rose-200',
  },
  study: {
    label: 'Work & Task',
    dotClass: 'bg-[#3a4149]',
    badgeClass: 'text-slate-900 bg-slate-100 border-slate-300',
  },
  mcq: {
    label: 'Meeting',
    dotClass: 'bg-emerald-600',
    badgeClass: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
  personal: {
    label: 'Reminder',
    dotClass: 'bg-amber-600',
    badgeClass: 'text-amber-800 bg-amber-50 border-amber-200',
  },
};

export const CalendarAppView: React.FC = () => {
  const { setCurrentView, setIsAuthModalOpen } = useMCQ();

  const todayDate = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => formatDateKey(todayDate), [todayDate]);

  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(
    () => new Date(todayDate.getFullYear(), todayDate.getMonth(), 1)
  );
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [events, setEvents] = useState<CalendarEventItem[]>(() => loadCalendarEvents());
  const [activeFilter, setActiveFilter] = useState<'all' | CalendarEventCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'agenda' | 'grid'>('agenda');

  // New Event Modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(todayKey);
  const [newTime, setNewTime] = useState('09:00');
  const [newCategory, setNewCategory] = useState<CalendarEventCategory>('study');
  const [newNotes, setNewNotes] = useState('');

  const { isCloudAccount, userEmail } = useUserMiniAppSync<
    CalendarEventItem[],
    { events: CalendarEventItem[] }
  >({
    appId: 'calendar',
    localState: events,
    serializeForCloud: (items) => ({ events: items.slice(0, 500) }),
    onRemoteData: (data) => {
      if (Array.isArray(data.events)) {
        setEvents(data.events);
      }
    },
    hasLocalContent: (payload) => payload.events.length > 0,
  });

  useEffect(() => {
    saveCalendarEvents(events);
  }, [events]);

  const year = currentMonthDate.getFullYear();
  const month = currentMonthDate.getMonth();

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells: {
      date: Date;
      dateKey: string;
      dayNumber: number;
      isCurrentMonth: boolean;
    }[] = [];

    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, daysInPrevMonth - i);
      cells.push({
        date: d,
        dateKey: formatDateKey(d),
        dayNumber: d.getDate(),
        isCurrentMonth: false,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({
        date: d,
        dateKey: formatDateKey(d),
        dayNumber: day,
        isCurrentMonth: true,
      });
    }

    const totalCells = cells.length > 35 ? 42 : 35;
    const remaining = totalCells - cells.length;
    for (let day = 1; day <= remaining; day++) {
      const d = new Date(year, month + 1, day);
      cells.push({
        date: d,
        dateKey: formatDateKey(d),
        dayNumber: day,
        isCurrentMonth: false,
      });
    }

    return cells;
  }, [year, month]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEventItem[]> = {};
    events.forEach((evt) => {
      if (activeFilter !== 'all' && evt.category !== activeFilter) return;
      if (
        searchQuery.trim() &&
        !evt.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !(evt.notes || '').toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return;
      }
      if (!map[evt.date]) map[evt.date] = [];
      map[evt.date].push(evt);
    });
    Object.keys(map).forEach((k) => {
      map[k].sort((a, b) => a.time.localeCompare(b.time));
    });
    return map;
  }, [events, activeFilter, searchQuery]);

  const selectedDateEvents = useMemo(() => {
    return eventsByDate[selectedDateKey] || [];
  }, [eventsByDate, selectedDateKey]);

  const upcomingDeadlines = useMemo(() => {
    return events
      .filter((e) => !e.completed && e.date >= todayKey)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [events, todayKey]);

  const filteredAgendaItems = useMemo<AgendaTimelineItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    return events
      .filter((evt) => {
        if (activeFilter !== 'all' && evt.category !== activeFilter) return false;
        if (
          q &&
          !evt.title.toLowerCase().includes(q) &&
          !(evt.notes || '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .map((evt) => ({
        id: evt.id,
        date: evt.date,
        title: evt.title,
        timeLabel: evt.time,
        meta: CATEGORY_META[evt.category]?.label || 'Event',
        notes: evt.notes,
        completed: evt.completed,
        canToggleComplete: true,
        canDelete: true,
      }));
  }, [events, activeFilter, searchQuery]);

  const handlePrevMonth = () => {
    setCurrentMonthDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonthDate(new Date(year, month + 1, 1));
  };

  const handleJumpToday = () => {
    setCurrentMonthDate(new Date(todayDate.getFullYear(), todayDate.getMonth(), 1));
    setSelectedDateKey(todayKey);
  };

  const handleOpenAddForDate = (dateKey: string) => {
    setNewDate(dateKey);
    setNewTitle('');
    setNewNotes('');
    setIsAddModalOpen(true);
  };

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const created: CalendarEventItem = {
      id: `cal-evt-${Date.now()}`,
      title: newTitle.trim(),
      date: newDate,
      time: newTime || '09:00',
      category: newCategory,
      notes: newNotes.trim() || undefined,
      completed: false,
      createdAt: Date.now(),
    };
    setEvents((prev) => [...prev, created]);
    setSelectedDateKey(newDate);
    setNewTitle('');
    setNewNotes('');
    setIsAddModalOpen(false);
  };

  const handleToggleComplete = (id: string) => {
    setEvents((prev) =>
      prev.map((evt) => (evt.id === id ? { ...evt, completed: !evt.completed } : evt))
    );
  };

  const handleDeleteEvent = (id: string) => {
    setEvents((prev) => prev.filter((evt) => evt.id !== id));
  };

  const getDaysRemaining = (targetDateStr: string) => {
    const [y, m, d] = targetDateStr.split('-').map(Number);
    const target = new Date(y, m - 1, d);
    const start = new Date(
      todayDate.getFullYear(),
      todayDate.getMonth(),
      todayDate.getDate()
    );
    const diff = Math.round((target.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff < 0) return `${Math.abs(diff)}d ago`;
    return `In ${diff} days`;
  };

  return (
    <div className="min-h-screen w-full flex flex-col">
      {/* Top 3-Zone Frosted Header */}
      <header className="sticky top-0 z-40 w-full glass-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-4">
          {/* Left: Back to WeSphere Home + Calendar Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCurrentView('home')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-inset hover:bg-white/80 dark:hover:bg-white/15 text-slate-900 dark:text-slate-100 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Back to WeSphere Home"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>WeSphere Home</span>
            </button>

            <div className="h-5 w-px bg-slate-300/60 dark:bg-white/15" />

            <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
              <div className="w-8 h-8 rounded-xl bg-[#3a4149] dark:bg-slate-800 text-white flex items-center justify-center">
                <CalendarIcon className="w-4 h-4" />
              </div>
              <span className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                Smart Calendar
              </span>
            </div>
          </div>

          {/* Center: Category Filter Links */}
          <nav className="hidden md:flex items-center gap-1 glass-inset p-1 rounded-xl">
            {(
              [
                { id: 'all', label: 'All Schedule' },
                { id: 'study', label: 'Work & Tasks' },
                { id: 'mcq', label: 'Meetings' },
                { id: 'exam', label: 'Deadlines' },
                { id: 'personal', label: 'Reminders' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFilter === tab.id
                    ? 'bg-[#3a4149] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Right: View Switcher, Cloud Sync & Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200/70">
              <button
                type="button"
                onClick={() => setViewMode('agenda')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'agenda'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Agenda
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'grid'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Grid
              </button>
            </div>
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              title={
                isCloudAccount
                  ? `Cloud Sync active (${userEmail || 'Account'})`
                  : 'Sign in for multi-device Cloud Sync'
              }
              aria-label="Cloud Sync Account"
              className={`w-9 h-9 rounded-xl border border-slate-200/80 flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isCloudAccount
                  ? 'bg-emerald-50 text-[#1daa61] border-emerald-200'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-600'
              }`}
            >
              <Cloud className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleOpenAddForDate(selectedDateKey)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8e44ad] hover:bg-[#7b3799] text-white text-xs font-bold transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Event</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Calendar Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Center 8 Columns: Trello-Style Vertical Agenda (default) OR Monthly Grid */}
        {viewMode === 'agenda' ? (
          <div className="lg:col-span-8">
            <AgendaCalendarTimeline
              items={filteredAgendaItems}
              onTapCreate={handleOpenAddForDate}
              onToggleComplete={handleToggleComplete}
              onDeleteItem={handleDeleteEvent}
              maxHeightClass="max-h-[calc(100vh-180px)]"
              extraMenuActions={[
                {
                  label: 'Switch to Month Grid',
                  onClick: () => setViewMode('grid'),
                },
              ]}
            />
          </div>
        ) : (
        <div className="lg:col-span-8 glass-surface rounded-3xl overflow-hidden">
          {/* Calendar Toolbar */}
          <div className="p-4 sm:p-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight font-mono tabular-nums">
                {MONTH_NAMES[month]} {year}
              </h1>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
                  title="Previous Month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleJumpToday}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-800 transition-colors cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
                  title="Next Month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search schedule..."
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Weekday Header Row */}
          <div className="grid grid-cols-7 border-b border-slate-200/80 bg-slate-50/70">
            {DAYS_OF_WEEK.map((day) => (
              <div
                key={day}
                className="py-2.5 text-center text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200/70">
            {calendarDays.map((cell) => {
              const dayEvents = eventsByDate[cell.dateKey] || [];
              const isToday = cell.dateKey === todayKey;
              const isSelected = cell.dateKey === selectedDateKey;

              return (
                <div
                  key={cell.dateKey}
                  onClick={() => setSelectedDateKey(cell.dateKey)}
                  onDoubleClick={() => handleOpenAddForDate(cell.dateKey)}
                  className={`min-h-[92px] sm:min-h-[112px] p-1.5 sm:p-2 flex flex-col justify-between transition-colors cursor-pointer select-none ${
                    !cell.isCurrentMonth
                      ? 'bg-slate-50/50 text-slate-400'
                      : isSelected
                      ? 'bg-slate-100/90 ring-2 ring-inset ring-[#3a4149]'
                      : 'bg-white/45 hover:bg-white/75 text-slate-900'
                  }`}
                >
                  {/* Top Row: Date Number */}
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`w-6 h-6 rounded-full text-xs font-mono tabular-nums font-bold flex items-center justify-center ${
                        isToday
                          ? 'bg-[#3a4149] text-white'
                          : isSelected
                          ? 'font-extrabold text-slate-900 underline'
                          : ''
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] font-mono tabular-nums text-slate-400">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  {/* Event List Preview inside Day Cell */}
                  <div className="space-y-1 mt-1 overflow-hidden">
                    {dayEvents.slice(0, 2).map((evt) => {
                      const meta = CATEGORY_META[evt.category];
                      return (
                        <div
                          key={evt.id}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium truncate flex items-center gap-1 ${
                            evt.completed
                              ? 'bg-slate-100 text-slate-400 line-through'
                              : 'bg-slate-100/90 text-slate-800'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`}
                          />
                          <span className="truncate">{evt.title}</span>
                        </div>
                      );
                    })}
                    {dayEvents.length > 2 && (
                      <div className="text-[10px] font-mono text-slate-500 pl-1">
                        +{dayEvents.length - 2} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        )}

        {/* Right 4 Columns: Selected Date Agenda + Upcoming Schedule */}
        <div className="lg:col-span-4 space-y-5">
          {/* Selected Date Agenda Panel */}
          <div className="glass-surface rounded-3xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 font-semibold">
                  Selected Date Schedule
                </div>
                <h2 className="text-base font-extrabold text-slate-900 font-mono tabular-nums mt-0.5">
                  {selectedDateKey === todayKey ? `Today · ${selectedDateKey}` : selectedDateKey}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => handleOpenAddForDate(selectedDateKey)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#3a4149] hover:bg-black text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            {/* Agenda Items */}
            {selectedDateEvents.length === 0 ? (
              <div className="py-8 text-center space-y-2.5">
                <p className="text-xs text-slate-500">
                  No tasks or events scheduled for <span className="font-mono">{selectedDateKey}</span>.
                </p>
                <button
                  type="button"
                  onClick={() => handleOpenAddForDate(selectedDateKey)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Schedule First Event</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {selectedDateEvents.map((evt) => {
                  const meta = CATEGORY_META[evt.category];
                  return (
                    <div
                      key={evt.id}
                      className={`p-3 rounded-xl border transition-all ${
                        evt.completed
                          ? 'bg-slate-50/70 border-slate-200/60 opacity-70'
                          : 'glass-inset hover:bg-white/75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleToggleComplete(evt.id)}
                          className="mt-0.5 text-slate-400 hover:text-[#3a4149] transition-colors cursor-pointer shrink-0"
                        >
                          {evt.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500">
                            <Clock className="w-3 h-3" />
                            <span className="tabular-nums">{evt.time}</span>
                            <span>·</span>
                            <span>{meta.label}</span>
                          </div>
                          <h3
                            className={`text-xs font-bold mt-0.5 ${
                              evt.completed ? 'line-through text-slate-400' : 'text-slate-900'
                            }`}
                          >
                            {evt.title}
                          </h3>
                          {evt.notes && (
                            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                              {evt.notes}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteEvent(evt.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer shrink-0"
                          title="Delete event"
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

          {/* Upcoming Events & Deadlines Card */}
          <div className="glass-surface rounded-3xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-slate-900" />
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-700">
                  Upcoming Schedule
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {upcomingDeadlines.length} active
              </span>
            </div>

            {upcomingDeadlines.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                No upcoming tasks or deadlines scheduled.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {upcomingDeadlines.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedDateKey(item.date)}
                    className="py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 rounded-lg px-2 -mx-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500">
                        {item.date} · {item.time}
                      </div>
                    </div>
                    <span className="text-xs font-mono tabular-nums font-bold text-slate-700 shrink-0">
                      {getDaysRemaining(item.date)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Create Event Modal */}
      {isAddModalOpen && (
        <div
          onClick={() => setIsAddModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-modal rounded-3xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-slate-900" />
                <h3 className="text-sm font-extrabold text-slate-900">
                  Schedule New Event
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateEvent} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Event or Task Title
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Project Meeting, Doctor Appointment, Deadline..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Time
                  </label>
                  <input
                    type="time"
                    required
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Category
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'study', label: 'Work / Task', icon: Briefcase },
                      { id: 'mcq', label: 'Meeting', icon: Users },
                      { id: 'exam', label: 'Deadline', icon: Target },
                      { id: 'personal', label: 'Reminder', icon: Bell },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setNewCategory(item.id)}
                        className={`p-2 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                          newCategory === item.id
                            ? 'bg-[#3a4149] text-white border-[#3a4149]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span className="whitespace-nowrap">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Add location, agenda details, or notes..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#3a4149] text-white hover:bg-black cursor-pointer"
                >
                  Save to Calendar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
