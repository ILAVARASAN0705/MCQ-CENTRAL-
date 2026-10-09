import React, { useState } from 'react';
import { 
  Bookmark, 
  AlertTriangle, 
  Zap, 
  Brain, 
  Sparkles, 
  Folder, 
  Plus, 
  Check, 
  X, 
  Flame, 
  Target, 
  FolderPlus,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useMCQ } from '../context/MCQContext';
import { CollectionCategory } from '../types';

interface SaveToCollectionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Preset color options for custom categories
const COLOR_OPTIONS = [
  { id: 'emerald', bg: 'bg-emerald-500', lightBg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', label: 'Emerald' },
  { id: 'rose', bg: 'bg-rose-500', lightBg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', label: 'Rose' },
  { id: 'amber', bg: 'bg-amber-500', lightBg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', label: 'Amber' },
  { id: 'indigo', bg: 'bg-indigo-500', lightBg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', label: 'Indigo' },
  { id: 'purple', bg: 'bg-purple-500', lightBg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', label: 'Purple' },
  { id: 'teal', bg: 'bg-teal-500', lightBg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200', label: 'Teal' },
];

// Preset icon options for custom categories
const ICON_OPTIONS = [
  { id: 'bookmark', label: 'Bookmark', icon: Bookmark },
  { id: 'alert-triangle', label: 'Mistake Trap', icon: AlertTriangle },
  { id: 'zap', label: 'High-Yield', icon: Zap },
  { id: 'brain', label: 'Formulas', icon: Brain },
  { id: 'flame', label: 'Streak/Hot', icon: Flame },
  { id: 'target', label: 'Exam Target', icon: Target },
  { id: 'sparkles', label: 'Starred', icon: Sparkles },
  { id: 'folder', label: 'Folder', icon: Folder },
];

export const getCategoryIcon = (iconName: string) => {
  switch (iconName) {
    case 'alert-triangle':
      return AlertTriangle;
    case 'zap':
      return Zap;
    case 'brain':
      return Brain;
    case 'flame':
      return Flame;
    case 'target':
      return Target;
    case 'sparkles':
      return Sparkles;
    case 'folder':
      return Folder;
    case 'bookmark':
    default:
      return Bookmark;
  }
};

export const getCategoryColorClasses = (color: string) => {
  switch (color) {
    case 'rose':
      return {
        bg: 'bg-rose-500',
        lightBg: 'bg-rose-50',
        text: 'text-rose-700',
        border: 'border-rose-200',
        ring: 'ring-rose-400',
        badge: 'bg-rose-100 text-rose-800'
      };
    case 'amber':
      return {
        bg: 'bg-amber-500',
        lightBg: 'bg-amber-50',
        text: 'text-amber-700',
        border: 'border-amber-200',
        ring: 'ring-amber-400',
        badge: 'bg-amber-100 text-amber-800'
      };
    case 'indigo':
      return {
        bg: 'bg-indigo-500',
        lightBg: 'bg-indigo-50',
        text: 'text-indigo-700',
        border: 'border-indigo-200',
        ring: 'ring-indigo-400',
        badge: 'bg-indigo-100 text-indigo-800'
      };
    case 'purple':
      return {
        bg: 'bg-purple-500',
        lightBg: 'bg-purple-50',
        text: 'text-purple-700',
        border: 'border-purple-200',
        ring: 'ring-purple-400',
        badge: 'bg-purple-100 text-purple-800'
      };
    case 'teal':
      return {
        bg: 'bg-teal-500',
        lightBg: 'bg-teal-50',
        text: 'text-teal-700',
        border: 'border-teal-200',
        ring: 'ring-teal-400',
        badge: 'bg-teal-100 text-teal-800'
      };
    case 'emerald':
    default:
      return {
        bg: 'bg-emerald-500',
        lightBg: 'bg-emerald-50',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
        ring: 'ring-emerald-400',
        badge: 'bg-emerald-100 text-emerald-800'
      };
  }
};

export const SaveToCollectionModal: React.FC<SaveToCollectionModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { 
    savingMCQ, 
    collections, 
    toggleSaveToCollection, 
    createCollection,
    setCurrentView,
    setActiveCollectionId
  } = useMCQ();

  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('emerald');
  const [newCategoryIcon, setNewCategoryIcon] = useState('folder');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');
  
  // Animation state for feedback
  const [pulsingColId, setPulsingColId] = useState<string | null>(null);
  const [floatingNotification, setFloatingNotification] = useState<{ id: string; text: string } | null>(null);

  if (!isOpen || !savingMCQ) return null;

  const handleToggle = (col: CollectionCategory, e: React.MouseEvent) => {
    // Determine click coordinate for targeted particle burst
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const originX = (rect.left + rect.width / 2) / window.innerWidth;
    const originY = (rect.top + rect.height / 2) / window.innerHeight;

    const isSaved = col.mcqIds.includes(savingMCQ.id);
    const nowSaved = !isSaved;

    // Trigger visual confetti burst if saving
    if (nowSaved) {
      try {
        confetti({
          particleCount: 45,
          spread: 55,
          origin: { x: originX, y: originY },
          colors: ['#10B981', '#34D399', '#F59E0B', '#6366F1', '#EC4899'],
          ticks: 100,
          gravity: 1.2,
          scalar: 0.85
        });
      } catch {
        // no-op
      }

      // Visual pulse
      setPulsingColId(col.id);
      setTimeout(() => setPulsingColId(null), 800);

      // Floating celebratory badge
      setFloatingNotification({
        id: col.id,
        text: `+ Added to ${col.name}! ✨`
      });
      setTimeout(() => setFloatingNotification(null), 2500);
    }

    toggleSaveToCollection(savingMCQ.id, col.id);
  };

  const handleCreateNewCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;

    const newId = createCollection(
      newCategoryName.trim(),
      newCategoryColor,
      newCategoryIcon,
      newCategoryDesc.trim()
    );

    if (newId) {
      // Auto-save the current MCQ into the newly created category with celebratory confetti
      toggleSaveToCollection(savingMCQ.id, newId);
      
      try {
        confetti({
          particleCount: 60,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#10B981', '#34D399', '#F59E0B', '#6366F1', '#EC4899', '#38BDF8'],
        });
      } catch {
        // no-op
      }

      setFloatingNotification({
        id: newId,
        text: `Created & Saved to ${newCategoryName.trim()}! 🎉`
      });
      setTimeout(() => setFloatingNotification(null), 3000);

      // Reset form
      setNewCategoryName('');
      setNewCategoryDesc('');
      setIsCreatingNew(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      {/* Modal Dialog Box */}
      <div 
        className="bg-white rounded-2xl shadow-2xl border border-slate-200/90 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Floating Success Indicator Effect */}
        {floatingNotification && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 pointer-events-none animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="px-3.5 py-1.5 rounded-full bg-slate-900 text-white text-xs font-semibold shadow-lg flex items-center gap-1.5 border border-emerald-400/40">
              <Sparkles className="w-3.5 h-3.5 text-[#86EFAC] animate-spin" />
              <span>{floatingNotification.text}</span>
            </div>
          </div>
        )}

        {/* Modal Top Bar */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100/70 text-emerald-800 flex items-center justify-center border border-emerald-200/60 shadow-2xs">
              <Bookmark className="w-4 h-4 fill-emerald-600 text-emerald-600" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Save to Collections
              </h3>
              <p className="text-[11px] text-slate-500">
                Organize this MCQ into your revision categories
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Question Snippet Preview */}
        <div className="px-5 py-3 bg-slate-50/40 border-b border-slate-100 text-xs">
          <div className="flex items-center gap-2 text-[10px] text-slate-500 mb-1 font-mono uppercase tracking-wider">
            <span className="font-semibold text-slate-700">{savingMCQ.examTarget}</span>
            <span>·</span>
            <span>{savingMCQ.subTopic}</span>
          </div>
          <p className="text-slate-800 font-medium line-clamp-2 leading-relaxed">
            "{savingMCQ.questionText}"
          </p>
        </div>

        {/* Categories List */}
        <div className="p-5 max-h-[50vh] overflow-y-auto space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium pb-1">
            <span>Your Personal Categories:</span>
            <span>{collections.filter(c => c.mcqIds.includes(savingMCQ.id)).length} selected</span>
          </div>

          {collections.map((col) => {
            const Icon = getCategoryIcon(col.iconName);
            const colorCls = getCategoryColorClasses(col.color);
            const isSaved = col.mcqIds.includes(savingMCQ.id);
            const isPulsing = pulsingColId === col.id;

            return (
              <button
                key={col.id}
                type="button"
                onClick={(e) => handleToggle(col, e)}
                className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-3 group relative overflow-hidden active:scale-[0.99] ${
                  isSaved
                    ? `${colorCls.lightBg} ${colorCls.border} ring-1 ${colorCls.ring} shadow-xs`
                    : 'bg-white border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/60'
                } ${isPulsing ? 'scale-[1.02] ring-2 ring-emerald-500 transition-transform duration-200' : ''}`}
              >
                {/* Background visual ripple */}
                {isSaved && (
                  <div className="absolute inset-0 bg-gradient-to-r from-white/40 via-transparent to-transparent pointer-events-none" />
                )}

                <div className="flex items-center gap-3 min-w-0 relative z-10">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${colorCls.lightBg} ${colorCls.border} ${colorCls.text}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                        {col.name}
                      </span>
                      {col.isSystem && (
                        <span className="text-[9px] font-mono text-slate-400 bg-slate-100 px-1.5 py-0.2 rounded">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {col.description || `${col.mcqIds.length} questions`}
                    </p>
                  </div>
                </div>

                {/* Floating +1 / Saved indicator effect */}
                {isPulsing && (
                  <span className="absolute right-16 top-2 text-xs font-extrabold text-emerald-600 animate-in fade-in slide-in-from-bottom-2 duration-300 flex items-center gap-0.5 pointer-events-none bg-emerald-100/90 px-1.5 py-0.2 rounded-full border border-emerald-300">
                    <Sparkles className="w-3 h-3 text-emerald-600 animate-spin" />
                    +1
                  </span>
                )}

                <div className="flex items-center gap-2 relative z-10 shrink-0">
                  <span className="text-[10px] font-mono font-medium text-slate-400">
                    {col.mcqIds.length} {col.mcqIds.length === 1 ? 'MCQ' : 'MCQs'}
                  </span>
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center border transition-all ${
                      isSaved
                        ? `${colorCls.bg} border-transparent text-white shadow-2xs scale-105`
                        : 'border-slate-300 bg-white group-hover:border-slate-400 text-transparent'
                    }`}
                  >
                    <Check className={`w-3.5 h-3.5 stroke-[3] ${isSaved ? 'opacity-100' : 'opacity-0'}`} />
                  </div>
                </div>
              </button>
            );
          })}

          {/* Toggle Create Category Form */}
          {!isCreatingNew ? (
            <button
              type="button"
              onClick={() => setIsCreatingNew(true)}
              className="w-full mt-2 py-3 px-3.5 rounded-xl border border-dashed border-emerald-300 hover:border-emerald-500 bg-emerald-50/50 hover:bg-emerald-50 text-emerald-800 text-xs font-semibold flex items-center justify-center gap-2 transition-all group shadow-2xs"
            >
              <div className="w-5 h-5 rounded-md bg-emerald-600 text-white flex items-center justify-center group-hover:scale-110 transition-transform shadow-2xs">
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
              </div>
              <span className="font-bold">Create New Category Under Collections</span>
            </button>
          ) : (
            <form onSubmit={handleCreateNewCategory} className="mt-3 p-4 rounded-2xl border-2 border-emerald-300/80 bg-gradient-to-b from-emerald-50/70 to-white shadow-md space-y-3.5 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between pb-2 border-b border-emerald-100">
                <span className="text-xs font-bold text-emerald-950 flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-2xs">
                    <FolderPlus className="w-3.5 h-3.5" />
                  </div>
                  <span>Create New Category Under Collections</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsCreatingNew(false)}
                  className="text-slate-400 hover:text-slate-700 text-xs font-semibold px-2 py-0.5 rounded hover:bg-slate-100"
                >
                  Cancel
                </button>
              </div>

              {/* Quick Inspiration Category Presets */}
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-800 mb-1.5 font-mono">
                  Quick Ideas / Suggested Categories:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { name: 'Formula Vault', color: 'indigo', icon: 'brain' },
                    { name: 'Examiner Traps', color: 'rose', icon: 'alert-triangle' },
                    { name: 'Last 30-Day Blitz', color: 'amber', icon: 'flame' },
                    { name: 'High-Weightage PYQs', color: 'teal', icon: 'target' },
                    { name: 'Mnemonics & Tricks', color: 'purple', icon: 'sparkles' },
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setNewCategoryName(preset.name);
                        setNewCategoryColor(preset.color);
                        setNewCategoryIcon(preset.icon);
                        setNewCategoryDesc(`Dedicated collection for ${preset.name}`);
                      }}
                      className="text-[11px] px-2 py-0.5 rounded-md bg-white border border-emerald-200 hover:border-emerald-400 hover:bg-emerald-50 text-slate-700 font-medium transition-all active:scale-95 shadow-2xs flex items-center gap-1"
                    >
                      <span>+</span>
                      <span>{preset.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Constitutional Articles, DSA Traps, Drug Dosages"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent font-medium"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Optional Description
                </label>
                <input
                  type="text"
                  placeholder="e.g. Must review 48 hours before prelims"
                  value={newCategoryDesc}
                  onChange={(e) => setNewCategoryDesc(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              {/* Color Swatch Picker */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Theme Accent Color
                </label>
                <div className="flex items-center gap-2">
                  {COLOR_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setNewCategoryColor(c.id)}
                      className={`w-6 h-6 rounded-full ${c.bg} transition-all flex items-center justify-center ${
                        newCategoryColor === c.id ? 'ring-2 ring-offset-2 ring-slate-800 scale-110 shadow-xs' : 'opacity-70 hover:opacity-100'
                      }`}
                      title={c.label}
                    >
                      {newCategoryColor === c.id && <Check className="w-3 h-3 text-white stroke-[3]" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Icon Picker */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Category Badge Icon
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {ICON_OPTIONS.map((ico) => {
                    const IcoComp = ico.icon;
                    const isSelected = newCategoryIcon === ico.id;
                    return (
                      <button
                        key={ico.id}
                        type="button"
                        onClick={() => setNewCategoryIcon(ico.id)}
                        className={`p-1.5 rounded-lg border text-xs flex items-center gap-1 transition-all ${
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs scale-105'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                        title={ico.label}
                      >
                        <IcoComp className="w-3.5 h-3.5" />
                        <span className="text-[10px] hidden sm:inline">{ico.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Real-time Category Visual Preview Card */}
              {newCategoryName.trim() && (
                <div className="p-2.5 rounded-xl border border-dashed border-emerald-300 bg-white shadow-2xs space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block font-semibold">
                    Live Preview Under Collections:
                  </span>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${getCategoryColorClasses(newCategoryColor).lightBg} ${getCategoryColorClasses(newCategoryColor).text} border ${getCategoryColorClasses(newCategoryColor).border}`}>
                        {React.createElement(getCategoryIcon(newCategoryIcon), { className: 'w-3.5 h-3.5' })}
                      </div>
                      <div>
                        <span className="text-xs font-bold text-slate-900">{newCategoryName.trim()}</span>
                        <p className="text-[10px] text-slate-500">{newCategoryDesc || '1 question will be saved'}</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-semibold">
                      New Category
                    </span>
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-emerald-100">
                <button
                  type="button"
                  onClick={() => setIsCreatingNew(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newCategoryName.trim()}
                  className="px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl shadow-xs transition-all active:scale-95 flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Create Category & Save Question</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
          <button
            type="button"
            onClick={() => {
              onClose();
              setCurrentView('bookmarks');
            }}
            className="text-xs text-emerald-700 hover:text-emerald-800 font-semibold hover:underline flex items-center gap-1"
          >
            <span>View All Collections</span>
            <ArrowRight className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-all active:scale-95"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
