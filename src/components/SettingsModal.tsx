import React from 'react';
import { 
  X, 
  Check, 
  Monitor, 
  MessageSquare, 
  Palette, 
  Sparkles, 
  Layers, 
  Info,
  CheckCircle2
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { AppThemeLayout } from '../types';

export const SettingsModal: React.FC = () => {
  const { 
    isSettingsModalOpen, 
    setIsSettingsModalOpen,
    themeLayout,
    setThemeLayout,
    telegramWallpaper,
    setTelegramWallpaper
  } = useMCQ();

  if (!isSettingsModalOpen) return null;

  const wallpapers = [
    { id: 'blue-doodle', name: 'Telegram Classic Blue', color: '#2A87E4', border: 'border-blue-300' },
    { id: 'green-doodle', name: 'Telegram Classic Green Doodle', color: '#7db982', border: 'border-emerald-300' },
    { id: 'teal-doodle', name: 'Dark Teal Study Doodle', color: '#1a4332', border: 'border-emerald-700' },
    { id: 'slate-doodle', name: 'Midnight Charcoal', color: '#1e293b', border: 'border-slate-600' },
    { id: 'cream-doodle', name: 'Warm Cream Paper', color: '#eae5d9', border: 'border-amber-300' },
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div 
        className="bg-white rounded-2xl shadow-2xl border border-slate-200/90 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Display & View Settings
              </h3>
              <p className="text-[11px] text-slate-500">
                Customize your study interface and page layout
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsSettingsModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Layout Selection */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 font-mono">
              Page View Layout:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Option 1: Standard Modern Study Desk */}
              <button
                type="button"
                onClick={() => setThemeLayout('desk')}
                className={`p-3.5 rounded-xl border text-left transition-all relative overflow-hidden flex flex-col justify-between ${
                  themeLayout === 'desk'
                    ? 'border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-500 shadow-sm'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                      <Monitor className="w-4 h-4" />
                    </div>
                    {themeLayout === 'desk' && (
                      <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Check className="w-3 h-3 stroke-[3]" /> Active
                      </span>
                    )}
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                    Modern Study Desk
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                    Classic 3-column feed with forest green hero banner, syllabi tracks, and diagnostic widgets.
                  </p>
                </div>

                {/* Visual miniature mockup */}
                <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-center gap-1 opacity-70">
                  <div className="w-4 h-7 bg-slate-300 rounded-xs" />
                  <div className="flex-1 h-7 bg-[#143D2B] rounded-xs" />
                  <div className="w-5 h-7 bg-slate-300 rounded-xs" />
                </div>
              </button>

              {/* Option 2: Telegram Web Channel View (From Screenshot) */}
              <button
                type="button"
                onClick={() => setThemeLayout('telegram')}
                className={`p-3.5 rounded-xl border text-left transition-all relative overflow-hidden flex flex-col justify-between ${
                  themeLayout === 'telegram'
                    ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-500 shadow-sm'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-8 h-8 rounded-lg bg-[#2A87E4] text-white flex items-center justify-center shadow-xs">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    {themeLayout === 'telegram' && (
                      <span className="text-[10px] font-bold text-blue-800 bg-blue-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Check className="w-3 h-3 stroke-[3]" /> Active
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                      Telegram Web View
                    </h4>
                    <span className="text-[9px] font-mono font-bold bg-[#2A87E4] text-white px-1.5 py-0.2 rounded">
                      Matching Screenshot
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                    Interactive Telegram channel style with green doodle wallpaper, floating chat panels, and quiz bubbles.
                  </p>
                </div>

                {/* Visual miniature mockup */}
                <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-center gap-1 opacity-80">
                  <div className="w-7 h-7 bg-white border border-slate-300 rounded-xs" />
                  <div className="flex-1 h-7 bg-[#7db982] rounded-xs flex items-center justify-center p-0.5">
                    <div className="w-3/4 h-4 bg-white rounded-xs" />
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Wallpaper Selection (Available for Telegram mode) */}
          <div className="pt-2 border-t border-slate-100">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 font-mono flex items-center justify-between">
              <span>Telegram Chat Wallpaper:</span>
              <span className="text-[10px] text-slate-400 font-normal">Applies in Telegram View</span>
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {wallpapers.map((wp) => {
                const isSelected = telegramWallpaper === wp.id;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => setTelegramWallpaper(wp.id)}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      isSelected
                        ? 'ring-2 ring-blue-500 border-transparent shadow-xs'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div 
                      className={`w-full h-12 rounded-lg mb-1.5 flex items-center justify-center border ${wp.border} relative overflow-hidden`}
                      style={{ backgroundColor: wp.color }}
                    >
                      {/* Subtle pattern dots */}
                      <div className="absolute inset-0 opacity-25 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:8px_8px]" />
                      {isSelected && (
                        <div className="w-5 h-5 rounded-full bg-white text-blue-600 flex items-center justify-center shadow-xs z-10">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                    <span className="block text-[11px] font-semibold text-slate-700 truncate">
                      {wp.name.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Feature completeness note */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Both views share the exact same live questions, vote progress, collections, and comments. You can switch between views anytime without losing any study data.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
          <span className="text-xs text-slate-500">
            Selected: <strong className="text-slate-800">{themeLayout === 'telegram' ? 'Telegram Web View' : 'Modern Study Desk'}</strong>
          </span>

          <button
            type="button"
            onClick={() => setIsSettingsModalOpen(false)}
            className="px-4 py-1.5 bg-[#143D2B] hover:bg-[#1B4E37] text-white rounded-lg text-xs font-bold shadow-xs transition-all active:scale-95"
          >
            Apply & Close
          </button>
        </div>
      </div>
    </div>
  );
};
