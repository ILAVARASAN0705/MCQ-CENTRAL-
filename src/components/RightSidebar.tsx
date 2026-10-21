import React from 'react';
import { 
  Award, 
  Flame, 
  Brain, 
  Globe2, 
  Lightbulb, 
  TrendingUp,
  Sparkles,
  Users
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';

export const RightSidebar: React.FC = () => {
  const { 
    userStats, 
    setSearchQuery, 
    setCurrentView,
    mcqs,
    currentUser
  } = useMCQ();

  const accuracy =
    userStats.attemptedCount > 0
      ? Math.round((userStats.correctCount / userStats.attemptedCount) * 100)
      : 0;

  // Derive top global contributors dynamically
  const dynamicContributors = React.useMemo(() => {
    const map = new Map<string, { name: string; role: string; avatar: string; score: number }>();

    // Current user contribution score
    const userPoints = userStats.attemptedCount * 25 + userStats.correctCount * 50;
    if ((userStats.attemptedCount > 0 || userStats.correctCount > 0) && currentUser?.id) {
      map.set(currentUser.id, {
        name: `${currentUser.name || 'Knowledge Seeker'} (You)`,
        role: 'Active Contributor',
        avatar: currentUser.avatarColor || 'bg-indigo-600',
        score: userPoints,
      });
    }

    // Question authors
    mcqs.forEach((m) => {
      if (!m) return;
      const authorId = m.author?.id || m.authorId || 'anon-contributor';
      const existing = map.get(authorId);
      const likes = m.stats?.likes || 0;
      const attempts = m.stats?.totalAttempts || 0;
      const points = 100 + (likes * 10) + (attempts * 5);
      if (existing) {
        existing.score += points;
      } else {
        map.set(authorId, {
          name: m.author?.name || 'World Contributor',
          role: m.author?.examFocus || 'Community Author',
          avatar: m.author?.avatarColor || 'bg-indigo-600',
          score: points,
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => b.score - a.score).slice(0, 4);
  }, [mcqs, currentUser, userStats]);

  return (
    <aside className="w-full xl:w-64 2xl:w-72 shrink-0 space-y-5 hidden xl:block">
      {/* Universal Diagnostic Performance Card */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Brain className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900">Your Knowledge Index</h3>
              <p className="text-[11px] text-slate-500">Deliberate Recall Session</p>
            </div>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-md font-semibold border border-emerald-200/60">
            Active
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
            <span className="block text-[10px] text-slate-400 font-medium">Solved</span>
            <span className="text-lg font-bold font-mono text-slate-900 tabular-nums">
              {userStats.attemptedCount}
            </span>
          </div>

          <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
            <span className="block text-[10px] text-slate-400 font-medium">Accuracy</span>
            <span className="text-lg font-bold font-mono text-emerald-600 tabular-nums">
              {accuracy}%
            </span>
          </div>

          <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
            <span className="block text-[10px] text-slate-400 font-medium">Streak</span>
            <span className="text-lg font-bold font-mono text-amber-600 tabular-nums flex items-center justify-center gap-0.5">
              <Flame className="w-3.5 h-3.5 fill-amber-500" />
              {userStats.streakDays}d
            </span>
          </div>
        </div>

        {/* 7-Day Consistency Pulse */}
        <div className="mt-3 pt-3 border-t border-slate-100">
          <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5">
            <span className="font-medium text-slate-700">7-Day Study Velocity</span>
            <span className="font-mono text-indigo-600 font-semibold">{userStats.streakDays}d active</span>
          </div>
          <div className="flex items-center justify-between gap-1">
            {[
              { day: 'Sun', date: 'Day 1', count: 12 },
              { day: 'Mon', date: 'Day 2', count: 8 },
              { day: 'Tue', date: 'Day 3', count: 4 },
              { day: 'Wed', date: 'Day 4', count: 14 },
              { day: 'Thu', date: 'Day 5', count: 11 },
              { day: 'Fri', date: 'Day 6', count: 9 },
              { day: 'Sat', date: 'Day 7', count: 7 },
            ].map((d, i) => (
              <div key={i} className="flex flex-col items-center gap-1 flex-1">
                <span
                  title={`${d.day}: ${d.count} questions`}
                  className={`w-full h-3.5 rounded-xs transition-colors ${
                    d.count >= 10
                      ? 'bg-indigo-900'
                      : d.count >= 7
                      ? 'bg-indigo-600'
                      : d.count >= 3
                      ? 'bg-indigo-400'
                      : d.count > 0
                      ? 'bg-indigo-200'
                      : 'bg-slate-100'
                  }`}
                />
                <span className="text-[9px] text-slate-400 font-mono font-medium">{d.day.charAt(0)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Global Cognitive Recall Quote */}
      <div className="bg-gradient-to-br from-indigo-50/80 to-blue-50/50 rounded-xl border border-indigo-100/90 p-4">
        <div className="flex items-center gap-2 text-indigo-900 font-bold text-xs mb-1.5">
          <Lightbulb className="w-4 h-4 text-indigo-600" />
          <span>The Testing Effect (Cognitive Science)</span>
        </div>
        <p className="text-xs text-slate-700 leading-relaxed font-serif italic">
          "Actively answering a challenging question before reviewing the explanation produces up to 300% greater memory retention than passive study."
        </p>
        <span className="block mt-2 text-[10px] text-indigo-600 font-semibold">
          — Global Cognitive Learning Research
        </span>
      </div>

      {/* POPULAR WORLD TOPICS */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
        <div className="mb-3">
          <span className="block text-[10px] font-bold tracking-widest text-[#52796F] uppercase font-mono">
            GLOBAL TOPICS
          </span>
          <h3 className="text-sm font-bold text-slate-900 tracking-tight mt-0.5">
            Trending in the World Arena
          </h3>
        </div>

        <div className="divide-y divide-slate-100">
          {[
            { num: '01', tag: 'ai', name: 'Artificial Intelligence & Neural Nets', count: '42 live MCQs', filter: 'AI' },
            { num: '02', tag: 'astronomy', name: 'Astrophysics & Space Exploration', count: '31 live MCQs', filter: 'Space' },
            { num: '03', tag: 'neuroscience', name: 'Brain & Cognitive Neuroscience', count: '28 live MCQs', filter: 'Neuro' },
            { num: '04', tag: 'worldhistory', name: 'Ancient Empires & World History', count: '25 live MCQs', filter: 'History' },
            { num: '05', tag: 'economics', name: 'Global Markets & Macroeconomics', count: '21 live MCQs', filter: 'Economics' },
          ].map((topic) => (
            <button
              key={topic.num}
              onClick={() => {
                setSearchQuery(topic.filter);
                setCurrentView('feed');
              }}
              className="w-full text-left group py-2.5 hover:bg-slate-50/80 rounded-lg px-1 transition-colors flex items-center justify-between"
            >
              <div className="flex items-start gap-2.5 min-w-0 pr-2">
                <span className="text-xs font-mono font-bold text-slate-400 group-hover:text-emerald-700 transition-colors pt-0.5">
                  {topic.num}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700 truncate transition-colors">
                    #{topic.tag}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">{topic.name}</p>
                </div>
              </div>
              <span className="text-[11px] text-slate-300 group-hover:text-emerald-600 transition-colors shrink-0">
                →
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Top Global Contributors */}
      {dynamicContributors.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-600" />
              <span>Top World Contributors</span>
            </h3>
            <span className="text-[10px] text-slate-400 font-mono">Live</span>
          </div>

          <div className="space-y-2.5">
            {dynamicContributors.map((c, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0 pr-2">
                  <div className={`w-7 h-7 rounded-full ${c.avatar} text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs`}>
                    {c.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{c.name}</p>
                    <p className="text-[10px] text-slate-400 truncate">{c.role}</p>
                  </div>
                </div>
                <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200/60 shrink-0">
                  {c.score} pts
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};
