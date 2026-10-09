import React, { useState } from 'react';
import { 
  Terminal, 
  Landmark, 
  Stethoscope, 
  Compass, 
  TrendingUp, 
  Globe2, 
  CheckCircle2, 
  Bookmark, 
  PenTool, 
  Target,
  Sparkles,
  Zap,
  Building2,
  FileText,
  Users,
  BarChart3,
  BookOpen,
  GraduationCap,
  ShieldCheck,
  Lock,
  Plus,
  X,
  Trash2,
  FolderPlus,
  Settings
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { ExamStream, DifficultyLevel } from '../types';

interface StreamOption {
  id: ExamStream | 'all';
  label: string;
  sub: string;
  icon: React.ElementType;
}

const STREAM_OPTIONS: StreamOption[] = [
  { id: 'all', label: 'All Streams', sub: 'Comprehensive Aspirant Feed', icon: Globe2 },
  { id: 'tech', label: 'Tech & CS', sub: 'GATE, DSA & Systems', icon: Terminal },
  { id: 'govt', label: 'Civil Services & Govt', sub: 'UPSC CSE, PSC & SSC', icon: Landmark },
  { id: 'medical', label: 'Medical & Health', sub: 'NEET PG, INI-CET & USMLE', icon: Stethoscope },
  { id: 'engineering', label: 'Engineering Sciences', sub: 'JEE Adv & Mechanics', icon: Compass },
  { id: 'business', label: 'Business & Quant', sub: 'CAT, GMAT & Finance', icon: TrendingUp },
];

const DIFFICULTY_OPTIONS: { id: 'all' | DifficultyLevel; label: string }[] = [
  { id: 'all', label: 'All Difficulties' },
  { id: 'Foundation', label: 'Foundation' },
  { id: 'Intermediate', label: 'Intermediate' },
  { id: 'Rank-Decider', label: 'Rank-Decider' },
];

import confetti from 'canvas-confetti';
import { getCategoryIcon, getCategoryColorClasses } from './SaveToCollectionModal';

export const LeftSidebar: React.FC = () => {
  const {
    currentStream,
    setCurrentStream,
    currentDifficulty,
    setCurrentDifficulty,
    currentView,
    setCurrentView,
    bookmarks,
    mcqs,
    userVotes,
    currentUser,
    appMode,
    setAppMode,
    academyProfile,
    mockTests,
    batches,
    collections,
    activeCollectionId,
    setActiveCollectionId,
    createCollection,
    deleteCollection,
    setIsSettingsModalOpen,
  } = useMCQ();

  const [showInlineCreate, setShowInlineCreate] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('emerald');

  // Counts for filters
  const bookmarkedCount = bookmarks.length;
  const myCreatedCount = mcqs.filter((m) => (m.author?.id && currentUser?.id && m.author.id === currentUser.id) || m.userCreated).length;
  const attemptedCount = Object.keys(userVotes).length;
  const dailyTarget = 10;
  const progressPercent = Math.min(100, Math.round((attemptedCount / dailyTarget) * 100));

  // IF ACADEMY OPERATOR MODE IS ACTIVE:
  if (appMode === 'academy') {
    return (
      <aside className="hidden lg:block lg:w-48 xl:w-56 2xl:w-64 shrink-0 space-y-4 xl:space-y-5">
        {/* Academy Identification Card */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg ${academyProfile.logoColor} text-white font-bold flex items-center justify-center text-sm shadow-xs`}>
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-xs font-bold text-slate-900 truncate">
                {academyProfile.name}
              </h3>
              <p className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                Verified Institute
              </p>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-mono">
            <span className="text-slate-400 text-[10px]">Institute Code</span>
            <span className="font-semibold text-slate-700">{academyProfile.code}</span>
          </div>
        </div>

        {/* Academy Management Navigation */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-3 shadow-xs">
          <div className="px-2 pt-1 pb-2">
            <span className="text-[11px] font-semibold text-slate-400 tracking-wider">
              OPERATOR SUITE
            </span>
          </div>
          <div className="space-y-1">
            <button
              onClick={() => setCurrentView('academy-insights')}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                currentView === 'academy-insights'
                  ? 'bg-emerald-50 text-emerald-800 font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                <span>Academy Insights</span>
              </div>
              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded">
                Trends
              </span>
            </button>

            <button
              onClick={() => setCurrentView('academy-tests')}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                currentView === 'academy-tests'
                  ? 'bg-emerald-50 text-emerald-800 font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600" />
                <span>Mock Tests & DPPs</span>
              </div>
              <span className="text-[11px] font-mono font-semibold text-emerald-700">
                {mockTests.length}
              </span>
            </button>

            <button
              onClick={() => setCurrentView('academy-students')}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                currentView === 'academy-students'
                  ? 'bg-emerald-50 text-emerald-800 font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-600" />
                <span>Cohort Diagnostics</span>
              </div>
              <span className="text-[10px] text-emerald-700 font-semibold">
                Live
              </span>
            </button>

            <button
              onClick={() => setCurrentView('academy-batches')}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                currentView === 'academy-batches'
                  ? 'bg-emerald-50 text-emerald-800 font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600" />
                <span>Batches Roster</span>
              </div>
              <span className="text-[11px] font-mono font-semibold text-slate-600">
                {batches.length}
              </span>
            </button>

            <button
              onClick={() => setCurrentView('feed')}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                currentView === 'feed'
                  ? 'bg-emerald-50 text-emerald-800 font-semibold'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-slate-500" />
                <span>Public Feed Preview</span>
              </div>
              <span className="text-[10px] text-slate-400">
                Student
              </span>
            </button>
          </div>
        </div>

        {/* Switch Back to Aspirant Mode Card */}
        <div className="bg-gradient-to-br from-indigo-50/70 to-blue-50/40 rounded-xl border border-indigo-100 p-4">
          <div className="flex items-center gap-2 text-indigo-900 font-bold text-xs mb-1">
            <GraduationCap className="w-4 h-4 text-indigo-600" />
            <span>Switch to Candidate View</span>
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed mb-3">
            Want to solve questions, test answer explanations, and experience practice mode as an aspirant?
          </p>
          <button
            onClick={() => {
              setAppMode('aspirant');
              setCurrentView('feed');
            }}
            className="w-full py-1.5 px-3 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700 transition-colors shadow-xs"
          >
            Switch to Aspirant Mode
          </button>
        </div>
      </aside>
    );
  }

  // DEFAULT ASPIRANT MODE SIDEBAR:
  return (
    <aside className="hidden lg:block lg:w-48 xl:w-56 2xl:w-64 shrink-0 space-y-4 xl:space-y-5">
      {/* Daily Aspirant Goal */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Target className="w-4 h-4 text-emerald-700" />
            <span>Daily MCQ Drill</span>
          </div>
          <span className="text-xs font-mono font-medium text-slate-500 tabular-nums">
            {attemptedCount} / {dailyTarget}
          </span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden mb-2">
          <div
            className="bg-emerald-600 h-2 rounded-full transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <p className="text-[11px] text-slate-500 leading-tight">
          {attemptedCount >= dailyTarget
            ? '🔥 Daily goal unlocked! Deliberate recall consolidated.'
            : `${dailyTarget - attemptedCount} more questions to hit your target today.`}
        </p>
      </div>

      {/* Primary Streams Navigation */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-3 shadow-xs">
        <div className="px-2 pt-1 pb-2">
          <span className="text-[11px] font-semibold text-slate-400 tracking-wider">
            EXAM TRACKS
          </span>
        </div>
        <div className="space-y-0.5">
          {STREAM_OPTIONS.map((st) => {
            const Icon = st.icon;
            const isSelected = currentStream === st.id && currentView === 'feed';
            return (
              <button
                key={st.id}
                onClick={() => {
                  setCurrentStream(st.id);
                  setCurrentView('feed');
                }}
                className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-colors ${
                  isSelected
                    ? 'bg-emerald-50 text-emerald-950 font-bold border border-emerald-200/70 shadow-2xs'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                    isSelected ? 'bg-[#143D2B] text-[#86EFAC]' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium">{st.label}</div>
                  <div className="text-[10px] text-slate-400 truncate">{st.sub}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Difficulty Filter */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-3 shadow-xs">
        <div className="px-2 pt-1 pb-2">
          <span className="text-[11px] font-semibold text-slate-400 tracking-wider">
            CALIBRATION
          </span>
        </div>
        <div className="space-y-1">
          {DIFFICULTY_OPTIONS.map((d) => {
            const isSelected = currentDifficulty === d.id;
            return (
              <button
                key={d.id}
                onClick={() => setCurrentDifficulty(d.id)}
                className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center justify-between ${
                  isSelected
                    ? 'bg-slate-900 text-white font-semibold shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>{d.label}</span>
                {d.id === 'Rank-Decider' && (
                  <Zap className={`w-3 h-3 ${isSelected ? 'text-amber-300' : 'text-amber-500'}`} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* COLLECTIONS (Dynamic Categories with Create Option) */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-3 shadow-xs">
        <div className="px-2 pt-1 pb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-400 tracking-wider">
            COLLECTIONS
          </span>
          <button
            type="button"
            onClick={() => setShowInlineCreate(!showInlineCreate)}
            className="text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 hover:underline"
            title="Create new category under collections"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        {/* Inline Category Creation Box */}
        {showInlineCreate && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCategoryName.trim()) return;
              const newId = createCollection(newCategoryName.trim(), newCategoryColor, 'folder');
              if (newId) {
                try {
                  confetti({
                    particleCount: 35,
                    spread: 50,
                    origin: { x: 0.15, y: 0.5 },
                    colors: ['#10B981', '#34D399', '#F59E0B'],
                  });
                } catch {
                  // no-op
                }
                setNewCategoryName('');
                setShowInlineCreate(false);
                setActiveCollectionId(newId);
                setCurrentView('collection');
              }
            }}
            className="mb-2 p-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 space-y-2 animate-in fade-in"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-900">New Category</span>
              <button
                type="button"
                onClick={() => setShowInlineCreate(false)}
                className="text-slate-400 hover:text-slate-600 p-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="e.g. Formula Traps"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              className="w-full px-2 py-1 text-xs bg-white rounded border border-emerald-300 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              autoFocus
            />
            {/* 4 simple color dots */}
            <div className="flex items-center justify-between pt-0.5">
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'emerald', bg: 'bg-emerald-500' },
                  { id: 'rose', bg: 'bg-rose-500' },
                  { id: 'amber', bg: 'bg-amber-500' },
                  { id: 'indigo', bg: 'bg-indigo-500' },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setNewCategoryColor(c.id)}
                    className={`w-4 h-4 rounded-full ${c.bg} ${
                      newCategoryColor === c.id ? 'ring-2 ring-offset-1 ring-slate-700' : 'opacity-60'
                    }`}
                  />
                ))}
              </div>
              <button
                type="submit"
                disabled={!newCategoryName.trim()}
                className="px-2.5 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold disabled:opacity-50"
              >
                Create
              </button>
            </div>
          </form>
        )}

        <div className="space-y-0.5">
          {collections.map((col) => {
            const Icon = getCategoryIcon(col.iconName);
            const colorCls = getCategoryColorClasses(col.color);
            const isSelected = 
              (currentView === 'collection' && activeCollectionId === col.id) ||
              (currentView === 'bookmarks' && col.id === 'saved-general');

            return (
              <div key={col.id} className="group relative flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    setActiveCollectionId(col.id);
                    setCurrentView('collection');
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isSelected
                      ? `${colorCls.lightBg} ${colorCls.text} font-semibold ring-1 ${colorCls.ring}`
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 pr-1">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? colorCls.text : 'text-slate-500'}`} />
                    <span className="truncate">{col.name}</span>
                  </div>
                  <span className={`text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded-md ${
                    isSelected ? colorCls.badge : 'text-slate-400 bg-slate-100'
                  }`}>
                    {col.mcqIds.length}
                  </span>
                </button>

                {!col.isSystem && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteCollection(col.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 transition-opacity absolute right-1.5"
                    title={`Delete ${col.name}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          <div className="pt-1.5 mt-1.5 border-t border-slate-100">
            <button
              onClick={() => setCurrentView('my-created')}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                currentView === 'my-created'
                  ? 'bg-emerald-50 text-emerald-900 font-bold border border-emerald-200/60'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <PenTool className="w-3.5 h-3.5 text-slate-500" />
                <span>Created by Me</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {myCreatedCount}
              </span>
            </button>

            <button
              onClick={() => setCurrentView('profile')}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                currentView === 'profile'
                  ? 'bg-emerald-50 text-emerald-900 font-bold border border-emerald-200/60'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Study Graph & Profile</span>
              </div>
              <span className="text-[10px] font-mono text-emerald-700 font-semibold">
                View
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Page View Layout & Theme Settings */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-2.5 shadow-xs">
        <button
          type="button"
          onClick={() => setIsSettingsModalOpen(true)}
          className="w-full py-2 px-2.5 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 flex items-center justify-between text-xs font-semibold text-slate-700 transition-all group"
          title="Switch view layout (Telegram Web or Modern Desk)"
        >
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-slate-500 group-hover:text-emerald-700 transition-colors" />
            <span>Page View Settings</span>
          </div>
          <span className="text-[10px] font-mono text-emerald-800 bg-emerald-100 px-1.5 py-0.2 rounded font-bold">
            Change
          </span>
        </button>
      </div>

      {/* Academy Operator Locked Card in Sidebar */}
      <div className="bg-slate-50 rounded-xl border border-slate-200/90 p-3.5">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-1.5 text-slate-800 font-bold text-xs">
            <Building2 className="w-4 h-4 text-slate-500" />
            <span>Coaching Academy Portal</span>
          </div>
          <span className="flex items-center gap-1 px-1.5 py-0.5 bg-amber-50 text-amber-700 text-[10px] font-mono rounded-md font-semibold border border-amber-200/60">
            <Lock className="w-2.5 h-2.5 text-amber-600" />
            <span>In Dev</span>
          </span>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed mb-2.5">
          Academy operator console for batch test series, cohort metrics, and analytics is currently locked in development.
        </p>
        <button
          disabled
          className="w-full py-1.5 px-2 bg-slate-200 text-slate-500 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed opacity-80"
        >
          <Lock className="w-3.5 h-3.5 text-slate-400" />
          <span>Console Locked (In Dev)</span>
        </button>
      </div>
    </aside>
  );
};
