import React, { useState } from 'react';
import { 
  CheckCircle2, 
  XCircle, 
  HelpCircle, 
  MessageSquare, 
  Heart, 
  Repeat2, 
  Bookmark, 
  Share2, 
  ChevronDown, 
  ChevronUp, 
  BookOpen, 
  AlertTriangle, 
  Sparkles,
  Send,
  Check,
  Edit3,
  Trash2,
  MoreVertical,
  Copy,
  ShieldCheck,
  X,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { MCQPost } from '../types';
import { useMCQ } from '../context/MCQContext';
import { getCategoryIcon, getCategoryColorClasses } from './SaveToCollectionModal';

interface MCQCardProps {
  post: MCQPost;
}

export const MCQCard: React.FC<MCQCardProps> = ({ post }) => {
  const {
    userVotes,
    revealedExplanations,
    bookmarks,
    likes,
    reposts,
    comments,
    voteOnMCQ,
    revealExplanation,
    toggleBookmark,
    toggleLike,
    toggleRepost,
    addComment,
    deleteMCQ,
    openEditModal,
    currentUser,
    firebaseUser,
    setCurrentView,
    openSaveModal,
    getMCQCollections,
    setActiveCollectionId,
  } = useMCQ();

  const [showExplanation, setShowExplanation] = useState(false);
  const [showDiscussion, setShowDiscussion] = useState(false);
  const [commentInput, setCommentInput] = useState('');
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [copiedTextNotice, setCopiedTextNotice] = useState(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const selectedOptionId = userVotes[post.id];
  const isVoted = Boolean(selectedOptionId);
  const isRevealed = Boolean(revealedExplanations[post.id]);
  const isAnswerExposed = isVoted || isRevealed;

  const postCollections = getMCQCollections(post.id);
  const isBookmarked = bookmarks.includes(post.id) || postCollections.length > 0;
  const isLiked = likes.includes(post.id);
  const isReposted = reposts.includes(post.id);

  const postComments = comments[post.id] || [];

  // Calculate total votes across options for percentages
  const postOptions = Array.isArray(post.options) ? post.options : [];
  const totalVotes = postOptions.reduce((sum, opt) => sum + (opt?.votesCount || 0), 0);

  // Author or creator privilege check
  const authorId = post.author?.id || post.authorId || '';
  const currentUserId = currentUser?.id || '';
  const firebaseUid = firebaseUser?.uid || '';

  const isAuthor = 
    Boolean(post.userCreated) ||
    Boolean(authorId && currentUserId && authorId === currentUserId) ||
    Boolean(post.authorId && currentUserId && post.authorId === currentUserId) ||
    Boolean(firebaseUid && (post.authorId === firebaseUid || authorId === firebaseUid));

  const handleOptionClick = (optionId: string) => {
    if (!isAnswerExposed) {
      voteOnMCQ(post.id, optionId);
      setShowExplanation(true);
    }
  };

  const handleRevealClick = () => {
    revealExplanation(post.id);
    setShowExplanation(true);
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    addComment(post.id, commentInput);
    setCommentInput('');
    setShowDiscussion(true);
  };

  const handleShareClick = () => {
    navigator.clipboard?.writeText?.(
      `Solve this ${post.examTarget || 'exam'} question on MCQ Central: "${(post.questionText || '').slice(0, 100)}..."`,
    );
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2000);
  };

  const handleCopyText = () => {
    const formatted = `${post.questionText}\n\n${postOptions.map(o => `${o.label}. ${o.text}`).join('\n')}`;
    navigator.clipboard?.writeText?.(formatted);
    setCopiedTextNotice(true);
    setShowOptionsMenu(false);
    setTimeout(() => setCopiedTextNotice(false), 2000);
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteMCQ(post.id);
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
      setShowOptionsMenu(false);
    }
  };

  // Map stream to display name
  const streamLabels: Record<string, string> = {
    tech: 'Tech & CS',
    govt: 'Civil Services & Govt',
    medical: 'Medical & Healthcare',
    engineering: 'Engineering Sciences',
    business: 'Business & Quant',
  };

  const authorName = post.author?.name || 'Student Contributor';
  const authorHandle = post.author?.handle || 'student';
  const authorAvatarColor = post.author?.avatarColor || 'bg-indigo-600';
  const authorExamFocus = post.author?.examFocus || 'Active Scholar';

  return (
    <article className="bg-white/80 backdrop-blur-xl border border-white/75 shadow-[0_8px_30px_rgba(31,38,135,0.08)] rounded-2xl p-4 sm:p-5 lg:bg-white lg:backdrop-blur-none lg:border-slate-200/90 lg:shadow-xs lg:rounded-xl lg:p-6 mb-4 relative transition-all hover:border-blue-200/80 lg:hover:border-slate-300">
      {/* 1. Header with Metadata, Badges & Author Management (Edit / Delete) */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            onClick={() => {
              if (isAuthor) {
                setCurrentView('profile');
              }
            }}
            className={`w-9 h-9 rounded-full ${authorAvatarColor} text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs cursor-pointer hover:opacity-90`}
          >
            {authorName.charAt(0)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span 
                onClick={() => {
                  if (isAuthor) {
                    setCurrentView('profile');
                  }
                }}
                className="font-semibold text-slate-900 text-sm hover:underline cursor-pointer truncate"
              >
                {authorName}
              </span>
              {post.author?.verifiedMentor && (
                <span
                  title="Verified Student Mentor / Scholar"
                  className="text-blue-600 text-xs inline-flex items-center"
                >
                  ✓
                </span>
              )}
              <span className="text-xs text-slate-500 font-mono">@{authorHandle}</span>
              <span aria-hidden="true" className="text-slate-300 text-xs">
                ·
              </span>
              <span className="text-xs text-slate-500">{post.createdAt || 'Recent'}</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
              {authorExamFocus}
            </div>
          </div>
        </div>

        {/* Right Header Metadata & Action Tools */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="text-right">
            <div className="flex items-center gap-1 justify-end">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
              <span className="text-[10px] sm:text-xs font-bold text-rose-700 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200/60 font-mono">
                LIVE
              </span>
            </div>
            <div className="text-[9px] sm:text-[11px] text-slate-500 font-medium truncate max-w-[120px]">
              {post.subTopic || post.difficulty}
            </div>
          </div>

          {/* Quick Edit, Delete & Bookmark Controls */}
          <div className="relative flex items-center gap-1 ml-1">
            {/* Direct Bookmark Action Button -> Opens SaveToCollectionModal */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openSaveModal(post);
              }}
              className={`p-1.5 rounded-lg transition-all active:scale-90 flex items-center gap-1 shrink-0 ${
                isBookmarked
                  ? 'text-emerald-700 bg-emerald-50 border border-emerald-200/80 font-semibold shadow-2xs'
                  : 'text-slate-400 hover:text-emerald-700 hover:bg-slate-100 border border-transparent'
              }`}
              title={isBookmarked ? 'Saved to collections (Click to manage)' : 'Save to collections'}
              aria-label="Save to collections"
            >
              <Bookmark className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isBookmarked ? 'fill-emerald-600 text-emerald-600' : ''}`} />
              <span className="text-[11px] font-medium hidden md:inline">
                {isBookmarked ? (postCollections.length > 1 ? `${postCollections.length} Lists` : 'Saved') : 'Save'}
              </span>
            </button>

            {isAuthor && (
              <>
                <button
                  type="button"
                  onClick={() => openEditModal(post)}
                  className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                  title="Edit this MCQ (Question, Options, Rationale)"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                  title="Delete this MCQ"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            {/* 3-Dots More Options Menu */}
            <button
              type="button"
              onClick={() => setShowOptionsMenu(!showOptionsMenu)}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
              title="More options"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {/* Dropdown Menu */}
            {showOptionsMenu && (
              <div 
                className="absolute right-0 top-8 z-30 w-48 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 text-xs text-slate-700 animate-in fade-in zoom-in-95 duration-100"
                onMouseLeave={() => setShowOptionsMenu(false)}
              >
                {isAuthor && (
                  <>
                    <button
                      onClick={() => {
                        setShowOptionsMenu(false);
                        openEditModal(post);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-blue-600 font-medium"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Question</span>
                    </button>
                    <button
                      onClick={() => {
                        setShowOptionsMenu(false);
                        setShowDeleteConfirm(true);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-rose-50 flex items-center gap-2 text-rose-600 font-medium"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Question</span>
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                  </>
                )}
                <button
                  onClick={handleCopyText}
                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  <span>Copy Problem Text</span>
                </button>
                <button
                  onClick={() => {
                    handleShareClick();
                    setShowOptionsMenu(false);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                >
                  <Share2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Copy Question Link</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Alert Banner */}
      {showDeleteConfirm && (
        <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs space-y-2 animate-in fade-in">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-rose-900">Delete this MCQ from Community Feed?</div>
              <div className="text-rose-700 mt-0.5 leading-normal">
                This question and all peer statistics will be permanently removed from the cloud database.
              </div>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(false)}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleDelete}
              className="px-3.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Trash2 className="w-3 h-3" />
              <span>{isDeleting ? 'Deleting...' : 'Yes, Delete MCQ'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Exam Context Line & Saved Collection Badges */}
      <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
        <div className="text-xs text-blue-700 font-medium flex items-center gap-2">
          <span className="font-semibold text-slate-800">{post.examTarget}</span>
          <span aria-hidden="true" className="text-slate-300">
            /
          </span>
          <span className="text-slate-600">{post.subTopic}</span>
        </div>

        {postCollections.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {postCollections.map((col) => {
              const Icon = getCategoryIcon(col.iconName);
              const colorCls = getCategoryColorClasses(col.color);
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => openSaveModal(post)}
                  className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md hover:opacity-85 transition-opacity ${colorCls.lightBg} ${colorCls.text} border ${colorCls.border}`}
                  title={`Part of "${col.name}" collection (Click to manage)`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{col.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Problem Statement */}
      <div className="text-slate-900 text-[15px] sm:text-base leading-relaxed font-normal mb-4 whitespace-pre-line">
        {post.questionText}
      </div>

      {/* Optional Code or Math snippet */}
      {post.codeSnippet && (
        <div className="mb-4 rounded-lg bg-slate-900 text-slate-100 p-3.5 font-mono text-xs overflow-x-auto leading-relaxed border border-slate-800">
          <pre>{post.codeSnippet}</pre>
        </div>
      )}

      {/* 4. Interactive Choices Deck */}
      <div className="space-y-2.5 mb-4">
        {post.options.map((option) => {
          const isSelected = selectedOptionId === option.id;
          const isCorrect = option.id === post.correctOptionId;
          const percent = totalVotes > 0 ? Math.round((option.votesCount / totalVotes) * 100) : 0;

          // Determine styling states based on whether answer is exposed
          let borderClass = 'border-white/75 bg-white/70 backdrop-blur-md hover:bg-white/90 shadow-2xs lg:bg-white lg:border-slate-200/90 lg:backdrop-blur-none lg:shadow-none lg:hover:bg-slate-50/60';
          let indicatorBadge = null;

          if (isAnswerExposed) {
            if (isCorrect) {
              borderClass = 'border-emerald-500 bg-emerald-50/80 backdrop-blur-xs text-slate-900 font-medium ring-1 ring-emerald-500 lg:bg-emerald-50/50';
              indicatorBadge = (
                <span className="flex items-center gap-1 text-xs font-bold text-emerald-700 shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Correct Key</span>
                </span>
              );
            } else if (isSelected) {
              borderClass = 'border-rose-400 bg-rose-50/80 backdrop-blur-xs text-slate-900 ring-1 ring-rose-400 lg:bg-rose-50/50';
              indicatorBadge = (
                <span className="flex items-center gap-1 text-xs font-semibold text-rose-600 shrink-0">
                  <XCircle className="w-4 h-4 text-rose-500" />
                  <span>Your Choice</span>
                </span>
              );
            } else {
              borderClass = 'border-white/60 bg-white/40 backdrop-blur-xs text-slate-600 lg:bg-slate-50/40 lg:border-slate-200';
            }
          }

          return (
            <button
              key={option.id}
              onClick={() => handleOptionClick(option.id)}
              disabled={isAnswerExposed}
              className={`w-full relative text-left min-h-[48px] p-3 sm:py-3.5 sm:px-4 rounded-xl border transition-all overflow-hidden flex items-center justify-between gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 active:scale-[0.99] ${borderClass}`}
            >
              {/* If answered, background percentage fill bar */}
              {isAnswerExposed && (
                <div
                  className={`absolute top-0 bottom-0 left-0 transition-all duration-700 ease-out opacity-20 pointer-events-none ${
                    isCorrect ? 'bg-emerald-500' : isSelected ? 'bg-rose-500' : 'bg-slate-400'
                  }`}
                  style={{ width: `${percent}%` }}
                />
              )}

              <div className="relative z-10 flex items-center gap-3 min-w-0 flex-1">
                <span
                  className={`w-6 h-6 rounded-md font-mono text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                    isAnswerExposed
                      ? isCorrect
                        ? 'bg-emerald-600 text-white'
                        : isSelected
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                      : 'bg-slate-100/90 group-hover:bg-blue-100 text-slate-700 group-hover:text-blue-700'
                  }`}
                >
                  {option.label}
                </span>
                <span className="text-sm leading-normal text-slate-800 break-words">
                  {option.text}
                </span>
              </div>

              {/* Status and Percentage Badge */}
              <div className="relative z-10 flex items-center gap-2 shrink-0">
                {indicatorBadge}
                {isAnswerExposed && (
                  <span className="font-mono text-xs font-semibold tabular-nums text-slate-600 pl-1">
                    {percent}%
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Surrender / Reveal Hint if not yet answered */}
      {!isAnswerExposed ? (
        <div className="flex items-center justify-between py-2 border-t border-slate-100/80 text-xs text-slate-500 flex-wrap gap-2">
          <span>Select an option to test your recall & see peer statistics.</span>
          <button
            onClick={handleRevealClick}
            className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
          >
            Reveal Key (Surrender)
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between py-2 border-t border-slate-100/80 text-xs flex-wrap gap-2">
          <div className="text-slate-500 font-mono">
            {post.stats.totalAttempts} student attempts recorded
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowExplanation(!showExplanation)}
              className="flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{showExplanation ? 'Hide Rationale' : 'View Expert Rationale'}</span>
              {showExplanation ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      )}

      {/* 5. Comprehensive Rationale Accordion */}
      {showExplanation && (
        <div className="mt-3 p-4 rounded-xl bg-white/70 backdrop-blur-md border border-white/80 shadow-xs lg:bg-slate-50 lg:border-slate-200/80 lg:backdrop-blur-none text-xs leading-relaxed space-y-3">
          <div>
            <div className="font-semibold text-slate-900 mb-1 flex items-center gap-1.5 text-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Step-by-Step Solution & Rationale</span>
            </div>
            <p className="text-slate-700 leading-normal">{post.explanation.overview}</p>
          </div>

          <div className="p-3 bg-white rounded-lg border border-slate-200/70">
            <div className="font-semibold text-blue-900 mb-1 flex items-center gap-1 text-[11px]">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Core Takeaway / Mnemonic</span>
            </div>
            <p className="text-slate-700">{post.explanation.keyTakeaway}</p>
          </div>

          {post.explanation.trapAnalysis && (
            <div>
              <div className="font-semibold text-amber-900 mb-1 flex items-center gap-1 text-[11px]">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>Distractor & Trap Analysis</span>
              </div>
              <p className="text-slate-600">{post.explanation.trapAnalysis}</p>
            </div>
          )}

          {post.explanation.sourceRef && (
            <div className="pt-2 border-t border-slate-200/70 text-[11px] text-slate-500 font-mono">
              Citation: {post.explanation.sourceRef}
            </div>
          )}
        </div>
      )}

      {/* Visual Collections Category Indicators (Active when saved) */}
      {postCollections.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap pt-2.5 pb-1 border-t border-slate-100">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 font-mono">
            <Bookmark className="w-3 h-3 text-emerald-600 fill-emerald-600" />
            In Collections:
          </span>
          {postCollections.map((col) => {
            const Icon = getCategoryIcon(col.iconName);
            const colorCls = getCategoryColorClasses(col.color);
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => {
                  setActiveCollectionId(col.id);
                  setCurrentView('collection');
                }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-all active:scale-95 hover:shadow-2xs ${colorCls.lightBg} ${colorCls.border} ${colorCls.text}`}
                title={`View all questions in ${col.name}`}
              >
                <Icon className="w-3 h-3" />
                <span>{col.name}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => openSaveModal(post)}
            className="text-[10px] text-slate-500 hover:text-emerald-700 font-semibold px-1.5 py-0.5 rounded hover:bg-slate-100 transition-colors"
            title="Manage collections for this question"
          >
            + Add / Change
          </button>
        </div>
      )}

      {/* 6. Social Action Bar (Timeline interactions) */}
      <div className="flex items-center justify-between pt-2.5 sm:pt-3 mt-2 border-t border-slate-100 text-slate-500 text-xs">
        {/* Discussion Toggle */}
        <button
          onClick={() => setShowDiscussion(!showDiscussion)}
          className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg transition-all active:scale-95 hover:text-slate-900 hover:bg-slate-100/70 min-h-[38px] ${
            showDiscussion ? 'text-blue-600 font-semibold bg-blue-50/60' : ''
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span className="font-mono tabular-nums">{postComments.length}</span>
          <span className="hidden sm:inline">Discuss</span>
        </button>

        {/* Repost / Quote */}
        <button
          onClick={() => toggleRepost(post.id)}
          className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg transition-all active:scale-95 hover:text-emerald-600 hover:bg-emerald-50/50 min-h-[38px] ${
            isReposted ? 'text-emerald-600 font-semibold bg-emerald-50/60' : ''
          }`}
          title="Share question to your study circle"
        >
          <Repeat2 className="w-4 h-4" />
          <span className="font-mono tabular-nums">{post.stats.reposts}</span>
        </button>

        {/* Like */}
        <button
          onClick={() => toggleLike(post.id)}
          className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg transition-all active:scale-95 hover:text-rose-600 hover:bg-rose-50/50 min-h-[38px] ${
            isLiked ? 'text-rose-600 font-semibold bg-rose-50/60' : ''
          }`}
        >
          <Heart className={`w-4 h-4 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
          <span className="font-mono tabular-nums">{post.stats.likes}</span>
        </button>

        {/* Bookmark / Save to Collections */}
        <button
          onClick={() => openSaveModal(post)}
          className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg transition-all active:scale-95 min-h-[38px] ${
            isBookmarked 
              ? 'text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200/60 shadow-2xs' 
              : 'text-slate-500 hover:text-emerald-700 hover:bg-emerald-50/50'
          }`}
          title={isBookmarked ? 'Saved in Collections (Click to manage)' : 'Save Question to Collection'}
        >
          <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-emerald-600 text-emerald-600' : ''}`} />
          <span className="text-xs font-medium">{isBookmarked ? (postCollections.length > 1 ? `${postCollections.length} Lists` : 'Saved') : 'Save'}</span>
        </button>

        {/* Share Link */}
        <button
          onClick={handleShareClick}
          className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-all active:scale-95 min-h-[38px]"
          title="Copy Question Link"
        >
          {copiedNotice ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
          <span className="hidden sm:inline">{copiedNotice ? 'Copied' : 'Share'}</span>
        </button>
      </div>

      {/* 7. Inline Discussion Thread */}
      {showDiscussion && (
        <div className="mt-4 pt-4 border-t border-slate-100 space-y-4">
          <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
            <span>Student Discussions & Explanations ({postComments.length})</span>
          </h4>

          {/* Add comment form */}
          <form onSubmit={handleCommentSubmit} className="flex gap-2">
            <input
              type="text"
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder="Share an elimination mnemonic, edge case, or reference..."
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 bg-slate-50/50"
            />
            <button
              type="submit"
              disabled={!commentInput.trim()}
              className="px-3 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-1 shrink-0"
            >
              <Send className="w-3 h-3" />
              <span>Post</span>
            </button>
          </form>

          {/* Comment list */}
          <div className="space-y-3 pt-1">
            {postComments.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No notes yet. Be the first to share an exam tip!</p>
            ) : (
              postComments.map((comment) => (
                <div key={comment.id} className="p-3 rounded-lg bg-slate-50/80 border border-slate-100 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-5 h-5 rounded-full ${comment.author.avatarColor} text-white font-bold text-[10px] flex items-center justify-center`}
                      >
                        {comment.author.name.charAt(0)}
                      </div>
                      <span className="font-semibold text-slate-900">{comment.author.name}</span>
                      <span className="text-[10px] text-slate-600 font-mono">@{comment.author.handle}</span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-[10px] text-slate-600">{comment.createdAt}</span>
                    </div>

                    {comment.isHelpfulTip && (
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200/60">
                        ★ High-Yield Tip
                      </span>
                    )}
                  </div>
                  <p className="text-slate-700 mt-1 pl-7 leading-normal">{comment.text}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </article>
  );
};
