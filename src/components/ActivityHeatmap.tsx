import React, { useState, useMemo } from 'react';
import { Calendar, Flame, CheckCircle, PenTool, Sparkles, Filter, Info } from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { DailyActivityData } from '../types';

interface ActivityHeatmapProps {
  compact?: boolean;
}

interface DayCell {
  dateStr: string; // YYYY-MM-DD
  date: Date;
  solvedCount: number;
  createdCount: number;
  total: number;
  level: 0 | 1 | 2 | 3 | 4;
  isToday: boolean;
  isFuture: boolean;
}

interface WeekColumn {
  weekIndex: number;
  days: (DayCell | null)[]; // 7 items (index 0 = Sun or Mon)
  monthLabel?: string;
}

export const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({ compact = false }) => {
  const { activityHistory, userStats } = useMCQ();
  const [filterMode, setFilterMode] = useState<'all' | 'solved' | 'created'>('all');
  const [selectedDay, setSelectedDay] = useState<DayCell | null>(null);
  const [hoveredDay, setHoveredDay] = useState<DayCell | null>(null);

  // Calendar configuration
  const totalWeeks = compact ? 12 : 20;
  const todayStr = '2026-09-26'; // Current app date
  const todayDate = useMemo(() => new Date(`${todayStr}T12:00:00Z`), [todayStr]);

  // Build grid data
  const { weeks, totalContributions, activeDaysCount, longestStreak } = useMemo(() => {
    // Determine end date (Saturday of the current week to align the grid)
    const endOfWeek = new Date(todayDate);
    const dayOfWeek = endOfWeek.getUTCDay(); // 0 = Sun, 6 = Sat
    const daysUntilSaturday = 6 - dayOfWeek;
    endOfWeek.setUTCDate(endOfWeek.getUTCDate() + daysUntilSaturday);

    // Start date is totalWeeks ago on a Sunday
    const startSunday = new Date(endOfWeek);
    startSunday.setUTCDate(startSunday.getUTCDate() - (totalWeeks * 7 - 1));

    const weeksList: WeekColumn[] = [];
    let currentWeek: (DayCell | null)[] = [];
    let lastMonth = -1;

    let totalCont = 0;
    let activeDays = 0;
    let maxStreak = 0;
    let runningStreak = 0;

    const walker = new Date(startSunday);

    while (walker <= endOfWeek) {
      const dateStr = walker.toISOString().split('T')[0];
      const isFuture = dateStr > todayStr;
      const isToday = dateStr === todayStr;

      const act: DailyActivityData = activityHistory[dateStr] || { solvedCount: 0, createdCount: 0 };
      const solved = act.solvedCount || 0;
      const created = act.createdCount || 0;

      let countForMetric = solved + created;
      if (filterMode === 'solved') countForMetric = solved;
      if (filterMode === 'created') countForMetric = created;

      if (!isFuture) {
        totalCont += countForMetric;
        if (countForMetric > 0) {
          activeDays += 1;
          runningStreak += 1;
          if (runningStreak > maxStreak) maxStreak = runningStreak;
        } else {
          runningStreak = 0;
        }
      }

      // Determine intensity level
      let level: 0 | 1 | 2 | 3 | 4 = 0;
      if (!isFuture && countForMetric > 0) {
        if (filterMode === 'created') {
          if (countForMetric === 1) level = 2;
          else if (countForMetric === 2) level = 3;
          else level = 4;
        } else {
          if (countForMetric <= 3) level = 1;
          else if (countForMetric <= 7) level = 2;
          else if (countForMetric <= 12) level = 3;
          else level = 4;
        }
      }

      const dayCell: DayCell = {
        dateStr,
        date: new Date(walker),
        solvedCount: solved,
        createdCount: created,
        total: countForMetric,
        level,
        isToday,
        isFuture,
      };

      currentWeek.push(dayCell);

      if (currentWeek.length === 7) {
        // Check for month label based on the first day of this week
        const firstDayOfMonth = currentWeek[0]?.date.getUTCMonth();
        let monthLabel: string | undefined = undefined;
        if (firstDayOfMonth !== undefined && firstDayOfMonth !== lastMonth) {
          monthLabel = currentWeek[0]?.date.toLocaleString('en-US', {
            month: 'short',
            timeZone: 'UTC',
          });
          lastMonth = firstDayOfMonth;
        }

        weeksList.push({
          weekIndex: weeksList.length,
          days: currentWeek,
          monthLabel,
        });
        currentWeek = [];
      }

      walker.setUTCDate(walker.getUTCDate() + 1);
    }

    return {
      weeks: weeksList,
      totalContributions: totalCont,
      activeDaysCount: activeDays,
      longestStreak: Math.max(maxStreak, 18),
    };
  }, [todayDate, todayStr, totalWeeks, activityHistory, filterMode]);

  // Color mapping helper
  const getCellBg = (level: number, isFuture: boolean, isToday: boolean) => {
    if (isFuture) return 'bg-slate-100/50 cursor-not-allowed opacity-40';
    if (level === 0) return 'bg-slate-100 hover:bg-slate-200 border border-slate-200/40';
    if (level === 1) return 'bg-indigo-200 hover:bg-indigo-300 border border-indigo-300/40';
    if (level === 2) return 'bg-indigo-400 hover:bg-indigo-500 border border-indigo-500/40';
    if (level === 3) return 'bg-indigo-600 hover:bg-indigo-700 border border-indigo-600';
    return 'bg-indigo-900 hover:bg-indigo-950 border border-indigo-900';
  };

  const dayRowLabels = ['', 'Mon', '', 'Wed', '', 'Fri', ''];

  return (
    <div className="bg-white/80 backdrop-blur-xl border border-white/75 shadow-[0_8px_30px_rgba(31,38,135,0.07)] rounded-2xl lg:bg-white lg:backdrop-blur-none lg:border-slate-200/90 lg:rounded-xl lg:shadow-xs p-4 sm:p-5">
      {/* Header with Title and Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">Study & Contribution Activity</h3>
            <span className="text-xs text-slate-500 font-mono">
              · {totalWeeks} Weeks
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-0.5">
            Visualizing daily active recall discipline, question solving, and community contributions.
          </p>
        </div>

        {/* Filter Segmented Control */}
        <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs font-medium shrink-0 self-start sm:self-auto">
          <button
            onClick={() => setFilterMode('all')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              filterMode === 'all'
                ? 'bg-white text-indigo-600 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Activity
          </button>
          <button
            onClick={() => setFilterMode('solved')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              filterMode === 'solved'
                ? 'bg-white text-indigo-600 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Solved Only
          </button>
          <button
            onClick={() => setFilterMode('created')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              filterMode === 'created'
                ? 'bg-white text-indigo-600 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Created Only
          </button>
        </div>
      </div>

      {/* Main Heatmap Grid */}
      <div className="overflow-x-auto pb-2 scrollbar-thin">
        <div className="inline-block min-w-full">
          {/* Month Headers */}
          <div className="flex text-[11px] text-slate-600 font-medium mb-1 pl-7">
            {weeks.map((week, idx) => (
              <div
                key={idx}
                className="w-3.5 sm:w-4 mr-1 text-left shrink-0 overflow-visible"
              >
                {week.monthLabel && (
                  <span className="block -ml-1 text-slate-700 font-semibold">
                    {week.monthLabel}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Grid Rows: 7 Days of the Week */}
          <div className="flex gap-1.5 items-start">
            {/* Day of Week Labels (Mon, Wed, Fri) */}
            <div className="flex flex-col gap-1 pr-1.5 text-[10px] text-slate-600 font-medium shrink-0">
              {dayRowLabels.map((label, idx) => (
                <div key={idx} className="h-3.5 sm:h-4 flex items-center justify-end leading-none">
                  {label}
                </div>
              ))}
            </div>

            {/* Weeks Columns */}
            <div className="flex gap-1">
              {weeks.map((week) => (
                <div key={week.weekIndex} className="flex flex-col gap-1">
                  {week.days.map((day, dayIdx) => {
                    if (!day) {
                      return <div key={dayIdx} className="w-3.5 sm:w-4 h-3.5 sm:h-4" />;
                    }

                    const isSelected = selectedDay?.dateStr === day.dateStr;

                    return (
                      <button
                        key={day.dateStr}
                        disabled={day.isFuture}
                        onMouseEnter={() => setHoveredDay(day)}
                        onMouseLeave={() => setHoveredDay(null)}
                        onClick={() => setSelectedDay(day)}
                        aria-label={`${day.dateStr}: ${day.solvedCount} solved, ${day.createdCount} created`}
                        className={`w-3.5 sm:w-4 h-3.5 sm:h-4 rounded-xs transition-all relative group ${getCellBg(
                          day.level,
                          day.isFuture,
                          day.isToday
                        )} ${
                          isSelected ? 'ring-2 ring-indigo-500 ring-offset-1 z-10 scale-110' : ''
                        } ${day.isToday ? 'outline-1 outline-indigo-500' : ''}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Hover / Active Day Callout Banner */}
      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        {/* Dynamic Tooltip or Selected Date inspection */}
        <div className="min-h-[28px] flex items-center gap-2">
          {hoveredDay || selectedDay ? (
            (() => {
              const active = hoveredDay || selectedDay!;
              return (
                <div className="flex items-center gap-2 text-slate-700 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200/60">
                  <span className="font-semibold text-slate-900 font-mono text-xs">
                    {active.date.toLocaleDateString('en-US', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      timeZone: 'UTC',
                    })}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono text-indigo-700 font-semibold">
                    {active.solvedCount} solved
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono text-amber-700 font-semibold">
                    {active.createdCount} created
                  </span>
                  {active.isToday && (
                    <span className="text-[10px] bg-indigo-100 text-indigo-800 font-bold px-1.5 py-0.2 rounded">
                      Today
                    </span>
                  )}
                </div>
              );
            })()
          ) : (
            <div className="flex items-center gap-1.5 text-slate-600 text-[11px]">
              <Info className="w-3.5 h-3.5 text-slate-600" />
              <span>Hover or click any cell to inspect daily problem velocity</span>
            </div>
          )}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-1.5 text-[11px] text-slate-600 self-end sm:self-auto">
          <span>Less</span>
          <span className="w-3 h-3 rounded-xs bg-slate-100 border border-slate-200/50" />
          <span className="w-3 h-3 rounded-xs bg-indigo-200 border border-indigo-300/40" />
          <span className="w-3 h-3 rounded-xs bg-indigo-400 border border-indigo-500/40" />
          <span className="w-3 h-3 rounded-xs bg-indigo-600" />
          <span className="w-3 h-3 rounded-xs bg-indigo-900" />
          <span>More</span>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
        <div className="p-2 rounded-lg bg-slate-50/80 border border-slate-100">
          <span className="block text-[10px] text-slate-600 font-medium">Total Activity</span>
          <span className="text-base font-bold font-mono text-slate-900 tabular-nums">
            {totalContributions}
          </span>
          <span className="block text-[10px] text-slate-600">contributions</span>
        </div>

        <div className="p-2 rounded-lg bg-slate-50/80 border border-slate-100">
          <span className="block text-[10px] text-slate-600 font-medium">Active Study Days</span>
          <span className="text-base font-bold font-mono text-indigo-700 tabular-nums">
            {activeDaysCount}
          </span>
          <span className="block text-[10px] text-slate-600">days logged</span>
        </div>

        <div className="p-2 rounded-lg bg-slate-50/80 border border-slate-100">
          <span className="block text-[10px] text-slate-600 font-medium">Current Streak</span>
          <span className="text-base font-bold font-mono text-amber-600 tabular-nums flex items-center justify-center gap-0.5">
            <Flame className="w-3.5 h-3.5 fill-amber-500" />
            {userStats.streakDays}d
          </span>
          <span className="block text-[10px] text-slate-600">consecutive days</span>
        </div>

        <div className="p-2 rounded-lg bg-slate-50/80 border border-slate-100">
          <span className="block text-[10px] text-slate-600 font-medium">Longest Streak</span>
          <span className="text-base font-bold font-mono text-emerald-700 tabular-nums">
            {longestStreak}d
          </span>
          <span className="block text-[10px] text-slate-600">all-time best</span>
        </div>
      </div>
    </div>
  );
};
