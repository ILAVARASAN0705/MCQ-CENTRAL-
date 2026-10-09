import React, { useState } from 'react';
import { 
  Flame, 
  Sun, 
  Award, 
  Target, 
  Zap, 
  Compass, 
  PenTool, 
  MessageSquare, 
  Bookmark, 
  ShieldCheck, 
  Moon, 
  CheckCircle2, 
  Lock, 
  Filter, 
  Sparkles, 
  X,
  ChevronRight,
  Info
} from 'lucide-react';
import { BadgeItem, BadgeCategory, BadgeTier } from '../types';
import { getTierColorClasses } from '../data/badgeSystem';

interface BadgeShowcaseProps {
  badges: BadgeItem[];
}

export const BadgeShowcase: React.FC<BadgeShowcaseProps> = ({ badges }) => {
  const [selectedCategory, setSelectedCategory] = useState<BadgeCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [activeModalBadge, setActiveModalBadge] = useState<BadgeItem | null>(null);

  // Map icon name to Lucide component
  const getBadgeIcon = (iconName: string, className = 'w-5 h-5') => {
    switch (iconName) {
      case 'Flame':
        return <Flame className={className} />;
      case 'Sun':
        return <Sun className={className} />;
      case 'Award':
        return <Award className={className} />;
      case 'Target':
        return <Target className={className} />;
      case 'Zap':
        return <Zap className={className} />;
      case 'Compass':
        return <Compass className={className} />;
      case 'PenTool':
        return <PenTool className={className} />;
      case 'MessageSquare':
        return <MessageSquare className={className} />;
      case 'Bookmark':
        return <Bookmark className={className} />;
      case 'ShieldCheck':
        return <ShieldCheck className={className} />;
      case 'Moon':
        return <Moon className={className} />;
      case 'CheckCircle2':
      default:
        return <CheckCircle2 className={className} />;
    }
  };

  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const totalCount = badges.length;
  const completionPercent = Math.round((unlockedCount / totalCount) * 100);

  // Filtered list
  const filteredBadges = badges.filter((b) => {
    const matchesCategory = selectedCategory === 'all' || b.category === selectedCategory;
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'unlocked' && b.unlocked) ||
      (statusFilter === 'locked' && !b.unlocked);
    return matchesCategory && matchesStatus;
  });

  const categories: { id: BadgeCategory; label: string }[] = [
    { id: 'all', label: 'All Badges' },
    { id: 'consistency', label: 'Consistency' },
    { id: 'mastery', label: 'Mastery' },
    { id: 'contribution', label: 'Community' },
    { id: 'curation', label: 'Curation' },
  ];

  return (
    <div className="space-y-5">
      {/* Level & Milestone Progress Bar */}
      <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-r from-indigo-50/80 via-white to-purple-50/60 border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <span className="text-xs font-bold text-indigo-900 uppercase tracking-wider">
              Aspirant Honor System
            </span>
            <span className="text-xs font-mono font-bold text-indigo-700 bg-indigo-100/70 px-2 py-0.5 rounded-full">
              Level {Math.max(1, Math.floor(unlockedCount / 3) + 1)} Aspirant
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1 max-w-xl">
            Virtual honors awarded automatically as you maintain study streaks, solve challenging rank-deciders, and contribute high-yield questions.
          </p>
        </div>

        <div className="sm:text-right shrink-0">
          <div className="text-xs text-slate-500 font-medium">
            Badges Earned: <span className="font-bold text-slate-900 font-mono text-sm">{unlockedCount}</span> of <span className="font-mono">{totalCount}</span> ({completionPercent}%)
          </div>
          <div className="w-48 bg-slate-200/80 rounded-full h-2 overflow-hidden mt-1.5 sm:ml-auto">
            <div
              className="bg-indigo-600 h-2 rounded-full transition-all duration-500"
              style={{ width: `${completionPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filter and Category Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
        {/* Categories (Segmented) */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                selectedCategory === cat.id
                  ? 'bg-slate-900 text-white font-semibold shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Status Toggle */}
        <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs font-medium shrink-0 self-start sm:self-auto">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              statusFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({badges.length})
          </button>
          <button
            onClick={() => setStatusFilter('unlocked')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              statusFilter === 'unlocked'
                ? 'bg-white text-emerald-700 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Earned ({unlockedCount})
          </button>
          <button
            onClick={() => setStatusFilter('locked')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              statusFilter === 'locked'
                ? 'bg-white text-slate-700 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            In Progress ({totalCount - unlockedCount})
          </button>
        </div>
      </div>

      {/* Badges Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {filteredBadges.map((badge) => {
          const colors = getTierColorClasses(badge.tier, badge.unlocked);
          const percent = Math.min(
            100,
            Math.round((badge.progress.current / badge.progress.target) * 100)
          );

          return (
            <div
              key={badge.id}
              onClick={() => setActiveModalBadge(badge)}
              className={`p-4 rounded-xl border transition-all cursor-pointer hover:shadow-md relative group flex flex-col justify-between ${
                colors.border
              } ${colors.bg} ${colors.glow}`}
            >
              <div>
                {/* Header: Icon, Tier, and Status */}
                <div className="flex items-start justify-between gap-3 mb-2.5">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${colors.iconBox}`}
                  >
                    {getBadgeIcon(badge.iconName, 'w-5 h-5')}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded-md border ${colors.badgeTag}`}
                    >
                      {badge.tier}
                    </span>

                    {badge.unlocked ? (
                      <span
                        title="Earned"
                        className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs"
                      >
                        ✓
                      </span>
                    ) : (
                      <span
                        title="In Progress"
                        className="w-5 h-5 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center text-xs"
                      >
                        <Lock className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                </div>

                {/* Title & Description */}
                <h4 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors flex items-center gap-1.5">
                  <span>{badge.title}</span>
                </h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed line-clamp-2">
                  {badge.description}
                </p>
              </div>

              {/* Progress and Unlock Footer */}
              <div className="mt-4 pt-3 border-t border-slate-200/50">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-500 font-medium">
                    {badge.unlocked ? 'Criteria Fulfilled' : 'Progress'}
                  </span>
                  <span className="font-mono text-slate-700 font-semibold tabular-nums">
                    {badge.progress.current} / {badge.progress.target} {badge.progress.unit}
                  </span>
                </div>

                <div className="w-full bg-slate-200/70 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-1.5 rounded-full transition-all duration-500 ${
                      badge.unlocked
                        ? 'bg-emerald-500'
                        : percent >= 50
                        ? 'bg-indigo-500'
                        : 'bg-amber-500'
                    }`}
                    style={{ width: `${percent}%` }}
                  />
                </div>

                <div className="flex items-center justify-between mt-2 text-[10px]">
                  {badge.unlocked ? (
                    <span className="text-emerald-700 font-semibold">
                      Unlocked on {badge.unlockedDate}
                    </span>
                  ) : (
                    <span className="text-slate-600 font-medium">
                      {badge.progress.target - badge.progress.current} more {badge.progress.unit} to unlock
                    </span>
                  )}
                  <span className="text-indigo-600 font-medium group-hover:underline flex items-center">
                    Details <ChevronRight className="w-3 h-3 ml-0.5" />
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Badge Detail Modal */}
      {activeModalBadge && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border ${
                    getTierColorClasses(activeModalBadge.tier, activeModalBadge.unlocked).iconBox
                  }`}
                >
                  {getBadgeIcon(activeModalBadge.iconName, 'w-6 h-6')}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {activeModalBadge.title}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                    <span className="font-semibold text-slate-700 uppercase">
                      {activeModalBadge.tier} Tier
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{activeModalBadge.category} Track</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setActiveModalBadge(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Description & Objective */}
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-slate-700 leading-relaxed">
                {activeModalBadge.description}
              </div>

              <div>
                <span className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  How to Earn
                </span>
                <p className="text-slate-600 bg-indigo-50/50 p-2.5 rounded-lg border border-indigo-100/70 font-medium">
                  {activeModalBadge.criteria}
                </p>
              </div>

              {/* Progress Detail */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700">Completion Status</span>
                  <span className="font-mono font-bold text-slate-900">
                    {activeModalBadge.progress.current} / {activeModalBadge.progress.target} {activeModalBadge.progress.unit}
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-2 rounded-full ${
                      activeModalBadge.unlocked ? 'bg-emerald-500' : 'bg-indigo-600'
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (activeModalBadge.progress.current / activeModalBadge.progress.target) * 100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {/* Status Note */}
              <div className="pt-2 text-center">
                {activeModalBadge.unlocked ? (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Honors Awarded on {activeModalBadge.unlockedDate}</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-medium text-xs">
                    <Info className="w-4 h-4 text-amber-600" />
                    <span>In Progress · Complete deliberate drills to unlock</span>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setActiveModalBadge(null)}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
