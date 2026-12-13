import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Menu, 
  Pin, 
  Check, 
  CheckCheck, 
  Paperclip, 
  Send, 
  PenSquare, 
  Eye, 
  MessageSquare, 
  Share2, 
  Bookmark, 
  MoreVertical, 
  Sparkles, 
  ChevronRight, 
  ChevronDown,
  Settings, 
  ArrowLeft,
  Volume2,
  VolumeX,
  Copy,
  Lightbulb,
  X,
  CheckCircle2,
  FolderPlus,
  Folder,
  Layers,
  PanelLeftClose,
  Plus,
  Lock,
  Trash2,
  RotateCcw,
  GalleryHorizontalEnd,
  Network,
  LayoutGrid
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useMCQ } from '../context/MCQContext';
import { MCQPost, ExamStream, CollectionCategory } from '../types';
import { FilterBar } from './FilterBar';
import { FlashcardView } from './FlashcardView';
import { MindmapView } from './MindmapView';

interface TelegramViewProps {
  onOpenCreateModal: (draftText?: string) => void;
}

type ChannelFolder = 'all' | 'saved' | 'my-posts';

export const TelegramView: React.FC<TelegramViewProps> = ({ onOpenCreateModal }) => {
  const { 
    mcqs, 
    userVotes, 
    revealedExplanations, 
    voteOnMCQ, 
    revealExplanation,
    bookmarks, 
    toggleBookmark,
    collections,
    createCollection,
    toggleSaveToCollection,
    openSaveModal, 
    comments, 
    addComment,
    setIsSettingsModalOpen,
    setThemeLayout,
    smoothTheme,
    telegramWallpaper,
    currentStream,
    setCurrentStream,
    solvedStatusFilter,
    activeExamTargetFilter,
    activeSubtopicFilter,
    clearAllFilters,
    hasActiveFilters,
    isMCQOwner,
    setCurrentView,
  } = useMCQ();

  // Channel & Navigation State
  const [activeChannelId, setActiveChannelId] = useState<string>('mcq-central');
  const [activeFolder, setActiveFolder] = useState<ChannelFolder>('all');
  const [telegramSearch, setTelegramSearch] = useState('');
  const [isHeaderSearchOpen, setIsHeaderSearchOpen] = useState(false);
  const [selectedMCQForComments, setSelectedMCQForComments] = useState<string | null>(null);
  const [inlineCommentText, setInlineCommentText] = useState<{ [mcqId: string]: string }>({});
  const [showChannelDropdown, setShowChannelDropdown] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [broadcastDraft, setBroadcastDraft] = useState('');
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('chat');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 1. Sidebar Hide / Collapse State (Requested by user clicking sidebar hamburger)
  const [isSidebarHidden, setIsSidebarHidden] = useState<boolean>(false);
  const [isFlashcardMode, setIsFlashcardMode] = useState<boolean>(false);
  const [isMindmapMode, setIsMindmapMode] = useState<boolean>(false);

  // 2. Mini Saving Option State
  const [activeMiniSaveMCQId, setActiveMiniSaveMCQId] = useState<string | null>(null);
  const [miniSaveNewCategoryName, setMiniSaveNewCategoryName] = useState<string>('');

  // 3. Saved MCQ Category Management State
  const [selectedSavedCategory, setSelectedSavedCategory] = useState<string>('all');
  const [isCreatingSavedCategory, setIsCreatingSavedCategory] = useState<boolean>(false);
  const [newSavedCategoryName, setNewSavedCategoryName] = useState<string>('');
  const [newSavedCategoryColor, setNewSavedCategoryColor] = useState<string>('emerald');

  // 4. Removed channels state (MCQ Central is permanent and cannot be deleted)
  const [removedChannelIds, setRemovedChannelIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('mcq_telegram_removed_channels_v2');
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return [];
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const handleRemoveChannel = (channelId: string, channelName: string) => {
    if (channelId === 'mcq-central') {
      showToast('MCQ Central is permanent and cannot be deleted');
      return;
    }
    setRemovedChannelIds((prev) => {
      const next = Array.from(new Set([...prev, channelId]));
      try {
        localStorage.setItem('mcq_telegram_removed_channels_v2', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    if (activeChannelId === channelId) {
      setActiveChannelId('mcq-central');
      setCurrentStream('all');
    }
    showToast(`Removed "${channelName}" from chats`);
  };

  const handleRestoreAllChannels = () => {
    setRemovedChannelIds([]);
    try {
      localStorage.removeItem('mcq_telegram_removed_channels_v2');
    } catch {
      // ignore
    }
    showToast('Restored all chats');
  };

  const getCategoryColorDot = (color: string) => {
    switch (color) {
      case 'rose': return 'bg-rose-500';
      case 'amber': return 'bg-amber-500';
      case 'indigo': return 'bg-indigo-500';
      case 'purple': return 'bg-purple-500';
      case 'teal': return 'bg-teal-500';
      case 'emerald':
      default:
        return 'bg-emerald-500';
    }
  };

  // Real Dynamic Channels: MCQ Central is permanent; user can delete/manage others
  const channels = useMemo(() => {
    const getLatest = (filterFn: (m: MCQPost) => boolean) => {
      const filtered = mcqs.filter(filterFn);
      return filtered.length > 0 ? filtered[0] : null;
    };

    const getUnvotedCount = (filterFn: (m: MCQPost) => boolean) => {
      return mcqs.filter((m) => filterFn(m) && !userVotes[m.id]).length;
    };

    const latestCentral = mcqs[0] || null;
    const latestSaved = getLatest((m) => bookmarks.includes(m.id) || collections.some((c) => c.mcqIds.includes(m.id)));
    const latestMy = getLatest((m) => isMCQOwner(m));
    const latestGovt = getLatest((m) => m.stream === 'govt');
    const latestTech = getLatest((m) => m.stream === 'tech');
    const latestMed = getLatest((m) => m.stream === 'medical');
    const latestEng = getLatest((m) => m.stream === 'engineering');
    const latestBiz = getLatest((m) => m.stream === 'business');

    // Total saved across bookmarks & all collections
    const allSavedIds = new Set<string>([...bookmarks]);
    collections.forEach((c) => c.mcqIds.forEach((id) => allSavedIds.add(id)));

    return [
      {
        id: 'mcq-central',
        name: 'MCQ Central',
        category: 'main',
        avatarBg: 'bg-[#0d0d0d]',
        avatarText: 'MCQ',
        lastMessage: latestCentral ? `${latestCentral.author.name}: ${latestCentral.questionText.slice(0, 34)}...` : 'Broadcast a question to start',
        time: latestCentral ? latestCentral.createdAt : 'Live',
        isPinned: true,
        unreadCount: getUnvotedCount(() => true),
        isVerified: true,
        isPermanent: true, // Permanent chat: user CANNOT delete this
        subscriberCount: '12.8k members',
        streamFilter: 'all' as ExamStream | 'all',
      },
      {
        id: 'world-history',
        name: 'World History & Geopolitics',
        category: 'stream',
        avatarBg: 'bg-[#212121]',
        avatarText: 'WH',
        lastMessage: latestGovt ? `${latestGovt.author.name}: ${latestGovt.questionText.slice(0, 34)}...` : 'Civilizations, Treaties & Global Affairs',
        time: latestGovt ? latestGovt.createdAt : 'Daily',
        isPinned: false,
        unreadCount: getUnvotedCount((m) => m.stream === 'govt'),
        isVerified: false,
        isPermanent: false,
        subscriberCount: '8.4k members',
        streamFilter: 'govt' as ExamStream | 'all',
      },
      {
        id: 'cs-ai-systems',
        name: 'Computer Science & AI Systems',
        category: 'stream',
        avatarBg: 'bg-[#212121]',
        avatarText: 'CS',
        lastMessage: latestTech ? `${latestTech.author.name}: ${latestTech.questionText.slice(0, 34)}...` : 'Algorithms, Machine Learning & Systems',
        time: latestTech ? latestTech.createdAt : 'Daily',
        isPinned: false,
        unreadCount: getUnvotedCount((m) => m.stream === 'tech'),
        isVerified: false,
        isPermanent: false,
        subscriberCount: '15.1k members',
        streamFilter: 'tech' as ExamStream | 'all',
      },
      {
        id: 'medical-bio',
        name: 'Medical Sciences & Biology',
        category: 'stream',
        avatarBg: 'bg-[#212121]',
        avatarText: 'MD',
        lastMessage: latestMed ? `${latestMed.author.name}: ${latestMed.questionText.slice(0, 34)}...` : 'Physiology, Neuroscience & Genetics',
        time: latestMed ? latestMed.createdAt : 'Daily',
        isPinned: false,
        unreadCount: getUnvotedCount((m) => m.stream === 'medical'),
        isVerified: false,
        isPermanent: false,
        subscriberCount: '9.2k members',
        streamFilter: 'medical' as ExamStream | 'all',
      },
      {
        id: 'physics-cosmology',
        name: 'Physics, Astrophysics & Math',
        category: 'stream',
        avatarBg: 'bg-[#212121]',
        avatarText: 'PH',
        lastMessage: latestEng ? `${latestEng.author.name}: ${latestEng.questionText.slice(0, 34)}...` : 'Quantum Mechanics, Relativity & Cosmology',
        time: latestEng ? latestEng.createdAt : 'Daily',
        isPinned: false,
        unreadCount: getUnvotedCount((m) => m.stream === 'engineering'),
        isVerified: false,
        isPermanent: false,
        subscriberCount: '7.5k members',
        streamFilter: 'engineering' as ExamStream | 'all',
      },
      {
        id: 'economics-markets',
        name: 'Global Economics & Finance',
        category: 'stream',
        avatarBg: 'bg-[#212121]',
        avatarText: 'EC',
        lastMessage: latestBiz ? `${latestBiz.author.name}: ${latestBiz.questionText.slice(0, 34)}...` : 'Macroeconomics, Markets & Game Theory',
        time: latestBiz ? latestBiz.createdAt : 'Daily',
        isPinned: false,
        unreadCount: getUnvotedCount((m) => m.stream === 'business'),
        isVerified: false,
        isPermanent: false,
        subscriberCount: '6.3k members',
        streamFilter: 'business' as ExamStream | 'all',
      },
      {
        id: 'library-vault',
        name: 'Saved Questions Vault',
        category: 'personal',
        avatarBg: 'bg-[#0d0d0d]',
        avatarText: '★',
        lastMessage: latestSaved ? `Saved: ${latestSaved.questionText.slice(0, 34)}...` : `${allSavedIds.size} saved question${allSavedIds.size === 1 ? '' : 's'} across categories`,
        time: latestSaved ? latestSaved.createdAt : 'Saved',
        isPinned: false,
        unreadCount: allSavedIds.size,
        isVerified: false,
        isPermanent: false, // User CAN remove this chat
        subscriberCount: `${collections.length} categories`,
        streamFilter: 'all' as ExamStream | 'all',
      },
      {
        id: 'my-questions',
        name: 'My Broadcasted Questions',
        category: 'personal',
        avatarBg: 'bg-[#0d0d0d]',
        avatarText: 'ME',
        lastMessage: latestMy ? `Published: ${latestMy.questionText.slice(0, 34)}...` : 'Questions you contributed to peers',
        time: latestMy ? latestMy.createdAt : 'Mine',
        isPinned: false,
        unreadCount: 0,
        isVerified: false,
        isPermanent: false, // User CAN remove this chat
        subscriberCount: 'Author',
        streamFilter: 'all' as ExamStream | 'all',
      },
    ];
  }, [mcqs, bookmarks, collections, userVotes]);

  // Filter channels by folder tab, search & removed status (MCQ Central is permanent)
  const visibleChannels = useMemo(() => {
    return channels.filter((ch) => {
      // Permanent channel is never removed
      if (!ch.isPermanent && removedChannelIds.includes(ch.id)) {
        return false;
      }

      if (activeFolder === 'saved' && ch.id !== 'library-vault') return false;
      if (activeFolder === 'my-posts' && ch.id !== 'my-questions') return false;

      if (telegramSearch.trim()) {
        const q = telegramSearch.toLowerCase();
        return ch.name.toLowerCase().includes(q) || ch.lastMessage.toLowerCase().includes(q);
      }
      return true;
    });
  }, [channels, removedChannelIds, activeFolder, telegramSearch]);

  const activeChannel = channels.find((c) => c.id === activeChannelId && (c.isPermanent || !removedChannelIds.includes(c.id))) || channels[0];

  // Filter live MCQs based on active channel, category filter, and search
  const displayedMCQs = useMemo(() => {
    return mcqs.filter((m) => {
      // Stream filter
      if (activeChannel.streamFilter !== 'all' && m.stream !== activeChannel.streamFilter) {
        return false;
      }
      // Library vault filter (with Category support)
      if (activeChannelId === 'library-vault') {
        if (selectedSavedCategory === 'all') {
          const isBookmarked = bookmarks.includes(m.id);
          const isInAnyCollection = collections.some((c) => c.mcqIds.includes(m.id));
          if (!isBookmarked && !isInAnyCollection) return false;
        } else {
          const targetCol = collections.find((c) => c.id === selectedSavedCategory);
          if (!targetCol || !targetCol.mcqIds.includes(m.id)) return false;
        }
      }
      // My questions filter
      if (activeChannelId === 'my-questions') {
        if (!m.userCreated) return false;
      }
      // Solved status diagnostic filter
      if (solvedStatusFilter !== 'all') {
        const userChoice = userVotes[m.id];
        if (solvedStatusFilter === 'unsolved' && userChoice) return false;
        if (solvedStatusFilter === 'correct' && (!userChoice || userChoice !== m.correctOptionId)) return false;
        if (solvedStatusFilter === 'incorrect' && (!userChoice || userChoice === m.correctOptionId)) return false;
      }
      // Exam Target filter
      if (activeExamTargetFilter !== 'all' && m.examTarget !== activeExamTargetFilter) {
        return false;
      }
      // Subtopic filter
      if (activeSubtopicFilter !== 'all' && m.subTopic !== activeSubtopicFilter) {
        return false;
      }
      // Search query filter
      if (telegramSearch.trim()) {
        const q = telegramSearch.toLowerCase();
        return (
          m.questionText.toLowerCase().includes(q) ||
          m.examTarget.toLowerCase().includes(q) ||
          m.subTopic.toLowerCase().includes(q) ||
          m.author.name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [
    mcqs, 
    activeChannel, 
    activeChannelId, 
    selectedSavedCategory, 
    bookmarks, 
    collections, 
    telegramSearch,
    userVotes,
    solvedStatusFilter,
    activeExamTargetFilter,
    activeSubtopicFilter
  ]);

  const getWallpaperBackground = () => {
    if (smoothTheme === 'telegram' || telegramWallpaper === 'telegram') {
      return 'smooth-canvas-telegram bg-[#dce6f0]';
    }
    return 'smooth-canvas-whatsapp bg-[#efeae2]';
  };

  const handleVote = (mcq: MCQPost, optionId: string) => {
    if (userVotes[mcq.id]) return;
    voteOnMCQ(mcq.id, optionId);
    revealExplanation(mcq.id);

    if (optionId === mcq.correctOptionId) {
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
        });
      } catch {
        // no-op
      }
    }
  };

  const handleAddComment = (mcqId: string) => {
    const text = inlineCommentText[mcqId];
    if (!text || !text.trim()) return;
    addComment(mcqId, text.trim());
    setInlineCommentText((prev) => ({ ...prev, [mcqId]: '' }));
    showToast('Comment posted to discussion thread');
  };

  const handleShareMCQ = (mcq: MCQPost) => {
    const shareText = `[${mcq.examTarget}] ${mcq.questionText}\n\nSolve this MCQ on MCQ Central!`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText);
      showToast('MCQ copied to clipboard!');
    }
  };

  const handleBroadcastSend = () => {
    const draft = broadcastDraft.trim();
    onOpenCreateModal(draft);
    setBroadcastDraft('');
  };

  // Create category directly from Saved Questions Channel
  const handleCreateCategoryFromSaved = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSavedCategoryName.trim()) return;
    const newId = createCollection(newSavedCategoryName.trim(), newSavedCategoryColor, 'folder');
    setNewSavedCategoryName('');
    setIsCreatingSavedCategory(false);
    setSelectedSavedCategory(newId);
    showToast(`Category created! Save questions to it anytime.`);
  };

  // Create category directly from the Mini Save Popover
  const handleCreateAndSaveFromMini = (mcqId: string) => {
    const catName = miniSaveNewCategoryName.trim();
    if (!catName) return;
    const newId = createCollection(catName, 'emerald', 'folder');
    toggleSaveToCollection(mcqId, newId);
    setMiniSaveNewCategoryName('');
    showToast(`Created "${catName}" and saved question! ✨`);
    try {
      confetti({
        particleCount: 35,
        spread: 50,
        origin: { y: 0.6 },
      });
    } catch {
      // no-op
    }
  };

  if (isMindmapMode) {
    return (
      <div className="fixed inset-0 z-30 bg-white overflow-hidden">
        <MindmapView
          onOpenCreateModal={() => onOpenCreateModal()}
          embedded
          customDeck={displayedMCQs}
          onSwitchToArena={() => {
            setIsMindmapMode(false);
            setIsFlashcardMode(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className={`fixed inset-0 z-30 flex overflow-hidden ${getWallpaperBackground()} font-sans select-none transition-colors duration-200`}>

      {/* Backdrop for closing active Mini Save Popover */}
      {activeMiniSaveMCQId && (
        <div 
          className="fixed inset-0 z-40 bg-transparent"
          onClick={() => setActiveMiniSaveMCQId(null)}
        />
      )}

      {/* Floating Telegram Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-3 duration-200">
          <div className="bg-slate-900/90 text-white text-xs px-4 py-2.5 rounded-full shadow-2xl border border-white/20 flex items-center gap-2 backdrop-blur-md">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span className="font-medium">{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Container holding the floating Telegram Web panels with smooth layout transition */}
      <div className="relative z-10 w-full h-full flex p-2 sm:p-3 max-w-[1600px] mx-auto overflow-hidden">
        
        {/* LEFT COLUMN: Channels & Direct Messages Panel with smooth sliding drawer transition */}
        <div 
          className={`shrink-0 overflow-hidden transition-[margin,opacity] duration-300 ease-in-out flex flex-col h-full ${
            isSidebarHidden 
              ? '-ml-[336px] sm:-ml-[368px] md:-ml-[384px] lg:-ml-[400px] opacity-0 pointer-events-none mr-0' 
              : 'ml-0 opacity-100 mr-2 sm:mr-3'
          } ${mobileView === 'list' ? 'max-md:w-full' : 'max-md:hidden'}`}
        >
          <div className="w-80 sm:w-88 md:w-92 lg:w-96 bg-white rounded-2xl shadow-xl border border-slate-200/60 overflow-hidden flex flex-col h-full relative">
            {/* Top Bar: Hamburger (Hide Sidebar Toggle), Search Box, Desk View Switcher */}
            <div className="p-2.5 sm:p-3 border-b border-slate-100 flex items-center gap-2 bg-white">
              {/* Clicking this button collapses/hides the left side features as requested */}
              <button
                type="button"
                onClick={() => setIsSidebarHidden(true)}
                className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors shrink-0 group relative"
                title="Hide sidebar channels (distraction-free mode)"
              >
                <Menu className="w-5 h-5" />
                <span className="sr-only">Hide sidebar</span>
              </button>

              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={telegramSearch}
                  onChange={(e) => setTelegramSearch(e.target.value)}
                  placeholder="Search questions or channels"
                  className="w-full pl-9 pr-7 py-1.5 bg-[#F4F4F5] rounded-xl text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                {telegramSearch && (
                  <button
                    type="button"
                    onClick={() => setTelegramSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Quick Switch to Modern Study Desk View */}
              <button
                type="button"
                onClick={() => setThemeLayout('desk')}
                className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl transition-colors shrink-0 flex items-center gap-1"
                title="Switch back to Modern Study Desk View"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>

            {/* Folder Filter Tabs (Telegram Category Pills) */}
            <div className="px-2.5 py-1.5 border-b border-slate-100 flex items-center gap-1 overflow-x-auto scrollbar-none bg-slate-50/50">
              <button
                type="button"
                onClick={() => setActiveFolder('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeFolder === 'all'
                    ? 'bg-[#0d0d0d] text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-200/60'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setActiveFolder('saved')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1 ${
                  activeFolder === 'saved'
                    ? 'bg-[#0d0d0d] text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-200/60'
                }`}
              >
                <span>Saved</span>
                {bookmarks.length > 0 && (
                  <span className={`px-1 rounded-full text-[10px] ${activeFolder === 'saved' ? 'bg-white/30 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {bookmarks.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveFolder('my-posts')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeFolder === 'my-posts'
                    ? 'bg-[#0d0d0d] text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-200/60'
                }`}
              >
                My MCQs
              </button>
            </div>

            {/* Channels List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100/60 scrollbar-none">
              {visibleChannels.map((ch) => {
                const isSelected = activeChannelId === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setActiveChannelId(ch.id);
                      if (ch.streamFilter !== 'all') {
                        setCurrentStream(ch.streamFilter);
                      }
                      setMobileView('chat');
                    }}
                    className={`w-full p-3 text-left flex items-start gap-3 transition-colors relative group ${
                      isSelected 
                        ? 'bg-[#0d0d0d] text-white' 
                        : 'hover:bg-slate-50 text-slate-900'
                    }`}
                  >
                    {/* Channel Avatar */}
                    <div className={`w-12 h-12 rounded-full ${ch.avatarBg} text-white flex items-center justify-center font-bold text-xs sm:text-sm shadow-2xs shrink-0`}>
                      {ch.avatarText}
                    </div>

                    {/* Channel Meta */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className={`text-xs sm:text-sm font-semibold truncate ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                          {ch.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0 ml-1">
                          {ch.isVerified && (
                            <CheckCheck className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-blue-500'}`} />
                          )}
                          <span className={`text-[10px] font-mono ${isSelected ? 'text-white/80' : 'text-slate-400'}`}>
                            {ch.time}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between mt-0.5">
                        <p className={`text-xs truncate max-w-[170px] ${isSelected ? 'text-white/90 font-medium' : 'text-slate-500'}`}>
                          {ch.lastMessage}
                        </p>

                        <div className="flex items-center gap-1.5 shrink-0 ml-1">
                          {/* Permanent Chat Badge on MCQ Central */}
                          {ch.isPermanent && (
                            <span 
                              className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold flex items-center gap-0.5 shadow-2xs ${
                                isSelected ? 'bg-white/25 text-white' : 'bg-blue-50 text-blue-700 border border-blue-200'
                              }`}
                              title="MCQ Central is permanent and cannot be deleted"
                            >
                              <Lock className="w-2.5 h-2.5" />
                              <span>Permanent</span>
                            </span>
                          )}

                          {/* Delete/Remove button on all non-permanent chats */}
                          {!ch.isPermanent && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveChannel(ch.id, ch.name);
                              }}
                              className={`p-1 rounded-md transition-colors ${
                                isSelected 
                                  ? 'text-white/80 hover:bg-white/20 hover:text-white' 
                                  : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                              }`}
                              title={`Delete / Remove ${ch.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {ch.unreadCount > 0 && !isSelected && (
                            <span className="px-1.5 py-0.2 bg-[#0d0d0d] text-white rounded-full font-mono text-[10px] font-bold">
                              {ch.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}

              {visibleChannels.length === 0 && (
                <div className="p-6 text-center text-slate-400 text-xs">
                  No channels match your filter.
                </div>
              )}

              {/* Restore removed chats link if any were removed */}
              {removedChannelIds.length > 0 && (
                <div className="p-2 text-center border-t border-slate-100/60">
                  <button
                    type="button"
                    onClick={handleRestoreAllChannels}
                    className="text-[11px] text-[#0d0d0d] hover:underline inline-flex items-center gap-1 font-medium"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Restore removed chats</span>
                  </button>
                </div>
              )}
            </div>

            {/* Floating Pencil Action Button (FAB) at Bottom Right */}
            <button
              type="button"
              onClick={() => onOpenCreateModal()}
              className="absolute bottom-5 right-5 w-13 h-13 rounded-full bg-[#0d0d0d] hover:bg-[#000000] text-white shadow-xl flex items-center justify-center transition-transform hover:scale-105 active:scale-95 z-20 group"
              title="Create and broadcast new MCQ"
            >
              <PenSquare className="w-6 h-6 stroke-[2.2]" />
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: Telegram Channel Stream & Message Thread with smooth expansion */}
        <div 
          className={`flex-1 flex flex-col h-full min-w-0 relative transition-all duration-300 ease-in-out ${
            mobileView === 'chat' ? 'flex' : 'hidden md:flex'
          }`}
        >
          {/* Top Channel Header Bar (Floating Pill) */}
          <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-md border border-slate-200/60 px-4 py-2.5 flex items-center justify-between shrink-0 mb-2">
            <div className="flex items-center gap-3 min-w-0">
              {/* Mobile Back Button */}
              <button
                type="button"
                onClick={() => setMobileView('list')}
                className="md:hidden p-1.5 text-slate-500 hover:text-slate-800 rounded-lg"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              {/* Show Sidebar Toggle (appears smoothly when sidebar is collapsed) */}
              {isSidebarHidden && (
                <button
                  type="button"
                  onClick={() => setIsSidebarHidden(false)}
                  className="hidden md:flex p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors shrink-0"
                  title="Show Channels"
                  aria-label="Show Channels"
                >
                  <Menu className="w-5 h-5 text-slate-700" />
                </button>
              )}

              <div className={`w-10 h-10 rounded-full ${activeChannel.avatarBg} text-white flex items-center justify-center font-bold text-xs shadow-2xs shrink-0`}>
                {activeChannel.avatarText}
              </div>

              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate flex items-center gap-1.5">
                  <span>{activeChannel.name}</span>
                  {activeChannel.isVerified && (
                    <CheckCheck className="w-3.5 h-3.5 text-[#0d0d0d] shrink-0" />
                  )}
                  {activeChannel.isPermanent && (
                    <span 
                      className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-blue-100 text-blue-800 border border-blue-200 shadow-2xs shrink-0 flex items-center gap-0.5"
                      title="Permanent Core Chat - Cannot be deleted"
                    >
                      <Lock className="w-2.5 h-2.5" />
                      <span>Permanent</span>
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-slate-500 truncate">
                  {displayedMCQs.length} question{displayedMCQs.length === 1 ? '' : 's'} · {activeChannel.subscriberCount}
                </p>
              </div>
            </div>

            {/* In-Header Search & Actions */}
            <div className="flex items-center gap-1 text-slate-600 relative">
              {isHeaderSearchOpen ? (
                <div className="flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-xl">
                  <Search className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={telegramSearch}
                    onChange={(e) => setTelegramSearch(e.target.value)}
                    placeholder="Search in channel..."
                    autoFocus
                    className="w-28 sm:w-44 bg-transparent text-xs text-slate-800 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setTelegramSearch('');
                      setIsHeaderSearchOpen(false);
                    }}
                    className="text-slate-400 hover:text-slate-600 p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button 
                  type="button"
                  onClick={() => setIsHeaderSearchOpen(true)}
                  className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
                  title="Search Messages"
                >
                  <Search className="w-4 h-4" />
                </button>
              )}

              {/* Toggle between Live Arena, Flashcards, and Mindmap */}
              <button
                type="button"
                onClick={() => {
                  setIsMindmapMode(false);
                  setIsFlashcardMode((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-xl border transition-colors ${
                  isFlashcardMode
                    ? 'bg-[#282828] text-white border-[#282828]'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200/80'
                }`}
                title="Switch between Live MCQ Arena and NotebookLM Flashcards"
              >
                <GalleryHorizontalEnd className="w-3.5 h-3.5" />
                <span>Flashcards</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsFlashcardMode(false);
                  setIsMindmapMode((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-xl border transition-colors ${
                  isMindmapMode
                    ? 'bg-[#0d0d0d] text-white border-[#0d0d0d]'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200/80'
                }`}
                title="Switch to Mindmap (Links MCQs by matched Year & related word threads)"
              >
                <Network className="w-3.5 h-3.5 text-amber-600" />
                <span>Mindmap</span>
              </button>

              {/* Return to SuperApp Home (All Apps) */}
              <button
                type="button"
                onClick={() => setCurrentView('home')}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200/80 rounded-xl transition-colors"
                title="Back to SuperApp Home (All Apps)"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">All Apps</span>
              </button>

              {/* Toggle to Desk View */}
              <button 
                type="button"
                onClick={() => setThemeLayout('desk')}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 rounded-xl transition-colors"
                title="Switch back to Modern Study Desk view"
              >
                <span>Study Desk</span>
              </button>

              <button 
                type="button"
                onClick={() => setIsSettingsModalOpen(true)}
                className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
                title="View Settings & Wallpaper"
              >
                <Settings className="w-4 h-4" />
              </button>

              <div className="relative">
                <button 
                  type="button"
                  onClick={() => setShowChannelDropdown(!showChannelDropdown)}
                  className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
                  title="More Options"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {showChannelDropdown && (
                  <div 
                    className="absolute right-0 top-full mt-1 w-52 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-40 animate-in fade-in"
                    onClick={() => setShowChannelDropdown(false)}
                  >
                    <button
                      type="button"
                      onClick={() => setIsSidebarHidden(!isSidebarHidden)}
                      className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      {isSidebarHidden ? <Menu className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
                      <span>{isSidebarHidden ? 'Show Left Sidebar' : 'Hide Left Sidebar'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMuted(!isMuted);
                        showToast(isMuted ? 'Notifications unmuted' : 'Notifications muted');
                      }}
                      className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      {isMuted ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                      <span>{isMuted ? 'Unmute Notifications' : 'Mute Notifications'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (navigator.clipboard) {
                          navigator.clipboard.writeText(window.location.href);
                          showToast('Channel link copied to clipboard');
                        }
                      }}
                      className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Channel Link</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemeLayout('desk')}
                      className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Switch to Study Desk View</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsSettingsModalOpen(true)}
                      className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Change Wallpaper</span>
                    </button>

                    {/* Permanent chat notice or Delete chat option */}
                    {activeChannel.isPermanent ? (
                      <div className="px-3 py-2 text-xs text-blue-700 bg-blue-50/70 flex items-center gap-2 border-t border-slate-100 font-medium">
                        <Lock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>Permanent (Cannot Delete)</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRemoveChannel(activeChannel.id, activeChannel.name)}
                        className="w-full px-3 py-2 text-left text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 border-t border-slate-100 font-medium transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                        <span>Remove this Chat</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto px-1 sm:px-4 py-2 space-y-3.5 scrollbar-none">
            
            {/* Dynamic Date Pill in Telegram Blue */}
            <div className="flex justify-center">
              <span className="px-3.5 py-1 rounded-full bg-[#0d0d0d]/85 backdrop-blur-xs text-white text-[11px] font-semibold shadow-xs">
                {activeChannel.name} · Community Feed
              </span>
            </div>

            {/* Telegram Blue Pinned Channel Banner (Matching User Reference Image) */}
            <div className="bg-gradient-to-r from-[#0d0d0d] via-[#171717] to-[#000000] text-white rounded-2xl p-3 sm:p-3.5 shadow-md border border-blue-300/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-xs text-white flex items-center justify-center shrink-0">
                  <Pin className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono font-bold tracking-wider uppercase text-blue-100 flex items-center gap-1.5">
                    <span>Pinned Announcement</span>
                    <span className="w-1 h-1 rounded-full bg-blue-200" />
                    <span>{activeChannel.name}</span>
                  </div>
                  <p className="text-xs font-semibold truncate text-white mt-0.5">
                    Live peer MCQs · Choose an option to vote, unlock community distributions & diagnostic rationale
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenCreateModal()}
                className="shrink-0 hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-[#0d0d0d] hover:bg-blue-50 rounded-xl text-xs font-bold transition-all shadow-xs active:scale-95"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Broadcast</span>
              </button>
            </div>

            {/* Multi-Row Interactive Filter Bar (Diagnostic Status, Exam Scope, Contextual Topics) */}
            <FilterBar variant="telegram" className="rounded-2xl shadow-xs border border-blue-200/50" />

            {/* SAVED QUESTIONS CATEGORY MANAGEMENT BAR (When inside Saved Questions Vault) */}
            {activeChannelId === 'library-vault' && (
              <div className="bg-white rounded-2xl p-3.5 shadow-sm border border-amber-200/80 space-y-2.5 mb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-xs">
                      ★
                    </span>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">
                        Saved Questions & Custom Categories
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Filter by category or create a new category to organize your revision
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsCreatingSavedCategory(!isCreatingSavedCategory)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#0d0d0d] hover:bg-[#000000] text-white shadow-2xs transition-all active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Category</span>
                  </button>
                </div>

                {/* Inline Category Creator Form */}
                {isCreatingSavedCategory && (
                  <form onSubmit={handleCreateCategoryFromSaved} className="pt-2 border-t border-slate-100 space-y-2 animate-in fade-in">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        value={newSavedCategoryName}
                        onChange={(e) => setNewSavedCategoryName(e.target.value)}
                        placeholder="Enter new category name (e.g. Tough Formulas, Polity Traps)..."
                        autoFocus
                        className="flex-1 px-3 py-1.5 text-xs bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />

                      {/* Color Picker Dots */}
                      <div className="flex items-center gap-1.5 px-2">
                        {['emerald', 'amber', 'rose', 'indigo', 'purple', 'teal'].map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setNewSavedCategoryColor(color)}
                            className={`w-5 h-5 rounded-full ${getCategoryColorDot(color)} transition-transform ${
                              newSavedCategoryColor === color ? 'ring-2 ring-slate-800 scale-110' : 'opacity-70 hover:opacity-100'
                            }`}
                          />
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="submit"
                          disabled={!newSavedCategoryName.trim()}
                          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-xl text-xs font-bold transition-colors"
                        >
                          Save Category
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsCreatingSavedCategory(false)}
                          className="px-2.5 py-1.5 text-slate-500 hover:text-slate-800 rounded-xl text-xs font-medium"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* Category Filter Pills Bar */}
                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedSavedCategory('all')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                      selectedSavedCategory === 'all'
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    ★ All Saved ({bookmarks.length})
                  </button>

                  {collections.map((col) => {
                    const isSelected = selectedSavedCategory === col.id;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => setSelectedSavedCategory(col.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-slate-900 text-white shadow-2xs'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${getCategoryColorDot(col.color)}`} />
                        <span>{col.name}</span>
                        <span className={`px-1 py-0.2 rounded-full text-[10px] ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-600'}`}>
                          {col.mcqIds.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* DYNAMIC LIVE MCQ MESSAGES, NOTEBOOKLM FLASHCARDS, OR MINDMAP */}
            {isMindmapMode ? (
              <MindmapView
                onOpenCreateModal={() => onOpenCreateModal()}
                embedded
                customDeck={displayedMCQs}
                onSwitchToArena={() => {
                  setIsMindmapMode(false);
                  setIsFlashcardMode(false);
                }}
                onSwitchToFlashcards={() => {
                  setIsMindmapMode(false);
                  setIsFlashcardMode(true);
                }}
              />
            ) : isFlashcardMode ? (
              <FlashcardView
                onOpenCreateModal={() => onOpenCreateModal()}
                embedded
                customDeck={displayedMCQs}
                onSwitchToArena={() => setIsFlashcardMode(false)}
                onSwitchToMindmap={() => {
                  setIsFlashcardMode(false);
                  setIsMindmapMode(true);
                }}
              />
            ) : (
            displayedMCQs.map((post) => {
              const selectedOptionId = userVotes[post.id];
              const isVoted = Boolean(selectedOptionId);
              const isRevealed = Boolean(revealedExplanations[post.id]);
              const isAnswerExposed = isVoted || isRevealed;
              const postComments = comments[post.id] || [];
              const isSaved = bookmarks.includes(post.id);
              const postOptions = post.options || [];
              const totalVotes = postOptions.reduce((s, o) => s + (o.votesCount || 0), 0);
              const postSavedCollections = collections.filter((c) => c.mcqIds.includes(post.id));

              return (
                <div key={post.id} className="flex justify-start">
                  <div className="max-w-2xl w-full bg-white rounded-2xl p-4 shadow-sm border border-slate-200/60 space-y-3 text-xs relative">
                    
                    {/* Header: Author / Channel Handle, Exam Target & Subtopic Tag */}
                    <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                      <div className="flex items-center gap-2 min-w-0">
                        {/* Telegram Channel / Author Handle */}
                        <div className="font-bold text-[#0d0d0d] text-xs flex items-center gap-1 truncate">
                          <span>{post.author.name}</span>
                          {post.author.verifiedMentor && (
                            <CheckCheck className="w-3 h-3 text-[#0d0d0d] inline shrink-0" />
                          )}
                        </div>

                        <span className="text-slate-300">·</span>

                        <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-700 truncate">
                          <span className="font-semibold text-slate-800">{post.examTarget}</span>
                          <span className="text-slate-300">/</span>
                          <span className="text-slate-500 font-medium truncate">{post.subTopic}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        {/* Lightbulb: peek explanation anytime */}
                        <button
                          type="button"
                          onClick={() => revealExplanation(post.id)}
                          className={`p-1 rounded-lg transition-colors ${
                            isRevealed
                              ? 'text-amber-600 bg-amber-50'
                              : 'text-slate-400 hover:text-amber-600 hover:bg-amber-50/50'
                          }`}
                          title="Show Explanation Rationale"
                        >
                          <Lightbulb className="w-3.5 h-3.5" />
                        </button>

                        {/* MINI SAVING BUTTON & POPOVER (Requested by user) */}
                        <div className="relative inline-block">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMiniSaveMCQId(activeMiniSaveMCQId === post.id ? null : post.id);
                            }}
                            className={`inline-flex items-center gap-1 px-2 py-0.8 rounded-lg text-[11px] font-semibold border transition-all active:scale-95 shadow-2xs ${
                              postSavedCollections.length > 0 || isSaved
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800'
                            }`}
                            title="Save to categories"
                          >
                            <Bookmark className={`w-3 h-3 ${postSavedCollections.length > 0 || isSaved ? 'fill-emerald-600 text-emerald-600' : 'text-slate-400'}`} />
                            <span>{postSavedCollections.length > 0 ? `Saved (${postSavedCollections.length})` : 'Save'}</span>
                            <ChevronDown className="w-2.5 h-2.5 text-slate-400" />
                          </button>

                          {/* Mini Saving Popover Dropdown */}
                          {activeMiniSaveMCQId === post.id && (
                            <div 
                              className="absolute right-0 top-full mt-1.5 w-72 sm:w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 p-3.5 z-50 animate-in fade-in zoom-in-95 duration-150"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                                <div className="flex items-center gap-1.5 font-bold text-xs text-slate-900">
                                  <Bookmark className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Save to Category</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setActiveMiniSaveMCQId(null)}
                                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Checklist of all user categories */}
                              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-semibold mb-1">
                                Select Categories:
                              </p>
                              <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                                {collections.map((col) => {
                                  const isItemSaved = col.mcqIds.includes(post.id);
                                  return (
                                    <button
                                      key={col.id}
                                      type="button"
                                      onClick={() => {
                                        toggleSaveToCollection(post.id, col.id);
                                        showToast(isItemSaved ? `Removed from ${col.name}` : `Saved to ${col.name}! ✨`);
                                      }}
                                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors ${
                                        isItemSaved 
                                          ? 'bg-emerald-50 text-emerald-950 font-bold border border-emerald-200' 
                                          : 'hover:bg-slate-50 text-slate-700 border border-transparent'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2 truncate">
                                        <span className={`w-2.5 h-2.5 rounded-full ${getCategoryColorDot(col.color)}`} />
                                        <span className="truncate">{col.name}</span>
                                      </div>
                                      {isItemSaved ? (
                                        <span className="w-4 h-4 rounded-md bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold">
                                          ✓
                                        </span>
                                      ) : (
                                        <span className="w-4 h-4 rounded-md border border-slate-300" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>

                              {/* Inline Quick "Create Category" */}
                              <div className="mt-3 pt-2.5 border-t border-slate-100">
                                <p className="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-semibold mb-1.5">
                                  + Create New Category:
                                </p>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={miniSaveNewCategoryName}
                                    onChange={(e) => setMiniSaveNewCategoryName(e.target.value)}
                                    placeholder="e.g. Physics Traps"
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleCreateAndSaveFromMini(post.id);
                                      }
                                    }}
                                    className="flex-1 px-2.5 py-1.5 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleCreateAndSaveFromMini(post.id)}
                                    disabled={!miniSaveNewCategoryName.trim()}
                                    className="px-3 py-1.5 bg-[#0d0d0d] hover:bg-[#000000] disabled:opacity-40 text-white rounded-lg text-xs font-bold transition-all shrink-0 active:scale-95"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>

                              {/* Full Modal Access */}
                              <div className="pt-2 mt-2 border-t border-slate-100 text-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMiniSaveMCQId(null);
                                    openSaveModal(post);
                                  }}
                                  className="text-[11px] text-emerald-700 hover:text-emerald-900 font-semibold hover:underline"
                                >
                                  Manage categories, colors & icons →
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Share Question */}
                        <button
                          type="button"
                          onClick={() => handleShareMCQ(post)}
                          className="p-1 text-slate-400 hover:text-blue-600 rounded transition-colors"
                          title="Copy MCQ to clipboard"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Category Tags (Displays which categories this MCQ belongs to) */}
                    {postSavedCollections.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {postSavedCollections.map((col) => (
                          <button
                            key={col.id}
                            type="button"
                            onClick={() => {
                              setActiveChannelId('library-vault');
                              setSelectedSavedCategory(col.id);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-semibold transition-colors"
                            title={`View questions in ${col.name}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${getCategoryColorDot(col.color)}`} />
                            <span>{col.name}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Quiz Type indicator */}
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                      <span className="font-semibold text-slate-600">Anonymous Quiz</span>
                      <span>Difficulty: {post.difficulty}</span>
                    </div>

                    {/* Question Statement */}
                    <div className="text-xs sm:text-sm font-semibold text-slate-900 leading-relaxed whitespace-pre-line">
                      {post.questionText}
                    </div>

                    {post.codeSnippet && (
                      <pre className="p-2.5 rounded-xl bg-slate-900 text-[#e5e5e5] text-xs font-mono overflow-x-auto">
                        {post.codeSnippet}
                      </pre>
                    )}

                    {/* Telegram Quiz Poll Options */}
                    <div className="space-y-1.5 pt-1">
                      {postOptions.map((opt) => {
                        const isThisCorrect = post.correctOptionId === opt.id;
                        const isThisUserPick = selectedOptionId === opt.id;
                        const pct = totalVotes > 0 ? Math.round(((opt.votesCount || 0) / totalVotes) * 100) : 0;

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={isAnswerExposed}
                            onClick={() => handleVote(post, opt.id)}
                            className={`w-full text-left p-2.5 rounded-xl border transition-all relative overflow-hidden flex items-center justify-between gap-3 ${
                              !isAnswerExposed
                                ? 'bg-white hover:bg-slate-50 border-slate-200/80 active:scale-[0.99] cursor-pointer'
                                : isThisCorrect
                                ? 'bg-emerald-50/90 border-emerald-400 text-emerald-950 font-bold'
                                : isThisUserPick
                                ? 'bg-rose-50 border-rose-300 text-rose-950'
                                : 'bg-slate-50 border-slate-200 text-slate-600 opacity-80'
                            }`}
                          >
                            {/* Quiz Percentage Fill Bar */}
                            {isAnswerExposed && (
                              <div
                                className={`absolute left-0 top-0 bottom-0 opacity-15 transition-all duration-700 ${
                                  isThisCorrect ? 'bg-emerald-600' : isThisUserPick ? 'bg-rose-600' : 'bg-slate-400'
                                }`}
                                style={{ width: `${Math.max(4, pct)}%` }}
                              />
                            )}

                            <div className="flex items-center gap-2.5 relative z-10 min-w-0">
                              {/* Telegram Poll Radio Bubble */}
                              <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border text-[10px] font-bold font-mono transition-all ${
                                !isAnswerExposed
                                  ? 'border-slate-300 bg-white text-slate-600'
                                  : isThisCorrect
                                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-2xs'
                                  : isThisUserPick
                                  ? 'border-rose-600 bg-rose-600 text-white'
                                  : 'border-slate-300 bg-slate-100 text-slate-400'
                              }`}>
                                {isAnswerExposed && isThisCorrect ? (
                                  '✓'
                                ) : isAnswerExposed && isThisUserPick ? (
                                  '✕'
                                ) : (
                                  opt.label
                                )}
                              </div>

                              <span className="truncate">{opt.text}</span>
                            </div>

                            {/* Percentage Label */}
                            {isAnswerExposed && (
                              <span className="text-[11px] font-mono font-bold shrink-0 relative z-10">
                                {pct}%
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Explanation Reveal Accordion */}
                    {isAnswerExposed && post.explanation && (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs animate-in fade-in">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <Lightbulb className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Solution Rationale:</span>
                        </div>
                        <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                          {post.explanation.overview}
                        </p>
                        {post.explanation.keyTakeaway && (
                          <p className="text-emerald-900 bg-emerald-50/70 p-2 rounded-lg border border-emerald-200/60 font-medium text-[11px]">
                            💡 <strong>Core Takeaway:</strong> {post.explanation.keyTakeaway}
                          </p>
                        )}
                        {post.explanation.trapAnalysis && (
                          <p className="text-amber-800 bg-amber-50/70 p-2 rounded-lg border border-amber-200/60 text-[11px]">
                            ⚠️ <strong>Distractor Trap:</strong> {post.explanation.trapAnalysis}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Message Footer: View Count, Timestamp, and Mini Save Option */}
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[10px] text-slate-400">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-500">
                          {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
                        </span>
                        <span>·</span>
                        <span className="font-bold text-slate-600">{post.stream.toUpperCase()}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Mini Saving Option appear in the live button bar (Requested by user) */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMiniSaveMCQId(activeMiniSaveMCQId === post.id ? null : post.id);
                          }}
                          className="text-[10px] text-slate-500 hover:text-emerald-700 font-medium flex items-center gap-0.5 px-1.5 py-0.5 rounded hover:bg-slate-100"
                        >
                          <Bookmark className="w-3 h-3" />
                          <span>{postSavedCollections.length > 0 ? 'Categories' : 'Save'}</span>
                        </button>

                        <div className="flex items-center gap-1">
                          <span>{post.stats.totalAttempts + 14}</span>
                          <Eye className="w-3 h-3" />
                          <span>{post.createdAt}</span>
                        </div>
                      </div>
                    </div>

                    {/* Telegram "Leave a comment" Button */}
                    <button
                      type="button"
                      onClick={() => setSelectedMCQForComments(selectedMCQForComments === post.id ? null : post.id)}
                      className="w-full mt-1 py-1.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-between text-xs font-semibold text-[#0d0d0d] transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <MessageSquare className="w-3.5 h-3.5 text-[#0d0d0d]" />
                        <span>Discussion ({postComments.length})</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>

                    {/* Inline Comment Thread (Expanded) */}
                    {selectedMCQForComments === post.id && (
                      <div className="pt-2 border-t border-slate-100 space-y-2 animate-in fade-in">
                        {postComments.length > 0 ? (
                          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                            {postComments.map((c) => (
                              <div key={c.id} className="p-2 rounded-lg bg-slate-50 text-[11px] text-slate-700">
                                <span className="font-bold text-slate-900 mr-1">{c.author.name}:</span>
                                <span>{c.text}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-400 italic">No comments yet. Share your study note or formula!</p>
                        )}

                        {/* Comment Input */}
                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            type="text"
                            value={inlineCommentText[post.id] || ''}
                            onChange={(e) => setInlineCommentText({ ...inlineCommentText, [post.id]: e.target.value })}
                            placeholder="Write a comment..."
                            className="flex-1 px-2.5 py-1.5 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleAddComment(post.id);
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => handleAddComment(post.id)}
                            className="px-3 py-1.5 bg-[#0d0d0d] text-white rounded-lg text-xs font-semibold hover:bg-[#000000] transition-colors"
                          >
                            Send
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
            )}

            {/* Clean Telegram Empty State when 0 questions match */}
            {!isFlashcardMode && displayedMCQs.length === 0 && (
              <div className="flex justify-center py-12">
                <div className="max-w-md bg-white rounded-2xl p-6 shadow-sm border border-slate-200 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-blue-50 text-[#0d0d0d] mx-auto flex items-center justify-center">
                    <MessageSquare className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">
                    No questions in this channel yet
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {telegramSearch
                      ? `No questions matching "${telegramSearch}". Try clearing your search filter.`
                      : activeChannelId === 'library-vault'
                      ? selectedSavedCategory !== 'all'
                        ? `No questions saved in this category yet. Click the mini Save button on any MCQ to add questions here!`
                        : 'You have not saved any questions yet. Bookmark high-yield questions from the feed to review them here.'
                      : 'Be the first member to broadcast a question to the world arena!'}
                  </p>

                  <div className="pt-2 flex justify-center gap-2">
                    {telegramSearch ? (
                      <button
                        type="button"
                        onClick={() => setTelegramSearch('')}
                        className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
                      >
                        Clear Search
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenCreateModal()}
                        className="px-4 py-1.5 bg-[#0d0d0d] hover:bg-[#000000] text-white rounded-xl text-xs font-semibold transition-colors"
                      >
                        + Post Question
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* BOTTOM BROADCAST BAR: Floating Rounded White Pill (Matching Screenshot) */}
          <div className="mt-2 shrink-0 max-w-3xl w-full mx-auto relative">
            
            <div className="bg-white rounded-2xl shadow-lg border border-slate-200/70 p-2 flex items-center gap-2">
              {/* Paperclip */}
              <button 
                type="button"
                onClick={() => onOpenCreateModal(broadcastDraft)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors shrink-0"
                title="Open Question Builder"
              >
                <Paperclip className="w-5 h-5" />
              </button>

              {/* Text Input / Question Draft */}
              <input
                type="text"
                value={broadcastDraft}
                onChange={(e) => setBroadcastDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleBroadcastSend();
                }}
                placeholder={`Draft a question to ${activeChannel.name}...`}
                className="flex-1 bg-transparent px-2 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
              />

              {/* Blue Circular Send Button */}
              <button
                type="button"
                onClick={handleBroadcastSend}
                className="w-10 h-10 rounded-full bg-[#0d0d0d] hover:bg-[#000000] text-white flex items-center justify-center transition-transform hover:scale-105 active:scale-95 shrink-0 shadow-md"
                title="Send / Create MCQ"
              >
                <Send className="w-4 h-4 ml-0.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
