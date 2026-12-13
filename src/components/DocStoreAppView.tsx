import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  LayoutGrid,
  FolderArchive,
  Upload,
  Download,
  Trash2,
  Search,
  FileText,
  FileSpreadsheet,
  FileImage,
  File,
  Star,
  Eye,
  Plus,
  X,
  Check,
  HardDrive,
  Layers,
  Calendar,
  Cloud,
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { useUserMiniAppSync } from '../hooks/useUserMiniAppSync';

export type DocCategory = 'study-notes' | 'syllabus-pdf' | 'question-papers' | 'personal';

export interface StoredDocMeta {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  category: DocCategory;
  sizeBytes: number;
  sizeFormatted: string;
  uploadedAt: string; // YYYY-MM-DD HH:mm
  uploadedTimestamp: number;
  notes?: string;
  starred?: boolean;
  dataUrlFallback?: string; // used for small files or quick fallback
}

export const DOC_STORE_META_KEY = 'super_app_doc_store_meta_v1';
const IDB_NAME = 'super_app_doc_store_db_v1';
const IDB_STORE = 'files';

export const formatBytes = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

const formatNowDate = (): string => {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
};

// IndexedDB helper for storing binary Blobs of any size
const openDocDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
};

export const saveBlobToIDB = async (id: string, blob: Blob): Promise<void> => {
  try {
    const db = await openDocDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // fallback handled via dataUrlFallback if needed
  }
};

export const getBlobFromIDB = async (id: string): Promise<Blob | null> => {
  try {
    const db = await openDocDB();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(id);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
};

export const deleteBlobFromIDB = async (id: string): Promise<void> => {
  try {
    const db = await openDocDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
};

export const loadStoredDocsMeta = (): StoredDocMeta[] => {
  try {
    const raw = localStorage.getItem(DOC_STORE_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
};

export const saveStoredDocsMeta = (docs: StoredDocMeta[]): void => {
  try {
    localStorage.setItem(DOC_STORE_META_KEY, JSON.stringify(docs));
  } catch {
    // If localStorage quota is tight, strip dataUrlFallback from large items
    try {
      const slim = docs.map((d) => ({ ...d, dataUrlFallback: undefined }));
      localStorage.setItem(DOC_STORE_META_KEY, JSON.stringify(slim));
    } catch {
      // ignore
    }
  }
};

const readFileAsDataUrl = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
};

export const uploadFileToDocStore = async (
  file: File,
  options?: {
    customTitle?: string;
    category?: DocCategory;
    notes?: string;
  }
): Promise<StoredDocMeta> => {
  const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  await saveBlobToIDB(id, file);

  let dataUrlFallback: string | undefined;
  // Keep dataUrlFallback for files <= 1.5MB for instant fallback
  if (file.size <= 1.5 * 1024 * 1024) {
    try {
      dataUrlFallback = await readFileAsDataUrl(file);
    } catch {
      // ignore
    }
  }

  const cleanDefaultTitle = file.name.replace(/\.[^/.]+$/, '');
  const meta: StoredDocMeta = {
    id,
    title: options?.customTitle?.trim() || cleanDefaultTitle || file.name,
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    category: options?.category || 'study-notes',
    sizeBytes: file.size,
    sizeFormatted: formatBytes(file.size),
    uploadedAt: formatNowDate(),
    uploadedTimestamp: Date.now(),
    notes: options?.notes?.trim() || undefined,
    starred: false,
    dataUrlFallback,
  };

  const existing = loadStoredDocsMeta();
  const updated = [meta, ...existing];
  saveStoredDocsMeta(updated);
  return meta;
};

export const downloadStoredDoc = async (doc: StoredDocMeta): Promise<boolean> => {
  try {
    const blob = await getBlobFromIDB(doc.id);
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.fileName || `${doc.title}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      return true;
    }

    if (doc.dataUrlFallback) {
      const a = document.createElement('a');
      a.href = doc.dataUrlFallback;
      a.download = doc.fileName || `${doc.title}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return true;
    }
  } catch {
    // ignore
  }
  return false;
};

const CATEGORY_LABELS: Record<DocCategory, string> = {
  'study-notes': 'Study Notes',
  'syllabus-pdf': 'Syllabi & PDFs',
  'question-papers': 'Question Papers',
  personal: 'Personal Docs',
};

export const DocStoreAppView: React.FC = () => {
  const { setCurrentView, setIsAuthModalOpen } = useMCQ();

  const [docs, setDocs] = useState<StoredDocMeta[]>(() => loadStoredDocsMeta());
  const [activeCategory, setActiveCategory] = useState<'all' | 'starred' | DocCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Upload Modal state for detailed upload
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState<DocCategory>('study-notes');
  const [uploadNotes, setUploadNotes] = useState('');

  // Preview Modal state
  const [previewDoc, setPreviewDoc] = useState<StoredDocMeta | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const { isCloudAccount, userEmail } = useUserMiniAppSync<
    StoredDocMeta[],
    { docs: Omit<StoredDocMeta, 'dataUrlFallback'>[] }
  >({
    appId: 'docs',
    localState: docs,
    serializeForCloud: (items) => ({
      docs: items.slice(0, 300).map(({ dataUrlFallback: _d, ...meta }) => meta),
    }),
    onRemoteData: (data) => {
      if (Array.isArray(data.docs)) {
        setDocs((prev) => {
          const localFallbackMap = new Map<string, string>();
          prev.forEach((d) => {
            if (d.dataUrlFallback) localFallbackMap.set(d.id, d.dataUrlFallback);
          });
          return (data.docs as StoredDocMeta[]).map((remoteDoc) => ({
            ...remoteDoc,
            dataUrlFallback: localFallbackMap.get(remoteDoc.id),
          }));
        });
      }
    },
    hasLocalContent: (payload) => payload.docs.length > 0,
  });

  useEffect(() => {
    saveStoredDocsMeta(docs);
  }, [docs]);

  const filteredDocs = useMemo(() => {
    return docs.filter((doc) => {
      if (activeCategory === 'starred' && !doc.starred) return false;
      if (
        activeCategory !== 'all' &&
        activeCategory !== 'starred' &&
        doc.category !== activeCategory
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = doc.title.toLowerCase().includes(q);
        const matchFile = doc.fileName.toLowerCase().includes(q);
        const matchNotes = (doc.notes || '').toLowerCase().includes(q);
        if (!matchTitle && !matchFile && !matchNotes) return false;
      }
      return true;
    });
  }, [docs, activeCategory, searchQuery]);

  const totalStorageBytes = useMemo(
    () => docs.reduce((acc, d) => acc + (d.sizeBytes || 0), 0),
    [docs]
  );

  const handleQuickFilesUpload = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setIsUploading(true);
    try {
      for (const file of files) {
        await uploadFileToDocStore(file, {
          category:
            activeCategory !== 'all' && activeCategory !== 'starred'
              ? activeCategory
              : 'study-notes',
        });
      }
      setDocs(loadStoredDocsMeta());
    } finally {
      setIsUploading(false);
    }
  };

  const handleOpenUploadModalWithFiles = (fileList?: FileList | null) => {
    if (fileList && fileList.length > 0) {
      const arr = Array.from(fileList);
      setPendingFiles(arr);
      if (arr.length === 1) {
        setUploadTitle(arr[0].name.replace(/\.[^/.]+$/, ''));
      } else {
        setUploadTitle('');
      }
    } else {
      setPendingFiles([]);
      setUploadTitle('');
    }
    setUploadNotes('');
    setIsUploadModalOpen(true);
  };

  const handleDetailedUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pendingFiles.length === 0) return;
    setIsUploading(true);
    try {
      for (let i = 0; i < pendingFiles.length; i++) {
        const f = pendingFiles[i];
        await uploadFileToDocStore(f, {
          customTitle:
            pendingFiles.length === 1 && uploadTitle.trim() ? uploadTitle.trim() : undefined,
          category: uploadCategory,
          notes: uploadNotes,
        });
      }
      setDocs(loadStoredDocsMeta());
      setPendingFiles([]);
      setUploadTitle('');
      setUploadNotes('');
      setIsUploadModalOpen(false);
    } finally {
      setIsUploading(false);
    }
  };

  const handleToggleStar = (id: string) => {
    setDocs((prev) =>
      prev.map((d) => (d.id === id ? { ...d, starred: !d.starred } : d))
    );
  };

  const handleDeleteDoc = async (id: string) => {
    await deleteBlobFromIDB(id);
    setDocs((prev) => prev.filter((d) => d.id !== id));
    if (previewDoc?.id === id) {
      handleClosePreview();
    }
  };

  const handleOpenPreview = async (doc: StoredDocMeta) => {
    const blob = await getBlobFromIDB(doc.id);
    if (blob) {
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
      setPreviewDoc(doc);
    } else if (doc.dataUrlFallback) {
      setPreviewUrl(doc.dataUrlFallback);
      setPreviewDoc(doc);
    }
  };

  const handleClosePreview = () => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setPreviewDoc(null);
  };

  const renderDocTypeIcon = (mimeType: string, fileName: string) => {
    const lower = fileName.toLowerCase();
    if (mimeType.includes('pdf') || lower.endsWith('.pdf')) {
      return <FileText className="w-5 h-5 text-rose-600" />;
    }
    if (
      mimeType.includes('image') ||
      lower.endsWith('.png') ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.webp')
    ) {
      return <FileImage className="w-5 h-5 text-emerald-600" />;
    }
    if (
      mimeType.includes('sheet') ||
      mimeType.includes('csv') ||
      lower.endsWith('.xls') ||
      lower.endsWith('.xlsx') ||
      lower.endsWith('.csv')
    ) {
      return <FileSpreadsheet className="w-5 h-5 text-emerald-700" />;
    }
    return <File className="w-5 h-5 text-slate-700" />;
  };

  return (
    <div className="min-h-screen w-full flex flex-col text-slate-900 dark:text-slate-100">
      {/* Top 3-Zone Header */}
      <header className="sticky top-0 z-40 w-full glass-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-4">
          {/* Zone 1: Back to All Apps + Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCurrentView('home')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-inset hover:bg-white/80 dark:hover:bg-white/12 text-slate-900 dark:text-slate-100 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Back to WeSphere Home"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>WeSphere Home</span>
            </button>

            <div className="h-5 w-px bg-slate-300/60 dark:bg-white/15" />

            <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
              <div className="w-8 h-8 rounded-xl bg-[#3a4149] dark:bg-slate-700 text-white flex items-center justify-center">
                <FolderArchive className="w-4 h-4" />
              </div>
              <span className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                Document Store
              </span>
            </div>
          </div>

          {/* Zone 2: Category Filter Tabs */}
          <nav className="hidden lg:flex items-center gap-1 glass-inset p-1 rounded-xl">
            {(
              [
                { id: 'all', label: 'All Documents' },
                { id: 'study-notes', label: 'Study Notes' },
                { id: 'syllabus-pdf', label: 'Syllabi & PDFs' },
                { id: 'question-papers', label: 'Question Papers' },
                { id: 'personal', label: 'Personal' },
                { id: 'starred', label: 'Starred' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === tab.id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Cloud Sync & Upload Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              title={
                isCloudAccount
                  ? `Cloud Sync active (${userEmail || 'Account'})`
                  : 'Sign in for multi-device Cloud Sync'
              }
              aria-label="Cloud Sync Account"
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isCloudAccount
                  ? 'bg-emerald-50/80 dark:bg-emerald-500/20 text-[#1daa61] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-400/30'
                  : 'glass-inset hover:bg-white/80 dark:hover:bg-white/12 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Cloud className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleOpenUploadModalWithFiles()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white hover:bg-black dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-bold transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Document</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Top Upload Dropzone + Storage Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Instant Drag & Drop Upload Box (8 cols) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                handleQuickFilesUpload(e.dataTransfer.files);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`lg:col-span-8 rounded-3xl border-2 border-dashed p-6 flex flex-col sm:flex-row items-center justify-between gap-4 transition-all cursor-pointer ${
              isDragging
                ? 'border-blue-500 glass-chrome'
                : 'border-white/90 dark:border-white/20 glass-surface hover:border-slate-400 dark:hover:border-white/40'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleQuickFilesUpload(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <div className="flex items-center gap-4 text-center sm:text-left flex-col sm:flex-row">
              <div className="w-12 h-12 rounded-2xl bg-[#3a4149] text-white flex items-center justify-center shrink-0">
                <Upload className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                  {isUploading
                    ? 'Uploading your documents...'
                    : 'Click or drag files here to upload & store'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Store PDFs, Word docs, notes, images, or question papers and download them anytime with one click.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className="px-4 py-2.5 rounded-xl bg-[#3a4149] hover:bg-black text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Select Files
            </button>
          </div>

          {/* Storage Summary Card (4 cols) */}
          <div className="lg:col-span-4 glass-surface rounded-3xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-slate-900" />
                <span className="text-xs font-bold text-slate-900">
                  Personal Vault Storage
                </span>
              </div>
              <span className="text-xs font-mono tabular-nums font-bold text-emerald-700">
                Ready Offline
              </span>
            </div>

            <div className="my-3 flex items-baseline justify-between">
              <div>
                <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                  {docs.length} {docs.length === 1 ? 'File' : 'Files'}
                </div>
                <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  Total size: {formatBytes(totalStorageBytes)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleOpenUploadModalWithFiles()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Details</span>
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
              <span>Starred: {docs.filter((d) => d.starred).length}</span>
              <span>·</span>
              <span>Instant 1-Click Download</span>
            </div>
          </div>
        </div>

        {/* Search & Mobile Category Bar */}
        <div className="glass-surface rounded-3xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'study-notes', label: 'Study Notes' },
                { id: 'syllabus-pdf', label: 'Syllabi & PDFs' },
                { id: 'question-papers', label: 'Question Papers' },
                { id: 'personal', label: 'Personal' },
                { id: 'starred', label: 'Starred' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === tab.id
                    ? 'bg-[#3a4149] text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search stored documents..."
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 focus:bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Stored Documents Table / Grid */}
        {filteredDocs.length === 0 ? (
          <div className="glass-surface rounded-3xl p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
              <FolderArchive className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-extrabold text-slate-900">
                {docs.length === 0
                  ? 'Your Document Store is empty'
                  : 'No matching documents found'}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Upload PDFs, study notes, syllabi, or any document file to keep them safely stored and ready to download whenever you need.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#3a4149] hover:bg-black text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload First Document</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDocs.map((doc) => (
              <div
                key={doc.id}
                className="glass-tile rounded-3xl p-4 flex flex-col justify-between transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                        {renderDocTypeIcon(doc.mimeType, doc.fileName)}
                      </div>
                      <div className="min-w-0">
                        <h3
                          className="text-sm font-bold text-slate-900 truncate"
                          title={doc.title}
                        >
                          {doc.title}
                        </h3>
                        <p
                          className="text-[11px] font-mono text-slate-500 truncate mt-0.5"
                          title={doc.fileName}
                        >
                          {doc.fileName}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleStar(doc.id)}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                        doc.starred
                          ? 'text-amber-500 hover:bg-amber-50'
                          : 'text-slate-300 hover:text-slate-600 hover:bg-slate-100'
                      }`}
                      title={doc.starred ? 'Remove star' : 'Star document'}
                    >
                      <Star
                        className={`w-4 h-4 ${doc.starred ? 'fill-amber-400' : ''}`}
                      />
                    </button>
                  </div>

                  {doc.notes && (
                    <p className="text-xs text-slate-600 mt-3 line-clamp-2 leading-relaxed">
                      {doc.notes}
                    </p>
                  )}

                  <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500 mt-3 pt-3 border-t border-slate-100">
                    <span>{CATEGORY_LABELS[doc.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doc.sizeFormatted}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doc.uploadedAt.split(' ')[0]}</span>
                  </div>
                </div>

                {/* Action Bar: Download Anytime + Preview + Delete */}
                <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => downloadStoredDoc(doc)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#3a4149] hover:bg-black text-white text-xs font-bold transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>

                  {(doc.mimeType.includes('pdf') ||
                    doc.mimeType.includes('image') ||
                    doc.mimeType.includes('text')) && (
                    <button
                      type="button"
                      onClick={() => handleOpenPreview(doc)}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
                      title="Preview Document"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteDoc(doc.id)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    title="Delete Document"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Detailed Upload Modal */}
      {isUploadModalOpen && (
        <div
          onClick={() => setIsUploadModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-modal rounded-3xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FolderArchive className="w-4 h-4 text-slate-900" />
                <h3 className="text-sm font-extrabold text-slate-900">
                  Upload Document to Store
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDetailedUploadSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Choose File(s)
                </label>
                <input
                  type="file"
                  multiple
                  required={pendingFiles.length === 0}
                  onChange={(e) => {
                    if (e.target.files) {
                      const arr = Array.from(e.target.files);
                      setPendingFiles(arr);
                      if (arr.length === 1 && !uploadTitle) {
                        setUploadTitle(arr[0].name.replace(/\.[^/.]+$/, ''));
                      }
                    }
                  }}
                  className="w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#3a4149] file:text-white hover:file:bg-black cursor-pointer"
                />
                {pendingFiles.length > 0 && (
                  <p className="text-[11px] font-mono text-slate-500 mt-1">
                    {pendingFiles.length} file(s) selected (
                    {formatBytes(pendingFiles.reduce((a, b) => a + b.size, 0))})
                  </p>
                )}
              </div>

              {pendingFiles.length <= 1 && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Document Title
                  </label>
                  <input
                    type="text"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="e.g., Indian Polity Laxmikanth Summary Notes"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Folder / Category
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'study-notes', label: 'Study Notes' },
                      { id: 'syllabus-pdf', label: 'Syllabi & PDFs' },
                      { id: 'question-papers', label: 'Question Papers' },
                      { id: 'personal', label: 'Personal Docs' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setUploadCategory(cat.id)}
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                        uploadCategory === cat.id
                          ? 'bg-[#3a4149] text-white border-[#3a4149]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span>{cat.label}</span>
                      {uploadCategory === cat.id && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Notes / Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={uploadNotes}
                  onChange={(e) => setUploadNotes(e.target.value)}
                  placeholder="Add chapter tags, exam target, or revision remarks..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pendingFiles.length === 0 || isUploading}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#3a4149] text-white hover:bg-black disabled:opacity-40 cursor-pointer"
                >
                  {isUploading ? 'Saving...' : 'Upload & Store'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Document Preview Modal */}
      {previewDoc && previewUrl && (
        <div
          onClick={handleClosePreview}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-modal rounded-3xl max-w-4xl w-full h-[82vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900 truncate">
                  {previewDoc.title}
                </h3>
                <p className="text-[11px] font-mono text-slate-500 truncate">
                  {previewDoc.fileName} · {previewDoc.sizeFormatted}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => downloadStoredDoc(previewDoc)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#3a4149] hover:bg-black text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={handleClosePreview}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-100 overflow-auto flex items-center justify-center p-4">
              {previewDoc.mimeType.includes('image') ? (
                <img
                  src={previewUrl}
                  alt={previewDoc.title}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-full object-contain rounded-lg shadow-md"
                />
              ) : (
                <iframe
                  src={previewUrl}
                  title={previewDoc.title}
                  className="w-full h-full bg-white rounded-lg border border-slate-200"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
