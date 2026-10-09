import { 
  BadgeItem, 
  BadgeTier, 
  MCQPost, 
  Comment, 
  DailyActivityData 
} from '../types';

interface BadgeEvaluationParams {
  attemptedCount: number;
  correctCount: number;
  streakDays: number;
  bookmarksCount: number;
  userCreatedMCQs: MCQPost[];
  commentsCount: number;
  activityHistory: Record<string, DailyActivityData>;
  userVotes: Record<string, string>;
  allMCQs: MCQPost[];
}

export function evaluateAspirantBadges(params: BadgeEvaluationParams): BadgeItem[] {
  const {
    attemptedCount,
    correctCount,
    streakDays,
    bookmarksCount,
    userCreatedMCQs,
    commentsCount,
    activityHistory,
    userVotes,
    allMCQs,
  } = params;

  const accuracy = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;

  // Calculate total lifetime contributions from activityHistory
  const totalContributions = Object.values(activityHistory).reduce(
    (acc, day) => acc + (day.solvedCount || 0) + (day.createdCount || 0),
    0
  );

  // Check streams attempted
  const attemptedStreams = new Set<string>();
  Object.keys(userVotes || {}).forEach((mcqId) => {
    const post = (allMCQs || []).find((m) => m?.id === mcqId);
    if (post && post.stream) attemptedStreams.add(post.stream);
  });

  // Check rank-decider questions correctly solved
  const rankDeciderCorrectCount = Object.entries(userVotes || {}).reduce((count, [mcqId, optId]) => {
    const post = (allMCQs || []).find((m) => m?.id === mcqId);
    if (post && post.difficulty === 'Rank-Decider' && post.correctOptionId === optId) {
      return count + 1;
    }
    return count;
  }, 0);

  // Total community engagement on user's created questions
  const totalPeerAttemptsOnCreated = (userCreatedMCQs || []).reduce(
    (sum, m) => sum + (m?.stats?.totalAttempts || 0),
    0
  );

  const totalLikesOnCreated = (userCreatedMCQs || []).reduce(
    (sum, m) => sum + (m?.stats?.likes || 0),
    0
  );

  // Active days count
  const activeDays = Object.values(activityHistory).filter(
    (d) => (d.solvedCount || 0) + (d.createdCount || 0) > 0
  ).length;

  const badges: BadgeItem[] = [
    // 1. Consistency Streak (Featured)
    {
      id: 'badge-consistency-streak',
      title: 'Consistency Streak',
      category: 'consistency',
      tier: 'Gold',
      description: 'Demonstrate disciplined daily deliberate recall by sustaining a consecutive 4+ day streak.',
      criteria: 'Reach a study streak of at least 4 consecutive days.',
      progress: {
        current: Math.min(streakDays, 4),
        target: 4,
        unit: 'days',
      },
      unlocked: streakDays >= 4,
      unlockedDate: streakDays >= 4 ? 'Sep 26, 2026' : undefined,
      iconName: 'Flame',
    },

    // 2. Early Bird (Featured)
    {
      id: 'badge-early-bird',
      title: 'Early Bird',
      category: 'consistency',
      tier: 'Silver',
      description: 'Prime your cognitive focus by tackling high-yield competitive MCQs during dawn revision hours.',
      criteria: 'Log active study sessions across 5 or more distinct days.',
      progress: {
        current: Math.min(activeDays, 5),
        target: 5,
        unit: 'sessions',
      },
      unlocked: activeDays >= 5,
      unlockedDate: activeDays >= 5 ? 'Sep 24, 2026' : undefined,
      iconName: 'Sun',
    },

    // 3. Top Contributor (Featured)
    {
      id: 'badge-top-contributor',
      title: 'Top Contributor',
      category: 'contribution',
      tier: 'Diamond',
      description: 'Elevate the aspirant community by authoring questions that generate active test attempts & peer praise.',
      criteria: 'Author at least 1 verified MCQ that reaches 10+ peer drills or likes.',
      progress: {
        current: Math.min(totalPeerAttemptsOnCreated + totalLikesOnCreated, 10),
        target: 10,
        unit: 'peer drills & likes',
      },
      unlocked: userCreatedMCQs.length >= 1 && (totalPeerAttemptsOnCreated + totalLikesOnCreated >= 10 || userCreatedMCQs.length >= 2),
      unlockedDate: userCreatedMCQs.length >= 1 ? 'Sep 25, 2026' : undefined,
      iconName: 'Award',
    },

    // 4. Diagnostic Sharpshooter
    {
      id: 'badge-diagnostic-sharpshooter',
      title: 'Diagnostic Sharpshooter',
      category: 'mastery',
      tier: 'Gold',
      description: 'Attain high conceptual accuracy by eliminating tricky distractors and confirming first-principles.',
      criteria: 'Achieve 70%+ accuracy with at least 5 attempted questions.',
      progress: {
        current: attemptedCount >= 5 ? accuracy : Math.min(attemptedCount, 5),
        target: attemptedCount >= 5 ? 70 : 5,
        unit: attemptedCount >= 5 ? '%' : 'questions',
      },
      unlocked: attemptedCount >= 5 && accuracy >= 70,
      unlockedDate: attemptedCount >= 5 && accuracy >= 70 ? 'Sep 26, 2026' : undefined,
      iconName: 'Target',
    },

    // 5. Rank-Decider Slayer
    {
      id: 'badge-rank-decider-slayer',
      title: 'Rank-Decider Slayer',
      category: 'mastery',
      tier: 'Diamond',
      description: 'Conquer the most rigorous conceptual rank-decider questions designed to test top percentile cutoff limits.',
      criteria: 'Successfully crack at least 2 Rank-Decider difficulty questions.',
      progress: {
        current: Math.min(rankDeciderCorrectCount, 2),
        target: 2,
        unit: 'solved',
      },
      unlocked: rankDeciderCorrectCount >= 2,
      unlockedDate: rankDeciderCorrectCount >= 2 ? 'Sep 25, 2026' : undefined,
      iconName: 'Zap',
    },

    // 6. Multi-Track Polymath
    {
      id: 'badge-multi-track-polymath',
      title: 'Multi-Track Polymath',
      category: 'mastery',
      tier: 'Silver',
      description: 'Demonstrate versatile intellectual bandwidth by solving MCQs across multiple competitive exam tracks.',
      criteria: 'Attempt questions in at least 3 distinct exam tracks.',
      progress: {
        current: Math.min(attemptedStreams.size, 3),
        target: 3,
        unit: 'tracks',
      },
      unlocked: attemptedStreams.size >= 3,
      unlockedDate: attemptedStreams.size >= 3 ? 'Sep 26, 2026' : undefined,
      iconName: 'Compass',
    },

    // 7. Community Author
    {
      id: 'badge-community-author',
      title: 'Syllabus Architect',
      category: 'contribution',
      tier: 'Silver',
      description: 'Compose authentic exam-pattern questions with spoiler-guarded rationales and trap analysis.',
      criteria: 'Publish at least 1 custom MCQ to the communal question stream.',
      progress: {
        current: Math.min(userCreatedMCQs.length, 1),
        target: 1,
        unit: 'MCQ created',
      },
      unlocked: userCreatedMCQs.length >= 1,
      unlockedDate: userCreatedMCQs.length >= 1 ? 'Sep 26, 2026' : undefined,
      iconName: 'PenTool',
    },

    // 8. Discussion Mentor
    {
      id: 'badge-discussion-mentor',
      title: 'Discussion Mentor',
      category: 'contribution',
      tier: 'Bronze',
      description: 'Enrich communal discussion threads by defending options, explaining mnemonics, or identifying trap distractors.',
      criteria: 'Post at least 2 comments or tips in problem discussion threads.',
      progress: {
        current: Math.min(commentsCount, 2),
        target: 2,
        unit: 'comments',
      },
      unlocked: commentsCount >= 2,
      unlockedDate: commentsCount >= 2 ? 'Sep 25, 2026' : undefined,
      iconName: 'MessageSquare',
    },

    // 9. Question Bank Curator
    {
      id: 'badge-question-bank-curator',
      title: 'Question Bank Curator',
      category: 'curation',
      tier: 'Bronze',
      description: 'Assemble a curated high-yield revision vault by bookmarking challenging questions for spaced repetition.',
      criteria: 'Bookmark 3 or more high-yield questions.',
      progress: {
        current: Math.min(bookmarksCount, 3),
        target: 3,
        unit: 'bookmarks',
      },
      unlocked: bookmarksCount >= 3,
      unlockedDate: bookmarksCount >= 3 ? 'Sep 24, 2026' : undefined,
      iconName: 'Bookmark',
    },

    // 10. Century Recall Club
    {
      id: 'badge-century-club',
      title: 'Century Recall Club',
      category: 'consistency',
      tier: 'Diamond',
      description: 'Attain master deliberate practice volume by logging over 100 total contributions across solved and created questions.',
      criteria: 'Accumulate 100+ total contributions in your study log.',
      progress: {
        current: Math.min(totalContributions, 100),
        target: 100,
        unit: 'contributions',
      },
      unlocked: totalContributions >= 100,
      unlockedDate: totalContributions >= 100 ? 'Sep 26, 2026' : undefined,
      iconName: 'ShieldCheck',
    },

    // 11. Night Owl Scholar
    {
      id: 'badge-night-owl',
      title: 'Night Owl Scholar',
      category: 'consistency',
      tier: 'Bronze',
      description: 'Persevere through intense late-night study drills when competitive focus is at its peak.',
      criteria: 'Log at least 15 active study days in your contribution history.',
      progress: {
        current: Math.min(activeDays, 15),
        target: 15,
        unit: 'days',
      },
      unlocked: activeDays >= 15,
      unlockedDate: activeDays >= 15 ? 'Sep 20, 2026' : undefined,
      iconName: 'Moon',
    },

    // 12. First Recall Milestone
    {
      id: 'badge-first-recall',
      title: 'First Recall',
      category: 'mastery',
      tier: 'Bronze',
      description: 'Take your first step into deliberate competitive preparation by answering your initial feed MCQ.',
      criteria: 'Attempt at least 1 question on the timeline.',
      progress: {
        current: Math.min(attemptedCount, 1),
        target: 1,
        unit: 'attempt',
      },
      unlocked: attemptedCount >= 1,
      unlockedDate: attemptedCount >= 1 ? 'Sep 23, 2026' : undefined,
      iconName: 'CheckCircle2',
    },
  ];

  return badges;
}

export function getTierColorClasses(tier: BadgeTier, unlocked: boolean) {
  if (!unlocked) {
    return {
      border: 'border-slate-200/60',
      bg: 'bg-slate-50/70',
      iconBox: 'bg-slate-100 text-slate-400 border-slate-200/80',
      badgeTag: 'bg-slate-100 text-slate-500 border-slate-200',
      glow: '',
    };
  }

  switch (tier) {
    case 'Diamond':
      return {
        border: 'border-indigo-200/90 shadow-sm shadow-indigo-100/50',
        bg: 'bg-gradient-to-br from-indigo-50/70 via-white to-purple-50/30',
        iconBox: 'bg-gradient-to-br from-indigo-600 to-purple-600 text-white shadow-xs',
        badgeTag: 'bg-indigo-50 text-indigo-700 border-indigo-200 font-bold',
        glow: 'ring-1 ring-indigo-300/40',
      };
    case 'Gold':
      return {
        border: 'border-amber-200/90 shadow-sm shadow-amber-100/40',
        bg: 'bg-gradient-to-br from-amber-50/60 via-white to-yellow-50/20',
        iconBox: 'bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-xs',
        badgeTag: 'bg-amber-50 text-amber-800 border-amber-200 font-bold',
        glow: 'ring-1 ring-amber-300/40',
      };
    case 'Silver':
      return {
        border: 'border-slate-300/90 shadow-xs',
        bg: 'bg-gradient-to-br from-slate-50 via-white to-slate-100/30',
        iconBox: 'bg-gradient-to-br from-slate-600 to-slate-700 text-white shadow-xs',
        badgeTag: 'bg-slate-100 text-slate-700 border-slate-300 font-semibold',
        glow: '',
      };
    case 'Bronze':
    default:
      return {
        border: 'border-orange-200/80 shadow-xs',
        bg: 'bg-gradient-to-br from-orange-50/40 via-white to-amber-50/20',
        iconBox: 'bg-gradient-to-br from-orange-500 to-amber-600 text-white shadow-xs',
        badgeTag: 'bg-orange-50 text-orange-800 border-orange-200 font-semibold',
        glow: '',
      };
  }
}
