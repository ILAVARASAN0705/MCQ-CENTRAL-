import React, { useState, useMemo } from 'react';
import { 
  User, 
  Flame, 
  Award, 
  CheckCircle2, 
  XCircle, 
  BookOpen, 
  PenTool, 
  Bookmark, 
  Calendar, 
  Edit3, 
  Check, 
  X, 
  BarChart3, 
  TrendingUp, 
  Brain, 
  Layers, 
  ExternalLink,
  ShieldCheck,
  Zap,
  Target,
  Sun,
  Moon,
  Sparkles,
  Lock,
  KeyRound
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { ActivityHeatmap } from './ActivityHeatmap';
import { BadgeShowcase } from './BadgeShowcase';
import { evaluateAspirantBadges } from '../data/badgeSystem';
import { MCQCard } from './MCQCard';
import { ExamStream, DifficultyLevel } from '../types';
import { getCategoryIcon } from './SaveToCollectionModal';
import { SupremeLeaderDashboard } from './SupremeLeaderDashboard';

export const UserProfileView: React.FC = () => {
  const { 
    userProfile, 
    updateUserProfile, 
    userStats, 
    mcqs, 
    userVotes, 
    bookmarks,
    comments,
    activityHistory,
    setCurrentView,
    setCurrentStream,
    collections,
    isSupremeLeaderUnlocked,
    unlockSupremeLeader,
    lockSupremeLeader,
  } = useMCQ();

  const [activeTab, setActiveTab] = useState<'heatmap' | 'created' | 'solved' | 'bookmarks' | 'badges' | 'supreme-leader'>('heatmap');
  const [profileCollectionFilter, setProfileCollectionFilter] = useState<string>('all');
  const [isEditing, setIsEditing] = useState(false);
  const [supremePasscode, setSupremePasscode] = useState('');
  const [passcodeError, setPasscodeError] = useState('');

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const success = unlockSupremeLeader(supremePasscode);
    if (!success) {
      setPasscodeError('Invalid secret passcode. Access denied.');
    } else {
      setPasscodeError('');
      setSupremePasscode('');
    }
  };
  
  // Edit form state
  const [editForm, setEditForm] = useState({
    name: userProfile.name,
    handle: userProfile.handle,
    bio: userProfile.bio,
    examFocus: userProfile.examFocus,
    targetYear: userProfile.targetYear,
    institution: userProfile.institution,
    rankGoal: userProfile.rankGoal,
  });

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile(editForm);
    setIsEditing(false);
  };

  // Filter user created questions
  const userCreatedMCQs = mcqs.filter((m) => (m.author?.id && userProfile?.id && m.author.id === userProfile.id) || m.userCreated);

  // Filter attempted questions
  const attemptedMCQs = mcqs.filter((m) => m?.id && userVotes[m.id] !== undefined);

  // Filter bookmarked questions
  const bookmarkedMCQs = mcqs.filter((m) => m?.id && bookmarks.includes(m.id));

  // Compute accuracy
  const accuracy = userStats.attemptedCount > 0 
    ? Math.round((userStats.correctCount / userStats.attemptedCount) * 100) 
    : 0;

  // Compute total community attempts on user's created questions
  const totalCommunityAttemptsOnCreated = userCreatedMCQs.reduce(
    (acc, m) => acc + (m.stats?.totalAttempts || 0),
    0
  );

  const totalLikesReceived = userCreatedMCQs.reduce(
    (acc, m) => acc + (m.stats?.likes || 0),
    0
  );

  // Domain performance calculations
  const streams: { id: ExamStream; label: string }[] = [
    { id: 'tech', label: 'Computer Science, AI & Systems' },
    { id: 'govt', label: 'World History, Policy & Law' },
    { id: 'medical', label: 'Medical Sciences & Biology' },
    { id: 'engineering', label: 'Physics & Engineering' },
    { id: 'business', label: 'Economics & Quantitative Logic' },
  ];

  const streamStats = streams.map((st) => {
    const streamMCQs = mcqs.filter((m) => m.stream === st.id);
    const attemptedInStream = streamMCQs.filter((m) => userVotes[m.id]);
    const correctInStream = attemptedInStream.filter((m) => userVotes[m.id] === m.correctOptionId);
    const streamAcc = attemptedInStream.length > 0 
      ? Math.round((correctInStream.length / attemptedInStream.length) * 100) 
      : 0;

    return {
      ...st,
      totalAvailable: streamMCQs.length,
      attempted: attemptedInStream.length,
      correct: correctInStream.length,
      accuracy: streamAcc,
    };
  });

  // Dynamically evaluated badges based on user stats and activity
  const badges = useMemo(() => {
    const userCommentsCount = Object.values(comments).reduce((acc, list) => {
      return acc + list.filter((c) => c.author.handle === userProfile.handle).length;
    }, 0);

    return evaluateAspirantBadges({
      attemptedCount: userStats.attemptedCount,
      correctCount: userStats.correctCount,
      streakDays: userStats.streakDays,
      bookmarksCount: bookmarks.length,
      userCreatedMCQs,
      commentsCount: userCommentsCount,
      activityHistory,
      userVotes,
      allMCQs: mcqs,
    });
  }, [
    userStats.attemptedCount,
    userStats.correctCount,
    userStats.streakDays,
    bookmarks.length,
    userCreatedMCQs,
    comments,
    userProfile.handle,
    activityHistory,
    userVotes,
    mcqs,
  ]);

  // Featured unlocked badges (e.g. Consistency Streak, Early Bird, Top Contributor)
  const featuredBadges = badges.filter((b) => b.unlocked).slice(0, 3);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Aspirant Identity Card */}
      <div className="bg-white/80 backdrop-blur-xl border border-white/75 shadow-[0_8px_30px_rgba(31,38,135,0.07)] rounded-2xl lg:bg-white lg:backdrop-blur-none lg:border-slate-200/90 lg:rounded-xl lg:shadow-xs p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            {/* Avatar */}
            <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl ${userProfile.avatarColor} text-white font-bold text-2xl flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0`}>
              {userProfile.name.charAt(0)}
            </div>

            {/* Profile Info */}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  {userProfile.name}
                </h1>
                <span className="text-xs font-mono text-slate-500">
                  @{userProfile.handle}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200/60">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                  Global Contributor
                </span>
              </div>

              {/* Unboxed Metadata (Zero-Pill Compliance) */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1.5">
                <span className="font-medium text-slate-700">{userProfile.examFocus}</span>
                <span aria-hidden="true">·</span>
                <span>Target: {userProfile.targetYear}</span>
                <span aria-hidden="true">·</span>
                <span>Goal: {userProfile.rankGoal}</span>
                <span aria-hidden="true">·</span>
                <span>{userProfile.institution}</span>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 mt-2.5 max-w-2xl leading-relaxed">
                {userProfile.bio}
              </p>

              {/* Featured Badges Ribbon */}
              <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mr-1 flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-indigo-600" />
                  Honors:
                </span>
                {featuredBadges.map((badge) => (
                  <button
                    key={badge.id}
                    onClick={() => setActiveTab('badges')}
                    title={`${badge.title} (${badge.tier} Tier): ${badge.description}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-50 hover:bg-indigo-50/70 border border-slate-200/80 text-slate-800 transition-colors"
                  >
                    {badge.id === 'badge-consistency-streak' ? (
                      <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    ) : badge.id === 'badge-early-bird' ? (
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                    ) : (
                      <Award className="w-3.5 h-3.5 text-indigo-600" />
                    )}
                    <span>{badge.title}</span>
                    <span className="text-[10px] font-mono text-slate-400">· {badge.tier}</span>
                  </button>
                ))}

                <button
                  onClick={() => setActiveTab('badges')}
                  className="text-xs text-indigo-600 hover:text-indigo-700 font-medium ml-1 flex items-center hover:underline"
                >
                  All {badges.length} Badges →
                </button>
              </div>
            </div>
          </div>

          {/* Action: Edit Profile */}
          <button
            onClick={() => setIsEditing(!isEditing)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0 self-start"
          >
            <Edit3 className="w-3.5 h-3.5 text-slate-500" />
            <span>{isEditing ? 'Cancel Edit' : 'Edit Profile'}</span>
          </button>
        </div>

        {/* Inline Profile Editor */}
        {isEditing && (
          <form onSubmit={handleSaveProfile} className="mt-5 pt-5 border-t border-slate-100 space-y-4">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Edit Profile Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Display Name</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Handle</label>
                <input
                  type="text"
                  value={editForm.handle}
                  onChange={(e) => setEditForm({ ...editForm, handle: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Field of Study / Academic Focus</label>
                <input
                  type="text"
                  value={editForm.examFocus}
                  onChange={(e) => setEditForm({ ...editForm, examFocus: e.target.value })}
                  placeholder="e.g. Computer Science, Medicine, World History"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Institution / University</label>
                <input
                  type="text"
                  value={editForm.institution}
                  onChange={(e) => setEditForm({ ...editForm, institution: e.target.value })}
                  placeholder="e.g. Stanford University / Self-Taught"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Academic Goal</label>
                <input
                  type="text"
                  value={editForm.rankGoal}
                  onChange={(e) => setEditForm({ ...editForm, rankGoal: e.target.value })}
                  placeholder="e.g. Master Knowledge, Top 1% Global"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">About Me / Bio</label>
                <textarea
                  value={editForm.bio}
                  onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Profile</span>
              </button>
            </div>
          </form>
        )}

        {/* Primary Performance Strip */}
        <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-center">
            <span className="block text-[11px] text-slate-500 font-medium">Questions Solved</span>
            <span className="text-xl font-bold font-mono text-slate-900 tabular-nums">
              {userStats.attemptedCount}
            </span>
            <span className="block text-[10px] text-slate-400">Total Drills</span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-center">
            <span className="block text-[11px] text-slate-500 font-medium">Accuracy</span>
            <span className="text-xl font-bold font-mono text-emerald-600 tabular-nums">
              {accuracy}%
            </span>
            <span className="block text-[10px] text-slate-400">
              {userStats.correctCount} / {userStats.attemptedCount} correct
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-center">
            <span className="block text-[11px] text-slate-500 font-medium">Study Streak</span>
            <span className="text-xl font-bold font-mono text-amber-600 tabular-nums flex items-center justify-center gap-1">
              <Flame className="w-4 h-4 fill-amber-500" />
              {userStats.streakDays}d
            </span>
            <span className="block text-[10px] text-slate-400">Consecutive</span>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-center">
            <span className="block text-[11px] text-slate-500 font-medium">MCQs Contributed</span>
            <span className="text-xl font-bold font-mono text-indigo-600 tabular-nums">
              {userCreatedMCQs.length}
            </span>
            <span className="block text-[10px] text-slate-400">Authored by you</span>
          </div>

          {/* Saved Questions Direct Stat Card */}
          <button
            type="button"
            onClick={() => setActiveTab('bookmarks')}
            className={`p-3 rounded-lg border text-center transition-all group text-left sm:text-center ${
              activeTab === 'bookmarks'
                ? 'bg-indigo-50/90 border-indigo-300 ring-1 ring-indigo-400'
                : 'bg-slate-50 hover:bg-indigo-50/50 hover:border-indigo-200 border-slate-100'
            }`}
          >
            <span className="block text-[11px] text-slate-500 group-hover:text-indigo-700 font-medium">Saved Questions</span>
            <span className="text-xl font-bold font-mono text-indigo-600 tabular-nums flex items-center justify-center gap-1">
              <Bookmark className="w-4 h-4 fill-indigo-600 text-indigo-600" />
              {bookmarkedMCQs.length}
            </span>
            <span className="block text-[10px] text-indigo-600/80 font-medium">Personal Vault →</span>
          </button>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-center">
            <span className="block text-[11px] text-slate-500 font-medium">Peer Impact</span>
            <span className="text-xl font-bold font-mono text-slate-900 tabular-nums">
              {totalCommunityAttemptsOnCreated + totalLikesReceived}
            </span>
            <span className="block text-[10px] text-slate-400">Drills & Likes</span>
          </div>
        </div>
      </div>

      {/* GitHub-style Contribution Heatmap */}
      <ActivityHeatmap />

      {/* Domain Mastery Breakdown */}
      <div className="bg-white/80 backdrop-blur-xl border border-white/75 shadow-[0_8px_30px_rgba(31,38,135,0.07)] rounded-2xl lg:bg-white lg:backdrop-blur-none lg:border-slate-200/90 lg:rounded-xl lg:shadow-xs p-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Exam Stream Diagnostic Breakdown</h3>
            <p className="text-xs text-slate-500">Recall performance and coverage across syllabi domains</p>
          </div>
          <span className="text-xs text-indigo-600 font-medium">
            5 Tracks Monitored
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {streamStats.map((st) => (
            <div key={st.id} className="p-3 rounded-lg bg-slate-50/70 border border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
                  <span className="text-xs font-semibold text-slate-800">{st.label}</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="font-bold text-slate-900">{st.accuracy}%</span>
                  <span className="text-slate-400">({st.correct}/{st.attempted})</span>
                </div>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-slate-200/80 rounded-full h-1.5 overflow-hidden">
                <div 
                  className={`h-1.5 rounded-full transition-all duration-500 ${
                    st.accuracy >= 70 ? 'bg-emerald-500' : st.accuracy >= 50 ? 'bg-indigo-500' : 'bg-amber-500'
                  }`}
                  style={{ width: `${Math.max(5, st.accuracy)}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-500">
                <span>Attempted: {st.attempted} of {st.totalAvailable} questions</span>
                <button
                  onClick={() => {
                    setCurrentStream(st.id);
                    setCurrentView('feed');
                  }}
                  className="text-indigo-600 hover:text-indigo-700 font-medium hover:underline"
                >
                  Practice Track →
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Historical Contributions & Question Library Tabs */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Tab Navigation */}
        <div className="flex items-center border-b border-slate-200/80 px-2 sm:px-4 bg-slate-50/50 overflow-x-auto scrollbar-none touch-pan-x">
          <button
            onClick={() => setActiveTab('heatmap')}
            className={`py-3 px-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'heatmap'
                ? 'border-indigo-600 text-indigo-600 font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Study Velocity Details</span>
          </button>

          <button
            onClick={() => setActiveTab('created')}
            className={`py-3 px-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'created'
                ? 'border-indigo-600 text-indigo-600 font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Questions Contributed ({userCreatedMCQs.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('solved')}
            className={`py-3 px-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'solved'
                ? 'border-indigo-600 text-indigo-600 font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Attempted History ({attemptedMCQs.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('bookmarks')}
            className={`py-3 px-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'bookmarks'
                ? 'border-indigo-600 text-indigo-600 font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Saved Questions ({bookmarkedMCQs.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('badges')}
            className={`py-3 px-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'badges'
                ? 'border-indigo-600 text-indigo-600 font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Honors & Badges ({badges.filter((b) => b.unlocked).length}/{badges.length})</span>
          </button>

          {/* Secret Creator Supreme Leader Tab */}
          <button
            onClick={() => setActiveTab('supreme-leader')}
            className={`py-3 px-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'supreme-leader'
                ? 'border-amber-500 text-amber-800 bg-amber-50/70 font-bold'
                : 'border-transparent text-amber-800 hover:text-amber-950 hover:bg-amber-50/40'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
            <span>Supreme Leader Console</span>
            {isSupremeLeaderUnlocked ? (
              <span className="text-[10px] font-mono px-1.5 py-0.2 bg-amber-200 text-amber-900 rounded font-bold">
                OPEN
              </span>
            ) : (
              <Lock className="w-3 h-3 text-amber-600" />
            )}
          </button>
        </div>

        {/* Tab Contents */}
        <div className="p-4 sm:p-6">
          {/* TAB 1: Study Velocity Details */}
          {activeTab === 'heatmap' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Consistency & Spaced Repetition Discipline
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Continuous question testing builds resilient retrieval paths, outperforming massed cramming.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-2 text-indigo-600 mb-1">
                    <Brain className="w-4 h-4" />
                    <span className="text-xs font-bold">Spaced Recall Ratio</span>
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900 mt-1">4.2x</div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Higher retention compared to passive notes review.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-2 text-amber-600 mb-1">
                    <Flame className="w-4 h-4 fill-amber-500" />
                    <span className="text-xs font-bold">Daily Target Pace</span>
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
                    {userStats.attemptedCount} / 10
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Questions attempted in today's active session.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-2 text-emerald-600 mb-1">
                    <Target className="w-4 h-4" />
                    <span className="text-xs font-bold">Accuracy Goal</span>
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
                    {accuracy}%
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Target baseline is 75% for rank-decider readiness.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Questions Contributed */}
          {activeTab === 'created' && (
            <div className="space-y-4">
              {userCreatedMCQs.length === 0 ? (
                <div className="text-center py-8">
                  <PenTool className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <h4 className="text-sm font-semibold text-slate-700">No MCQs Authored Yet</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                    Contribute high-yield questions, trap analysis, and mnemonics to foster competitive peer learning.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {userCreatedMCQs.map((post) => (
                    <MCQCard key={post.id} post={post} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Attempted Practice History */}
          {activeTab === 'solved' && (
            <div className="space-y-3">
              {attemptedMCQs.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <h4 className="text-sm font-semibold text-slate-700">No Solved Questions Yet</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                    Head to the feed and attempt MCQs to track your diagnostic accuracy and build your practice record.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {attemptedMCQs.map((post) => {
                    const chosenOptId = userVotes[post.id];
                    const isCorrect = chosenOptId === post.correctOptionId;
                    const chosenOption = post.options.find((o) => o.id === chosenOptId);
                    const correctOption = post.options.find((o) => o.id === post.correctOptionId);

                    return (
                      <div
                        key={post.id}
                        className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/40 hover:bg-slate-50 transition-colors space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-700">{post.examTarget}</span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-slate-500">{post.subTopic}</span>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 font-semibold text-[11px] px-2 py-0.5 rounded-md ${
                              isCorrect
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {isCorrect ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Correct</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                <span>Incorrect</span>
                              </>
                            )}
                          </span>
                        </div>

                        <p className="text-xs sm:text-sm font-medium text-slate-900 leading-snug line-clamp-2">
                          {post.questionText}
                        </p>

                        <div className="text-xs flex flex-wrap items-center gap-3 pt-1 text-slate-600">
                          <div>
                            <span className="text-slate-400">Your choice: </span>
                            <span className={`font-semibold ${isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                              Option {chosenOption?.label}: {chosenOption?.text}
                            </span>
                          </div>
                          {!isCorrect && (
                            <div>
                              <span className="text-slate-400">Key: </span>
                              <span className="font-semibold text-emerald-700">
                                Option {correctOption?.label}: {correctOption?.text}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Saved Questions List */}
          {activeTab === 'bookmarks' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Bookmark className="w-3.5 h-3.5 text-indigo-600 fill-indigo-600" />
                    <span>Personal Saved Questions Bank</span>
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    High-yield MCQs saved by you for focused revision and deliberate retrieval practice.
                  </p>
                </div>
                <span className="text-xs font-mono font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200/60 px-2.5 py-1 rounded-lg">
                  {bookmarkedMCQs.length} Saved
                </span>
              </div>

              {/* Category Filter Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
                <button
                  type="button"
                  onClick={() => setProfileCollectionFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    profileCollectionFilter === 'all'
                      ? 'bg-emerald-900 text-white font-semibold shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                  }`}
                >
                  All Saved ({bookmarkedMCQs.length})
                </button>
                {collections.map((col) => {
                  const Icon = getCategoryIcon(col.iconName);
                  const isSel = profileCollectionFilter === col.id;
                  const count = bookmarkedMCQs.filter((m) => col.mcqIds.includes(m.id)).length;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setProfileCollectionFilter(col.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                        isSel
                          ? 'bg-emerald-900 text-white font-semibold shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{col.name}</span>
                      <span className="text-[10px] font-mono opacity-80">({count})</span>
                    </button>
                  );
                })}
              </div>

              {bookmarkedMCQs.length === 0 ? (
                <div className="text-center py-10 bg-slate-50/50 rounded-xl border border-dashed border-slate-200 p-6">
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3 shadow-2xs">
                    <Bookmark className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-semibold text-slate-800">No Saved Questions Yet</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
                    Tap the bookmark icon on any question card in the main feed to save it directly to your personal questions list.
                  </p>
                  <button
                    onClick={() => setCurrentView('feed')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
                  >
                    <span>Browse Questions Feed</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {bookmarkedMCQs
                    .filter((m) => {
                      if (profileCollectionFilter === 'all') return true;
                      const col = collections.find((c) => c.id === profileCollectionFilter);
                      return col ? col.mcqIds.includes(m.id) : true;
                    })
                    .map((post) => (
                      <MCQCard key={post.id} post={post} />
                    ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: Honors & Badges (Virtual Badge System) */}
          {activeTab === 'badges' && (
            <BadgeShowcase badges={badges} />
          )}

          {/* TAB 6: Supreme Leader Managing Dashboard (Passcode Protected) */}
          {activeTab === 'supreme-leader' && (
            <div className="space-y-4">
              {!isSupremeLeaderUnlocked ? (
                <div className="max-w-md mx-auto my-8 p-6 sm:p-8 bg-slate-900 text-white rounded-2xl border border-amber-500/40 shadow-2xl text-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 mx-auto flex items-center justify-center border border-amber-500/30">
                    <KeyRound className="w-7 h-7" />
                  </div>
                  <div>
                    <div className="text-[11px] font-mono tracking-widest text-amber-400 uppercase font-bold">
                      Creator Authentication Gate
                    </div>
                    <h4 className="text-lg font-extrabold text-white mt-1">
                      Supreme Leader Console
                    </h4>
                    <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                      Enter your secret creator passcode to unlock moderation controls, platform broadcasts, and test management.
                    </p>
                  </div>

                  <form onSubmit={handleUnlockSubmit} className="space-y-3 pt-2">
                    <div>
                      <input
                        type="password"
                        required
                        autoFocus
                        placeholder="Enter Supreme Code (e.g. 1337)..."
                        value={supremePasscode}
                        onChange={(e) => {
                          setSupremePasscode(e.target.value);
                          setPasscodeError('');
                        }}
                        className="w-full text-center tracking-widest text-sm font-mono px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                      {passcodeError && (
                        <p className="text-xs text-red-400 mt-1.5 font-medium">{passcodeError}</p>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold rounded-xl text-xs shadow-md transition-all cursor-pointer"
                    >
                      Authenticate as Supreme Leader
                    </button>
                  </form>

                  <div className="text-[11px] text-slate-500 pt-3 border-t border-slate-800 flex items-center justify-center gap-1.5">
                    <span>Creator master code:</span>
                    <code className="text-amber-400 font-mono font-bold bg-slate-800 px-1.5 py-0.5 rounded">1337</code>
                  </div>
                </div>
              ) : (
                <SupremeLeaderDashboard />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
