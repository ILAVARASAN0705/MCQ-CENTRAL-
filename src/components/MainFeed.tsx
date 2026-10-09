import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Filter, 
  X, 
  Sparkles, 
  PenSquare, 
  Flame, 
  Clock, 
  CheckCircle2, 
  Bookmark,
  Layers,
  Plus,
  Target
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { MCQCard } from './MCQCard';
import { MCQLogo } from './MCQLogo';
import { MCQPost } from '../types';
import { getCategoryIcon } from './SaveToCollectionModal';

interface MainFeedProps {
  onOpenCreateModal: () => void;
}

export const MainFeed: React.FC<MainFeedProps> = ({ onOpenCreateModal }) => {
  const {
    mcqs,
    currentStream,
    currentDifficulty,
    searchQuery,
    setSearchQuery,
    currentView,
    setCurrentView,
    bookmarks,
    userVotes,
    userStats,
    currentUser,
    setCurrentStream,
    setCurrentDifficulty,
    collections,
    activeCollectionId,
    setActiveCollectionId,
  } = useMCQ();

  const [feedSort, setFeedSort] = useState<'latest' | 'popular' | 'unsolved'>('latest');

  // Filter and sort the MCQs
  const filteredMCQs = useMemo(() => {
    return mcqs
      .filter((post) => {
        // Stream filter
        if (currentStream !== 'all' && post.stream !== currentStream) {
          return false;
        }

        // Difficulty filter
        if (currentDifficulty !== 'all' && post.difficulty !== currentDifficulty) {
          return false;
        }

        // View mode filter
        if (currentView === 'bookmarks') {
          if (!post.id || !bookmarks.includes(post.id)) return false;
        } else if (currentView === 'collection' && activeCollectionId) {
          const targetCol = collections.find((c) => c.id === activeCollectionId);
          if (!post.id || !targetCol || !targetCol.mcqIds.includes(post.id)) return false;
        } else if (currentView === 'my-created') {
          const isMyPost = (post.author?.id && currentUser?.id && post.author.id === currentUser.id) || post.userCreated;
          if (!isMyPost) return false;
        }

        // Feed sort: unsolved
        if (feedSort === 'unsolved' && post.id && userVotes[post.id]) {
          return false;
        }

        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchQuestion = (post.questionText || '').toLowerCase().includes(q);
          const matchExam = (post.examTarget || '').toLowerCase().includes(q);
          const matchTopic = (post.subTopic || '').toLowerCase().includes(q);
          const authorName = post.author?.name || '';
          const authorHandle = post.author?.handle || '';
          const matchAuthor = authorName.toLowerCase().includes(q) || authorHandle.toLowerCase().includes(q);
          return matchQuestion || matchExam || matchTopic || matchAuthor;
        }

        return true;
      })
      .sort((a, b) => {
        if (feedSort === 'popular') {
          return (b.stats.likes + b.stats.commentsCount * 2) - (a.stats.likes + a.stats.commentsCount * 2);
        }
        // Default latest: sort by newest creation timestamp first
        const timeA = a.createdAtTimestamp || (a.userCreated ? 1000000 : 0);
        const timeB = b.createdAtTimestamp || (b.userCreated ? 1000000 : 0);
        if (timeB !== timeA) return timeB - timeA;
        return 0;
      });
  }, [mcqs, currentStream, currentDifficulty, currentView, bookmarks, userVotes, currentUser.id, feedSort, searchQuery, activeCollectionId, collections]);

  const streamTitles: Record<string, string> = {
    all: 'All Aspirant Tracks',
    tech: 'Tech & Computer Science',
    govt: 'Civil Services & Public Administration',
    medical: 'Medical Sciences & Healthcare',
    engineering: 'Physical & Engineering Sciences',
    business: 'Business & Quantitative Strategy',
  };

  const activeCollection = collections.find((c) => c.id === activeCollectionId);
  const ActiveIcon = activeCollection ? getCategoryIcon(activeCollection.iconName) : Bookmark;

  const hasActiveFilters = currentStream !== 'all' || currentDifficulty !== 'all' || searchQuery.trim().length > 0 || currentView === 'collection';

  return (
    <div className="flex-1 min-w-0 w-full max-w-full space-y-3.5 sm:space-y-4">
      {/* Telegram Blue Hero Banner (Matching User Reference Image) */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#2A87E4] via-[#2282DF] to-[#1668B8] text-white p-5 sm:p-7 md:p-8 shadow-md border border-blue-300/30 max-w-full">
        {/* Subtle decorative wireframe arc in the upper right quadrant */}
        <svg
          className="absolute -top-10 -right-10 sm:-top-12 sm:-right-12 w-64 h-64 sm:w-80 sm:h-80 md:w-96 md:h-96 pointer-events-none opacity-20"
          viewBox="0 0 240 240"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="190" cy="50" r="130" stroke="#BFDBFE" strokeWidth="1.2" />
          <circle cx="190" cy="50" r="170" stroke="#BFDBFE" strokeWidth="0.8" strokeDasharray="4 4" />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-4">
          {/* Left: Study Feed Kicker & Headline */}
          <div className="space-y-1 sm:space-y-1.5 min-w-0">
            <span className="block text-[10px] sm:text-xs font-bold tracking-[0.18em] text-[#DBEAFE] uppercase font-mono">
              YOUR STUDY FEED
            </span>
            <div className="text-2xl sm:text-3xl md:text-[34px] font-bold tracking-tight leading-tight">
              <span className="text-white block">Learn together.</span>
              <span className="text-[#BFDBFE] block font-semibold">One question at a time.</span>
            </div>
          </div>

          {/* Right: Big MCQ Counter & Quick Contribute Action */}
          <div className="flex flex-col items-end shrink-0 pl-2">
            <div className="text-3xl sm:text-4xl md:text-5xl font-bold font-mono text-white tabular-nums leading-none tracking-tight drop-shadow-xs">
              {mcqs.length}
            </div>
            <div className="text-xs sm:text-sm text-[#DBEAFE] font-medium mt-1 whitespace-nowrap">
              MCQs in feed
            </div>
            <button
              onClick={onOpenCreateModal}
              className="mt-3 hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white border border-white/40 rounded-lg text-xs font-semibold transition-all active:scale-95 shadow-xs backdrop-blur-xs"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5] text-white" />
              <span>Contribute</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Daily Practice Streak & Target Pill (Visible < 1024px) */}
      <div className="lg:hidden flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200/80 shadow-2xs text-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold shrink-0">
            <Target className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 truncate">
              Daily Target: {Object.keys(userVotes).length} / 10 MCQs
            </div>
            <div className="text-[10px] text-slate-500">
              {Math.min(100, Math.round((Object.keys(userVotes).length / 10) * 100))}% completed today
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg font-mono font-bold text-xs border border-amber-200/60 shrink-0">
          <Flame className="w-3.5 h-3.5 fill-amber-500" />
          <span>{userStats.streakDays}d Streak</span>
        </div>
      </div>

      {/* 1. Quick Composer Box (Aspirant Study Desk Trigger) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-3 sm:p-4">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full ${currentUser.avatarColor} text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs`}
          >
            {currentUser.name.charAt(0)}
          </div>

          <button
            onClick={onOpenCreateModal}
            className="flex-1 text-left px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100/90 text-slate-500 text-xs sm:text-sm border border-slate-200/70 transition-all flex items-center justify-between group shadow-2xs"
          >
            <span className="truncate text-slate-600 font-medium">Post a high-yield exam question, memory rule, or trap...</span>
            <div className="flex items-center gap-1.5 shrink-0 text-emerald-800 font-bold text-xs bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/70 ml-2 group-hover:bg-emerald-100 transition-colors">
              <Plus className="w-3.5 h-3.5 stroke-[3] text-emerald-700" />
              <span>Create MCQ</span>
            </div>
          </button>
        </div>
      </div>

      {/* 2. Stream & Search Control Bar */}
      <div className="bg-white/80 backdrop-blur-xl border border-white/75 shadow-[0_8px_30px_rgba(31,38,135,0.07)] rounded-2xl lg:bg-white lg:backdrop-blur-none lg:border-slate-200/90 lg:rounded-xl lg:shadow-xs p-3 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          {/* Header Title based on view */}
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              {currentView === 'collection' && activeCollection ? (
                <>
                  <ActiveIcon className="w-4 h-4 text-emerald-700" />
                  <span>{activeCollection.name}</span>
                  <span className="text-xs font-mono font-normal text-slate-400">
                    ({filteredMCQs.length} questions)
                  </span>
                </>
              ) : currentView === 'bookmarks' ? (
                <>
                  <Bookmark className="w-4 h-4 text-emerald-700 fill-emerald-700" />
                  <span>Saved Questions Bank ({filteredMCQs.length})</span>
                </>
              ) : currentView === 'my-created' ? (
                <>
                  <Layers className="w-4 h-4 text-indigo-600" />
                  <span>My Contributed MCQs ({filteredMCQs.length})</span>
                </>
              ) : (
                <>
                  <span>{streamTitles[currentStream]}</span>
                  <span className="text-xs font-mono font-normal text-slate-400">
                    ({filteredMCQs.length} questions)
                  </span>
                </>
              )}
            </h2>
            {currentView === 'collection' && activeCollection?.description && (
              <p className="text-[11px] text-slate-500 mt-0.5">
                {activeCollection.description}
              </p>
            )}
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topic, exam, question..."
              className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Exam Tracks Selector (Clean segmented row) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none touch-pan-x text-xs max-w-full">
          <span className="text-[11px] font-semibold text-slate-400 shrink-0 mr-1">
            Exam Track:
          </span>
          {[
            { id: 'all', label: 'All Exams' },
            { id: 'tech', label: 'GATE CS' },
            { id: 'govt', label: 'UPSC CSE' },
            { id: 'medical', label: 'NEET PG' },
            { id: 'engineering', label: 'JEE Adv' },
            { id: 'business', label: 'CAT Quant' },
          ].map((track) => {
            const isSelected = currentStream === track.id;
            return (
              <button
                key={track.id}
                onClick={() => setCurrentStream(track.id as any)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                  isSelected
                    ? 'bg-[#143D2B] text-white font-semibold shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                }`}
              >
                {track.label}
              </button>
            );
          })}
        </div>

        {/* Difficulty Filter Chips (Mobile-First Accessible) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
          <span className="text-[11px] font-semibold text-slate-400 shrink-0 mr-1 flex items-center gap-1">
            <Filter className="w-3 h-3 text-slate-400" />
            <span>Difficulty:</span>
          </span>
          {[
            { id: 'all', label: 'All Levels' },
            { id: 'Foundation', label: 'Foundation' },
            { id: 'Intermediate', label: 'Intermediate' },
            { id: 'Rank-Decider', label: 'Rank-Decider' },
          ].map((diff) => {
            const isSelected = currentDifficulty === diff.id;
            return (
              <button
                key={diff.id}
                onClick={() => setCurrentDifficulty(diff.id as any)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                  isSelected
                    ? 'bg-slate-900 text-white font-semibold shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                }`}
              >
                {diff.label}
              </button>
            );
          })}
        </div>

        {/* Sort Tabs & Active Filter Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-xs font-medium overflow-x-auto max-w-full">
            <button
              onClick={() => setFeedSort('latest')}
              className={`px-2.5 sm:px-3 py-1 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                feedSort === 'latest'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Latest</span>
            </button>
            <button
              onClick={() => setFeedSort('popular')}
              className={`px-2.5 sm:px-3 py-1 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                feedSort === 'popular'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Discussed</span>
            </button>
            <button
              onClick={() => setFeedSort('unsolved')}
              className={`px-2.5 sm:px-3 py-1 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                feedSort === 'unsolved'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Unsolved</span>
            </button>
          </div>

          {/* Active Filter Clear Tag */}
          {hasActiveFilters && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">Filtered</span>
              <button
                onClick={() => {
                  setCurrentStream('all');
                  setCurrentDifficulty('all');
                  setSearchQuery('');
                }}
                className="text-indigo-600 font-semibold hover:underline flex items-center gap-0.5"
              >
                <span>Reset Filters</span>
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. Feed List / Empty States */}
      {mcqs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-10 shadow-xs text-center">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-4 shadow-2xs">
            <Sparkles className="w-7 h-7" />
          </div>
          <span className="inline-block text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200/60 mb-2">
            ● Platform Live & Clean
          </span>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 mb-2">
            Welcome to MCQ Central
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto mb-6 leading-relaxed">
            All demo questions have been purged for the live rollout. Be the first aspirant or mentor to publish a high-yield multiple-choice question for competitive exams!
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-8">
            <button
              onClick={onOpenCreateModal}
              className="w-full sm:w-auto px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm hover:shadow-indigo-200 transition-all flex items-center justify-center gap-2"
            >
              <PenSquare className="w-4 h-4" />
              <span>Post the First Question</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-left pt-6 border-t border-slate-100">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/60">
              <span className="text-xs font-bold text-slate-800 block mb-1">🧠 Active Recall</span>
              <p className="text-[11px] text-slate-500 leading-normal">
                Post high-yield questions with 4 plausible options to train rapid concept retrieval.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/60">
              <span className="text-xs font-bold text-slate-800 block mb-1">🎯 Trap Analysis</span>
              <p className="text-[11px] text-slate-500 leading-normal">
                Explain examiner traps, subtle distractor nuances, and key takeaways for peers.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/60">
              <span className="text-xs font-bold text-slate-800 block mb-1">📖 Source References</span>
              <p className="text-[11px] text-slate-500 leading-normal">
                Anchor answer keys to standard syllabus references like NCERT, Laxmikanth, or CLRS.
              </p>
            </div>
          </div>
        </div>
      ) : filteredMCQs.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200/90 p-10 text-center shadow-xs">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Filter className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-800 mb-1">No MCQs Found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
            {currentView === 'bookmarks'
              ? 'You have not bookmarked any questions yet. Bookmark questions from the feed to review them later!'
              : currentView === 'my-created'
              ? 'You have not authored any questions yet. Share your high-yield exam question with the community!'
              : 'No questions matched your current filter or search criteria. Try resetting filters or compose a new question!'}
          </p>

          <div className="flex items-center justify-center gap-2">
            {hasActiveFilters && (
              <button
                onClick={() => {
                  setCurrentStream('all');
                  setCurrentDifficulty('all');
                  setSearchQuery('');
                }}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Reset Filters
              </button>
            )}
            <button
              onClick={onOpenCreateModal}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors"
            >
              + Post New Question
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMCQs.map((post) => (
            <MCQCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
};
