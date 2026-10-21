import React, { useMemo } from 'react';
import { 
  CheckCircle2, 
  AlertTriangle, 
  HelpCircle, 
  Filter, 
  X, 
  RotateCcw,
  Target,
  BookOpen,
  Layers
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { ExamStream, SolvedStatusFilter } from '../types';

interface FilterBarProps {
  variant?: 'desk' | 'telegram';
  className?: string;
  onClearCustom?: () => void;
}

// Domain Color Theme Map
export const STREAM_COLORS: Record<ExamStream | 'all', {
  bg: string;
  activeBg: string;
  text: string;
  activeText: string;
  border: string;
  dot: string;
  label: string;
}> = {
  all: {
    bg: 'bg-slate-100',
    activeBg: 'bg-slate-900',
    text: 'text-slate-700',
    activeText: 'text-white',
    border: 'border-slate-200',
    dot: 'bg-slate-500',
    label: 'All Tracks',
  },
  tech: {
    bg: 'bg-sky-50',
    activeBg: 'bg-[#0284C7]',
    text: 'text-sky-800',
    activeText: 'text-white',
    border: 'border-sky-200',
    dot: 'bg-[#0284C7]',
    label: 'Tech & CS',
  },
  govt: {
    bg: 'bg-indigo-50',
    activeBg: 'bg-[#4F46E5]',
    text: 'text-indigo-800',
    activeText: 'text-white',
    border: 'border-indigo-200',
    dot: 'bg-[#4F46E5]',
    label: 'Civil Services & Govt',
  },
  medical: {
    bg: 'bg-rose-50',
    activeBg: 'bg-[#E11D48]',
    text: 'text-rose-800',
    activeText: 'text-white',
    border: 'border-rose-200',
    dot: 'bg-[#E11D48]',
    label: 'Medical Sciences',
  },
  engineering: {
    bg: 'bg-violet-50',
    activeBg: 'bg-[#8B5CF6]',
    text: 'text-violet-800',
    activeText: 'text-white',
    border: 'border-violet-200',
    dot: 'bg-[#8B5CF6]',
    label: 'Engineering Sciences',
  },
  business: {
    bg: 'bg-amber-50',
    activeBg: 'bg-[#EA580C]',
    text: 'text-amber-800',
    activeText: 'text-white',
    border: 'border-amber-200',
    dot: 'bg-[#EA580C]',
    label: 'Business & Quant',
  },
};

export const FilterBar: React.FC<FilterBarProps> = ({ 
  variant = 'desk',
  className = '',
  onClearCustom
}) => {
  const {
    mcqs,
    userVotes,
    currentStream,
    setCurrentStream,
    solvedStatusFilter,
    setSolvedStatusFilter,
    activeExamTargetFilter,
    setActiveExamTargetFilter,
    activeSubtopicFilter,
    setActiveSubtopicFilter,
    currentDifficulty,
    setCurrentDifficulty,
    clearAllFilters,
    hasActiveFilters,
  } = useMCQ();

  // Compute question counts for diagnostic solved status
  const solvedCounts = useMemo(() => {
    let unattempted = 0;
    let correct = 0;
    let incorrect = 0;

    mcqs.forEach((m) => {
      // Respect stream filter if active
      if (currentStream !== 'all' && m.stream !== currentStream) return;

      const userChoice = userVotes[m.id];
      if (!userChoice) {
        unattempted += 1;
      } else if (userChoice === m.correctOptionId) {
        correct += 1;
      } else {
        incorrect += 1;
      }
    });

    const total = unattempted + correct + incorrect;
    return { total, unattempted, correct, incorrect };
  }, [mcqs, userVotes, currentStream]);

  // Extract dynamically available Exam Targets scoped to current stream
  const availableExamTargets = useMemo(() => {
    const targetMap = new Map<string, { count: number; stream: ExamStream }>();

    mcqs.forEach((m) => {
      if (currentStream !== 'all' && m.stream !== currentStream) return;
      const target = (m.examTarget || 'General Exam').trim();
      const existing = targetMap.get(target);
      if (existing) {
        existing.count += 1;
      } else {
        targetMap.set(target, { count: 1, stream: m.stream });
      }
    });

    return Array.from(targetMap.entries())
      .map(([target, info]) => ({ target, count: info.count, stream: info.stream }))
      .sort((a, b) => b.count - a.count);
  }, [mcqs, currentStream]);

  // Extract contextual subtopics scoped to current stream & exam target
  const availableSubtopics = useMemo(() => {
    const topicMap = new Map<string, number>();

    mcqs.forEach((m) => {
      if (currentStream !== 'all' && m.stream !== currentStream) return;
      if (activeExamTargetFilter !== 'all' && m.examTarget !== activeExamTargetFilter) return;

      const topic = (m.subTopic || 'Core Subject').trim();
      topicMap.set(topic, (topicMap.get(topic) || 0) + 1);
    });

    return Array.from(topicMap.entries())
      .map(([subTopic, count]) => ({ subTopic, count }))
      .sort((a, b) => b.count - a.count);
  }, [mcqs, currentStream, activeExamTargetFilter]);

  const isTelegram = variant === 'telegram';

  const containerClasses = isTelegram
    ? 'p-2 sm:p-2.5 bg-[#f4f7fa] dark:bg-[#182533] border-b border-slate-200 dark:border-slate-800 space-y-2'
    : 'p-3 sm:p-3.5 bg-slate-50/90 rounded-2xl border border-slate-200/80 space-y-2.5 shadow-2xs';

  const handleClear = () => {
    clearAllFilters();
    if (onClearCustom) onClearCustom();
  };

  return (
    <div className={`${containerClasses} ${className} transition-all`}>
      
      {/* ============================================================== */}
      {/* ROW 1: LIVE STATUS & DIAGNOSTIC SOLVED FILTER                   */}
      {/* ============================================================== */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none touch-pan-x text-xs">
        {/* Live Indicator Badge */}
        <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-50 text-rose-700 border border-rose-200/80 font-bold shrink-0 shadow-2xs">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
          <span className="text-[10px] font-mono tracking-wider">LIVE</span>
        </div>

        {/* All Questions */}
        <button
          type="button"
          onClick={() => setSolvedStatusFilter('all')}
          className={`px-2.5 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 border ${
            solvedStatusFilter === 'all'
              ? 'bg-slate-900 text-white border-slate-900 shadow-2xs dark:bg-sky-600 dark:border-sky-600'
              : 'bg-white dark:bg-[#242f3d] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-[#2b394a]'
          }`}
        >
          <span>All Questions</span>
          <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
            solvedStatusFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
          }`}>
            {solvedCounts.total}
          </span>
        </button>

        {/* Unattempted / New */}
        <button
          type="button"
          onClick={() => setSolvedStatusFilter('unsolved')}
          className={`px-2.5 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 border ${
            solvedStatusFilter === 'unsolved'
              ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-2xs'
              : 'bg-white dark:bg-[#242f3d] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-[#2b394a]'
          }`}
          title="Questions you haven't attempted yet"
        >
          <span className="w-2 h-2 rounded-full bg-[#3B82F6] shrink-0" />
          <HelpCircle className="w-3.5 h-3.5 text-[#3B82F6]" />
          <span>Unattempted</span>
          <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
            solvedStatusFilter === 'unsolved' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
          }`}>
            {solvedCounts.unattempted}
          </span>
        </button>

        {/* Needs Revision / Incorrect */}
        <button
          type="button"
          onClick={() => setSolvedStatusFilter('incorrect')}
          className={`px-2.5 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 border ${
            solvedStatusFilter === 'incorrect'
              ? 'bg-[#E11D48] text-white border-[#E11D48] shadow-2xs'
              : 'bg-white dark:bg-[#242f3d] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-[#2b394a]'
          }`}
          title="Questions you got wrong (Mistakes Notebook)"
        >
          <span className="w-2 h-2 rounded-full bg-[#E11D48] shrink-0" />
          <AlertTriangle className="w-3.5 h-3.5 text-[#E11D48]" />
          <span>Needs Revision</span>
          <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
            solvedStatusFilter === 'incorrect' ? 'bg-white/20 text-white' : 'bg-rose-50 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
          }`}>
            {solvedCounts.incorrect}
          </span>
        </button>

        {/* Mastered / Correct */}
        <button
          type="button"
          onClick={() => setSolvedStatusFilter('correct')}
          className={`px-2.5 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 border ${
            solvedStatusFilter === 'correct'
              ? 'bg-[#059669] text-white border-[#059669] shadow-2xs'
              : 'bg-white dark:bg-[#242f3d] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-[#2b394a]'
          }`}
          title="Questions you answered correctly"
        >
          <span className="w-2 h-2 rounded-full bg-[#059669] shrink-0" />
          <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
          <span>Mastered</span>
          <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
            solvedStatusFilter === 'correct' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
          }`}>
            {solvedCounts.correct}
          </span>
        </button>

        {/* Reset Quick Action */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleClear}
            className="ml-auto px-2 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-lg flex items-center gap-1 shrink-0 transition-colors"
            title="Reset all filters"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* ============================================================== */}
      {/* ROW 2: DIFFICULTY CALIBRATION & TOPICS                         */}
      {/* ============================================================== */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none touch-pan-x text-xs">
        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 shrink-0 mr-1 flex items-center gap-1 font-mono">
          <Layers className="w-3 h-3 text-slate-400" />
          <span>Level:</span>
        </span>

        {/* All Difficulties */}
        <button
          type="button"
          onClick={() => setCurrentDifficulty('all')}
          className={`px-2.5 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all shrink-0 border ${
            currentDifficulty === 'all'
              ? 'bg-[#143D2B] text-white border-[#143D2B] shadow-2xs dark:bg-emerald-700 dark:border-emerald-700'
              : 'bg-white dark:bg-[#242f3d] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-[#2b394a]'
          }`}
        >
          <span>All Levels</span>
        </button>

        <button
          type="button"
          onClick={() => setCurrentDifficulty(currentDifficulty === 'Foundation' ? 'all' : 'Foundation')}
          className={`px-2.5 py-1 rounded-xl text-xs font-medium whitespace-nowrap transition-all shrink-0 border ${
            currentDifficulty === 'Foundation'
              ? 'bg-blue-600 text-white border-blue-600 font-bold shadow-2xs'
              : 'bg-white dark:bg-[#242f3d] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-blue-50'
          }`}
        >
          <span>Foundation</span>
        </button>

        <button
          type="button"
          onClick={() => setCurrentDifficulty(currentDifficulty === 'Intermediate' ? 'all' : 'Intermediate')}
          className={`px-2.5 py-1 rounded-xl text-xs font-medium whitespace-nowrap transition-all shrink-0 border ${
            currentDifficulty === 'Intermediate'
              ? 'bg-emerald-700 text-white border-emerald-700 font-bold shadow-2xs'
              : 'bg-white dark:bg-[#242f3d] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-emerald-50'
          }`}
        >
          <span>Intermediate</span>
        </button>

        <button
          type="button"
          onClick={() => setCurrentDifficulty(currentDifficulty === 'Rank-Decider' ? 'all' : 'Rank-Decider')}
          className={`px-2.5 py-1 rounded-xl text-xs font-medium whitespace-nowrap transition-all shrink-0 border ${
            currentDifficulty === 'Rank-Decider'
              ? 'bg-amber-600 text-white border-amber-600 font-bold shadow-2xs'
              : 'bg-white dark:bg-[#242f3d] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-amber-50'
          }`}
        >
          <span>Rank-Decider</span>
        </button>

        {/* Contextual Topics */}
        {availableSubtopics.slice(0, 6).map(({ subTopic, count }) => {
          const isSelected = activeSubtopicFilter === subTopic;
          return (
            <button
              key={subTopic}
              type="button"
              onClick={() => setActiveSubtopicFilter(isSelected ? 'all' : subTopic)}
              className={`px-2 py-0.5 rounded-lg text-[11px] whitespace-nowrap transition-all flex items-center gap-1 shrink-0 border active:scale-95 ${
                isSelected
                  ? 'bg-indigo-600 text-white border-indigo-600 font-semibold shadow-2xs'
                  : 'bg-white dark:bg-[#242f3d] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-indigo-50/60'
              }`}
            >
              <span>{subTopic}</span>
              <span className={`text-[9px] px-1 rounded-sm font-mono ${
                isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-400'
              }`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Filter Summary Strip */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] border-t border-slate-200/60 dark:border-slate-800/60 text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-400">Active:</span>
          {solvedStatusFilter !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200/80 text-[10px] font-medium">
              Status: {solvedStatusFilter}
              <button type="button" onClick={() => setSolvedStatusFilter('all')} className="hover:text-blue-900">
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}
          {currentDifficulty !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200/80 text-[10px] font-medium">
              Level: {currentDifficulty}
              <button type="button" onClick={() => setCurrentDifficulty('all')} className="hover:text-amber-950">
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}
          {activeSubtopicFilter !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 text-[10px] font-medium">
              Topic: {activeSubtopicFilter}
              <button type="button" onClick={() => setActiveSubtopicFilter('all')} className="hover:text-indigo-950">
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          )}
        </div>
      )}
    </div>
  );
};
