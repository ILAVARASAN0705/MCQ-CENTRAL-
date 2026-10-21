import React from 'react';
import { Trophy, Medal, Award, Flame, CheckCircle2, TrendingUp, Sparkles } from 'lucide-react';
import { useMCQ } from '../context/MCQContext';

export const LeaderboardView: React.FC = () => {
  const { userStats, currentUser, mcqs } = useMCQ();

  const accuracy =
    userStats.attemptedCount > 0
      ? Math.round((userStats.correctCount / userStats.attemptedCount) * 100)
      : 0;

  const myContributions = mcqs.filter((m) => (m.author?.id && currentUser?.id && m.author.id === currentUser.id) || m.userCreated).length;
  const userPoints = userStats.attemptedCount * 25 + userStats.correctCount * 50 + myContributions * 100;

  // Build dynamic leaderboard entries
  const leaderboardEntries = React.useMemo(() => {
    const list = [
      {
        rank: 1,
        name: currentUser?.name || 'Knowledge Explorer',
        handle: currentUser?.handle || 'scholar',
        badge: currentUser?.examFocus || 'Active Thinker',
        avatarColor: currentUser?.avatarColor || 'bg-indigo-600',
        solved: userStats.attemptedCount,
        accuracy: accuracy,
        streak: userStats.streakDays,
        contributions: myContributions,
        points: userPoints,
        isCurrentUser: true,
      },
    ];

    // Other authors from mcqs
    const authorMap = new Map<string, typeof list[0]>();
    mcqs.forEach((m) => {
      if (!m) return;
      const authorId = m.author?.id || m.authorId || 'anon-contributor';
      if (currentUser?.id && authorId === currentUser.id) return;
      
      const likes = m.stats?.likes || 0;
      const totalAttempts = m.stats?.totalAttempts || 0;
      const correctAttempts = m.stats?.correctAttempts || 0;

      if (!authorMap.has(authorId)) {
        authorMap.set(authorId, {
          rank: 0,
          name: m.author?.name || 'World Contributor',
          handle: m.author?.handle || 'contributor',
          badge: m.author?.examFocus || 'World Contributor',
          avatarColor: m.author?.avatarColor || 'bg-emerald-600',
          solved: totalAttempts,
          accuracy: totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0,
          streak: 1,
          contributions: 1,
          points: 100 + likes * 10,
          isCurrentUser: false,
        });
      } else {
        const item = authorMap.get(authorId)!;
        item.contributions += 1;
        item.points += 100 + likes * 10;
      }
    });

    authorMap.forEach((val) => list.push(val));

    return list.sort((a, b) => b.points - a.points);
  }, [currentUser, userStats, accuracy, myContributions, userPoints, mcqs]);

  // Sort descending by points
  const sorted = [...leaderboardEntries].sort((a, b) => b.points - a.points);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="bg-white/80 backdrop-blur-xl border border-white/75 shadow-[0_8px_30px_rgba(31,38,135,0.07)] rounded-2xl lg:bg-white lg:backdrop-blur-none lg:border-slate-200/90 lg:rounded-xl lg:shadow-xs p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shadow-xs">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Global Worldwide Leaderboard & Hall of Fame</h2>
            <p className="text-xs text-slate-500">
              Live worldwide rankings based on deliberate recall, diagnostic accuracy, and open knowledge contributions.
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Card List (Visible < sm) */}
      <div className="sm:hidden space-y-2.5">
        {sorted.map((item, index) => {
          const rankNum = index + 1;
          return (
            <div
              key={item.handle}
              className={`p-3.5 rounded-xl border transition-all ${
                item.isCurrentUser
                  ? 'bg-indigo-50/80 border-indigo-200/90 shadow-xs'
                  : 'bg-white border-slate-200/80 shadow-2xs'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center font-bold text-xs shrink-0">
                    {rankNum === 1 ? '🥇' : rankNum === 2 ? '🥈' : rankNum === 3 ? '🥉' : rankNum}
                  </div>
                  <div className={`w-8 h-8 rounded-full ${item.avatarColor} text-white font-bold text-xs flex items-center justify-center shrink-0`}>
                    {item.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 text-xs flex items-center gap-1 truncate">
                      <span className="truncate">{item.name}</span>
                      {item.isCurrentUser && (
                        <span className="text-[9px] bg-indigo-100 text-indigo-700 px-1 py-0.2 rounded font-semibold shrink-0">
                          You
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      @{item.handle} · {item.badge}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-mono font-bold text-xs text-indigo-700">
                    {item.points.toLocaleString()}
                  </span>
                  <span className="block text-[9px] text-slate-400 font-medium">pts</span>
                </div>
              </div>

              {/* Mini 3-Stat Grid */}
              <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100/80 text-center text-xs">
                <div className="bg-slate-50/80 p-1.5 rounded-lg">
                  <span className="block text-[9px] text-slate-400">Solved</span>
                  <span className="font-mono font-semibold text-slate-800 tabular-nums">{item.solved}</span>
                </div>
                <div className="bg-slate-50/80 p-1.5 rounded-lg">
                  <span className="block text-[9px] text-slate-400">Accuracy</span>
                  <span className="font-mono font-semibold text-emerald-600 tabular-nums">{item.accuracy}%</span>
                </div>
                <div className="bg-slate-50/80 p-1.5 rounded-lg">
                  <span className="block text-[9px] text-slate-400">Streak</span>
                  <span className="font-mono font-semibold text-amber-600 tabular-nums flex items-center justify-center gap-0.5">
                    <Flame className="w-3 h-3 fill-amber-500" />
                    {item.streak}d
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Leaderboard Table (Visible sm+) */}
      <div className="hidden sm:block bg-white/80 backdrop-blur-xl border border-white/75 shadow-[0_8px_30px_rgba(31,38,135,0.07)] rounded-2xl lg:bg-white lg:backdrop-blur-none lg:border-slate-200/90 lg:rounded-xl lg:shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 w-12 text-center">Rank</th>
                <th className="py-3 px-4">Contributor / Thinker</th>
                <th className="py-3 px-4 text-center">Questions Solved</th>
                <th className="py-3 px-4 text-center">Diagnostic Accuracy</th>
                <th className="py-3 px-4 text-center">Active Streak</th>
                <th className="py-3 px-4 text-right">Merit Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map((item, index) => {
                const rankNum = index + 1;
                return (
                  <tr
                    key={item.handle}
                    className={`transition-colors ${
                      item.isCurrentUser
                        ? 'bg-indigo-50/60 font-medium'
                        : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-3.5 px-4 text-center font-bold text-slate-700">
                      {rankNum === 1 ? (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-100 text-amber-900 text-xs font-bold font-mono">
                          1
                        </span>
                      ) : rankNum === 2 ? (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-200 text-slate-800 text-xs font-bold font-mono">
                          2
                        </span>
                      ) : rankNum === 3 ? (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold font-mono">
                          3
                        </span>
                      ) : (
                        <span className="font-mono text-slate-500">{rankNum}</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-full ${item.avatarColor} text-white font-bold text-xs flex items-center justify-center shrink-0`}
                        >
                          {item.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                            <span>{item.name}</span>
                            {item.isCurrentUser && (
                              <span className="text-[10px] bg-indigo-100 text-indigo-700 px-1.5 py-0.2 rounded font-semibold">
                                You
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            @{item.handle} · {item.badge}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono font-medium text-slate-800 tabular-nums">
                      {item.solved}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                        {item.accuracy}%
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono font-medium text-amber-700 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 fill-amber-500" />
                        {item.streak}d
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {item.points.toLocaleString()} pts
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
