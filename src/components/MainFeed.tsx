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
  Target,
  SlidersHorizontal,
  BookOpen,
  GalleryHorizontalEnd,
  Network
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { MCQCard } from './MCQCard';
import { MCQLogo } from './MCQLogo';
import { MCQPost } from '../types';
import { getCategoryIcon } from './SaveToCollectionModal';
import { FilterBar } from './FilterBar';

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
    isMCQOwner,
    setCurrentStream,
    setCurrentDifficulty,
    collections,
    activeCollectionId,
    setActiveCollectionId,
    solvedStatusFilter,
    activeExamTargetFilter,
    activeSubtopicFilter,
    setActiveSubtopicFilter,
    clearAllFilters,
    hasActiveFilters,
    interestedTopics,
    feedPreferenceMode,
    setFeedPreferenceMode,
    doesMCQMatchInterests,
    setIsTopicOnboardingOpen,
  } = useMCQ();

  const [feedSort, setFeedSort] = useState<'latest' | 'popular' | 'unsolved'>('latest');

  // Filter and sort the MCQs
  const filteredMCQs = useMemo(() => {
    return mcqs
      .filter((post) => {
        // Personalized Topic Interest filter (when viewing main feed and feedPreferenceMode === 'interests')
        if (
          currentView === 'feed' &&
          feedPreferenceMode === 'interests' &&
          interestedTopics.length > 0
        ) {
          if (!doesMCQMatchInterests(post)) {
            return false;
          }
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
          if (!isMCQOwner(post)) return false;
        }

        // Feed sort: unsolved
        if (feedSort === 'unsolved' && post.id && userVotes[post.id]) {
          return false;
        }

        // Solved status diagnostic filter
        if (solvedStatusFilter !== 'all') {
          const userChoice = userVotes[post.id];
          if (solvedStatusFilter === 'unsolved' && userChoice) return false;
          if (solvedStatusFilter === 'correct' && (!userChoice || userChoice !== post.correctOptionId)) return false;
          if (solvedStatusFilter === 'incorrect' && (!userChoice || userChoice === post.correctOptionId)) return false;
        }

        // Exam Target filter
        if (activeExamTargetFilter !== 'all') {
          if (post.examTarget !== activeExamTargetFilter) return false;
        }

        // Subtopic filter
        if (activeSubtopicFilter !== 'all') {
          if (post.subTopic !== activeSubtopicFilter) return false;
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
  }, [
    mcqs, 
    currentStream, 
    currentDifficulty, 
    currentView, 
    bookmarks, 
    userVotes, 
    currentUser.id, 
    feedSort, 
    searchQuery, 
    activeCollectionId, 
    collections,
    solvedStatusFilter,
    activeExamTargetFilter,
    activeSubtopicFilter,
    feedPreferenceMode,
    interestedTopics,
    doesMCQMatchInterests
  ]);

  const streamTitles: Record<string, string> = {
    all: 'World Knowledge Arena',
    tech: 'Computing, AI & Software Systems',
    govt: 'World History, Geopolitics & Governance',
    medical: 'Medical Sciences, Biology & Physiology',
    engineering: 'Physics, Astrophysics & Cosmology',
    business: 'Global Economics, Finance & Strategy',
  };

  const activeCollection = collections.find((c) => c.id === activeCollectionId);
  const ActiveIcon = activeCollection ? getCategoryIcon(activeCollection.iconName) : Bookmark;

  return (
    <div className="flex-1 min-w-0 w-full max-w-full space-y-3.5 sm:space-y-4">
      {/* Monochrome Hero Banner with Official Slogan (ChatGPT Theme) */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-[#3a4149] text-white p-5 sm:p-7 md:p-8 shadow-md border border-neutral-800 max-w-full">
        {/* Subtle decorative wireframe arc in the upper right quadrant */}
        <svg
          className="absolute -top-10 -right-10 sm:-top-12 sm:-right-12 w-64 h-64 sm:w-80 sm:h-80 md:w-96 md:h-96 pointer-events-none opacity-20"
          viewBox="0 0 240 240"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="190" cy="50" r="130" stroke="#FFFFFF" strokeWidth="1.2" />
          <circle cx="190" cy="50" r="170" stroke="#FFFFFF" strokeWidth="0.8" strokeDasharray="4 4" />
        </svg>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Left: Official Slogan & Subheading */}
          <div className="space-y-1.5 min-w-0">
            <span className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-white/10 backdrop-blur-xs border border-white/20 text-[10px] font-bold tracking-[0.14em] text-neutral-300 uppercase font-mono">
              <span>WORLD OPEN KNOWLEDGE ARENA</span>
            </span>
            <div className="text-xl sm:text-2xl xl:text-[26px] font-extrabold tracking-tight leading-snug">
              <span className="text-white block">For The Students By The Students</span>
              <span className="text-neutral-400 block font-medium text-sm sm:text-base mt-1">
                Learn anything. Challenge minds worldwide.
              </span>
            </div>
          </div>

          {/* Right: Big MCQ Counter & Quick Contribute Action */}
          <div className="flex md:flex-col items-center md:items-end justify-between md:justify-center shrink-0 pt-3 md:pt-0 border-t border-white/10 md:border-t-0">
            <div className="text-left md:text-right">
              <div className="text-3xl sm:text-4xl font-bold font-mono text-white tabular-nums leading-none tracking-tight">
                {mcqs.length}
              </div>
              <div className="text-xs text-neutral-400 font-medium mt-1 whitespace-nowrap">
                World MCQs Live
              </div>
            </div>
            <button
              onClick={onOpenCreateModal}
              className="md:mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-2 bg-white text-black hover:bg-neutral-200 rounded-xl text-xs font-bold transition-all active:scale-95 shadow-xs whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Post Question</span>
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

      {/* Quick Question Composer Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-3 sm:p-3.5">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full ${currentUser.avatarColor} text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs`}
          >
            {currentUser.name.charAt(0)}
          </div>

          <button
            onClick={onOpenCreateModal}
            className="flex-1 min-w-0 text-left px-3 sm:px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-500 text-xs sm:text-sm border border-slate-200 transition-colors flex items-center justify-between gap-2 group"
          >
            <span className="truncate text-slate-600 font-medium">Create a question for students worldwide...</span>
            <div className="flex items-center gap-1.5 shrink-0 text-white font-semibold text-xs bg-slate-900 px-3 py-1.5 rounded-lg group-hover:bg-slate-800 transition-colors whitespace-nowrap">
              <Plus className="w-3.5 h-3.5 stroke-[2.5] text-white" />
              <span>New Question</span>
            </div>
          </button>
        </div>
      </div>

      {/* Personalized Topic Interests Bar (Connected to Settings) */}
      {currentView === 'feed' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-3 sm:p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  if (interestedTopics.length === 0) {
                    setIsTopicOnboardingOpen(true);
                  } else {
                    setFeedPreferenceMode('interests');
                  }
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  feedPreferenceMode === 'interests' && interestedTopics.length > 0
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>My Interests Feed</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    feedPreferenceMode === 'interests' && interestedTopics.length > 0
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {interestedTopics.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFeedPreferenceMode('all')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  feedPreferenceMode === 'all' || interestedTopics.length === 0
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>All Global Topics</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsTopicOnboardingOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 transition-colors shrink-0 whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>Choose / Create Topics</span>
            </button>
          </div>

          {interestedTopics.length > 0 ? (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none pt-1 border-t border-slate-100">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 shrink-0 mr-1">
                Your Topics:
              </span>
              {interestedTopics.map((topic) => {
                const isFocused = activeSubtopicFilter === topic;
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() =>
                      setActiveSubtopicFilter(isFocused ? 'all' : topic)
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors border shrink-0 ${
                      isFocused
                        ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {topic}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setIsTopicOnboardingOpen(true)}
                className="px-2 py-1 rounded-lg text-[11px] font-semibold text-blue-600 hover:bg-blue-50 whitespace-nowrap shrink-0 flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>Add Topic</span>
              </button>
            </div>
          ) : (
            <div className="text-xs text-slate-500 flex items-center justify-between pt-1 border-t border-slate-100">
              <span>
                No specific topics selected yet. Choose from pre-created topics or create your own.
              </span>
            </div>
          )}
        </div>
      )}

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
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                    <span>LIVE MCQ Practice Arena</span>
                  </span>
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

          {/* Mode Switcher (Live Arena vs Flashcards vs Mindmap) + Search Box */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setCurrentView('flashcards')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#282828] hover:bg-black text-white shadow-2xs transition-all active:scale-95 shrink-0 whitespace-nowrap"
              title="Switch to NotebookLM-style Flashcards (Question & Answer only)"
            >
              <GalleryHorizontalEnd className="w-3.5 h-3.5 text-white shrink-0" />
              <span>Flashcards</span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentView('mindmap')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300/80 shadow-2xs transition-all active:scale-95 shrink-0 whitespace-nowrap"
              title="Switch to Mindmap (Links MCQs by matched Year & related word threads)"
            >
              <Network className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Mindmap</span>
            </button>

            <div className="relative flex-1 sm:w-60">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search topics, questions, science, code..."
                className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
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
        </div>

        {/* Multi-Row Interactive Filter Bar (Diagnostic Status, Exam Targets, Contextual Subtopics) */}
        <FilterBar variant="desk" />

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
                onClick={clearAllFilters}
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
            Welcome to the open worldwide live MCQ arena! Create, solve, and master knowledge with peers from across the globe in real time.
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
              <span className="text-xs font-bold text-slate-800 block mb-1">Active Recall</span>
              <p className="text-[11px] text-slate-500 leading-normal">
                Post high-yield questions with four plausible options to train rapid concept retrieval.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/60">
              <span className="text-xs font-bold text-slate-800 block mb-1">Distractor Analysis</span>
              <p className="text-[11px] text-slate-500 leading-normal">
                Explain common misconceptions, subtle distractor nuances, and key takeaways for peers.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/60">
              <span className="text-xs font-bold text-slate-800 block mb-1">Source Citations</span>
              <p className="text-[11px] text-slate-500 leading-normal">
                Anchor answer keys to peer-reviewed literature, textbooks, and primary sources.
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
              : feedPreferenceMode === 'interests' && interestedTopics.length > 0
              ? `No questions found matching your selected topics (${interestedTopics.slice(0, 3).join(', ')}). Post the first question for your topic or switch to All Global Topics.`
              : 'No questions matched your current filter or search criteria. Try resetting filters or compose a new question!'}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {feedPreferenceMode === 'interests' && interestedTopics.length > 0 && (
              <>
                <button
                  onClick={() => setFeedPreferenceMode('all')}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Show All Global Topics
                </button>
                <button
                  onClick={() => setIsTopicOnboardingOpen(true)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                >
                  Edit Topics
                </button>
              </>
            )}
            {hasActiveFilters && (
              <button
                onClick={() => {
                  setCurrentStream('all');
                  setCurrentDifficulty('all');
                  setSearchQuery('');
                  clearAllFilters();
                }}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Reset Filters
              </button>
            )}
            <button
              onClick={onOpenCreateModal}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-xs transition-colors"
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
