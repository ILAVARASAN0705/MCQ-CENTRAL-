import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  LayoutGrid,
  Search,
  Plus,
  Settings,
  ArrowUpRight,
  BookOpen,
  FileText,
  Video,
  MessageSquare,
  Calendar,
  Briefcase,
  Globe,
  X,
  Trash2,
  FolderArchive,
  ArrowLeft,
  PenSquare,
  Bell,
  Store,
  FolderKanban,
  MousePointerClick,
  Send,
  Pin,
  Copy,
  Check,
  Edit3,
  ListTodo,
  Hash,
  CheckSquare,
  Square,
  CalendarDays,
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { MCQLogo } from './MCQLogo';
import { ViewTab } from '../types';
import {
  CalendarEventCategory,
  CalendarEventItem,
  formatDateKey,
  loadCalendarEvents,
  saveCalendarEvents,
} from './CalendarAppView';
import {
  AgendaCalendarTimeline,
  type AgendaTimelineItem,
} from './AgendaCalendarTimeline';
import {
  StoredDocMeta,
  loadStoredDocsMeta,
} from './DocStoreAppView';
import {
  NotesStudioAppView,
  loadStudioNotesCount,
} from './NotesStudioAppView';
import { loadManagedEvents } from './EventManagementAppView';
import { PWAInstallButton } from './PWAInstallButton';

interface SuperAppHomeProps {
  onOpenCreateModal: () => void;
  backSignal?: number;
  onStandaloneChange?: (isOpen: boolean) => void;
}

interface MiniProgramItem {
  id: string;
  name: string;
  subtitle: string;
  category: string;
  iconName: string;
  tier?: 'normal' | 'business';
  targetView?: ViewTab;
  isCustom?: boolean;
}

interface MiniAppEntry {
  id: string;
  appId: string;
  title: string;
  content: string;
  createdAt: string;
  time?: string;
  channel?: string;
  pinned?: boolean;
}

const NOTE_CHANNELS = ['All', 'General', 'Ideas', 'To-Do', 'Important', 'Pinned'] as const;
type NoteChannelFilter = (typeof NOTE_CHANNELS)[number];

const MINI_APP_ENTRIES_KEY = 'wesphere_mini_app_entries_v1';
const SUPER_APP_BRAND_NAME_KEY = 'wesphere_brand_name_v1';

const NOTES_STUDIO_APP: MiniProgramItem = {
  id: 'notes-studio',
  name: 'Notes Studio',
  subtitle: 'Quick Notes, Memos & Checklists',
  category: 'Productivity',
  iconName: 'file-text',
};

const STORE_STANDALONE_MINI_APPS: MiniProgramItem[] = [
  {
    id: 'study-channels',
    name: 'Peer Channels',
    subtitle: 'Community Posts & Discussions',
    category: 'Social & Community',
    iconName: 'message',
  },
  {
    id: 'current-affairs',
    name: 'Daily Brief',
    subtitle: 'Daily Updates & Highlights',
    category: 'News & Digest',
    iconName: 'globe',
  },
  {
    id: 'career-portal',
    name: 'Career & Jobs',
    subtitle: 'Opportunities & Trackers',
    category: 'Career',
    iconName: 'briefcase',
  },
];

export const SuperAppHome: React.FC<SuperAppHomeProps> = ({
  backSignal = 0,
  onStandaloneChange,
}) => {
  const {
    mcqs,
    setCurrentView,
    currentUser,
    firebaseUser,
    isAuthenticatedUser,
    openSettingsWithTab,
    installedStoreFeatures,
    toggleStoreFeature,
    customMiniApps,
    removeCustomMiniApp,
  } = useMCQ();

  const [superAppName, setSuperAppName] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(SUPER_APP_BRAND_NAME_KEY);
      if (saved && saved.trim()) return saved.trim();
    } catch {
      // ignore
    }
    return 'WeSphere';
  });
  const [isEditingBrandName, setIsEditingBrandName] = useState(false);
  const [draftBrandName, setDraftBrandName] = useState(superAppName);

  const [appSearch, setAppSearch] = useState('');
  const [homeCategory, setHomeCategory] = useState<'all' | 'normal' | 'business'>('all');
  const [isBellMenuOpen, setIsBellMenuOpen] = useState(false);
  const [activeStandaloneApp, setActiveStandaloneApp] = useState<MiniProgramItem | null>(
    null
  );

  useEffect(() => {
    onStandaloneChange?.(Boolean(activeStandaloneApp));
  }, [activeStandaloneApp, onStandaloneChange]);

  useEffect(() => {
    if (backSignal > 0) {
      setActiveStandaloneApp(null);
    }
  }, [backSignal]);

  // Standalone mini-app entries (for Notes Studio, Peer Channels, or any user-added mini-app)
  const [miniAppEntries, setMiniAppEntries] = useState<MiniAppEntry[]>(() => {
    try {
      const raw = localStorage.getItem(MINI_APP_ENTRIES_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });
  const [newEntryTitle, setNewEntryTitle] = useState('');
  const [newEntryContent, setNewEntryContent] = useState('');
  const [showTitleInput, setShowTitleInput] = useState(false);
  const [activeNoteChannel, setActiveNoteChannel] = useState<NoteChannelFilter>('All');
  const [noteChatSearch, setNoteChatSearch] = useState('');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editingEntryText, setEditingEntryText] = useState('');
  const [copiedEntryId, setCopiedEntryId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [studioNotesCount, setStudioNotesCount] = useState<number>(() =>
    loadStudioNotesCount()
  );

  // Calendar & Document Store summary state for Home launcher tiles, Home Agenda & notifications
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>(() =>
    loadCalendarEvents()
  );
  const [storedDocs] = useState<StoredDocMeta[]>(() =>
    loadStoredDocsMeta()
  );
  const [managedEventsCount] = useState<number>(() => loadManagedEvents().length);

  // Home Calendar Quick-Create Modal state (Tap any day or '+' FAB on Home)
  const [homeCalModalOpen, setHomeCalModalOpen] = useState(false);
  const [homeCalDate, setHomeCalDate] = useState<string>(() =>
    formatDateKey(new Date())
  );
  const [homeCalTitle, setHomeCalTitle] = useState('');
  const [homeCalTime, setHomeCalTime] = useState('09:00');
  const [homeCalCategory, setHomeCalCategory] =
    useState<CalendarEventCategory>('study');
  const [homeCalNotes, setHomeCalNotes] = useState('');

  const persistHomeCalendarEvents = (next: CalendarEventItem[]) => {
    setCalendarEvents(next);
    saveCalendarEvents(next);
  };

  const handleOpenHomeCalendarCreate = (dateKey: string) => {
    setHomeCalDate(dateKey);
    setHomeCalTitle('');
    setHomeCalTime('09:00');
    setHomeCalNotes('');
    setHomeCalModalOpen(true);
  };

  const handleCreateHomeCalendarItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!homeCalTitle.trim()) return;
    const created: CalendarEventItem = {
      id: `cal-evt-${Date.now()}`,
      title: homeCalTitle.trim(),
      date: homeCalDate,
      time: homeCalTime || '09:00',
      category: homeCalCategory,
      notes: homeCalNotes.trim() || undefined,
      completed: false,
      createdAt: Date.now(),
    };
    persistHomeCalendarEvents([...calendarEvents, created]);
    setHomeCalTitle('');
    setHomeCalNotes('');
    setHomeCalModalOpen(false);
  };

  const handleToggleHomeCalendarItem = (id: string) => {
    persistHomeCalendarEvents(
      calendarEvents.map((ev) =>
        ev.id === id ? { ...ev, completed: !ev.completed } : ev
      )
    );
  };

  const handleDeleteHomeCalendarItem = (id: string) => {
    persistHomeCalendarEvents(calendarEvents.filter((ev) => ev.id !== id));
  };

  const homeAgendaItems = useMemo<AgendaTimelineItem[]>(() => {
    const categoryLabels: Record<CalendarEventCategory, string> = {
      exam: 'Deadline',
      study: 'Work & Task',
      mcq: 'Meeting',
      personal: 'Reminder',
    };
    return calendarEvents.map((ev) => ({
      id: ev.id,
      date: ev.date,
      title: ev.title,
      timeLabel: ev.time,
      meta: categoryLabels[ev.category] || 'Event',
      notes: ev.notes,
      completed: ev.completed,
      canToggleComplete: true,
      canDelete: true,
    }));
  }, [calendarEvents]);

  const todayDate = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => formatDateKey(todayDate), [todayDate]);

  const todayEvents = useMemo(
    () =>
      calendarEvents
        .filter((e) => e.date === todayKey)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [calendarEvents, todayKey]
  );

  const upcomingCount = useMemo(
    () => calendarEvents.filter((e) => !e.completed && e.date >= todayKey).length,
    [calendarEvents, todayKey]
  );

  const handleSaveBrandName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftBrandName.trim() || 'WeSphere';
    setSuperAppName(cleaned);
    try {
      localStorage.setItem(SUPER_APP_BRAND_NAME_KEY, cleaned);
    } catch {
      // ignore
    }
    setIsEditingBrandName(false);
  };

  const bellDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        bellDropdownRef.current &&
        !bellDropdownRef.current.contains(event.target as Node)
      ) {
        setIsBellMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleRemoveCustomApp = (id: string) => {
    removeCustomMiniApp(id);
    if (activeStandaloneApp?.id === id) {
      setActiveStandaloneApp(null);
    }
  };


  const persistMiniAppEntries = (updated: MiniAppEntry[]) => {
    setMiniAppEntries(updated);
    try {
      localStorage.setItem(MINI_APP_ENTRIES_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const handleAddMiniAppEntry = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeStandaloneApp) return;
    const trimmedTitle = newEntryTitle.trim();
    const trimmedContent = newEntryContent.trim();
    if (!trimmedTitle && !trimmedContent) return;

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const assignedChannel =
      activeNoteChannel !== 'All' && activeNoteChannel !== 'Pinned'
        ? activeNoteChannel
        : 'General';

    const entry: MiniAppEntry = {
      id: `entry-${Date.now()}`,
      appId: activeStandaloneApp.id,
      title: trimmedTitle,
      content: trimmedContent,
      createdAt: formatDateKey(now),
      time: timeStr,
      channel: assignedChannel,
      pinned: activeNoteChannel === 'Pinned',
    };
    const updated = [...miniAppEntries, entry];
    persistMiniAppEntries(updated);
    setNewEntryTitle('');
    setNewEntryContent('');
    setShowTitleInput(false);
    window.setTimeout(() => {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 40);
  };

  const handleDeleteMiniAppEntry = (id: string) => {
    const updated = miniAppEntries.filter((item) => item.id !== id);
    persistMiniAppEntries(updated);
  };

  const handleTogglePinEntry = (id: string) => {
    const updated = miniAppEntries.map((item) =>
      item.id === id ? { ...item, pinned: !item.pinned } : item
    );
    persistMiniAppEntries(updated);
  };

  const handleSaveEditEntry = (id: string) => {
    const cleaned = editingEntryText.trim();
    if (!cleaned) return;
    const updated = miniAppEntries.map((item) =>
      item.id === id ? { ...item, content: cleaned } : item
    );
    persistMiniAppEntries(updated);
    setEditingEntryId(null);
    setEditingEntryText('');
  };

  const handleToggleChecklistLine = (entryId: string, lineIndex: number) => {
    const updated = miniAppEntries.map((item) => {
      if (item.id !== entryId) return item;
      const sourceText = item.content || item.title;
      const lines = sourceText.split('\n');
      const line = lines[lineIndex];
      if (line === undefined) return item;
      if (/^\s*-\s*\[ \]/.test(line)) {
        lines[lineIndex] = line.replace(/\[ \]/, '[x]');
      } else if (/^\s*-\s*\[[xX]\]/.test(line)) {
        lines[lineIndex] = line.replace(/\[[xX]\]/, '[ ]');
      }
      const nextText = lines.join('\n');
      return item.content
        ? { ...item, content: nextText }
        : { ...item, title: '', content: nextText };
    });
    persistMiniAppEntries(updated);
  };

  const handleCopyEntry = (entry: MiniAppEntry) => {
    const text = [entry.title, entry.content].filter(Boolean).join('\n');
    navigator.clipboard?.writeText(text);
    setCopiedEntryId(entry.id);
    window.setTimeout(() => {
      setCopiedEntryId((cur) => (cur === entry.id ? null : cur));
    }, 1500);
  };

  const handleInsertChecklistPrefix = () => {
    setNewEntryContent((prev) => {
      if (!prev.trim()) return '- [ ] ';
      return `${prev.replace(/\s+$/, '')}\n- [ ] `;
    });
    window.setTimeout(() => chatTextareaRef.current?.focus(), 20);
  };

  const renderAppIcon = (iconName: string) => {
    switch (iconName) {
      case 'file-text':
        return <FileText className="w-6 h-6" />;
      case 'calendar':
        return <Calendar className="w-6 h-6" />;
      case 'message':
        return <MessageSquare className="w-6 h-6" />;
      case 'book':
        return <BookOpen className="w-6 h-6" />;
      case 'globe':
        return <Globe className="w-6 h-6" />;
      case 'briefcase':
        return <Briefcase className="w-6 h-6" />;
      case 'video':
        return <Video className="w-6 h-6" />;
      default:
        return <LayoutGrid className="w-6 h-6" />;
    }
  };

  // Basic Home features (always visible): Calendar & Notes
  const showCalendarApp =
    !appSearch.trim() ||
    'smart calendar schedule planner events date'.includes(appSearch.toLowerCase());

  const showNotesApp =
    !appSearch.trim() ||
    'notes studio quick notes memos checklists'.includes(appSearch.toLowerCase());

  // Optional Store features (only visible on Home when added from Settings -> Feature Store)
  const isProjectHubAdded = installedStoreFeatures.includes('project-hub');
  const isClickAppAdded = installedStoreFeatures.includes('click-app');
  const isEventManagementAdded = installedStoreFeatures.includes('event-management');
  const isDocStoreAdded = installedStoreFeatures.includes('doc-store');
  const isMCQCentralAdded = installedStoreFeatures.includes('mcq-central');

  const showDocStoreApp =
    isDocStoreAdded &&
    (!appSearch.trim() ||
      'document store vault files upload download pdf doc'.includes(
        appSearch.toLowerCase()
      ));

  const showMCQCentral =
    isMCQCentralAdded &&
    (!appSearch.trim() ||
      'mcq central live arena flashcards mindmap quiz'.includes(appSearch.toLowerCase()));

  const installedOptionalMiniApps: MiniProgramItem[] = [
    ...customMiniApps,
    ...STORE_STANDALONE_MINI_APPS,
  ].filter((item) => installedStoreFeatures.includes(item.id));

  const filteredAdditionalApps = installedOptionalMiniApps.filter((item) => {
    if (!appSearch.trim()) return true;
    const q = appSearch.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  const filteredNormalAdditionalApps = filteredAdditionalApps.filter(
    (item) => item.tier !== 'business'
  );
  const filteredBusinessAdditionalApps = filteredAdditionalApps.filter(
    (item) => item.tier === 'business'
  );

  const projectHubMatchesSearch =
    !appSearch.trim() ||
    'project hub project management kanban board tasks milestones checklists time logs budget team members reports business'.includes(
      appSearch.toLowerCase()
    );

  const clickMatchesSearch =
    !appSearch.trim() ||
    'click auto open links url timer interval schedule browser business automation'.includes(
      appSearch.toLowerCase()
    );

  const eventManagementMatchesSearch =
    !appSearch.trim() ||
    'event management app events rsvp guest list attendees qr check in tickets schedule run of show vendor budget conference gala business'.includes(
      appSearch.toLowerCase()
    );

  const showNormalSection = homeCategory === 'all' || homeCategory === 'normal';
  const showBusinessSection = homeCategory === 'all' || homeCategory === 'business';

  const normalAppsCount =
    (showCalendarApp ? 1 : 0) +
    (showNotesApp ? 1 : 0) +
    (showDocStoreApp ? 1 : 0) +
    (showMCQCentral ? 1 : 0) +
    filteredNormalAdditionalApps.length;

  const businessAppsCount =
    (isProjectHubAdded && projectHubMatchesSearch ? 1 : 0) +
    (isClickAppAdded && clickMatchesSearch ? 1 : 0) +
    (isEventManagementAdded && eventManagementMatchesSearch ? 1 : 0) +
    filteredBusinessAdditionalApps.length;

  // Dedicated Samsung One UI-inspired Notes Studio workspace (with Chat, Grid, List & S-Pen Canvas)
  if (activeStandaloneApp?.id === 'notes-studio') {
    return (
      <NotesStudioAppView
        brandName={superAppName}
        onBack={() => setActiveStandaloneApp(null)}
        onNotesCountChange={setStudioNotesCount}
      />
    );
  }

  // If user clicked any standalone Mini-App (Peer Channels, Daily Brief, Career & Jobs, or any Custom Mini-App),
  // render that Mini-App's own dedicated workspace directly (no MCQ Central prompt!)
  if (activeStandaloneApp) {
    const allAppEntries = miniAppEntries.filter(
      (e) => e.appId === activeStandaloneApp.id
    );

    const filteredChatEntries = allAppEntries.filter((entry) => {
      if (activeNoteChannel === 'Pinned' && !entry.pinned) return false;
      if (
        activeNoteChannel !== 'All' &&
        activeNoteChannel !== 'Pinned' &&
        (entry.channel || 'General') !== activeNoteChannel
      ) {
        return false;
      }
      if (!noteChatSearch.trim()) return true;
      const q = noteChatSearch.toLowerCase();
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.content.toLowerCase().includes(q) ||
        (entry.channel || '').toLowerCase().includes(q)
      );
    });

    // Group chronologically by date for chat date headers
    const groupedByDate: { date: string; items: MiniAppEntry[] }[] = [];
    filteredChatEntries.forEach((entry) => {
      const dateKey = entry.createdAt || todayKey;
      const lastGroup = groupedByDate[groupedByDate.length - 1];
      if (!lastGroup || lastGroup.date !== dateKey) {
        groupedByDate.push({ date: dateKey, items: [entry] });
      } else {
        lastGroup.items.push(entry);
      }
    });

    return (
      <div className="min-h-screen h-screen w-full flex flex-col overflow-hidden">
        {/* Top Chat Header */}
        <header className="shrink-0 z-40 w-full glass-header">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setActiveStandaloneApp(null)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold border border-slate-200/80 transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{superAppName}</span>
              </button>

              <div className="w-9 h-9 rounded-xl bg-[#3a4149] text-white flex items-center justify-center shrink-0">
                {renderAppIcon(activeStandaloneApp.iconName)}
              </div>
              <div className="min-w-0">
                <span className="text-sm sm:text-base font-extrabold text-slate-900 block leading-tight truncate">
                  {activeStandaloneApp.name}
                </span>
                <span className="text-[11px] text-slate-500 font-mono tabular-nums block truncate">
                  {allAppEntries.length} {allAppEntries.length === 1 ? 'message' : 'messages'} · Chat Notebook
                </span>
              </div>
            </div>

            {/* Chat Search Input */}
            <div className="relative w-40 sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={noteChatSearch}
                onChange={(e) => setNoteChatSearch(e.target.value)}
                placeholder="Search chat notes..."
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-100/90 focus:bg-white rounded-full border border-slate-200/80 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
              {noteChatSearch && (
                <button
                  type="button"
                  onClick={() => setNoteChatSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Chat Thread / Channel Bar */}
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-2 border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto">
            {NOTE_CHANNELS.map((channel) => {
              const isActive = activeNoteChannel === channel;
              return (
                <button
                  key={channel}
                  type="button"
                  onClick={() => setActiveNoteChannel(channel)}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#3a4149] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  {channel === 'Pinned' ? (
                    <Pin className="w-3 h-3" />
                  ) : (
                    <Hash className="w-3 h-3 opacity-70" />
                  )}
                  <span>{channel}</span>
                </button>
              );
            })}
          </div>
        </header>

        {/* Scrollable Chat Stream */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
          <div className="max-w-3xl mx-auto space-y-5">
            {filteredChatEntries.length === 0 ? (
              <div className="my-12 mx-auto max-w-md glass-surface rounded-3xl p-7 text-center space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-[#3a4149] text-white flex items-center justify-center mx-auto mb-2">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold text-slate-900">
                  {noteChatSearch
                    ? `No messages matching "${noteChatSearch}"`
                    : `${activeStandaloneApp.name} Chat Stream`}
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Send quick thoughts, memos, links, or checklists in the message bar below. Every note appears as a chat bubble you can pin, edit, or check off anytime.
                </p>
              </div>
            ) : (
              groupedByDate.map((group) => (
                <div key={group.date} className="space-y-3">
                  {/* Date Divider */}
                  <div className="flex justify-center">
                    <span className="px-3 py-1 rounded-lg bg-white/85 border border-slate-200/80 text-[11px] font-mono tabular-nums font-semibold text-slate-600 shadow-2xs">
                      {group.date === todayKey ? `Today · ${group.date}` : group.date}
                    </span>
                  </div>

                  {group.items.map((entry) => {
                    const isEditing = editingEntryId === entry.id;
                    const bodyText = entry.content || entry.title;
                    const hasSeparateTitle = Boolean(entry.title && entry.content);
                    const lines = bodyText.split('\n');

                    return (
                      <div
                        key={entry.id}
                        className="flex flex-col items-end group"
                      >
                        <div
                          className={`relative max-w-[90%] sm:max-w-[78%] rounded-2xl rounded-tr-sm px-4 py-3 transition-colors ${
                            entry.pinned
                              ? 'bg-amber-50/80 backdrop-blur-xl border border-amber-300/80 text-slate-900 shadow-xs'
                              : 'glass-surface text-slate-900'
                          }`}
                        >
                          {/* Top Meta & Quick Actions */}
                          <div className="flex items-center justify-between gap-4 mb-1">
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                              <span className="font-semibold text-slate-600">
                                #{entry.channel || 'General'}
                              </span>
                              {entry.pinned && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-0.5 text-amber-700 font-semibold">
                                    <Pin className="w-2.5 h-2.5" />
                                    Pinned
                                  </span>
                                </>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={() => handleTogglePinEntry(entry.id)}
                                title={entry.pinned ? 'Unpin note' : 'Pin note'}
                                className={`p-1 rounded-md hover:bg-slate-100 cursor-pointer ${
                                  entry.pinned ? 'text-amber-600' : 'text-slate-400 hover:text-slate-700'
                                }`}
                              >
                                <Pin className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopyEntry(entry)}
                                title="Copy note"
                                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                {copiedEntryId === entry.id ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingEntryId(entry.id);
                                  setEditingEntryText(entry.content || entry.title);
                                }}
                                title="Edit note"
                                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMiniAppEntry(entry.id)}
                                title="Delete note"
                                className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          {/* Optional Bold Subject Title */}
                          {hasSeparateTitle && (
                            <div className="text-sm font-bold text-slate-900 mb-1">
                              {entry.title}
                            </div>
                          )}

                          {/* Message Content or Inline Editor */}
                          {isEditing ? (
                            <div className="space-y-2 mt-1 min-w-[240px] sm:min-w-[320px]">
                              <textarea
                                rows={3}
                                value={editingEntryText}
                                onChange={(e) => setEditingEntryText(e.target.value)}
                                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                                autoFocus
                              />
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingEntryId(null);
                                    setEditingEntryText('');
                                  }}
                                  className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveEditEntry(entry.id)}
                                  className="px-3 py-1 rounded-lg text-xs font-bold bg-[#3a4149] text-white hover:bg-black cursor-pointer"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap leading-relaxed space-y-1">
                              {lines.map((line, idx) => {
                                const uncheckedMatch = line.match(/^\s*-\s*\[ \]\s*(.*)$/);
                                const checkedMatch = line.match(/^\s*-\s*\[[xX]\]\s*(.*)$/);
                                if (uncheckedMatch || checkedMatch) {
                                  const isChecked = Boolean(checkedMatch);
                                  const label = (uncheckedMatch?.[1] ?? checkedMatch?.[1]) || '';
                                  return (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => handleToggleChecklistLine(entry.id, idx)}
                                      className="flex items-start gap-2 text-left w-full py-0.5 hover:bg-slate-50 rounded px-1 -mx-1 cursor-pointer"
                                    >
                                      {isChecked ? (
                                        <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                      ) : (
                                        <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                                      )}
                                      <span
                                        className={
                                          isChecked ? 'line-through text-slate-400' : 'text-slate-800'
                                        }
                                      >
                                        {label}
                                      </span>
                                    </button>
                                  );
                                }
                                return <div key={idx}>{line}</div>;
                              })}
                            </div>
                          )}

                          {/* Bottom-Right Message Timestamp */}
                          <div className="mt-1.5 flex items-center justify-end gap-1.5 text-[10px] font-mono tabular-nums text-slate-400">
                            <span>{entry.time || entry.createdAt}</span>
                            <span>✓✓</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>
        </main>

        {/* Bottom Sticky Chat Input Composer */}
        <footer className="shrink-0 glass-header border-t border-white/70 border-b-0 px-3 sm:px-6 py-3">
          <form
            onSubmit={handleAddMiniAppEntry}
            className="max-w-3xl mx-auto space-y-2"
          >
            {showTitleInput && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newEntryTitle}
                  onChange={(e) => setNewEntryTitle(e.target.value)}
                  placeholder="Optional title / subject..."
                  className="flex-1 px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
                <button
                  type="button"
                  onClick={() => {
                    setShowTitleInput(false);
                    setNewEntryTitle('');
                  }}
                  className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                  title="Hide title"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex items-end gap-2">
              <div className="flex items-center gap-1 shrink-0 pb-1">
                <button
                  type="button"
                  onClick={() => setShowTitleInput((prev) => !prev)}
                  title="Toggle subject line"
                  className={`px-2 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    showTitleInput
                      ? 'bg-[#3a4149] text-white border-[#3a4149]'
                      : 'bg-slate-100 text-slate-600 border-slate-200/80 hover:bg-slate-200'
                  }`}
                >
                  Aa
                </button>
                <button
                  type="button"
                  onClick={handleInsertChecklistPrefix}
                  title="Insert checklist item"
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200/80 transition-colors cursor-pointer"
                >
                  <ListTodo className="w-4 h-4" />
                </button>
              </div>

              <textarea
                ref={chatTextareaRef}
                rows={1}
                value={newEntryContent}
                onChange={(e) => setNewEntryContent(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleAddMiniAppEntry();
                  }
                }}
                placeholder={`Message ${activeStandaloneApp.name} (#${
                  activeNoteChannel === 'All' || activeNoteChannel === 'Pinned'
                    ? 'General'
                    : activeNoteChannel
                })... Enter to send, Shift+Enter for new line`}
                className="flex-1 max-h-32 min-h-[40px] px-3.5 py-2.5 text-xs sm:text-sm rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900 resize-y"
              />

              <button
                type="submit"
                disabled={!newEntryContent.trim() && !newEntryTitle.trim()}
                aria-label="Send note"
                className="h-10 px-4 rounded-2xl bg-[#3a4149] hover:bg-black text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </div>
          </form>
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex flex-col">
      {/* Top Sticky Frosted Glass Super App Header */}
      <header className="sticky top-0 z-40 w-full glass-header">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-4">
          {/* Left: Independent Super App Brand Identity (WeSphere, customizable) */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#3a4149] text-white flex items-center justify-center">
              <LayoutGrid className="w-5 h-5" />
            </div>
            {isEditingBrandName ? (
              <form onSubmit={handleSaveBrandName} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={draftBrandName}
                  onChange={(e) => setDraftBrandName(e.target.value)}
                  className="px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900 w-32"
                  autoFocus
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-lg bg-[#3a4149] text-white text-xs font-bold cursor-pointer"
                >
                  Save
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
                  {superAppName}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDraftBrandName(superAppName);
                    setIsEditingBrandName(true);
                  }}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md transition-colors cursor-pointer"
                  title="Rename Super App"
                >
                  <PenSquare className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Center: Universal Mini-App Search */}
          <div className="relative flex-1 max-w-xs sm:max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={appSearch}
              onChange={(e) => setAppSearch(e.target.value)}
              placeholder={`Search apps in ${superAppName}...`}
              className="w-full pl-8 pr-7 py-1.5 text-xs glass-inset text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:bg-white/65 dark:hover:bg-slate-800/75 focus:bg-white/85 dark:focus:bg-slate-800/90 rounded-full focus:outline-none focus:ring-1 focus:ring-slate-900/40 dark:focus:ring-sky-400/50 transition-all"
            />
            {appSearch && (
              <button
                type="button"
                onClick={() => setAppSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Right: Install PWA, Notifications & Unified Account + Settings Button */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />

            {/* Notification Bell Icon */}
            <div className="relative" ref={bellDropdownRef}>
              <button
                type="button"
                onClick={() => setIsBellMenuOpen((prev) => !prev)}
                title="Notifications"
                aria-label="Notifications"
                className="relative w-9 h-9 rounded-full glass-inset hover:bg-white/80 dark:hover:bg-white/15 text-slate-800 dark:text-slate-100 flex items-center justify-center transition-all cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {upcomingCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#3a4149] dark:bg-sky-500 text-white text-[10px] font-mono tabular-nums font-bold flex items-center justify-center">
                    {upcomingCount}
                  </span>
                )}
              </button>

              {isBellMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 glass-chrome rounded-3xl overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-4 py-3 bg-white/40 dark:bg-white/[0.04] border-b border-slate-200/60 dark:border-white/10 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                      Notifications Hub
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      {upcomingCount} active
                    </span>
                  </div>

                  <div className="p-3 space-y-2 max-h-64 overflow-y-auto">
                    {todayEvents.length > 0 ? (
                      todayEvents.slice(0, 3).map((evt) => (
                        <div
                          key={evt.id}
                          onClick={() => {
                            setIsBellMenuOpen(false);
                            setCurrentView('calendar');
                          }}
                          className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/70 cursor-pointer transition-colors"
                        >
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {evt.title}
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-slate-500 mt-0.5">
                            Today · {evt.time} · Smart Calendar
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="py-5 text-center text-xs text-slate-500">
                        No new notifications yet. Cross-app alerts will appear here.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Unified Account & Settings Button (Top-Right Corner) */}
            <button
              type="button"
              onClick={() => {
                setIsBellMenuOpen(false);
                openSettingsWithTab('account');
              }}
              title="Account & Settings"
              aria-label="Account & Settings"
              className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full glass-inset hover:bg-white/80 dark:hover:bg-white/15 text-slate-900 dark:text-slate-100 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <div
                className={`w-7 h-7 rounded-full ${currentUser.avatarColor} text-white font-bold text-xs flex items-center justify-center shrink-0`}
              >
                {currentUser.name.charAt(0).toUpperCase()}
              </div>
              <span className="text-xs font-semibold hidden sm:inline max-w-[100px] truncate">
                {isAuthenticatedUser
                  ? firebaseUser?.displayName?.split(' ')[0] || currentUser.name
                  : 'Account'}
              </span>
              <Settings className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* Main WeSphere Super App Launcher + Live Home Agenda Calendar */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">
          {/* Left 7 Columns on Desktop: App Launcher Sections */}
          <div className="lg:col-span-7 space-y-8 min-w-0">
            {/* Category Switcher Bar: Normal Apps vs Business Apps */}
            <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-2xl glass-inset">
            {(
              [
                { id: 'all', label: 'All Apps' },
                { id: 'normal', label: 'Normal Apps' },
                { id: 'business', label: 'Business Apps' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHomeCategory(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  homeCategory === tab.id
                    ? tab.id === 'business'
                      ? 'bg-[#0088cc] text-white shadow-xs'
                      : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => openSettingsWithTab('store')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl glass-tile text-xs font-semibold text-slate-800 dark:text-slate-100 hover:text-slate-950 dark:hover:text-white cursor-pointer whitespace-nowrap"
          >
            <Store className="w-3.5 h-3.5" />
            <span>App Store</span>
          </button>
        </div>

        {/* Category 1: Normal Apps (Everyday Users · Free) */}
        {showNormalSection && (
          <section className="space-y-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Normal Apps
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Personal &amp; everyday tools for regular users · Free
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {normalAppsCount} {normalAppsCount === 1 ? 'app' : 'apps'}
              </span>
            </div>

            {normalAppsCount === 0 ? (
              <div className="glass-surface rounded-3xl p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No normal apps match "{appSearch}".
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                {/* Normal Built-in 1: Smart Calendar */}
                {showCalendarApp && (
                  <div
                    onClick={() => setCurrentView('calendar')}
                    className="group glass-tile rounded-3xl p-4 flex flex-col justify-between cursor-pointer relative"
                  >
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="w-12 h-12 rounded-2xl bg-[#3a4149] text-white flex items-center justify-center group-hover:scale-105 transition-transform">
                        <Calendar className="w-6 h-6" />
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-slate-800 transition-colors" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Smart Calendar</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {upcomingCount} Upcoming · Free
                      </p>
                    </div>
                  </div>
                )}

                {/* Normal Built-in 2: Notes Studio */}
                {showNotesApp && (
                  <div
                    onClick={() => setActiveStandaloneApp(NOTES_STUDIO_APP)}
                    className="group glass-tile rounded-3xl p-4 flex flex-col justify-between cursor-pointer relative"
                  >
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="w-12 h-12 rounded-2xl bg-[#3a4149] dark:bg-slate-800 text-white flex items-center justify-center group-hover:scale-105 transition-transform">
                        <FileText className="w-6 h-6" />
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-slate-800 dark:group-hover:text-white transition-colors" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Notes Studio</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {studioNotesCount} Notes · Free
                      </p>
                    </div>
                  </div>
                )}

                {/* Optional Normal Store App: Document Store */}
                {showDocStoreApp && (
                  <div
                    onClick={() => setCurrentView('doc-store')}
                    className="group glass-tile rounded-3xl p-4 flex flex-col justify-between cursor-pointer relative"
                  >
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="w-12 h-12 rounded-2xl bg-[#3a4149] dark:bg-slate-800 text-white flex items-center justify-center group-hover:scale-105 transition-transform">
                        <FolderArchive className="w-6 h-6" />
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-slate-800 dark:group-hover:text-white transition-colors" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Document Store</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {storedDocs.length} Files · Free
                      </p>
                    </div>
                  </div>
                )}

                {/* Optional Normal Store App: MCQ Central (Under Development) */}
                {showMCQCentral && (
                  <div
                    onClick={() => setCurrentView('feed')}
                    className="group glass-tile rounded-3xl p-4 flex flex-col justify-between cursor-pointer relative opacity-85 hover:opacity-100 transition-opacity"
                  >
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="w-12 h-12 rounded-2xl bg-[#3a4149] dark:bg-slate-800 text-white flex items-center justify-center">
                        <MCQLogo size="sm" withSparkle={false} />
                      </div>
                      <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        Coming Soon
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">MCQ Central</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        Under development · Coming soon
                      </p>
                    </div>
                  </div>
                )}

                {/* Optional Normal Store & Custom Personal Mini-Apps */}
                {filteredNormalAdditionalApps.map((app) => (
                  <div
                    key={app.id}
                    onClick={() => setActiveStandaloneApp(app)}
                    className="group glass-tile rounded-3xl p-4 flex flex-col justify-between cursor-pointer relative"
                  >
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 group-hover:bg-[#3a4149] group-hover:text-white flex items-center justify-center transition-colors">
                        {renderAppIcon(app.iconName)}
                      </div>
                      <div className="flex items-center gap-1">
                        {app.isCustom && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveCustomApp(app.id);
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded-lg"
                            title="Remove mini-app"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-slate-800 dark:group-hover:text-white transition-colors" />
                      </div>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{app.name}</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {app.subtitle}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Category 2: Business Apps (Commercial Pro Suite — Paid Tier Ready) */}
        {showBusinessSection && (
          <section
            className={`space-y-3.5 ${
              showNormalSection ? 'pt-6 border-t border-slate-300/60 dark:border-white/10' : ''
            }`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Business Apps
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Pro tools built for business owners &amp; teams · Free during early access · Paid plans coming soon
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-blue-700 dark:text-sky-400 font-semibold">
                Pro Suite · {businessAppsCount} active
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              {/* Business App 1: Project Hub */}
              {projectHubMatchesSearch && (
                <div
                  onClick={() => {
                    if (!isProjectHubAdded) {
                      toggleStoreFeature('project-hub');
                    }
                    setCurrentView('project-hub');
                  }}
                  className="group glass-tile rounded-3xl p-4 flex flex-col justify-between cursor-pointer relative"
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center group-hover:scale-105 transition-transform">
                      <FolderKanban className="w-6 h-6" />
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 dark:text-sky-400">
                      <span>{isProjectHubAdded ? 'Pro Early Access' : 'Add & Open'}</span>
                      <ArrowUpRight className="w-4 h-4 text-blue-600 dark:text-sky-400 transition-colors" />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Project Hub</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      Projects · Kanban Board · Milestones · Team · Time · Reports
                    </p>
                  </div>
                </div>
              )}

              {/* Business App 2: Click (Auto-Link Scheduler) */}
              {clickMatchesSearch && (
                <div
                  onClick={() => {
                    if (!isClickAppAdded) {
                      toggleStoreFeature('click-app');
                    }
                    setCurrentView('click-app');
                  }}
                  className="group glass-tile rounded-3xl p-4 flex flex-col justify-between cursor-pointer relative"
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center group-hover:scale-105 transition-transform">
                      <MousePointerClick className="w-6 h-6" />
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 dark:text-sky-400">
                      <span>{isClickAppAdded ? 'Pro Early Access' : 'Add & Open'}</span>
                      <ArrowUpRight className="w-4 h-4 text-blue-600 dark:text-sky-400 transition-colors" />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Click</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      Auto-open multiple links on a timer in browser
                    </p>
                  </div>
                </div>
              )}

              {/* Business App 3: Event Management App */}
              {eventManagementMatchesSearch && (
                <div
                  onClick={() => {
                    if (!isEventManagementAdded) {
                      toggleStoreFeature('event-management');
                    }
                    setCurrentView('event-management');
                  }}
                  className="group glass-tile rounded-3xl p-4 flex flex-col justify-between cursor-pointer relative"
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center group-hover:scale-105 transition-transform">
                      <CalendarDays className="w-6 h-6" />
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 dark:text-sky-400">
                      <span>
                        {isEventManagementAdded
                          ? `${managedEventsCount} Events · Pro Early Access`
                          : 'Add & Open'}
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-blue-600 dark:text-sky-400 transition-colors" />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                      Event Management App
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      Events · RSVP &amp; QR Check-In · Run of Show · Tickets · Budget
                    </p>
                  </div>
                </div>
              )}

              {/* User-Created Business Mini-Apps */}
              {filteredBusinessAdditionalApps.map((app) => (
                <div
                  key={app.id}
                  onClick={() => setActiveStandaloneApp(app)}
                  className="group glass-tile rounded-3xl p-4 flex flex-col justify-between cursor-pointer relative"
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-sky-500/20 text-blue-700 dark:text-sky-300 group-hover:bg-blue-600 group-hover:text-white flex items-center justify-center transition-colors">
                      {renderAppIcon(app.iconName)}
                    </div>
                    <div className="flex items-center gap-1">
                      {app.isCustom && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveCustomApp(app.id);
                          }}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded-lg"
                          title="Remove business app"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors" />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{app.name}</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      {app.subtitle} · Business
                    </p>
                  </div>
                </div>
              ))}

              {/* Discover / Add More Business Apps Card */}
              {!appSearch.trim() && (
                <button
                  type="button"
                  onClick={() => openSettingsWithTab('store')}
                  className="group glass-inset hover:bg-white/75 dark:hover:bg-slate-800/80 rounded-3xl border border-dashed border-slate-400/50 dark:border-white/20 hover:border-[#0088cc]/60 p-4 flex flex-col justify-between text-left transition-all cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 group-hover:bg-blue-50 dark:group-hover:bg-sky-500/20 group-hover:text-blue-600 dark:group-hover:text-sky-300 flex items-center justify-center transition-colors">
                      <Plus className="w-5 h-5" />
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Manage Business Apps</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      Add custom business tools from App Store
                    </p>
                  </div>
                </button>
              )}
            </div>
          </section>
        )}
          </div>

          {/* Right 5 Columns on Desktop (Full-width below Apps on Mobile): Trello-Style Vertical Agenda Calendar */}
          <aside className="lg:col-span-5 lg:sticky lg:top-20 min-w-0">
            <AgendaCalendarTimeline
              items={homeAgendaItems}
              onTapCreate={handleOpenHomeCalendarCreate}
              onToggleComplete={handleToggleHomeCalendarItem}
              onDeleteItem={handleDeleteHomeCalendarItem}
              maxHeightClass="max-h-[600px]"
              extraMenuActions={[
                {
                  label: 'Open Full Smart Calendar',
                  onClick: () => setCurrentView('calendar'),
                },
              ]}
            />
          </aside>
        </div>
      </main>

      {/* Home Agenda Quick-Create Modal */}
      {homeCalModalOpen && (
        <div
          onClick={() => setHomeCalModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleCreateHomeCalendarItem}
            onClick={(e) => e.stopPropagation()}
            className="glass-modal rounded-3xl max-w-md w-full p-5 space-y-3.5 text-slate-900 dark:text-slate-100"
          >
            <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Add to Calendar
                </h3>
                <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                  {homeCalDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHomeCalModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Title
              </label>
              <input
                type="text"
                required
                autoFocus
                value={homeCalTitle}
                onChange={(e) => setHomeCalTitle(e.target.value)}
                placeholder="What is planned?"
                className="w-full px-3 py-2 text-xs rounded-xl glass-inset text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#8e44ad]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={homeCalDate}
                  onChange={(e) => setHomeCalDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-xl glass-inset text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#8e44ad]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Time
                </label>
                <input
                  type="time"
                  required
                  value={homeCalTime}
                  onChange={(e) => setHomeCalTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-xl glass-inset text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#8e44ad]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'study', label: 'Task' },
                    { id: 'mcq', label: 'Meeting' },
                    { id: 'exam', label: 'Deadline' },
                    { id: 'personal', label: 'Reminder' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setHomeCalCategory(cat.id)}
                    className={`py-1.5 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      homeCalCategory === cat.id
                        ? 'bg-[#8e44ad] text-white border-[#8e44ad]'
                        : 'glass-inset text-slate-700 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-white/10'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Notes <span className="font-normal text-slate-400">(Optional)</span>
              </label>
              <input
                type="text"
                value={homeCalNotes}
                onChange={(e) => setHomeCalNotes(e.target.value)}
                placeholder="Location or short detail..."
                className="w-full px-3 py-2 text-xs rounded-xl glass-inset text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#8e44ad]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
              <button
                type="button"
                onClick={() => setHomeCalModalOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#8e44ad] hover:bg-[#7b3799] text-white cursor-pointer"
              >
                Save Plan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
