import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  X,
  Check,
  MoreVertical,
  Layers,
  Shuffle,
  RotateCcw,
  Bookmark,
  PenSquare,
  Plus,
  Search,
  GalleryHorizontalEnd,
  Network,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useMCQ } from '../context/MCQContext';
import { MCQPost } from '../types';

interface FlashcardViewProps {
  onOpenCreateModal: () => void;
  embedded?: boolean;
  customDeck?: MCQPost[];
  onSwitchToArena?: () => void;
  onSwitchToMindmap?: () => void;
}

const FLASHCARD_PROGRESS_KEY = 'mcq_central_flashcard_status_v1';

export const FlashcardView: React.FC<FlashcardViewProps> = ({
  onOpenCreateModal,
  embedded = false,
  customDeck,
  onSwitchToArena,
  onSwitchToMindmap,
}) => {
  const {
    mcqs,
    searchQuery,
    setSearchQuery,
    setCurrentView,
    bookmarks,
    toggleBookmark,
    openSaveModal,
    openEditModal,
    isMCQOwner,
    voteOnMCQ,
    userVotes,
  } = useMCQ();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);
  const [shuffledIds, setShuffledIds] = useState<string[]>([]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'learning' | 'known'>('all');

  const prevMcqCountRef = useRef<number>(mcqs.length);

  // Track card statuses: 'learning' (Red X) | 'known' (Green Check)
  const [cardStatuses, setCardStatuses] = useState<Record<string, 'learning' | 'known'>>(() => {
    try {
      const saved = localStorage.getItem(FLASHCARD_PROGRESS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {};
  });

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(FLASHCARD_PROGRESS_KEY, JSON.stringify(cardStatuses));
    } catch {
      // ignore
    }
  }, [cardStatuses]);

  // Close 3-dot menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Automatically jump to the first card when a user publishes a new MCQ
  useEffect(() => {
    if (mcqs.length > prevMcqCountRef.current) {
      setFilterMode('all');
      setIsShuffled(false);
      setCurrentIndex(0);
      setIsFlipped(false);
    }
    prevMcqCountRef.current = mcqs.length;
  }, [mcqs.length]);

  // All published MCQs automatically appear in Flashcards
  const baseDeck = useMemo(() => {
    const source = customDeck || mcqs;

    if (!searchQuery.trim()) {
      return source;
    }

    const q = searchQuery.toLowerCase();
    return source.filter((post) => {
      const matchQuestion = (post.questionText || '').toLowerCase().includes(q);
      const matchExam = (post.examTarget || '').toLowerCase().includes(q);
      const matchTopic = (post.subTopic || '').toLowerCase().includes(q);
      return matchQuestion || matchExam || matchTopic;
    });
  }, [customDeck, mcqs, searchQuery]);

  // Apply shuffle & status filter
  const activeDeck = useMemo(() => {
    let list = [...baseDeck];

    if (filterMode === 'learning') {
      list = list.filter((item) => cardStatuses[item.id] === 'learning');
    } else if (filterMode === 'known') {
      list = list.filter((item) => cardStatuses[item.id] === 'known');
    }

    if (isShuffled && shuffledIds.length > 0) {
      const orderMap = new Map(shuffledIds.map((id, index) => [id, index]));
      list.sort((a, b) => (orderMap.get(a.id) ?? 9999) - (orderMap.get(b.id) ?? 9999));
    }

    return list;
  }, [baseDeck, filterMode, cardStatuses, isShuffled, shuffledIds]);

  // Counts for Red X (learning) and Green Check (known) across baseDeck
  const { learningCount, knownCount } = useMemo(() => {
    let learning = 0;
    let known = 0;
    baseDeck.forEach((card) => {
      const st = cardStatuses[card.id];
      if (st === 'learning') learning += 1;
      else if (st === 'known') known += 1;
    });
    return { learningCount: learning, knownCount: known };
  }, [baseDeck, cardStatuses]);

  // Keep currentIndex in bounds when deck changes
  useEffect(() => {
    if (currentIndex >= activeDeck.length && activeDeck.length > 0) {
      setCurrentIndex(activeDeck.length - 1);
    } else if (activeDeck.length === 0) {
      setCurrentIndex(0);
    }
    setIsFlipped(false);
  }, [activeDeck.length]);

  const currentCard: MCQPost | undefined = activeDeck[currentIndex];

  // Extract only the direct correct answer text (without A/B/C/D options)
  const correctAnswerText = useMemo(() => {
    if (!currentCard) return '';
    const found = currentCard.options.find((opt) => opt.id === currentCard.correctOptionId);
    return found ? found.text : currentCard.options[0]?.text || 'Answer unavailable';
  }, [currentCard]);

  // Clean explanation text if provided by the author
  const explanationText = useMemo(() => {
    if (!currentCard?.explanation?.overview) return '';
    const raw = currentCard.explanation.overview.trim();
    if (!raw || raw === 'Review the solution steps carefully.' || raw === 'No detailed rationale available.') {
      return '';
    }
    return raw;
  }, [currentCard]);

  const handleFlip = () => {
    if (!currentCard) return;
    setIsFlipped((prev) => !prev);
  };

  const handlePrev = () => {
    if (activeDeck.length === 0) return;
    setIsFlipped(false);
    setIsMenuOpen(false);
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : activeDeck.length - 1));
  };

  const handleNext = () => {
    if (activeDeck.length === 0) return;
    setIsFlipped(false);
    setIsMenuOpen(false);
    setCurrentIndex((prev) => (prev < activeDeck.length - 1 ? prev + 1 : 0));
  };

  const handleMarkLearning = () => {
    if (!currentCard) return;
    setCardStatuses((prev) => ({
      ...prev,
      [currentCard.id]: 'learning',
    }));
    handleNext();
  };

  const handleMarkKnown = () => {
    if (!currentCard) return;
    setCardStatuses((prev) => ({
      ...prev,
      [currentCard.id]: 'known',
    }));
    if (!userVotes[currentCard.id]) {
      voteOnMCQ(currentCard.id, currentCard.correctOptionId);
    }
    if (knownCount + 1 === baseDeck.length && baseDeck.length > 0) {
      try {
        confetti({ particleCount: 45, spread: 60, origin: { y: 0.65 } });
      } catch {
        // ignore
      }
    }
    handleNext();
  };

  const handleToggleShuffle = () => {
    if (!isShuffled) {
      const ids = baseDeck.map((c) => c.id);
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      setShuffledIds(ids);
      setIsShuffled(true);
    } else {
      setIsShuffled(false);
      setShuffledIds([]);
    }
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsMenuOpen(false);
  };

  const handleResetProgress = () => {
    setCardStatuses({});
    setFilterMode('all');
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsMenuOpen(false);
  };

  // Keyboard shortcuts: Space to flip, ArrowLeft / ArrowRight to navigate
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeDeck.length, currentIndex]);

  const isBookmarked = currentCard ? bookmarks.includes(currentCard.id) : false;
  const currentCardStatus = currentCard ? cardStatuses[currentCard.id] : undefined;

  return (
    <div className="flex-1 min-w-0 w-full max-w-full space-y-3">
      {/* Top Mode Bar: Switch between Live Arena and Flashcards + Search & Deck Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-2.5 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented Switcher right near Live Arena */}
          <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70">
            <button
              type="button"
              onClick={() => {
                if (onSwitchToArena) {
                  onSwitchToArena();
                } else {
                  setCurrentView('feed');
                }
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition-all flex items-center gap-1.5 whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5 text-slate-500" />
              <span>Live Arena</span>
            </button>
            <button
              type="button"
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#3a4149] text-white shadow-2xs transition-all flex items-center gap-1.5 whitespace-nowrap"
            >
              <GalleryHorizontalEnd className="w-3.5 h-3.5 text-white" />
              <span>Flashcards</span>
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] font-mono tabular-nums">
                {baseDeck.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (onSwitchToMindmap) {
                  onSwitchToMindmap();
                } else {
                  setCurrentView('mindmap');
                }
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 transition-all flex items-center gap-1.5 whitespace-nowrap"
            >
              <Network className="w-3.5 h-3.5 text-amber-600" />
              <span>Mindmap</span>
            </button>
          </div>

          {/* Filter pills for All / Still Learning / Know It */}
          {baseDeck.length > 0 && (
            <div className="inline-flex items-center gap-1 text-xs">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                  filterMode === 'all'
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All ({baseDeck.length})
              </button>
              {learningCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setFilterMode(filterMode === 'learning' ? 'all' : 'learning')
                  }
                  className={`px-2.5 py-1 rounded-lg font-medium transition-colors flex items-center gap-1 whitespace-nowrap ${
                    filterMode === 'learning'
                      ? 'bg-rose-600 text-white font-semibold'
                      : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                  }`}
                >
                  <X className="w-3 h-3" />
                  <span>{learningCount}</span>
                </button>
              )}
              {knownCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterMode(filterMode === 'known' ? 'all' : 'known')}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-colors flex items-center gap-1 whitespace-nowrap ${
                    filterMode === 'known'
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  }`}
                >
                  <Check className="w-3 h-3" />
                  <span>{knownCount}</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!embedded && (
            <div className="relative flex-1 sm:w-48">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search flashcards..."
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleToggleShuffle}
            title="Shuffle flashcards"
            className={`p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg border text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 ${
              isShuffled
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Shuffle</span>
          </button>

          <button
            type="button"
            onClick={handleResetProgress}
            title="Reset flashcard counters"
            className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>

      {/* Compact NotebookLM Flashcard Stage */}
      {activeDeck.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-10 text-center shadow-xs">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto mb-3">
            <GalleryHorizontalEnd className="w-5 h-5" />
          </div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900 mb-1">
            {filterMode !== 'all'
              ? 'No flashcards in this filter group'
              : 'No Flashcards Available Yet'}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mb-5 leading-relaxed">
            {filterMode !== 'all'
              ? 'Switch back to All Cards to study the full deck.'
              : 'Every MCQ you publish automatically appears here as a flashcard with the question on the front and direct answer + explanation on the back.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {filterMode !== 'all' ? (
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                Show All Cards ({baseDeck.length})
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenCreateModal}
                className="px-4 py-2 rounded-xl bg-[#3a4149] text-white text-xs font-semibold hover:bg-black transition-colors inline-flex items-center gap-1.5 shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create First Question</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-2xl bg-[#f8f9fa] border border-slate-200/80 py-5 sm:py-6 px-3 sm:px-6 flex flex-col items-center justify-center min-h-[320px] sm:min-h-[360px] select-none shadow-2xs">
          {/* NotebookLM Ambient Radial Pastel Glows Behind Card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-12 top-1/2 -translate-y-1/2 w-48 h-60 sm:w-64 sm:h-72 rounded-full bg-indigo-300/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 top-1/2 -translate-y-1/2 w-48 h-60 sm:w-64 sm:h-72 rounded-full bg-emerald-300/25 blur-3xl"
          />

          {/* Top Keyboard Instruction Hint */}
          <p className="relative z-10 text-[11px] sm:text-xs text-slate-500 font-medium tracking-tight mb-3 sm:mb-4 text-center">
            Press &quot;Space&quot; to flip, &quot;← / →&quot; to navigate
          </p>

          {/* Compact Main Flashcard Wrapper */}
          <div className="relative z-10 w-full max-w-[300px] sm:max-w-[340px]">
            {/* 3-Dot Dropdown Menu */}
            <div ref={menuRef} className="absolute top-3.5 right-3.5 z-30">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMenuOpen((prev) => !prev);
                }}
                className={`p-1.5 rounded-full transition-colors ${
                  isFlipped
                    ? 'text-slate-500 hover:bg-slate-100'
                    : 'text-neutral-300 hover:bg-white/10'
                }`}
                aria-label="Flashcard options"
                title="Flashcard options"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {isMenuOpen && currentCard && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 mt-1 w-44 bg-white rounded-xl shadow-lg border border-slate-200 py-1 z-40 text-xs text-slate-700 animate-in fade-in zoom-in-95 duration-150"
                >
                  <button
                    type="button"
                    onClick={() => {
                      toggleBookmark(currentCard.id);
                      setIsMenuOpen(false);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2 font-medium"
                  >
                    <Bookmark
                      className={`w-3.5 h-3.5 ${
                        isBookmarked ? 'text-blue-600 fill-blue-600' : 'text-slate-500'
                      }`}
                    />
                    <span>{isBookmarked ? 'Bookmarked' : 'Bookmark Card'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      openSaveModal(currentCard);
                      setIsMenuOpen(false);
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2 font-medium"
                  >
                    <Plus className="w-3.5 h-3.5 text-slate-500" />
                    <span>Save to Collection</span>
                  </button>

                  {isMCQOwner(currentCard) && (
                    <button
                      type="button"
                      onClick={() => {
                        openEditModal(currentCard);
                        setIsMenuOpen(false);
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2 font-medium"
                    >
                      <PenSquare className="w-3.5 h-3.5 text-slate-500" />
                      <span>Edit Source MCQ</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Interactive Card Surface */}
            {!isFlipped ? (
              /* FRONT OF CARD: Deep Charcoal (#3a4149) - Question Only */
              <div
                role="button"
                tabIndex={0}
                onClick={handleFlip}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleFlip();
                }}
                className="w-full min-h-[210px] sm:min-h-[235px] rounded-2xl bg-[#3a4149] text-white p-4 sm:p-5 flex flex-col justify-between shadow-[0_14px_34px_rgba(0,0,0,0.2)] cursor-pointer transition-all duration-200 hover:shadow-[0_18px_40px_rgba(0,0,0,0.26)]"
              >
                {/* Top Row: Counter "1 / 25" */}
                <div className="flex items-center justify-between pr-7">
                  <span className="text-xs font-medium font-mono tabular-nums text-neutral-400">
                    {currentIndex + 1} / {activeDeck.length}
                  </span>
                  {currentCardStatus && (
                    <span
                      className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                        currentCardStatus === 'known'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {currentCardStatus === 'known' ? 'Known' : 'Learning'}
                    </span>
                  )}
                </div>

                {/* Center Question Text (No MCQ Options) */}
                <div className="my-auto py-3">
                  <h2 className="text-sm sm:text-base font-bold text-white leading-snug tracking-tight break-words">
                    {currentCard.questionText}
                  </h2>

                  {currentCard.codeSnippet && (
                    <pre className="mt-2.5 p-2.5 rounded-lg bg-black/50 border border-white/10 text-[11px] font-mono text-neutral-200 overflow-x-auto">
                      <code>{currentCard.codeSnippet}</code>
                    </pre>
                  )}
                </div>

                {/* Bottom Center: "See answer" */}
                <div className="text-center pt-1">
                  <span className="text-[11px] font-medium text-neutral-400 hover:text-neutral-200 transition-colors">
                    See answer
                  </span>
                </div>
              </div>
            ) : (
              /* BACK OF CARD: Clean White (#FFFFFF) - Direct Answer + Explanation (if provided) */
              <div
                role="button"
                tabIndex={0}
                onClick={handleFlip}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleFlip();
                }}
                className="w-full min-h-[210px] sm:min-h-[235px] rounded-2xl bg-white text-slate-900 border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between shadow-[0_14px_34px_rgba(15,23,42,0.08)] cursor-pointer transition-all duration-200 hover:shadow-[0_18px_40px_rgba(15,23,42,0.12)]"
              >
                {/* Top Row Counter */}
                <div className="flex items-center justify-between pr-7">
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {currentIndex + 1} / {activeDeck.length}
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                    Answer
                  </span>
                </div>

                {/* Center Direct Answer + Automatic Explanation (if provided) */}
                <div className="my-auto py-3 space-y-2.5">
                  <div className="text-base sm:text-lg font-bold text-slate-900 leading-snug tracking-tight break-words">
                    {correctAnswerText}
                  </div>

                  {explanationText && (
                    <div className="pt-2.5 border-t border-slate-100 text-xs text-slate-600 leading-relaxed break-words">
                      <span className="font-semibold text-slate-800">Explanation: </span>
                      {explanationText}
                    </div>
                  )}
                </div>

                {/* Bottom subtle hint */}
                <div className="text-center pt-1">
                  <span className="text-[11px] text-slate-400">Click card to flip back</span>
                </div>
              </div>
            )}
          </div>

          {/* Compact Bottom Control Row (← | ✕ 0 | 0 ✓ | →) */}
          <div className="relative z-10 mt-4 sm:mt-5 flex items-center justify-center gap-2.5 sm:gap-3">
            {/* Left Previous Circle Button */}
            <button
              type="button"
              onClick={handlePrev}
              className="w-9 h-9 rounded-full bg-slate-200/80 hover:bg-slate-300/80 active:scale-95 text-slate-700 flex items-center justify-center transition-all"
              aria-label="Previous card"
              title="Previous card (←)"
            >
              <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
            </button>

            {/* Red X Counter Pill ("Still learning") */}
            <button
              type="button"
              onClick={handleMarkLearning}
              className="h-9 px-3.5 rounded-full bg-slate-200/80 hover:bg-rose-100/90 active:scale-95 text-rose-700 font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition-all"
              title="Mark as Still Learning"
            >
              <X className="w-4 h-4 stroke-[2.5] text-rose-700" />
              <span className="font-mono tabular-nums">{learningCount}</span>
            </button>

            {/* Green Check Counter Pill ("Know it") */}
            <button
              type="button"
              onClick={handleMarkKnown}
              className="h-9 px-3.5 rounded-full bg-slate-200/80 hover:bg-emerald-100/90 active:scale-95 text-emerald-700 font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition-all"
              title="Mark as Known"
            >
              <span className="font-mono tabular-nums">{knownCount}</span>
              <Check className="w-4 h-4 stroke-[2.5] text-emerald-700" />
            </button>

            {/* Right Next Circle Button with Blue Outline */}
            <button
              type="button"
              onClick={handleNext}
              className="w-9 h-9 rounded-full bg-white border-2 border-blue-600 text-blue-600 hover:bg-blue-50 active:scale-95 flex items-center justify-center transition-all shadow-2xs"
              aria-label="Next card"
              title="Next card (→)"
            >
              <ArrowRight className="w-4 h-4 stroke-[2.2]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
