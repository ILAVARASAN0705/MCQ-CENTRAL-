import React, { useState } from 'react';
import {
  Check,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
  BookOpen,
  Layers,
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';

export const TopicOnboardingModal: React.FC = () => {
  const {
    isTopicOnboardingOpen,
    setIsTopicOnboardingOpen,
    interestedTopics,
    toggleInterestedTopic,
    setInterestedTopics,
    addCustomTopic,
    removeCustomTopic,
    allAvailableTopics,
    feedPreferenceMode,
    completeTopicOnboarding,
  } = useMCQ();

  const [newTopicInput, setNewTopicInput] = useState('');
  const [topicSearch, setTopicSearch] = useState('');
  const [selectedMode, setSelectedMode] = useState<'interests' | 'all'>(
    interestedTopics.length > 0 ? feedPreferenceMode : 'interests'
  );
  const [justAddedNotice, setJustAddedNotice] = useState<string | null>(null);

  if (!isTopicOnboardingOpen) return null;

  const handleCreateCustomTopic = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTopicInput.trim();
    if (!trimmed) return;
    addCustomTopic(trimmed, true);
    setSelectedMode('interests');
    setNewTopicInput('');
    setJustAddedNotice(`Added "${trimmed}" to your topics & saved in Settings`);
    setTimeout(() => setJustAddedNotice(null), 3500);
  };

  const filteredTopics = allAvailableTopics.filter((item) => {
    if (!topicSearch.trim()) return true;
    const q = topicSearch.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  const handleSaveAndFinish = () => {
    const modeToUse = interestedTopics.length > 0 ? selectedMode : 'all';
    completeTopicOnboarding(interestedTopics, modeToUse);
  };

  const handleSkip = () => {
    completeTopicOnboarding(interestedTopics, 'all');
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={handleSkip}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Banner with Slogan (Monochrome ChatGPT Theme) */}
        <div className="bg-[#0d0d0d] text-white px-5 py-5 sm:px-6 sm:py-6 relative overflow-hidden shrink-0 border-b border-neutral-800">
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/20 text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-300 mb-2">
                FOR THE STUDENTS BY THE STUDENTS
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                Personalize Your Topic Feed
              </h2>
              <p className="text-xs sm:text-sm text-neutral-400 mt-1 leading-relaxed max-w-xl">
                Choose from the topics we have already created or create your own custom topic. Your preferences are saved in Settings and tailor your live MCQ feed.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSkip}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1 bg-white">
          {/* 1. Create Your Own Custom Topic */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-blue-600" />
                <span>Create Your Own Topic</span>
              </label>
              <span className="text-[11px] text-slate-500">
                Saved directly to your Settings & MCQ Creator
              </span>
            </div>

            <form onSubmit={handleCreateCustomTopic} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newTopicInput}
                onChange={(e) => setNewTopicInput(e.target.value)}
                placeholder="Type any topic or subject (e.g. Organic Chemistry, Constitutional Law, ReactJS)..."
                className="flex-1 px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <button
                type="submit"
                disabled={!newTopicInput.trim()}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create & Select Topic</span>
              </button>
            </form>

            {justAddedNotice && (
              <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-medium">
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{justAddedNotice}</span>
              </div>
            )}
          </div>

          {/* 2. Choose from Pre-Created & Community Topics */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-slate-700" />
                  <span>Choose Topics ({interestedTopics.length} Selected)</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Select the pre-created or custom topics you want in your personalized feed
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setInterestedTopics(allAvailableTopics.map((t) => t.name));
                    setSelectedMode('interests');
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

            {/* Search filter for topics */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={topicSearch}
                onChange={(e) => setTopicSearch(e.target.value)}
                placeholder="Search pre-created or custom topics..."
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

            {/* Topic Grid */}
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
                      setSelectedMode('interests');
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
                        <div className="text-xs font-semibold text-slate-900 truncate flex items-center gap-1.5">
                          <span className="truncate">{topic.name}</span>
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

          {/* 3. Feed Mode Choice */}
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">
              Default Feed Mode (Saved in Settings):
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedMode('interests')}
                className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                  selectedMode === 'interests'
                    ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <SlidersHorizontal className={`w-4 h-4 shrink-0 mt-0.5 ${selectedMode === 'interests' ? 'text-blue-400' : 'text-slate-500'}`} />
                <div>
                  <div className="text-xs font-bold">My Topic Interests Feed</div>
                  <div className={`text-[11px] mt-0.5 ${selectedMode === 'interests' ? 'text-slate-300' : 'text-slate-500'}`}>
                    Filter feed to show questions matching your selected topics ({interestedTopics.length} chosen)
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMode('all')}
                className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                  selectedMode === 'all'
                    ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Layers className={`w-4 h-4 shrink-0 mt-0.5 ${selectedMode === 'all' ? 'text-blue-400' : 'text-slate-500'}`} />
                <div>
                  <div className="text-xs font-bold">All Global Topics Feed</div>
                  <div className={`text-[11px] mt-0.5 ${selectedMode === 'all' ? 'text-slate-300' : 'text-slate-500'}`}>
                    Show all questions across every subject while keeping your topics saved in Settings
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-600">
            You can update your topics or create new topics anytime in <strong>Settings</strong>.
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleSkip}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors"
            >
              Show All Topics
            </button>
            <button
              type="button"
              onClick={handleSaveAndFinish}
              className="px-4 py-2 rounded-lg text-xs font-bold bg-[#0d0d0d] hover:bg-black text-white shadow-xs transition-all active:scale-95"
            >
              Save Interests & Continue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
