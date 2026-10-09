import React from 'react';
import { 
  Award, 
  Flame, 
  CheckCircle, 
  Brain, 
  Hash, 
  ExternalLink, 
  Lightbulb, 
  Building2, 
  Calendar, 
  Clock, 
  Users, 
  GraduationCap,
  TrendingUp,
  ShieldCheck
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';

export const RightSidebar: React.FC = () => {
  const { 
    userStats, 
    setSearchQuery, 
    setCurrentView,
    appMode,
    academyProfile,
    mockTests,
    batches,
    mcqs,
    currentUser
  } = useMCQ();

  const accuracy =
    userStats.attemptedCount > 0
      ? Math.round((userStats.correctCount / userStats.attemptedCount) * 100)
      : 0;

  // Real syllabi track topics for search filtering
  const syllabusTracks = [
    { tag: 'GATE CS & Algorithms', sub: 'Dynamic Programming & System Design', filter: 'GATE' },
    { tag: 'UPSC CSE Prelims', sub: 'Constitution, Polity & Modern India', filter: 'UPSC' },
    { tag: 'NEET PG Clinical', sub: 'Pharmacology, ECG & High-Yield', filter: 'NEET' },
    { tag: 'JEE Advanced Mechanics', sub: 'Rotational Motion & Fluid Dynamics', filter: 'JEE' },
    { tag: 'CAT Quantitative', sub: 'Number Systems & Arithmetic', filter: 'CAT' },
  ];

  // Derive genuine contributors dynamically from authoring and solving
  const dynamicContributors = React.useMemo(() => {
    const map = new Map<string, { name: string; role: string; avatar: string; score: number }>();

    // Current user contribution score
    const userPoints = userStats.attemptedCount * 25 + userStats.correctCount * 50;
    if ((userStats.attemptedCount > 0 || userStats.correctCount > 0) && currentUser?.id) {
      map.set(currentUser.id, {
        name: `${currentUser.name || 'Aspirant'} (You)`,
        role: currentUser.examFocus || 'Active Aspirant',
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
          name: m.author?.name || 'Aspirant Contributor',
          role: m.author?.examFocus || 'Question Contributor',
          avatar: m.author?.avatarColor || 'bg-indigo-600',
          score: points,
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => b.score - a.score).slice(0, 4);
  }, [mcqs, currentUser, userStats]);

  // IF ACADEMY OPERATOR MODE IS ACTIVE:
  if (appMode === 'academy') {
    return (
      <aside className="w-full xl:w-72 2xl:w-80 shrink-0 space-y-5 hidden xl:block">
        {/* Academy Cohort Health Index */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900">Institute Health Index</h3>
                <p className="text-[11px] text-slate-500">Live Academy Operations</p>
              </div>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-md font-semibold border border-emerald-200/60">
              Verified
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
              <span className="block text-[10px] text-slate-500 font-medium">Students</span>
              <span className="text-base font-bold font-mono text-slate-900 tabular-nums">
                {academyProfile.enrolledStudentsCount}
              </span>
            </div>

            <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
              <span className="block text-[10px] text-slate-500 font-medium">Mean Acc.</span>
              <span className="text-base font-bold font-mono text-emerald-600 tabular-nums">
                {academyProfile.avgCohortAccuracy}%
              </span>
            </div>

            <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
              <span className="block text-[10px] text-slate-500 font-medium">Live Tests</span>
              <span className="text-base font-bold font-mono text-indigo-600 tabular-nums">
                {mockTests.filter((t) => t.status === 'published').length}
              </span>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
              <span>Active Student Submission Rate</span>
              <span className="font-mono text-emerald-700 font-semibold">91.4% on time</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden mb-3">
              <div className="bg-emerald-600 h-1.5 rounded-full" style={{ width: '91.4%' }} />
            </div>

            <button
              onClick={() => setCurrentView('academy-insights')}
              className="w-full py-1.5 px-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              <span>Open Academy Insights & Trends →</span>
            </button>
          </div>
        </div>

        {/* Scheduled Examination Calendar */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-emerald-600" />
              <span>Upcoming Exam Schedule</span>
            </h3>
            <span className="text-[10px] text-slate-400 font-mono">Oct 2026</span>
          </div>

          <div className="space-y-2.5">
            {batches.map((b) => (
              <div key={b.id} className="p-2.5 rounded-lg bg-slate-50/70 border border-slate-100 text-xs">
                <div className="flex items-center justify-between font-semibold text-slate-800">
                  <span className="truncate">{b.name.split(' ')[0]} {b.code}</span>
                  <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                    {b.studentCount} candidates
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-slate-400" />
                  <span>{b.nextScheduledTest}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Faculty Panel */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <span>Institute Faculty Leads</span>
            </h3>
            <span className="text-[10px] text-slate-400">4 Active</span>
          </div>

          <div className="space-y-2.5">
            {academyProfile.faculties.map((f, i) => (
              <div key={i} className="flex items-center gap-2.5 text-xs">
                <div className={`w-7 h-7 rounded-full ${f.avatarColor} text-white font-bold text-xs flex items-center justify-center shrink-0`}>
                  {f.name.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900 truncate">{f.name}</div>
                  <div className="text-[10px] text-slate-500 truncate">{f.specialization}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </aside>
    );
  }

  // DEFAULT ASPIRANT MODE RIGHT SIDEBAR:
  return (
    <aside className="w-full xl:w-60 2xl:w-72 shrink-0 space-y-5 hidden xl:block">
      {/* Aspirant Performance Card */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Brain className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900">Your Diagnostic Index</h3>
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
              { day: 'Sun', date: '2026-09-20', count: 12 },
              { day: 'Mon', date: '2026-09-21', count: 4 },
              { day: 'Tue', date: '2026-09-22', count: 0 },
              { day: 'Wed', date: '2026-09-23', count: 7 },
              { day: 'Thu', date: '2026-09-24', count: 11 },
              { day: 'Fri', date: '2026-09-25', count: 9 },
              { day: 'Sat', date: '2026-09-26', count: 6 },
            ].map((d, i) => (
              <div key={i} className="flex flex-col items-center gap-1 flex-1">
                <span
                  title={`${d.day} (${d.date}): ${d.count} questions`}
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

          <button
            onClick={() => setCurrentView('profile')}
            className="w-full mt-3 py-1.5 px-2 bg-indigo-50 hover:bg-indigo-100/80 text-indigo-700 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <span>View Full Study Heatmap & Profile</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>

      {/* High-Yield Mnemonic of the Day */}
      <div className="bg-gradient-to-br from-indigo-50/70 to-blue-50/40 rounded-xl border border-indigo-100/90 p-4">
        <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900 mb-1.5">
          <Lightbulb className="w-4 h-4 text-indigo-600" />
          <span>High-Yield Retention Principle</span>
        </div>
        <p className="text-xs text-slate-700 leading-relaxed font-serif italic">
          "The Testing Effect: Actively attempting a difficult question before viewing the solution produces up to 300% greater long-term retention than passive reading."
        </p>
        <span className="block mt-2 text-[10px] text-indigo-600 font-semibold">
          — Cognitive Psychology in Competitive Exam Strategy
        </span>
      </div>

      {/* POPULAR TAGS (Matching User Reference Design) */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
        <div className="mb-3">
          <span className="block text-[10px] font-bold tracking-widest text-[#52796F] uppercase font-mono">
            POPULAR TAGS
          </span>
          <h3 className="text-sm font-bold text-slate-900 tracking-tight mt-0.5">
            Topics in the feed
          </h3>
        </div>

        <div className="divide-y divide-slate-100">
          {[
            { num: '01', tag: 'gate', name: 'GATE CS & Algorithms', count: '18 posts', filter: 'GATE' },
            { num: '02', tag: 'upsc', name: 'UPSC CSE Constitution', count: '14 posts', filter: 'UPSC' },
            { num: '03', tag: 'neet', name: 'NEET PG Pharmacology', count: '12 posts', filter: 'NEET' },
            { num: '04', tag: 'jee', name: 'JEE Adv Mechanics', count: '10 posts', filter: 'JEE' },
            { num: '05', tag: 'cat', name: 'CAT Quantitative', count: '8 posts', filter: 'CAT' },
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
                  <p className="text-[10px] text-slate-400 truncate">{topic.count}</p>
                </div>
              </div>
              <span className="text-[11px] text-slate-300 group-hover:text-emerald-600 transition-colors shrink-0">
                →
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Peer Mentors Leaderboard Preview */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-indigo-600" />
            <span>Top Aspirant Curators</span>
          </h3>
          <button
            onClick={() => setCurrentView('leaderboard')}
            className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700"
          >
            View All
          </button>
        </div>

        {dynamicContributors.length === 0 ? (
          <div className="p-3 text-center rounded-lg bg-slate-50 border border-slate-100">
            <p className="text-[11px] text-slate-500 mb-1 font-medium">No Curators Yet</p>
            <p className="text-[10px] text-slate-400">
              Solve drills or post high-yield questions to take the #1 spot on the live leaderboard!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {dynamicContributors.map((user, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-full ${user.avatar} text-white font-bold text-xs flex items-center justify-center shrink-0`}
                  >
                    {user.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate flex items-center gap-1">
                      <span>{user.name}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{user.role}</div>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-semibold text-indigo-600 tabular-nums shrink-0 ml-2">
                  {user.score} pts
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
