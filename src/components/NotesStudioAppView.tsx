import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  Check,
  CheckSquare,
  Copy,
  Download,
  Edit3,
  Eraser,
  FileText,
  Folder,
  FolderPlus,
  Grid,
  Highlighter,
  Italic,
  LayoutList,
  List,
  ListTodo,
  Menu,
  MessageSquare,
  PenTool,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Send,
  Square,
  Star,
  Trash2,
  Undo2,
  Redo2,
  Upload,
  X,
  Cloud,
} from 'lucide-react';
import { formatDateKey } from './CalendarAppView';
import { useMCQ } from '../context/MCQContext';
import { useUserMiniAppSync } from '../hooks/useUserMiniAppSync';

export interface StudioNote {
  id: string;
  title: string;
  content: string;
  folderId: string;
  createdAt: string; // YYYY-MM-DD
  updatedAt: string; // ISO
  time: string; // HH:MM
  pinned?: boolean;
  favorite?: boolean;
  trashed?: boolean;
  pageTemplate?: 'blank' | 'ruled' | 'grid' | 'dots';
  paperColor?: 'white' | 'cream' | 'ice' | 'mint';
  sketchDataUrl?: string;
}

export interface StudioFolder {
  id: string;
  name: string;
  color: string;
}

interface LegacyMiniAppEntry {
  id: string;
  appId: string;
  title: string;
  content: string;
  createdAt: string;
  time?: string;
  channel?: string;
  pinned?: boolean;
}

const NOTES_STUDIO_STORAGE_KEY = 'wesphere_oneui_notes_studio_v1';
const NOTES_FOLDERS_STORAGE_KEY = 'wesphere_oneui_notes_folders_v1';
const LEGACY_MINI_APP_ENTRIES_KEY = 'wesphere_mini_app_entries_v1';

const DEFAULT_FOLDERS: StudioFolder[] = [
  { id: 'general', name: 'General', color: '#0381fe' },
  { id: 'ideas', name: 'Ideas', color: '#8b5cf6' },
  { id: 'todo', name: 'To-Do', color: '#10b981' },
  { id: 'important', name: 'Important', color: '#f59e0b' },
];

const FOLDER_COLORS = ['#0381fe', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#0ea5e9'];

const INK_COLORS = [
  { name: 'Obsidian', hex: '#1e293b' },
  { name: 'One UI Blue', hex: '#0381fe' },
  { name: 'Crimson', hex: '#e11d48' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Amber', hex: '#d97706' },
  { name: 'Violet', hex: '#7c3aed' },
];

const PAPER_BG: Record<NonNullable<StudioNote['paperColor']>, string> = {
  white: '#ffffff',
  cream: '#fdfbf3',
  ice: '#f4f8ff',
  mint: '#f3fbf7',
};

export function loadStudioNotesCount(): number {
  try {
    const raw = localStorage.getItem(NOTES_STUDIO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudioNote[];
      if (Array.isArray(parsed)) {
        return parsed.filter((n) => !n.trashed).length;
      }
    }
    const legacyRaw = localStorage.getItem(LEGACY_MINI_APP_ENTRIES_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as LegacyMiniAppEntry[];
      if (Array.isArray(legacy)) {
        return legacy.filter((e) => e.appId === 'notes-studio').length;
      }
    }
  } catch {
    // ignore
  }
  return 0;
}

function loadInitialNotes(): StudioNote[] {
  try {
    const raw = localStorage.getItem(NOTES_STUDIO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudioNote[];
      if (Array.isArray(parsed)) return parsed;
    }
    // One-time seamless migration from legacy notes-studio entries
    const legacyRaw = localStorage.getItem(LEGACY_MINI_APP_ENTRIES_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as LegacyMiniAppEntry[];
      if (Array.isArray(legacy)) {
        const migrated: StudioNote[] = legacy
          .filter((e) => e.appId === 'notes-studio')
          .map((e) => {
            const chan = (e.channel || 'general').toLowerCase().replace(/[^a-z]/g, '');
            const folderId =
              chan === 'ideas'
                ? 'ideas'
                : chan === 'todo'
                ? 'todo'
                : chan === 'important'
                ? 'important'
                : 'general';
            return {
              id: e.id,
              title: e.title || '',
              content: e.content || '',
              folderId,
              createdAt: e.createdAt || formatDateKey(new Date()),
              updatedAt: new Date().toISOString(),
              time: e.time || '12:00',
              pinned: Boolean(e.pinned),
              favorite: false,
              trashed: false,
              pageTemplate: 'blank',
              paperColor: 'white',
            };
          });
        localStorage.setItem(NOTES_STUDIO_STORAGE_KEY, JSON.stringify(migrated));
        return migrated;
      }
    }
  } catch {
    // ignore
  }
  return [];
}

function loadInitialFolders(): StudioFolder[] {
  try {
    const raw = localStorage.getItem(NOTES_FOLDERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudioFolder[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_FOLDERS;
}

interface NotesStudioAppViewProps {
  brandName: string;
  onBack: () => void;
  onNotesCountChange?: (count: number) => void;
}

type NavScope = 'all' | 'favorites' | 'trash' | string; // string = folderId
type DisplayMode = 'chat' | 'grid' | 'list';
type SortMode = 'updated' | 'created' | 'title';

export const NotesStudioAppView: React.FC<NotesStudioAppViewProps> = ({
  brandName,
  onBack,
  onNotesCountChange,
}) => {
  const { setIsAuthModalOpen } = useMCQ();
  const [notes, setNotes] = useState<StudioNote[]>(loadInitialNotes);
  const [folders, setFolders] = useState<StudioFolder[]>(loadInitialFolders);

  const notesCloudState = useMemo(() => ({ notes, folders }), [notes, folders]);
  const { isCloudAccount, userEmail } = useUserMiniAppSync<
    { notes: StudioNote[]; folders: StudioFolder[] },
    { notes: Omit<StudioNote, 'sketchDataUrl'>[]; folders: StudioFolder[] }
  >({
    appId: 'notes',
    localState: notesCloudState,
    serializeForCloud: ({ notes: localNotes, folders: localFolders }) => ({
      notes: localNotes.slice(0, 500).map(({ sketchDataUrl: _s, ...rest }) => rest),
      folders: localFolders.slice(0, 50),
    }),
    onRemoteData: (data) => {
      if (Array.isArray(data.notes)) {
        setNotes((prev) => {
          const localSketchMap = new Map<string, string>();
          prev.forEach((n) => {
            if (n.sketchDataUrl) localSketchMap.set(n.id, n.sketchDataUrl);
          });
          return (data.notes as StudioNote[]).map((remoteNote) => ({
            ...remoteNote,
            sketchDataUrl: localSketchMap.get(remoteNote.id),
          }));
        });
      }
      if (Array.isArray(data.folders) && data.folders.length > 0) {
        setFolders(data.folders);
      }
    },
    hasLocalContent: (payload) =>
      payload.notes.length > 0 || payload.folders.length > DEFAULT_FOLDERS.length,
  });
  const [activeScope, setActiveScope] = useState<NavScope>('all');
  const [displayMode, setDisplayMode] = useState<DisplayMode>('chat');
  const [sortMode, setSortMode] = useState<SortMode>('updated');
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Create folder UI
  const [isAddingFolder, setIsAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0]);

  // Quick Chat Composer state
  const [chatMessage, setChatMessage] = useState('');
  const [chatTitle, setChatTitle] = useState('');
  const [showChatTitle, setShowChatTitle] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLTextAreaElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  // Full Samsung One UI Rich Note + S-Pen Canvas Editor modal state
  const [activeEditorNoteId, setActiveEditorNoteId] = useState<string | null>(null);
  const [editorMode, setEditorMode] = useState<'text' | 'draw'>('text');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftFolderId, setDraftFolderId] = useState('general');
  const [draftTemplate, setDraftTemplate] = useState<NonNullable<StudioNote['pageTemplate']>>('blank');
  const [draftPaper, setDraftPaper] = useState<NonNullable<StudioNote['paperColor']>>('white');
  const [draftSketch, setDraftSketch] = useState<string | undefined>(undefined);
  const editorTextareaRef = useRef<HTMLTextAreaElement>(null);

  // S-Pen HTML5 Canvas state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [penTool, setPenTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [penColor, setPenColor] = useState(INK_COLORS[0].hex);
  const [penWidth, setPenWidth] = useState(3);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  const todayKey = useMemo(() => formatDateKey(new Date()), []);

  // Persist notes & notify Home count
  useEffect(() => {
    try {
      localStorage.setItem(NOTES_STUDIO_STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // ignore
    }
    onNotesCountChange?.(notes.filter((n) => !n.trashed).length);
  }, [notes, onNotesCountChange]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_FOLDERS_STORAGE_KEY, JSON.stringify(folders));
    } catch {
      // ignore
    }
  }, [folders]);

  // Initialize drawing canvas when switching into draw mode
  useEffect(() => {
    if (editorMode !== 'draw' || !activeEditorNoteId) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (draftSketch) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = draftSketch;
    }
  }, [editorMode, activeEditorNoteId]);

  const activeNotes = useMemo(() => notes.filter((n) => !n.trashed), [notes]);
  const trashedNotes = useMemo(() => notes.filter((n) => Boolean(n.trashed)), [notes]);
  const favoriteNotes = useMemo(
    () => activeNotes.filter((n) => Boolean(n.favorite || n.pinned)),
    [activeNotes]
  );

  const visibleNotes = useMemo(() => {
    let base: StudioNote[];
    if (activeScope === 'trash') {
      base = trashedNotes;
    } else if (activeScope === 'favorites') {
      base = favoriteNotes;
    } else if (activeScope === 'all') {
      base = activeNotes;
    } else {
      base = activeNotes.filter((n) => n.folderId === activeScope);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      base = base.filter((n) => {
        const folderName = folders.find((f) => f.id === n.folderId)?.name || '';
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          folderName.toLowerCase().includes(q)
        );
      });
    }

    const sorted = [...base];
    if (displayMode === 'chat') {
      // Chronological chat order (oldest at top, newest at bottom)
      sorted.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
    } else if (sortMode === 'title') {
      sorted.sort((a, b) => (a.title || a.content).localeCompare(b.title || b.content));
    } else if (sortMode === 'created') {
      sorted.sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
    } else {
      sorted.sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
    }
    return sorted;
  }, [activeScope, activeNotes, trashedNotes, favoriteNotes, searchQuery, folders, displayMode, sortMode]);

  const groupedChatNotes = useMemo(() => {
    const groups: { date: string; items: StudioNote[] }[] = [];
    visibleNotes.forEach((n) => {
      const d = n.createdAt || todayKey;
      const last = groups[groups.length - 1];
      if (!last || last.date !== d) {
        groups.push({ date: d, items: [n] });
      } else {
        last.items.push(n);
      }
    });
    return groups;
  }, [visibleNotes, todayKey]);

  const activeScopeTitle = useMemo(() => {
    if (activeScope === 'all') return 'All Notes';
    if (activeScope === 'favorites') return 'Favorites & Pinned';
    if (activeScope === 'trash') return 'Recycle Bin';
    return folders.find((f) => f.id === activeScope)?.name || 'Notes';
  }, [activeScope, folders]);

  const getFolder = (folderId: string) =>
    folders.find((f) => f.id === folderId) || folders[0] || DEFAULT_FOLDERS[0];

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFolderName.trim();
    if (!cleaned) return;
    const created: StudioFolder = {
      id: `folder-${Date.now()}`,
      name: cleaned,
      color: newFolderColor,
    };
    setFolders((prev) => [...prev, created]);
    setNewFolderName('');
    setIsAddingFolder(false);
    setActiveScope(created.id);
    setDrawerOpen(false);
  };

  const handleDeleteFolder = (folderId: string) => {
    if (folderId === 'general') return;
    setFolders((prev) => prev.filter((f) => f.id !== folderId));
    setNotes((prev) =>
      prev.map((n) => (n.folderId === folderId ? { ...n, folderId: 'general' } : n))
    );
    if (activeScope === folderId) setActiveScope('all');
  };

  const handleQuickSendChatNote = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedBody = chatMessage.trim();
    const trimmedTitle = chatTitle.trim();
    if (!trimmedBody && !trimmedTitle) return;

    const now = new Date();
    const targetFolder =
      activeScope !== 'all' && activeScope !== 'favorites' && activeScope !== 'trash'
        ? activeScope
        : 'general';

    const created: StudioNote = {
      id: `note-${Date.now()}`,
      title: trimmedTitle,
      content: trimmedBody,
      folderId: targetFolder,
      createdAt: formatDateKey(now),
      updatedAt: now.toISOString(),
      time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      pinned: false,
      favorite: activeScope === 'favorites',
      trashed: false,
      pageTemplate: 'blank',
      paperColor: 'white',
    };

    setNotes((prev) => [...prev, created]);
    setChatMessage('');
    setChatTitle('');
    setShowChatTitle(false);
    if (activeScope === 'trash') setActiveScope('all');

    window.setTimeout(() => {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 45);
  };

  const openNoteEditor = (note?: StudioNote, initialEditorMode: 'text' | 'draw' = 'text') => {
    if (note) {
      setActiveEditorNoteId(note.id);
      setDraftTitle(note.title);
      setDraftContent(note.content);
      setDraftFolderId(note.folderId || 'general');
      setDraftTemplate(note.pageTemplate || 'blank');
      setDraftPaper(note.paperColor || 'white');
      setDraftSketch(note.sketchDataUrl);
    } else {
      const now = new Date();
      const targetFolder =
        activeScope !== 'all' && activeScope !== 'favorites' && activeScope !== 'trash'
          ? activeScope
          : 'general';
      const newNote: StudioNote = {
        id: `note-${Date.now()}`,
        title: '',
        content: '',
        folderId: targetFolder,
        createdAt: formatDateKey(now),
        updatedAt: now.toISOString(),
        time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        pinned: false,
        favorite: activeScope === 'favorites',
        trashed: false,
        pageTemplate: 'blank',
        paperColor: 'white',
      };
      setNotes((prev) => [...prev, newNote]);
      setActiveEditorNoteId(newNote.id);
      setDraftTitle('');
      setDraftContent('');
      setDraftFolderId(targetFolder);
      setDraftTemplate('blank');
      setDraftPaper('white');
      setDraftSketch(undefined);
    }
    setUndoStack([]);
    setRedoStack([]);
    setEditorMode(initialEditorMode);
  };

  const saveAndCloseEditor = () => {
    if (!activeEditorNoteId) return;
    let latestSketch = draftSketch;
    if (editorMode === 'draw' && canvasRef.current) {
      latestSketch = canvasRef.current.toDataURL('image/png');
    }

    const isEmpty = !draftTitle.trim() && !draftContent.trim() && !latestSketch;
    if (isEmpty) {
      setNotes((prev) => prev.filter((n) => n.id !== activeEditorNoteId));
    } else {
      const now = new Date();
      setNotes((prev) =>
        prev.map((n) =>
          n.id === activeEditorNoteId
            ? {
                ...n,
                title: draftTitle.trim(),
                content: draftContent,
                folderId: draftFolderId,
                pageTemplate: draftTemplate,
                paperColor: draftPaper,
                sketchDataUrl: latestSketch,
                updatedAt: now.toISOString(),
                time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              }
            : n
        )
      );
    }
    setActiveEditorNoteId(null);
  };

  const toggleNoteFlag = (id: string, field: 'pinned' | 'favorite') => {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, [field]: !n[field] } : n)));
  };

  const moveNoteToTrash = (id: string) => {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, trashed: true } : n)));
    if (activeEditorNoteId === id) setActiveEditorNoteId(null);
  };

  const restoreNoteFromTrash = (id: string) => {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, trashed: false } : n)));
  };

  const permanentlyDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const emptyRecycleBin = () => {
    setNotes((prev) => prev.filter((n) => !n.trashed));
  };

  const handleToggleChecklistLine = (noteId: string, lineIndex: number) => {
    setNotes((prev) =>
      prev.map((item) => {
        if (item.id !== noteId) return item;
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
      })
    );
  };

  const handleCopyNote = (note: StudioNote) => {
    const text = [note.title, note.content].filter(Boolean).join('\n');
    navigator.clipboard?.writeText(text);
    setCopiedId(note.id);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === note.id ? null : cur));
    }, 1500);
  };

  const handleExportMarkdown = (note: StudioNote) => {
    const folder = getFolder(note.folderId);
    const md = [
      note.title ? `# ${note.title}` : '# Untitled Note',
      '',
      `> Folder: ${folder.name} | Date: ${note.createdAt} ${note.time}`,
      '',
      note.content,
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (note.title || 'note').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);
    a.href = url;
    a.download = `${slug || 'note'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportMarkdownFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const targetFolder =
      activeScope !== 'all' && activeScope !== 'favorites' && activeScope !== 'trash'
        ? activeScope
        : 'general';
    const imported: StudioNote[] = [];
    for (const file of Array.from(fileList)) {
      const text = await file.text();
      const lines = text.split('\n');
      let title = file.name.replace(/\.(md|txt)$/i, '');
      let body = text;
      if (lines[0]?.startsWith('# ')) {
        title = lines[0].replace(/^#\s+/, '').trim();
        body = lines.slice(1).join('\n').trim();
      }
      const now = new Date();
      imported.push({
        id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        content: body,
        folderId: targetFolder,
        createdAt: formatDateKey(now),
        updatedAt: now.toISOString(),
        time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        pageTemplate: 'blank',
        paperColor: 'white',
      });
    }
    if (imported.length > 0) {
      setNotes((prev) => [...prev, ...imported]);
    }
  };

  // Rich text helpers inside Samsung Notes Editor
  const applyMarkdownWrap = (prefix: string, suffix = prefix) => {
    const el = editorTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = draftContent.slice(start, end);
    const next =
      draftContent.slice(0, start) + prefix + (selected || 'text') + suffix + draftContent.slice(end);
    setDraftContent(next);
    window.setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + (selected || 'text').length);
    }, 10);
  };

  const insertEditorLinePrefix = (prefix: string) => {
    setDraftContent((prev) => {
      if (!prev.trim()) return prefix;
      return `${prev.replace(/\s+$/, '')}\n${prefix}`;
    });
    window.setTimeout(() => editorTextareaRef.current?.focus(), 10);
  };

  // S-Pen Canvas Pointer Handlers
  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    // Snapshot for undo before starting stroke
    setUndoStack((prev) => [...prev.slice(-19), canvas.toDataURL('image/png')]);
    setRedoStack([]);
    isDrawingRef.current = true;
    const pt = getCanvasCoords(e);
    lastPointRef.current = pt;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (penTool === 'eraser' ? penWidth * 2.5 : penWidth) / 2, 0, Math.PI * 2);
    if (penTool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = penTool === 'highlighter' ? 0.32 : 1;
      ctx.fillStyle = penColor;
    }
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const pt = getCanvasCoords(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (penTool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = penWidth * 4;
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else if (penTool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = penWidth * 4;
      ctx.strokeStyle = penColor;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.lineWidth = penWidth;
      ctx.strokeStyle = penColor;
    }

    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    lastPointRef.current = pt;
  };

  const handleCanvasPointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    if (canvasRef.current) {
      setDraftSketch(canvasRef.current.toDataURL('image/png'));
    }
  };

  const handleCanvasUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || undoStack.length === 0) return;
    const prevSnapshot = undoStack[undoStack.length - 1];
    setRedoStack((prev) => [...prev, canvas.toDataURL('image/png')]);
    setUndoStack((prev) => prev.slice(0, -1));
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      setDraftSketch(prevSnapshot);
    };
    img.src = prevSnapshot;
  };

  const handleCanvasRedo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || redoStack.length === 0) return;
    const nextSnapshot = redoStack[redoStack.length - 1];
    setUndoStack((prev) => [...prev, canvas.toDataURL('image/png')]);
    setRedoStack((prev) => prev.slice(0, -1));
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      setDraftSketch(nextSnapshot);
    };
    img.src = nextSnapshot;
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    setUndoStack((prev) => [...prev.slice(-19), canvas.toDataURL('image/png')]);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setDraftSketch(undefined);
  };

  const getPaperTemplateBackground = (
    template: NonNullable<StudioNote['pageTemplate']>,
    color: NonNullable<StudioNote['paperColor']>
  ): React.CSSProperties => {
    const bgColor = PAPER_BG[color];
    if (template === 'ruled') {
      return {
        backgroundColor: bgColor,
        backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0px, transparent 27px, rgba(148,163,184,0.28) 28px)',
      };
    }
    if (template === 'grid') {
      return {
        backgroundColor: bgColor,
        backgroundImage:
          'linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      };
    }
    if (template === 'dots') {
      return {
        backgroundColor: bgColor,
        backgroundImage: 'radial-gradient(rgba(100,116,139,0.32) 1.2px, transparent 1.2px)',
        backgroundSize: '20px 20px',
      };
    }
    return { backgroundColor: bgColor };
  };

  const renderInteractiveText = (note: StudioNote) => {
    const bodyText = note.content || note.title;
    const lines = bodyText.split('\n');
    return (
      <div className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap leading-relaxed space-y-1">
        {lines.map((line, idx) => {
          const unchecked = line.match(/^\s*-\s*\[ \]\s*(.*)$/);
          const checked = line.match(/^\s*-\s*\[[xX]\]\s*(.*)$/);
          if (unchecked || checked) {
            const isChecked = Boolean(checked);
            const label = (unchecked?.[1] ?? checked?.[1]) || '';
            return (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleChecklistLine(note.id, idx);
                }}
                className="flex items-start gap-2 text-left w-full py-0.5 hover:bg-slate-100/80 rounded px-1 -mx-1 cursor-pointer"
              >
                {isChecked ? (
                  <CheckSquare className="w-4 h-4 text-[#0381fe] shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                )}
                <span className={isChecked ? 'line-through text-slate-400' : 'text-slate-800'}>
                  {label}
                </span>
              </button>
            );
          }
          return <div key={idx}>{line}</div>;
        })}
      </div>
    );
  };

  // Samsung One UI Sidebar Drawer Content
  const drawerContent = (
    <div className="flex flex-col h-full bg-white/55 dark:bg-slate-950/65 backdrop-blur-2xl text-slate-900 dark:text-slate-100">
      <div className="px-4 pt-4 pb-3 border-b border-white/70 dark:border-white/10 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-inset hover:bg-white/80 dark:hover:bg-white/12 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{brandName}</span>
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden p-1.5 rounded-full text-slate-500 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer"
          aria-label="Close drawer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* One UI Rounded Navigation Card */}
      <div className="p-3 space-y-3 flex-1 overflow-y-auto">
        <div className="glass-surface rounded-3xl p-2 space-y-0.5">
          <button
            type="button"
            onClick={() => {
              setActiveScope('all');
              setDrawerOpen(false);
            }}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-colors cursor-pointer ${
              activeScope === 'all'
                ? 'bg-[#e8f2ff] text-[#0381fe]'
                : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="flex items-center gap-3">
              <FileText className="w-4 h-4" />
              <span>All Notes</span>
            </span>
            <span className="text-xs font-mono tabular-nums opacity-75">{activeNotes.length}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveScope('favorites');
              setDrawerOpen(false);
            }}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-colors cursor-pointer ${
              activeScope === 'favorites'
                ? 'bg-[#e8f2ff] text-[#0381fe]'
                : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="flex items-center gap-3">
              <Star className="w-4 h-4" />
              <span>Favorites</span>
            </span>
            <span className="text-xs font-mono tabular-nums opacity-75">
              {favoriteNotes.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveScope('trash');
              setDrawerOpen(false);
            }}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-colors cursor-pointer ${
              activeScope === 'trash'
                ? 'bg-[#e8f2ff] text-[#0381fe]'
                : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="flex items-center gap-3">
              <Trash2 className="w-4 h-4" />
              <span>Recycle Bin</span>
            </span>
            <span className="text-xs font-mono tabular-nums opacity-75">
              {trashedNotes.length}
            </span>
          </button>
        </div>

        {/* One UI Folders Card */}
        <div className="glass-surface rounded-3xl p-2 space-y-1">
          <div className="px-3 pt-1.5 pb-1 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400">Folders</span>
            <button
              type="button"
              onClick={() => setIsAddingFolder((v) => !v)}
              className="p-1 rounded-full text-slate-500 hover:text-[#0381fe] hover:bg-slate-100 cursor-pointer"
              title="New Folder"
            >
              <FolderPlus className="w-4 h-4" />
            </button>
          </div>

          {isAddingFolder && (
            <form onSubmit={handleCreateFolder} className="px-2 pb-2 space-y-2">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name..."
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0381fe]"
                autoFocus
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {FOLDER_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setNewFolderColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                        newFolderColor === hex ? 'scale-125 ring-2 ring-slate-400' : ''
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-full bg-[#0381fe] text-white text-[11px] font-bold cursor-pointer"
                >
                  Add
                </button>
              </div>
            </form>
          )}

          {folders.map((folder) => {
            const count = activeNotes.filter((n) => n.folderId === folder.id).length;
            const isSelected = activeScope === folder.id;
            return (
              <div
                key={folder.id}
                className={`group flex items-center justify-between px-3 py-2 rounded-2xl text-sm font-medium transition-colors ${
                  isSelected
                    ? 'bg-[#e8f2ff] text-[#0381fe] font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveScope(folder.id);
                    setDrawerOpen(false);
                  }}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <Folder className="w-4 h-4 shrink-0" style={{ color: folder.color }} />
                  <span className="truncate">{folder.name}</span>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-xs font-mono tabular-nums opacity-70">{count}</span>
                  {folder.id !== 'general' && (
                    <button
                      type="button"
                      onClick={() => handleDeleteFolder(folder.id)}
                      className="p-0.5 text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 cursor-pointer"
                      title="Delete folder"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Import Action (Inkport-inspired Markdown/Text import) */}
      <div className="p-3 border-t border-slate-200/80">
        <input
          ref={importInputRef}
          type="file"
          multiple
          accept=".md,.txt,text/plain,text/markdown"
          className="hidden"
          onChange={(e) => {
            handleImportMarkdownFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => importInputRef.current?.click()}
          className="w-full py-2 px-3 rounded-2xl bg-white hover:bg-slate-100 border border-slate-200/80 text-xs font-semibold text-slate-700 flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-[#0381fe]" />
          <span>Import .md / .txt Notes</span>
        </button>
      </div>
    </div>
  );

  // If full Samsung Notes Editor is open
  if (activeEditorNoteId) {
    const activeNote = notes.find((n) => n.id === activeEditorNoteId);
    const wordCount = draftContent.trim() ? draftContent.trim().split(/\s+/).length : 0;

    return (
      <div className="min-h-screen h-screen w-full flex flex-col glass-canvas text-slate-900 dark:text-slate-100 overflow-hidden">
        {/* One UI Editor Top Bar */}
        <header className="shrink-0 glass-header px-3 sm:px-5 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={saveAndCloseEditor}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-inset hover:bg-white/80 dark:hover:bg-white/12 text-slate-900 dark:text-slate-100 text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Save &amp; Back</span>
            </button>

            <select
              value={draftFolderId}
              onChange={(e) => setDraftFolderId(e.target.value)}
              aria-label="Note folder"
              className="text-xs font-semibold glass-inset rounded-full px-3 py-1.5 text-slate-700 dark:text-slate-200 focus:outline-none"
            >
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          {/* Mode Toggle: Type vs S-Pen Draw */}
          <div className="inline-flex items-center p-1 rounded-full bg-slate-100 border border-slate-200/80">
            <button
              type="button"
              onClick={() => {
                if (editorMode === 'draw' && canvasRef.current) {
                  setDraftSketch(canvasRef.current.toDataURL('image/png'));
                }
                setEditorMode('text');
              }}
              className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                editorMode === 'text' ? 'bg-white text-[#0381fe] shadow-2xs' : 'text-slate-600'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Text</span>
            </button>
            <button
              type="button"
              onClick={() => setEditorMode('draw')}
              className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                editorMode === 'draw' ? 'bg-white text-[#0381fe] shadow-2xs' : 'text-slate-600'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>S-Pen Draw</span>
            </button>
          </div>

          {/* Editor Right Actions */}
          <div className="flex items-center gap-1 shrink-0">
            {activeNote && (
              <>
                <button
                  type="button"
                  onClick={() => toggleNoteFlag(activeNote.id, 'favorite')}
                  title="Favorite"
                  className={`p-2 rounded-full hover:bg-slate-100 cursor-pointer ${
                    activeNote.favorite ? 'text-amber-500' : 'text-slate-400'
                  }`}
                >
                  <Star className={`w-4 h-4 ${activeNote.favorite ? 'fill-amber-500' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleExportMarkdown({
                      ...activeNote,
                      title: draftTitle,
                      content: draftContent,
                      folderId: draftFolderId,
                    })
                  }
                  title="Export as Markdown (.md)"
                  className="p-2 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moveNoteToTrash(activeNote.id)}
                  title="Move to Recycle Bin"
                  className="p-2 rounded-full text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </header>

        {/* Samsung Notes Secondary Page & Tool Ribbon */}
        <div className="shrink-0 glass-header px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          {editorMode === 'text' ? (
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => applyMarkdownWrap('**')}
                title="Bold"
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
              >
                <Bold className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => applyMarkdownWrap('*')}
                title="Italic"
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
              >
                <Italic className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => insertEditorLinePrefix('- [ ] ')}
                title="Add checklist item"
                className="px-2 py-1 rounded-lg hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <ListTodo className="w-3.5 h-3.5" />
                <span>Checklist</span>
              </button>
              <button
                type="button"
                onClick={() => insertEditorLinePrefix('• ')}
                title="Add bullet"
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-full">
                <button
                  type="button"
                  onClick={() => setPenTool('pen')}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                    penTool === 'pen' ? 'bg-white text-[#0381fe] shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>Pen</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPenTool('highlighter')}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                    penTool === 'highlighter' ? 'bg-white text-[#0381fe] shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  <Highlighter className="w-3.5 h-3.5" />
                  <span>Highlighter</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPenTool('eraser')}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                    penTool === 'eraser' ? 'bg-white text-[#0381fe] shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Eraser</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {INK_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => {
                      setPenColor(c.hex);
                      if (penTool === 'eraser') setPenTool('pen');
                    }}
                    title={c.name}
                    style={{ backgroundColor: c.hex }}
                    className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                      penColor === c.hex && penTool !== 'eraser'
                        ? 'scale-120 ring-2 ring-offset-1 ring-slate-400'
                        : ''
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1">
                {[2, 4, 7].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setPenWidth(w)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-mono cursor-pointer ${
                      penWidth === w ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {w}px
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 ml-1">
                <button
                  type="button"
                  onClick={handleCanvasUndo}
                  disabled={undoStack.length === 0}
                  title="Undo"
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 disabled:opacity-30 cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleCanvasRedo}
                  disabled={redoStack.length === 0}
                  title="Redo"
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 disabled:opacity-30 cursor-pointer"
                >
                  <Redo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleClearCanvas}
                  className="px-2 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Samsung Notes Page Template & Paper Tint Picker */}
          <div className="flex items-center gap-2 text-xs">
            <select
              value={draftTemplate}
              onChange={(e) =>
                setDraftTemplate(e.target.value as NonNullable<StudioNote['pageTemplate']>)
              }
              aria-label="Page template"
              className="bg-slate-100 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-200/80"
            >
              <option value="blank">Blank Page</option>
              <option value="ruled">Ruled Lines</option>
              <option value="grid">Square Grid</option>
              <option value="dots">Dot Grid</option>
            </select>

            <div className="flex items-center gap-1">
              {(['white', 'cream', 'ice', 'mint'] as const).map((tint) => (
                <button
                  key={tint}
                  type="button"
                  onClick={() => setDraftPaper(tint)}
                  title={`${tint} paper`}
                  style={{ backgroundColor: PAPER_BG[tint] }}
                  className={`w-5 h-5 rounded-full border cursor-pointer ${
                    draftPaper === tint ? 'border-[#0381fe] ring-2 ring-[#0381fe]/30' : 'border-slate-300'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Samsung Notes Paper Sheet */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div
            style={getPaperTemplateBackground(draftTemplate, draftPaper)}
            className="max-w-4xl mx-auto min-h-full rounded-[26px] border border-slate-200/90 shadow-xs p-5 sm:p-8 flex flex-col gap-4"
          >
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Title"
              className="w-full bg-transparent text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />

            {editorMode === 'text' ? (
              <>
                <textarea
                  ref={editorTextareaRef}
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  placeholder="Start typing your note, or switch to S-Pen Draw to sketch..."
                  className="w-full flex-1 min-h-[340px] bg-transparent text-sm sm:text-base text-slate-800 placeholder:text-slate-400 leading-[28px] focus:outline-none resize-none"
                />
                {draftSketch && (
                  <div className="pt-3 border-t border-slate-200/80">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-slate-500">Attached S-Pen Sketch</span>
                      <button
                        type="button"
                        onClick={() => setEditorMode('draw')}
                        className="text-xs font-semibold text-[#0381fe] hover:underline cursor-pointer"
                      >
                        Edit Drawing
                      </button>
                    </div>
                    <img
                      src={draftSketch}
                      alt="Attached sketch"
                      className="max-h-56 rounded-2xl border border-slate-200 bg-white/80"
                    />
                  </div>
                )}
              </>
            ) : (
              <div className="flex-1 flex flex-col">
                <canvas
                  ref={canvasRef}
                  width={900}
                  height={520}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerLeave={handleCanvasPointerUp}
                  className="w-full h-[460px] rounded-2xl border border-dashed border-slate-300/90 touch-none cursor-crosshair bg-transparent"
                />
                <p className="mt-2 text-[11px] text-slate-400 text-center">
                  Draw directly with mouse, touch, or stylus. Your sketch saves automatically with this note.
                </p>
              </div>
            )}

            <div className="pt-3 border-t border-slate-200/70 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
              <span>{wordCount} words · {draftContent.length} chars</span>
              <span>One UI Notes Canvas</span>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Main One UI Notes Studio Shell (Sidebar + Collapsing Header + Chat/Grid/List Stream)
  return (
    <div className="min-h-screen h-screen w-full flex glass-canvas text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Desktop One UI Navigation Drawer */}
      <aside className="hidden lg:flex lg:flex-col lg:w-68 shrink-0 border-r border-white/70 dark:border-white/10">
        {drawerContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <aside className="relative w-72 max-w-[84vw] h-full shadow-2xl z-10">
            {drawerContent}
          </aside>
        </div>
      )}

      {/* Main Right Workspace */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* One UI Header + View Controls */}
        <header className="shrink-0 glass-header px-4 sm:px-6 pt-3 pb-3 space-y-3">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open folders menu"
                className="lg:hidden p-2 -ml-1 rounded-full glass-inset text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 truncate leading-tight">
                  {activeScopeTitle}
                </h1>
                <p className="text-xs font-mono tabular-nums text-slate-500">
                  {visibleNotes.length} {visibleNotes.length === 1 ? 'note' : 'notes'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Search */}
              <div className="relative w-36 sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search notes..."
                  className="w-full pl-8 pr-7 py-1.5 text-xs bg-white rounded-full border border-slate-200/90 focus:outline-none focus:ring-1 focus:ring-[#0381fe]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Cloud Sync Button */}
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                title={
                  isCloudAccount
                    ? `Cloud Sync active (${userEmail || 'Account'})`
                    : 'Sign in for multi-device Cloud Sync'
                }
                aria-label="Cloud Sync Account"
                className={`p-2 rounded-full border transition-colors cursor-pointer shrink-0 ${
                  isCloudAccount
                    ? 'bg-emerald-50 text-[#1daa61] border-emerald-200'
                    : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200/90'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" />
              </button>

              {/* New Rich / S-Pen Note Button */}
              {activeScope !== 'trash' && (
                <button
                  type="button"
                  onClick={() => openNoteEditor(undefined, 'text')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0381fe] hover:bg-[#026bd4] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">New Note</span>
                </button>
              )}
            </div>
          </div>

          {/* One UI View Mode & Sort Bar */}
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-slate-200/80">
              <button
                type="button"
                onClick={() => setDisplayMode('chat')}
                className={`px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  displayMode === 'chat'
                    ? 'bg-[#0381fe] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Chat Style</span>
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('grid')}
                className={`px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  displayMode === 'grid'
                    ? 'bg-[#0381fe] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                <span>Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('list')}
                className={`px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  displayMode === 'list'
                    ? 'bg-[#0381fe] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {activeScope === 'trash' && trashedNotes.length > 0 && (
                <button
                  type="button"
                  onClick={emptyRecycleBin}
                  className="px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold cursor-pointer"
                >
                  Empty Recycle Bin
                </button>
              )}

              {displayMode !== 'chat' && (
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  aria-label="Sort notes"
                  className="text-xs font-semibold bg-white border border-slate-200/80 rounded-full px-3 py-1.5 text-slate-600"
                >
                  <option value="updated">Sort: Modified</option>
                  <option value="created">Sort: Created</option>
                  <option value="title">Sort: Title</option>
                </select>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Content Viewport */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
          <div className="max-w-5xl mx-auto">
            {visibleNotes.length === 0 ? (
              <div className="my-12 mx-auto max-w-md glass-surface rounded-3xl p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#e8f2ff] text-[#0381fe] flex items-center justify-center mx-auto">
                  {displayMode === 'chat' ? (
                    <MessageSquare className="w-6 h-6" />
                  ) : (
                    <FileText className="w-6 h-6" />
                  )}
                </div>
                <h2 className="text-base font-bold text-slate-900">
                  {activeScope === 'trash'
                    ? 'Recycle Bin is empty'
                    : searchQuery
                    ? `No notes matching "${searchQuery}"`
                    : `No notes in ${activeScopeTitle}`}
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {activeScope === 'trash'
                    ? 'Deleted notes appear here so you can restore them anytime.'
                    : 'Type a quick note in the chat composer below, or open the One UI Canvas editor to write formatted notes and draw with S-Pen.'}
                </p>
                {activeScope !== 'trash' && (
                  <div className="pt-2 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => openNoteEditor(undefined, 'text')}
                      className="px-4 py-2 rounded-full bg-[#0381fe] hover:bg-[#026bd4] text-white text-xs font-bold cursor-pointer"
                    >
                      Open Note Canvas
                    </button>
                    <button
                      type="button"
                      onClick={() => openNoteEditor(undefined, 'draw')}
                      className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>Start Sketch</span>
                    </button>
                  </div>
                )}
              </div>
            ) : displayMode === 'chat' ? (
              /* Chat Style Notes Stream (One UI Styled Bubbles) */
              <div className="max-w-3xl mx-auto space-y-5">
                {groupedChatNotes.map((group) => (
                  <div key={group.date} className="space-y-3">
                    <div className="flex justify-center">
                      <span className="px-3 py-1 rounded-full bg-white border border-slate-200/80 text-[11px] font-mono tabular-nums font-semibold text-slate-500">
                        {group.date === todayKey ? `Today · ${group.date}` : group.date}
                      </span>
                    </div>

                    {group.items.map((note) => {
                      const folder = getFolder(note.folderId);
                      const hasSeparateTitle = Boolean(note.title && note.content);
                      return (
                        <div key={note.id} className="flex flex-col items-end group">
                          <div
                            style={{ backgroundColor: PAPER_BG[note.paperColor || 'white'] }}
                            className={`max-w-[92%] sm:max-w-[80%] rounded-[22px] rounded-tr-md px-4 py-3 border transition-colors ${
                              note.pinned
                                ? 'border-amber-300'
                                : 'border-slate-200/90 hover:border-[#0381fe]/40'
                            }`}
                          >
                            {/* Meta + Actions Row */}
                            <div className="flex items-center justify-between gap-4 mb-1.5">
                              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: folder.color }}
                                />
                                <span className="font-semibold text-slate-700">{folder.name}</span>
                                {note.favorite && (
                                  <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                                )}
                                {note.pinned && <Pin className="w-3 h-3 text-amber-600" />}
                              </div>

                              <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100">
                                {activeScope === 'trash' ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => restoreNoteFromTrash(note.id)}
                                      title="Restore note"
                                      className="p-1 rounded-full text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => permanentlyDeleteNote(note.id)}
                                      title="Delete permanently"
                                      className="p-1 rounded-full text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => toggleNoteFlag(note.id, 'favorite')}
                                      title="Favorite"
                                      className="p-1 rounded-full text-slate-400 hover:text-amber-500 hover:bg-slate-100 cursor-pointer"
                                    >
                                      <Star
                                        className={`w-3.5 h-3.5 ${
                                          note.favorite ? 'text-amber-500 fill-amber-500' : ''
                                        }`}
                                      />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => toggleNoteFlag(note.id, 'pinned')}
                                      title="Pin"
                                      className={`p-1 rounded-full hover:bg-slate-100 cursor-pointer ${
                                        note.pinned ? 'text-amber-600' : 'text-slate-400'
                                      }`}
                                    >
                                      <Pin className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleCopyNote(note)}
                                      title="Copy"
                                      className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                                    >
                                      {copiedId === note.id ? (
                                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                                      ) : (
                                        <Copy className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openNoteEditor(note, 'text')}
                                      title="Open in One UI Editor"
                                      className="p-1 rounded-full text-slate-400 hover:text-[#0381fe] hover:bg-slate-100 cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => moveNoteToTrash(note.id)}
                                      title="Move to Recycle Bin"
                                      className="p-1 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            {hasSeparateTitle && (
                              <div
                                onClick={() => activeScope !== 'trash' && openNoteEditor(note, 'text')}
                                className="text-sm font-bold text-slate-900 mb-1 cursor-pointer hover:text-[#0381fe]"
                              >
                                {note.title}
                              </div>
                            )}

                            {(note.content || note.title) && renderInteractiveText(note)}

                            {note.sketchDataUrl && (
                              <img
                                src={note.sketchDataUrl}
                                alt="S-Pen sketch"
                                onClick={() => activeScope !== 'trash' && openNoteEditor(note, 'draw')}
                                className="mt-2.5 max-h-48 rounded-xl border border-slate-200/80 bg-white cursor-pointer"
                              />
                            )}

                            <div className="mt-2 flex items-center justify-end gap-1.5 text-[10px] font-mono tabular-nums text-slate-400">
                              <span>{note.time}</span>
                              <span>✓✓</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
            ) : displayMode === 'grid' ? (
              /* Samsung One UI Notes Squircle Card Grid */
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {visibleNotes.map((note) => {
                  const folder = getFolder(note.folderId);
                  return (
                    <div
                      key={note.id}
                      onClick={() => activeScope !== 'trash' && openNoteEditor(note, 'text')}
                      style={{ backgroundColor: PAPER_BG[note.paperColor || 'white'] }}
                      className="rounded-[24px] border border-slate-200/90 hover:border-[#0381fe]/50 p-4 flex flex-col justify-between gap-3 cursor-pointer transition-colors min-h-[170px]"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-slate-900 line-clamp-1">
                            {note.title || 'Untitled Note'}
                          </h3>
                          <div className="flex items-center gap-1 shrink-0">
                            {note.favorite && (
                              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                            )}
                            {note.pinned && <Pin className="w-3.5 h-3.5 text-amber-600" />}
                          </div>
                        </div>

                        {note.content && (
                          <p className="text-xs text-slate-600 line-clamp-4 whitespace-pre-wrap leading-relaxed">
                            {note.content}
                          </p>
                        )}

                        {note.sketchDataUrl && (
                          <img
                            src={note.sketchDataUrl}
                            alt="Sketch thumbnail"
                            className="max-h-28 w-full object-contain rounded-xl border border-slate-200/70 bg-white"
                          />
                        )}
                      </div>

                      <div className="pt-2.5 border-t border-slate-200/60 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="truncate font-semibold" style={{ color: folder.color }}>
                          {folder.name}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono tabular-nums">{note.createdAt}</span>
                          {activeScope === 'trash' ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                restoreNoteFromTrash(note.id);
                              }}
                              className="text-emerald-600 font-bold hover:underline cursor-pointer"
                            >
                              Restore
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveNoteToTrash(note.id);
                              }}
                              className="text-slate-400 hover:text-rose-600 cursor-pointer"
                              aria-label="Delete note"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Samsung One UI Notes Grouped List Card */
              <div className="glass-surface rounded-3xl divide-y divide-white/60 dark:divide-white/10 overflow-hidden">
                {visibleNotes.map((note) => {
                  const folder = getFolder(note.folderId);
                  return (
                    <div
                      key={note.id}
                      onClick={() => activeScope !== 'trash' && openNoteEditor(note, 'text')}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-white/55 dark:hover:bg-white/8 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                            {note.title || note.content.split('\n')[0] || 'Untitled Note'}
                          </h3>
                          {note.favorite && (
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                          )}
                          {note.pinned && <Pin className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 truncate">
                          <span style={{ color: folder.color }} className="font-semibold shrink-0">
                            {folder.name}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{note.content || 'Sketch note'}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs font-mono tabular-nums text-slate-400">
                          {note.createdAt}
                        </span>
                        {activeScope === 'trash' ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              restoreNoteFromTrash(note.id);
                            }}
                            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            Restore
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveNoteToTrash(note.id);
                            }}
                            className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                            aria-label="Delete note"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>

        {/* Bottom Chat Composer (always accessible when not in Recycle Bin) */}
        {activeScope !== 'trash' && (
          <footer className="shrink-0 glass-header border-t border-white/70 dark:border-white/10 border-b-0 px-3 sm:px-6 py-3">
            <form onSubmit={handleQuickSendChatNote} className="max-w-3xl mx-auto space-y-2">
              {showChatTitle && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={chatTitle}
                    onChange={(e) => setChatTitle(e.target.value)}
                    placeholder="Optional note title..."
                    className="flex-1 px-3.5 py-1.5 text-xs font-semibold rounded-full glass-inset text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0381fe]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setShowChatTitle(false);
                      setChatTitle('');
                    }}
                    className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="flex items-end gap-2">
                <div className="flex items-center gap-1 shrink-0 pb-1">
                  <button
                    type="button"
                    onClick={() => setShowChatTitle((v) => !v)}
                    title="Add title"
                    className={`px-2.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                      showChatTitle
                        ? 'bg-[#0381fe] text-white border-[#0381fe]'
                        : 'bg-slate-100 text-slate-600 border-slate-200/80 hover:bg-slate-200'
                    }`}
                  >
                    Aa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChatMessage((prev) =>
                        prev.trim() ? `${prev.replace(/\s+$/, '')}\n- [ ] ` : '- [ ] '
                      );
                      window.setTimeout(() => chatInputRef.current?.focus(), 20);
                    }}
                    title="Insert checklist item"
                    className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200/80 cursor-pointer"
                  >
                    <ListTodo className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openNoteEditor(undefined, 'draw')}
                    title="New S-Pen Sketch"
                    className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0381fe] border border-slate-200/80 cursor-pointer"
                  >
                    <PenTool className="w-4 h-4" />
                  </button>
                </div>

                <textarea
                  ref={chatInputRef}
                  rows={1}
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleQuickSendChatNote();
                    }
                  }}
                  placeholder={`Message ${activeScopeTitle}... (Enter to send)`}
                  className="flex-1 max-h-32 min-h-[40px] px-4 py-2.5 text-xs sm:text-sm rounded-3xl border border-slate-200 bg-[#f6f6f8] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0381fe] resize-y"
                />

                <button
                  type="submit"
                  disabled={!chatMessage.trim() && !chatTitle.trim()}
                  aria-label="Send note"
                  className="h-10 px-4 rounded-full bg-[#0381fe] hover:bg-[#026bd4] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            </form>
          </footer>
        )}
      </div>
    </div>
  );
};
