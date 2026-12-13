import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  MoreVertical,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Calendar as CalendarIcon,
} from 'lucide-react';

export interface AgendaTimelineItem {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  timeLabel?: string; // e.g. "09:00" or "10:30 – 11:30"
  meta?: string; // e.g. "Aarav · Royal Hall" or "Work & Task"
  notes?: string;
  completed?: boolean;
  accentDotClass?: string;
  canDelete?: boolean;
  canToggleComplete?: boolean;
}

interface AgendaCalendarTimelineProps {
  items: AgendaTimelineItem[];
  onTapCreate: (dateKey: string) => void;
  onToggleComplete?: (id: string) => void;
  onDeleteItem?: (id: string) => void;
  canCreate?: boolean;
  initialDateKey?: string;
  maxHeightClass?: string;
  extraMenuActions?: Array<{
    label: string;
    onClick: () => void;
  }>;
  emptyDayPrimaryText?: string;
  emptyDaySecondaryText?: string;
}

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

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const toDateKey = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const AgendaCalendarTimeline: React.FC<AgendaCalendarTimelineProps> = ({
  items,
  onTapCreate,
  onToggleComplete,
  onDeleteItem,
  canCreate = true,
  initialDateKey,
  maxHeightClass = 'max-h-[560px]',
  extraMenuActions,
  emptyDayPrimaryText = 'Nothing planned',
  emptyDaySecondaryText = 'Tap to create',
}) => {
  const todayDate = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(todayDate), [todayDate]);

  const [viewMonthDate, setViewMonthDate] = useState<Date>(() => {
    if (initialDateKey && /^\d{4}-\d{2}-\d{2}$/.test(initialDateKey)) {
      const [y, m] = initialDateKey.split('-').map(Number);
      if (y && m) return new Date(y, m - 1, 1);
    }
    return new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
  });

  const [showOnlyPlanned, setShowOnlyPlanned] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const todayRowRef = useRef<HTMLDivElement>(null);

  const year = viewMonthDate.getFullYear();
  const month = viewMonthDate.getMonth();

  // Close overflow menu on outside click
  useEffect(() => {
    if (!isMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isMenuOpen]);

  // Build every day in the active month
  const daysInViewMonth = useMemo(() => {
    const count = new Date(year, month + 1, 0).getDate();
    const list: Array<{
      dateKey: string;
      dayNum: number;
      weekday: string;
      isToday: boolean;
    }> = [];
    for (let day = 1; day <= count; day++) {
      const d = new Date(year, month, day);
      const dateKey = toDateKey(d);
      list.push({
        dateKey,
        dayNum: day,
        weekday: SHORT_WEEKDAYS[d.getDay()],
        isToday: dateKey === todayKey,
      });
    }
    return list;
  }, [year, month, todayKey]);

  const itemsByDate = useMemo(() => {
    const map: Record<string, AgendaTimelineItem[]> = {};
    items.forEach((item) => {
      if (!item.date) return;
      if (!map[item.date]) map[item.date] = [];
      map[item.date].push(item);
    });
    Object.keys(map).forEach((k) => {
      map[k].sort((a, b) => (a.timeLabel || '').localeCompare(b.timeLabel || ''));
    });
    return map;
  }, [items]);

  const visibleDays = useMemo(() => {
    if (!showOnlyPlanned) return daysInViewMonth;
    return daysInViewMonth.filter(
      (d) => (itemsByDate[d.dateKey]?.length || 0) > 0 || d.isToday
    );
  }, [daysInViewMonth, itemsByDate, showOnlyPlanned]);

  const scrollToTodayRow = (behavior: ScrollBehavior = 'smooth') => {
    const container = scrollContainerRef.current;
    const target = todayRowRef.current;
    if (!container || !target) return;
    const targetTop = target.offsetTop - Math.max(0, container.clientHeight * 0.25);
    container.scrollTo({ top: Math.max(0, targetTop), behavior });
  };

  // Center around today's date on initial mount when viewing current month
  useEffect(() => {
    if (
      year === todayDate.getFullYear() &&
      month === todayDate.getMonth()
    ) {
      const timer = window.setTimeout(() => scrollToTodayRow('auto'), 40);
      return () => window.clearTimeout(timer);
    }
  }, [year, month, todayDate]);

  const handleJumpToday = () => {
    setIsRefreshing(true);
    const sameMonth =
      year === todayDate.getFullYear() && month === todayDate.getMonth();
    if (!sameMonth) {
      setViewMonthDate(new Date(todayDate.getFullYear(), todayDate.getMonth(), 1));
    }
    window.setTimeout(() => {
      scrollToTodayRow('smooth');
      setIsRefreshing(false);
    }, 180);
  };

  const handlePrevMonth = () => {
    setViewMonthDate(new Date(year, month - 1, 1));
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleNextMonth = () => {
    setViewMonthDate(new Date(year, month + 1, 1));
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  };

  const defaultCreateDateKey =
    year === todayDate.getFullYear() && month === todayDate.getMonth()
      ? todayKey
      : daysInViewMonth[0]?.dateKey || todayKey;

  const isDifferentYear = year !== todayDate.getFullYear();

  return (
    <div className="relative flex flex-col glass-surface rounded-3xl overflow-hidden">
      {/* Top Bar: Clean Month Title + Month Switcher + Refresh/Today + Overflow Menu */}
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-900/[0.06] dark:border-white/10 bg-white/35 dark:bg-white/[0.04] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-xl sm:text-[22px] font-medium tracking-tight text-slate-900 dark:text-slate-100 truncate">
            {MONTH_NAMES[month]}
            {isDifferentYear && (
              <span className="ml-1.5 text-base font-mono tabular-nums font-normal text-slate-400 dark:text-slate-500">
                {year}
              </span>
            )}
          </h2>
          <div className="flex items-center gap-0.5 ml-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              title="Previous month"
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              title="Next month"
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleJumpToday}
            title="Jump to Today"
            aria-label="Jump to Today"
            className="w-10 h-10 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`w-[18px] h-[18px] transition-transform duration-300 ${
                isRefreshing ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              title="Calendar options"
              aria-label="Calendar options"
              className="w-10 h-10 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <MoreVertical className="w-[18px] h-[18px]" />
            </button>

            {isMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-2xl glass-chrome py-1.5 z-30">
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    handleJumpToday();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                >
                  <CalendarIcon className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  <span>Jump to Today</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowOnlyPlanned((prev) => !prev);
                    setIsMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer"
                >
                  {showOnlyPlanned ? 'Show all days' : 'Hide empty days'}
                </button>
                {extraMenuActions?.map((act) => (
                  <button
                    key={act.label}
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      act.onClick();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/10 border-t border-slate-200/60 dark:border-white/10 cursor-pointer"
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Vertical Day-by-Day Agenda Timeline */}
      <div
        ref={scrollContainerRef}
        className={`relative overflow-y-auto bg-transparent pb-20 ${maxHeightClass}`}
      >
        <div className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.08]">
          {visibleDays.map((day) => {
            const dayItems = itemsByDate[day.dateKey] || [];
            const hasItems = dayItems.length > 0;

            return (
              <div
                key={day.dateKey}
                ref={day.isToday ? todayRowRef : undefined}
                className="flex items-start gap-3 px-4 sm:px-5 py-3 transition-colors hover:bg-white/40 dark:hover:bg-white/[0.04]"
              >
                {/* Left Date Column (Weekday + Tabular Day Number, Signature Purple Circle for Today) */}
                <div className="w-13 shrink-0 flex flex-col items-center justify-center pt-0.5 select-none">
                  {day.isToday ? (
                    <div className="w-12 h-12 rounded-full bg-[#8e44ad] text-white flex flex-col items-center justify-center shadow-xs">
                      <span className="text-[11px] font-medium leading-tight opacity-95">
                        {day.weekday}
                      </span>
                      <span className="text-[16px] font-bold font-mono tabular-nums leading-tight">
                        {day.dayNum}
                      </span>
                    </div>
                  ) : (
                    <div className="w-12 py-1 flex flex-col items-center justify-center">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 leading-tight">
                        {day.weekday}
                      </span>
                      <span className="text-[16px] font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 leading-tight mt-0.5">
                        {day.dayNum}
                      </span>
                    </div>
                  )}
                </div>

                {/* Right Day Agenda Content */}
                <div className="flex-1 min-w-0">
                  {!hasItems ? (
                    canCreate ? (
                      <button
                        type="button"
                        onClick={() => onTapCreate(day.dateKey)}
                        className="w-full min-h-[48px] text-left flex flex-col justify-center rounded-xl px-2 -mx-2 py-1 hover:bg-white/50 dark:hover:bg-white/[0.06] transition-colors cursor-pointer group"
                      >
                        <span className="text-[15px] font-normal text-slate-700 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white leading-snug">
                          {emptyDayPrimaryText}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {emptyDaySecondaryText}
                        </span>
                      </button>
                    ) : (
                      <div className="w-full min-h-[48px] flex flex-col justify-center px-2 -mx-2 py-1">
                        <span className="text-[15px] font-normal text-slate-400 dark:text-slate-500 leading-snug">
                          {emptyDayPrimaryText}
                        </span>
                      </div>
                    )
                  ) : (
                    <div className="space-y-2 py-0.5">
                      {dayItems.map((item) => (
                        <div
                          key={item.id}
                          className={`group flex items-start justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 transition-all ${
                            item.completed
                              ? 'bg-white/35 dark:bg-white/[0.04] border border-white/50 dark:border-white/10 opacity-70'
                              : 'glass-inset hover:bg-white/75 dark:hover:bg-slate-800/80'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            {item.canToggleComplete && onToggleComplete && (
                              <button
                                type="button"
                                onClick={() => onToggleComplete(item.id)}
                                aria-label={
                                  item.completed
                                    ? 'Mark incomplete'
                                    : 'Mark complete'
                                }
                                className="mt-0.5 text-slate-400 hover:text-[#8e44ad] dark:hover:text-purple-400 transition-colors cursor-pointer shrink-0"
                              >
                                {item.completed ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <Circle className="w-4 h-4" />
                                )}
                              </button>
                            )}

                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-sm font-medium leading-snug ${
                                  item.completed
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {item.title}
                              </div>
                              {(item.timeLabel || item.meta) && (
                                <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                                  {item.timeLabel && (
                                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300 font-medium">
                                      {item.timeLabel}
                                    </span>
                                  )}
                                  {item.timeLabel && item.meta && (
                                    <span aria-hidden="true">·</span>
                                  )}
                                  {item.meta && (
                                    <span className="truncate">{item.meta}</span>
                                  )}
                                </div>
                              )}
                              {item.notes && (
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                                  {item.notes}
                                </p>
                              )}
                            </div>
                          </div>

                          {item.canDelete && onDeleteItem && (
                            <button
                              type="button"
                              onClick={() => onDeleteItem(item.id)}
                              title="Remove item"
                              aria-label="Remove item"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 opacity-80 group-hover:opacity-100 transition-colors cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}

                      {canCreate && (
                        <button
                          type="button"
                          onClick={() => onTapCreate(day.dateKey)}
                          className="text-xs text-slate-400 hover:text-[#8e44ad] dark:hover:text-purple-400 font-medium pl-1 pt-0.5 transition-colors cursor-pointer"
                        >
                          + {emptyDaySecondaryText}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Signature Floating Purple Rounded-Square '+' Action Button */}
      {canCreate && (
        <button
          type="button"
          onClick={() => onTapCreate(defaultCreateDateKey)}
          title="Create event"
          aria-label="Create event"
          className="absolute bottom-4 right-4 z-20 w-13 h-13 rounded-2xl bg-[#8e44ad] hover:bg-[#7b3799] active:scale-95 text-white shadow-[0_8px_24px_rgba(142,68,173,0.35)] flex items-center justify-center transition-all cursor-pointer"
        >
          <Plus className="w-6 h-6 stroke-[2.2]" />
        </button>
      )}
    </div>
  );
};
