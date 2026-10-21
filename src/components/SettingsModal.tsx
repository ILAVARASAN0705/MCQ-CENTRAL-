import React, { useState } from 'react';
import {
  X,
  Check,
  Monitor,
  MessageSquare,
  Palette,
  Layers,
  Info,
  SlidersHorizontal,
  Plus,
  Search,
  Trash2,
  BookOpen,
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';

export const SettingsModal: React.FC = () => {
  const {
    isSettingsModalOpen,
    setIsSettingsModalOpen,
    settingsActiveTab,
    setSettingsActiveTab,
    themeLayout,
    setThemeLayout,
    telegramWallpaper,
    setTelegramWallpaper,
    interestedTopics,
    toggleInterestedTopic,
    setInterestedTopics,
    addCustomTopic,
    removeCustomTopic,
    allAvailableTopics,
    feedPreferenceMode,
    setFeedPreferenceMode,
  } = useMCQ();

  const [newTopicName, setNewTopicName] = useState('');
  const [topicSearch, setTopicSearch] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  if (!isSettingsModalOpen) return null;

  const wallpapers = [
    { id: 'blue-doodle', name: 'Telegram Classic Blue', color: '#2A87E4', border: 'border-blue-300' },
    { id: 'green-doodle', name: 'Telegram Classic Green Doodle', color: '#7db982', border: 'border-emerald-300' },
    { id: 'teal-doodle', name: 'Dark Teal Study Doodle', color: '#1a4332', border: 'border-emerald-700' },
    { id: 'slate-doodle', name: 'Midnight Charcoal', color: '#1e293b', border: 'border-slate-600' },
    { id: 'cream-doodle', name: 'Warm Cream Paper', color: '#eae5d9', border: 'border-amber-300' },
  ];

  const handleAddCustomTopic = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTopicName.trim();
    if (!trimmed) return;
    addCustomTopic(trimmed, true);
    setFeedPreferenceMode('interests');
    setNewTopicName('');
    setSavedNotice(`Topic "${trimmed}" created and saved to your Feed Interests.`);
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const filteredTopics = allAvailableTopics.filter((item) => {
    if (!topicSearch.trim()) return true;
    const q = topicSearch.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={() => setIsSettingsModalOpen(false)}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200/90 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Platform Settings & Topic Interests
              </h3>
              <p className="text-[11px] text-slate-500">
                Manage your personalized topic feed, create custom topics, and configure display layout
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

        {/* Navigation Tabs */}
        <div className="px-5 pt-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSettingsActiveTab('interests')}
            className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 -mb-px ${
              settingsActiveTab === 'interests'
                ? 'border-blue-600 text-blue-600 bg-white rounded-t-lg'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Feed & Topic Interests</span>
            <span className="ml-1 px-1.5 py-0.2 rounded-full bg-blue-50 text-blue-700 font-mono text-[10px]">
              {interestedTopics.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsActiveTab('display')}
            className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 -mb-px ${
              settingsActiveTab === 'display'
                ? 'border-blue-600 text-blue-600 bg-white rounded-t-lg'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Display & View Layout</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5 bg-white">
          {settingsActiveTab === 'interests' ? (
            <>
              {/* 1. Feed Mode Preference */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 font-mono">
                  User Feed Mode (Based on Interests):
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFeedPreferenceMode('interests')}
                    className={`p-3.5 rounded-xl border text-left transition-all flex items-start justify-between gap-2 ${
                      feedPreferenceMode === 'interests'
                        ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-500/20 shadow-2xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs sm:text-sm font-bold text-slate-900">
                          My Topic Interests Feed
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                        Delivers MCQs to your feed based on your chosen & custom-created topics ({interestedTopics.length} selected).
                      </p>
                    </div>
                    {feedPreferenceMode === 'interests' && (
                      <span className="text-[10px] font-bold text-blue-800 bg-blue-100 px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0">
                        <Check className="w-3 h-3 stroke-[3]" /> Active
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setFeedPreferenceMode('all')}
                    className={`p-3.5 rounded-xl border text-left transition-all flex items-start justify-between gap-2 ${
                      feedPreferenceMode === 'all'
                        ? 'border-slate-900 bg-slate-50 ring-2 ring-slate-900/10 shadow-2xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs sm:text-sm font-bold text-slate-900">
                          All Global Topics Feed
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                        Shows all questions from every topic across the platform without restricting by topic interest.
                      </p>
                    </div>
                    {feedPreferenceMode === 'all' && (
                      <span className="text-[10px] font-bold text-slate-800 bg-slate-200 px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0">
                        <Check className="w-3 h-3 stroke-[3]" /> Active
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* 2. Create Custom Topic in Settings */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-blue-600" />
                    <span>Create & Save Your Own Topic</span>
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Saved in Settings & Question Creator
                  </span>
                </div>

                <form onSubmit={handleAddCustomTopic} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newTopicName}
                    onChange={(e) => setNewTopicName(e.target.value)}
                    placeholder="Enter a new topic name (e.g. Cybersecurity, Macroeconomics, Human Anatomy)..."
                    className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                  <button
                    type="submit"
                    disabled={!newTopicName.trim()}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add & Save Topic</span>
                  </button>
                </form>

                {savedNotice && (
                  <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-medium">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{savedNotice}</span>
                  </div>
                )}
              </div>

              {/* 3. Choose Pre-Created & Custom Topics */}
              <div className="space-y-3 pt-1">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 font-mono">
                      Select Topics for Your Feed ({interestedTopics.length} Selected)
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Click any pre-created or custom topic below to include or remove it from your feed
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setInterestedTopics(allAvailableTopics.map((t) => t.name));
                        setFeedPreferenceMode('interests');
                      }}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-800 px-2 py-1 rounded hover:bg-blue-50 transition-colors"
                    >
                      Select All
                    </button>
                    {interestedTopics.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setInterestedTopics([])}
                        className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-2 py-1 rounded hover:bg-slate-100 transition-colors"
                      >
                        Clear All
                      </button>
                    )}
                  </div>
                </div>

                {/* Search topics */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={topicSearch}
                    onChange={(e) => setTopicSearch(e.target.value)}
                    placeholder="Filter topics by name or category..."
                    className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-50 rounded-lg border border-slate-200 focus:outline-none focus:bg-white focus:border-slate-400 text-slate-800"
                  />
                  {topicSearch && (
                    <button
                      type="button"
                      onClick={() => setTopicSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Topic Checkboxes Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                  {filteredTopics.map((topic) => {
                    const isSelected = interestedTopics.some(
                      (t) => t.toLowerCase() === topic.name.toLowerCase()
                    );
                    return (
                      <div
                        key={topic.name}
                        onClick={() => {
                          toggleInterestedTopic(topic.name);
                          if (!isSelected && feedPreferenceMode === 'all') {
                            setFeedPreferenceMode('interests');
                          }
                        }}
                        className={`cursor-pointer p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2.5 ${
                          isSelected
                            ? 'bg-blue-50/70 border-blue-600 ring-1 ring-blue-600/20 shadow-2xs'
                            : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div
                            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors ${
                              isSelected
                                ? 'bg-blue-600 border-blue-600 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {topic.name}
                            </div>
                            <div className="text-[10px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                              <span className="truncate">{topic.category}</span>
                              <span>·</span>
                              <span className="font-mono">{topic.count} MCQs</span>
                              {topic.isCustom && (
                                <span className="px-1.5 py-0.2 rounded bg-slate-900 text-white text-[9px] font-mono">
                                  Custom
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {topic.isCustom && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeCustomTopic(topic.name);
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors shrink-0"
                            title="Delete custom topic"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Display & View Layout Tab */}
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
                        ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-500 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
                          <Monitor className="w-4 h-4" />
                        </div>
                        {themeLayout === 'desk' && (
                          <span className="text-[10px] font-bold text-blue-800 bg-blue-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                            <Check className="w-3 h-3 stroke-[3]" /> Active
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                        Modern Study Desk
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                        Classic 3-column academic feed with student banner, topic filters, and diagnostic analytics.
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-center gap-1 opacity-70">
                      <div className="w-4 h-7 bg-slate-300 rounded-xs" />
                      <div className="flex-1 h-7 bg-[#2A87E4] rounded-xs" />
                      <div className="w-5 h-7 bg-slate-300 rounded-xs" />
                    </div>
                  </button>

                  {/* Option 2: Telegram Web Channel View */}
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
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                        Telegram Web View
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                        Interactive channel layout with customizable chat wallpaper, topic sidebar, and quiz bubbles.
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-center gap-1 opacity-80">
                      <div className="w-7 h-7 bg-white border border-slate-300 rounded-xs" />
                      <div className="flex-1 h-7 bg-[#2A87E4] rounded-xs flex items-center justify-center p-0.5">
                        <div className="w-3/4 h-4 bg-white rounded-xs" />
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Wallpaper Selection */}
              <div className="pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 font-mono flex items-center justify-between">
                  <span>Telegram Chat Wallpaper:</span>
                  <span className="text-[10px] text-slate-400 font-normal">Applies in Telegram View</span>
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {wallpapers.map((wp) => {
                    const isSelected = telegramWallpaper === wp.id;
                    return (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() => setTelegramWallpaper(wp.id)}
                        className={`p-2 rounded-xl border text-center transition-all ${
                          isSelected
                            ? 'ring-2 ring-blue-500 border-transparent shadow-xs'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div
                          className={`w-full h-11 rounded-lg mb-1.5 flex items-center justify-center border ${wp.border} relative overflow-hidden`}
                          style={{ backgroundColor: wp.color }}
                        >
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

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Both views share the exact same live questions, topic interests, vote progress, collections, and comments.
                </p>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
          <span className="text-xs text-slate-600">
            Feed Mode:{' '}
            <strong className="text-slate-900">
              {feedPreferenceMode === 'interests' && interestedTopics.length > 0
                ? `My Topic Interests (${interestedTopics.length} topics)`
                : 'All Global Topics'}
            </strong>
          </span>

          <button
            type="button"
            onClick={() => setIsSettingsModalOpen(false)}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold shadow-xs transition-all active:scale-95"
          >
            Save & Close Settings
          </button>
        </div>
      </div>
    </div>
  );
};
