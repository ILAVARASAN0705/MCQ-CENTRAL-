import React, { useState } from 'react';
import { 
  Globe2, 
  CheckCircle2, 
  Bookmark, 
  PenTool, 
  Target,
  Sparkles,
  Zap,
  BarChart3,
  BookOpen,
  Plus,
  X,
  Trash2,
  Settings,
  Radio,
  Flame,
  Trophy,
  Compass,
  Cpu,
  Atom,
  HeartPulse,
  Landmark,
  TrendingUp,
  Brain,
  GalleryHorizontalEnd,
  Network
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useMCQ } from '../context/MCQContext';
import { DifficultyLevel } from '../types';
import { getCategoryIcon, getCategoryColorClasses } from './SaveToCollectionModal';

const DIFFICULTY_OPTIONS: { id: 'all' | DifficultyLevel; label: string }[] = [
  { id: 'all', label: 'All Difficulties' },
  { id: 'Foundation', label: 'Foundation' },
  { id: 'Intermediate', label: 'Intermediate' },
  { id: 'Rank-Decider', label: 'Rank-Decider' },
];

const GLOBAL_DOMAINS = [
  { id: 'tech', label: 'Tech & AI', icon: Cpu, color: 'text-sky-600 bg-sky-50', searchKey: 'Tech' },
  { id: 'science', label: 'Science & Space', icon: Atom, color: 'text-indigo-600 bg-indigo-50', searchKey: 'Science' },
  { id: 'medicine', label: 'Medicine & Health', icon: HeartPulse, color: 'text-rose-600 bg-rose-50', searchKey: 'Medicine' },
  { id: 'history', label: 'History & Culture', icon: Landmark, color: 'text-amber-700 bg-amber-50', searchKey: 'History' },
  { id: 'business', label: 'Business & Markets', icon: TrendingUp, color: 'text-emerald-700 bg-emerald-50', searchKey: 'Business' },
  { id: 'trivia', label: 'Logic & Trivia', icon: Brain, color: 'text-purple-600 bg-purple-50', searchKey: 'Logic' },
];

export const LeftSidebar: React.FC = () => {
  const {
    currentDifficulty,
    setCurrentDifficulty,
    currentView,
    setCurrentView,
    bookmarks,
    mcqs,
    userVotes,
    currentUser,
    isMCQOwner,
    collections,
    activeCollectionId,
    setActiveCollectionId,
    createCollection,
    deleteCollection,
    setIsSettingsModalOpen,
    searchQuery,
    setSearchQuery,
    clearAllFilters,
    interestedTopics,
    feedPreferenceMode,
    setFeedPreferenceMode,
    setIsTopicOnboardingOpen,
    activeSubtopicFilter,
    setActiveSubtopicFilter,
  } = useMCQ();

  const [showInlineCreate, setShowInlineCreate] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('emerald');

  // Counts for filters
  const myCreatedCount = mcqs.filter((m) => isMCQOwner(m)).length;
  const attemptedCount = Object.keys(userVotes).length;
  const dailyTarget = 10;
  const progressPercent = Math.min(100, Math.round((attemptedCount / dailyTarget) * 100));

  return (
    <aside className="hidden lg:block lg:w-52 xl:w-60 2xl:w-64 shrink-0 space-y-4 xl:space-y-5">
      {/* Daily Global Knowledge Goal */}
      <div className="glass-surface rounded-2xl p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
            <Target className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>Daily Knowledge Drill</span>
          </div>
          <span className="text-xs font-mono font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {attemptedCount} / {dailyTarget}
          </span>
        </div>
        <div className="w-full bg-slate-200/70 dark:bg-white/10 rounded-full h-2 overflow-hidden mb-2">
          <div
            className="bg-emerald-600 dark:bg-emerald-400 h-2 rounded-full transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
          {attemptedCount >= dailyTarget
            ? 'Daily goal reached. Excellent deliberate recall today.'
            : `${dailyTarget - attemptedCount} more questions to hit your daily target.`}
        </p>
      </div>

      {/* 🔴 LIVE MCQ ARENA NAVIGATION */}
      <div className="glass-surface rounded-2xl p-3">
        <div className="px-2 pt-1 pb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-400 tracking-wider flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            LIVE ARENA
          </span>
          <span className="text-[10px] font-mono font-bold text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/20 px-1.5 py-0.2 rounded border border-rose-200/60 dark:border-rose-400/30">
            LIVE
          </span>
        </div>
        <div className="space-y-1">
          <button
            onClick={() => {
              clearAllFilters();
              setCurrentView('feed');
            }}
            className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-colors ${
              currentView === 'feed' && currentDifficulty === 'all' && !searchQuery
                ? 'bg-rose-50 dark:bg-rose-500/20 text-rose-950 dark:text-rose-100 font-bold border border-rose-200/70 dark:border-rose-400/30 shadow-2xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/8 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                currentView === 'feed' && currentDifficulty === 'all' && !searchQuery
                  ? 'bg-rose-600 text-white'
                  : 'bg-rose-50 text-rose-600'
              }`}
            >
              <Radio className="w-3.5 h-3.5 animate-pulse" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold">All Live Questions</div>
              <div className="text-[10px] text-slate-400 truncate">Real-time peer solving</div>
            </div>
            <span className="text-[11px] font-mono font-semibold text-slate-500">
              {mcqs.length}
            </span>
          </button>

          <button
            onClick={() => {
              setCurrentView('flashcards');
            }}
            className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-colors ${
              currentView === 'flashcards'
                ? 'bg-slate-900 text-white font-bold shadow-2xs'
                : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                currentView === 'flashcards'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-800'
              }`}
            >
              <GalleryHorizontalEnd className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold">Flashcards Mode</div>
              <div className="text-[10px] opacity-75 truncate">Question & answer only</div>
            </div>
            <span className={`text-[11px] font-mono font-semibold ${currentView === 'flashcards' ? 'text-white/80' : 'text-slate-500'}`}>
              {mcqs.length}
            </span>
          </button>

          <button
            onClick={() => {
              setCurrentView('mindmap');
            }}
            className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-colors ${
              currentView === 'mindmap'
                ? 'bg-slate-900 text-white font-bold shadow-2xs'
                : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                currentView === 'mindmap'
                  ? 'bg-white/20 text-white'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold">Mindmap Threads</div>
              <div className="text-[10px] opacity-75 truncate">Linked by year & word</div>
            </div>
            <span className={`text-[11px] font-mono font-semibold ${currentView === 'mindmap' ? 'text-white/80' : 'text-slate-500'}`}>
              {mcqs.length}
            </span>
          </button>

          <button
            onClick={() => {
              setCurrentDifficulty('Rank-Decider');
              setCurrentView('feed');
            }}
            className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-colors ${
              currentView === 'feed' && currentDifficulty === 'Rank-Decider'
                ? 'bg-amber-50 text-amber-950 font-bold border border-amber-200/70 shadow-2xs'
                : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                currentView === 'feed' && currentDifficulty === 'Rank-Decider'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 text-amber-600'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold">Rank-Decider Traps</div>
              <div className="text-[10px] text-slate-400 truncate">High-difficulty concepts</div>
            </div>
          </button>

          <button
            onClick={() => {
              setCurrentView('leaderboard');
            }}
            className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-colors ${
              currentView === 'leaderboard'
                ? 'bg-emerald-50 text-emerald-950 font-bold border border-emerald-200/70 shadow-2xs'
                : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                currentView === 'leaderboard'
                  ? 'bg-[#143D2B] text-[#86EFAC]'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold">Global Leaderboard</div>
              <div className="text-[10px] text-slate-400 truncate">Worldwide standings</div>
            </div>
          </button>
        </div>
      </div>

      {/* MY FEED TOPICS (Connected to Settings) */}
      <div className="glass-surface rounded-2xl p-3">
        <div className="px-2 pt-1 pb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-400 tracking-wider">
            MY FEED TOPICS ({interestedTopics.length})
          </span>
          <button
            type="button"
            onClick={() => setIsTopicOnboardingOpen(true)}
            className="text-[11px] text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-0.5"
          >
            <Plus className="w-3 h-3" />
            <span>Add / Edit</span>
          </button>
        </div>

        {interestedTopics.length > 0 ? (
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setFeedPreferenceMode(feedPreferenceMode === 'interests' ? 'all' : 'interests');
                setCurrentView('feed');
              }}
              className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                feedPreferenceMode === 'interests'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <span>Interests Feed Mode</span>
              <span className="text-[10px] font-mono uppercase">
                {feedPreferenceMode === 'interests' ? 'ON' : 'OFF'}
              </span>
            </button>
            <div className="pt-1 space-y-0.5 max-h-40 overflow-y-auto pr-0.5">
              {interestedTopics.map((t) => {
                const isActive = activeSubtopicFilter === t && currentView === 'feed';
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setActiveSubtopicFilter(isActive ? 'all' : t);
                      setCurrentView('feed');
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs truncate transition-colors flex items-center gap-2 ${
                      isActive
                        ? 'bg-blue-50 text-blue-900 font-bold border border-blue-200'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isActive ? 'bg-blue-600' : 'bg-slate-400'}`} />
                    <span className="truncate">{t}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="px-2 py-2 text-xs text-slate-500 space-y-2">
            <p className="text-[11px] leading-relaxed">
              Choose pre-created topics or create your own custom topic to personalize your feed.
            </p>
            <button
              type="button"
              onClick={() => setIsTopicOnboardingOpen(true)}
              className="w-full py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
            >
              Choose / Create Topics
            </button>
          </div>
        )}
      </div>

      {/* GLOBAL KNOWLEDGE DOMAINS */}
      <div className="glass-surface rounded-2xl p-3">
        <div className="px-2 pt-1 pb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-400 tracking-wider">
            WORLD DOMAINS
          </span>
          <button
            type="button"
            onClick={() => setCurrentView('topics')}
            className="text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold"
          >
            Explore →
          </button>
        </div>
        <div className="space-y-0.5">
          {GLOBAL_DOMAINS.map((dom) => {
            const Icon = dom.icon;
            const isSelected = searchQuery.toLowerCase() === dom.searchKey.toLowerCase();
            return (
              <button
                key={dom.id}
                onClick={() => {
                  setSearchQuery(isSelected ? '' : dom.searchKey);
                  setCurrentView('feed');
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors ${
                  isSelected
                    ? 'bg-emerald-50 text-emerald-900 font-bold border border-emerald-200/70'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${dom.color}`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <span className="truncate flex-1 font-medium">{dom.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Difficulty Calibration Filter */}
      <div className="glass-surface rounded-2xl p-3">
        <div className="px-2 pt-1 pb-2">
          <span className="text-[11px] font-semibold text-slate-400 tracking-wider">
            DIFFICULTY LEVEL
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
      <div className="glass-surface rounded-2xl p-3">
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
              createCollection(newCategoryName.trim(), 'Custom global collection', newCategoryColor, 'folder');
              setNewCategoryName('');
              setShowInlineCreate(false);
              try {
                confetti({ particleCount: 25, spread: 45, origin: { y: 0.7 } });
              } catch {}
            }}
            className="mb-2 p-2 bg-slate-50 border border-slate-200 rounded-lg space-y-2 animate-in fade-in duration-150"
          >
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Collection name..."
              className="w-full px-2 py-1 text-xs border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
              autoFocus
            />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                {['emerald', 'indigo', 'rose', 'amber', 'purple'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewCategoryColor(c)}
                    className={`w-3.5 h-3.5 rounded-full ${
                      c === 'emerald' ? 'bg-emerald-500' :
                      c === 'indigo' ? 'bg-indigo-500' :
                      c === 'rose' ? 'bg-rose-500' :
                      c === 'amber' ? 'bg-amber-500' : 'bg-purple-500'
                    } ${newCategoryColor === c ? 'ring-2 ring-slate-900 ring-offset-1' : ''}`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowInlineCreate(false)}
                  className="px-2 py-0.5 text-[10px] text-slate-500 hover:text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newCategoryName.trim()}
                  className="px-2 py-0.5 bg-emerald-600 text-white rounded text-[10px] font-semibold hover:bg-emerald-700 disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="space-y-0.5">
          {collections.map((col) => {
            const IconComponent = getCategoryIcon(col.iconName);
            const colorClasses = getCategoryColorClasses(col.color);
            const isSelected = currentView === 'collection' && activeCollectionId === col.id;

            return (
              <div key={col.id} className="relative group">
                <button
                  onClick={() => {
                    setActiveCollectionId(col.id);
                    setCurrentView('collection');
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors ${
                    isSelected
                      ? 'bg-slate-900 text-white font-semibold shadow-xs'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 pr-6">
                    <span className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-white/20 text-white' : colorClasses.badge
                    }`}>
                      <IconComponent className="w-3 h-3" />
                    </span>
                    <span className="truncate">{col.name}</span>
                  </div>
                  <span className={`text-[10px] font-mono tabular-nums shrink-0 ${
                    isSelected ? 'text-white/80' : 'text-slate-400'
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
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 transition-opacity absolute right-1.5 top-1/2 -translate-y-1/2"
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
                <span>Knowledge Graph & Stats</span>
              </div>
              <span className="text-[10px] font-mono text-emerald-700 font-semibold">
                View
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* View Layout & Theme Settings */}
      <div className="glass-surface rounded-2xl p-2.5">
        <button
          type="button"
          onClick={() => setIsSettingsModalOpen(true)}
          className="w-full py-2 px-2.5 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 flex items-center justify-between text-xs font-semibold text-slate-700 transition-all group"
          title="Switch view layout (Telegram Web or Modern Desk)"
        >
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-slate-500 group-hover:text-emerald-700 transition-colors" />
            <span>Page View Layout</span>
          </div>
          <span className="text-[10px] font-mono text-emerald-800 bg-emerald-100 px-1.5 py-0.2 rounded font-bold">
            Change
          </span>
        </button>
      </div>
    </aside>
  );
};
