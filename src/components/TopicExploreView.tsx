import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  Plus,
  SlidersHorizontal,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';

export const TopicExploreView: React.FC = () => {
  const {
    allAvailableTopics,
    interestedTopics,
    toggleInterestedTopic,
    addCustomTopic,
    removeCustomTopic,
    setActiveSubtopicFilter,
    setCurrentView,
    setIsTopicOnboardingOpen,
  } = useMCQ();

  const [newTopicName, setNewTopicName] = useState('');

  const handleCreateTopic = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTopicName.trim();
    if (!trimmed) return;
    addCustomTopic(trimmed, true);
    setNewTopicName('');
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header Card */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Platform Topics & Custom Subjects
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose from pre-created topics or create your own custom topic to personalize your feed.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsTopicOnboardingOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors shrink-0 self-start sm:self-auto"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Customize Topics</span>
        </button>
      </div>

      {/* Create Your Own Topic Card */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 sm:p-5 shadow-xs space-y-2.5">
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 font-mono">
          Create Your Own Custom Topic
        </label>
        <form onSubmit={handleCreateTopic} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newTopicName}
            onChange={(e) => setNewTopicName(e.target.value)}
            placeholder="Enter a new topic name (e.g. Constitutional Law, Organic Chemistry, System Design)..."
            className="flex-1 px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={!newTopicName.trim()}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create & Add to My Feed</span>
          </button>
        </form>
      </div>

      {/* All Available Topics Grid (Real Live Counts Only) */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 font-mono">
            All Pre-Created & Custom Topics ({allAvailableTopics.length})
          </h3>
          <span className="text-xs text-slate-500">
            {interestedTopics.length} selected for your feed
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {allAvailableTopics.map((topic) => {
            const isSelected = interestedTopics.some(
              (t) => t.toLowerCase() === topic.name.toLowerCase()
            );
            return (
              <div
                key={topic.name}
                className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-blue-50/50 border-blue-500 shadow-2xs'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {topic.name}
                      </span>
                      {topic.isCustom && (
                        <span className="px-1.5 py-0.2 rounded bg-slate-900 text-white text-[9px] font-mono shrink-0">
                          Custom
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">{topic.category}</p>
                  </div>

                  {topic.isCustom && (
                    <button
                      type="button"
                      onClick={() => removeCustomTopic(topic.name)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors shrink-0"
                      title="Delete custom topic"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <span className="font-mono text-[11px] text-slate-600">
                    {topic.count} {topic.count === 1 ? 'MCQ' : 'MCQs'}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleInterestedTopic(topic.name)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors flex items-center gap-1 ${
                        isSelected
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      <span>{isSelected ? 'In My Feed' : '+ Follow Topic'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveSubtopicFilter(topic.name);
                        setCurrentView('feed');
                      }}
                      className="px-2 py-1 rounded-md text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 flex items-center gap-0.5"
                    >
                      <span>Open</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
