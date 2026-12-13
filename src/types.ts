export type ExamStream = 'tech' | 'govt' | 'medical' | 'engineering' | 'business';

export type DifficultyLevel = 'Foundation' | 'Intermediate' | 'Rank-Decider';

export interface MCQOption {
  id: string;
  label: string; // 'A', 'B', 'C', 'D'
  text: string;
  votesCount: number;
}

export interface MCQExplanation {
  overview: string;
  keyTakeaway: string;
  trapAnalysis?: string;
  sourceRef?: string;
}

export interface MCQAuthor {
  id: string;
  name: string;
  handle: string;
  avatarColor: string;
  examFocus: string;
  verifiedMentor?: boolean;
}

export interface MCQPost {
  id: string;
  authorId?: string;
  author: MCQAuthor;
  stream: ExamStream;
  examTarget: string; // e.g., "UPSC CSE 2026", "GATE CS 2026", "NEET PG", "CAT Quant"
  subTopic: string;
  difficulty: DifficultyLevel;
  questionText: string;
  codeSnippet?: string;
  options: MCQOption[];
  correctOptionId: string;
  explanation: MCQExplanation;
  stats: {
    totalAttempts: number;
    correctAttempts: number;
    likes: number;
    reposts: number;
    commentsCount: number;
  };
  createdAt: string;
  createdAtTimestamp?: number;
  userCreated?: boolean;
}

export interface Comment {
  id: string;
  mcqId: string;
  author: {
    name: string;
    handle: string;
    avatarColor: string;
    examFocus: string;
  };
  text: string;
  likes: number;
  createdAt: string;
  isHelpfulTip?: boolean;
}

export interface UserStats {
  attemptedCount: number;
  correctCount: number;
  streakDays: number;
  lastActiveDate: string;
}

export interface UserProfileData {
  id: string;
  name: string;
  handle: string;
  bio: string;
  avatarColor: string;
  examFocus: string;
  targetYear: string;
  institution: string;
  rankGoal: string;
  joinedDate: string;
}

export interface DailyActivityData {
  solvedCount: number;
  createdCount: number;
}

export type BadgeTier = 'Bronze' | 'Silver' | 'Gold' | 'Diamond';
export type BadgeCategory = 'all' | 'consistency' | 'mastery' | 'contribution' | 'curation';

export interface BadgeItem {
  id: string;
  title: string;
  category: 'consistency' | 'mastery' | 'contribution' | 'curation';
  tier: BadgeTier;
  description: string;
  criteria: string;
  progress: {
    current: number;
    target: number;
    unit: string;
  };
  unlocked: boolean;
  unlockedDate?: string;
  iconName: string;
}

export interface CollectionCategory {
  id: string;
  name: string;
  description?: string;
  color: string; // Tailwind color token or hex (e.g. 'emerald', 'indigo', 'amber', 'rose', 'purple')
  iconName: string; // 'bookmark' | 'alert-triangle' | 'sparkles' | 'flame' | 'brain' | 'target' | 'folder'
  mcqIds: string[];
  createdAt: string;
  isSystem?: boolean;
}

export type ViewTab = 'home' | 'calendar' | 'doc-store' | 'project-hub' | 'click-app' | 'event-management' | 'feed' | 'flashcards' | 'mindmap' | 'bookmarks' | 'my-created' | 'leaderboard' | 'topics' | 'profile' | 'academy-insights' | 'academy-tests' | 'academy-students' | 'academy-batches' | 'collection';

export type AppThemeLayout = 'desk' | 'telegram';

export type SmoothBackgroundTheme = 'whatsapp' | 'telegram';

export type GlassAtmosphere = 'mist' | 'sage' | 'sand' | 'obsidian';

export type GlassClarity = 'clear' | 'balanced' | 'high-contrast';

export type AppMode = 'aspirant' | 'academy';

export type AcademyBannerThemeId = 
  | 'royal-navy' 
  | 'emerald-prestige' 
  | 'crimson-apex' 
  | 'midnight-tech' 
  | 'amber-scholar';

export type AcademyCrestId = 'shield' | 'column' | 'book' | 'laurel' | 'award';

export interface AcademyProfile {
  id: string;
  name: string;
  tagline: string;
  code: string;
  logoColor: string;
  established: string;
  verifiedInstitute: boolean;
  enrolledStudentsCount: number;
  totalTestsPublished: number;
  avgCohortAccuracy: number;
  bannerTheme?: AcademyBannerThemeId;
  crestIcon?: AcademyCrestId;
  faculties: {
    name: string;
    specialization: string;
    avatarColor: string;
  }[];
  contactEmail: string;
  targetTracks: ExamStream[];
}

export interface MockTestSeries {
  id: string;
  title: string;
  examTarget: string;
  stream: ExamStream;
  durationMinutes: number;
  totalMarks: number;
  negativeMarkingRatio: number; // e.g. 0.33 or 0.25
  questionCount: number;
  enrolledAspirants: number;
  completedAttempts: number;
  avgScore: number;
  highestScore: number;
  status: 'published' | 'scheduled' | 'draft';
  scheduledDate?: string;
  questionIds: string[];
  createdAt: string;
}

export interface StudentPerformance {
  id: string;
  name: string;
  handle: string;
  avatarColor: string;
  batchName: string;
  enrolledExam: string;
  testsAttempted: number;
  avgScore: number;
  avgAccuracy: number;
  rank: number;
  streakDays: number;
  weakTopics: string[];
  lastActive: string;
  rollNumber?: string;
  status?: 'active' | 'merit-scholar' | 'needs-attention' | 'under-evaluation';
}

export interface BatchInfo {
  id: string;
  name: string;
  code: string;
  inviteCode?: string;
  targetExam: string;
  stream: ExamStream;
  studentCount: number;
  maxCapacity?: number;
  startDate: string;
  facultyLead: string;
  nextScheduledTest: string;
  status?: 'active' | 'admissions-open' | 'archived';
}

export interface AcademyCalendarEvent {
  id: string;
  title: string;
  type: 'mock-test' | 'dpp' | 'milestone' | 'faculty-session';
  date: string; // YYYY-MM-DD
  time: string;
  durationMinutes?: number;
  batchTarget: string;
  targetExam: string;
  status: 'upcoming' | 'ongoing' | 'completed';
  description?: string;
  location?: string;
}

export interface FacultyMember {
  id: string;
  name: string;
  title: string;
  qualification: string;
  avatarColor: string;
  subjects: string[];
  activeBatches: string[];
  email: string;
  phone?: string;
  rating: number;
  status: 'active' | 'on-leave';
  testsReviewedCount: number;
}

export interface AcademyBroadcastNotice {
  id: string;
  title: string;
  content: string;
  priority: 'urgent' | 'high' | 'normal' | 'info';
  category: 'circular' | 'syllabus' | 'result' | 'general';
  targetAudience: 'all' | 'specific-batch' | 'faculty';
  batchName?: string;
  date: string;
  authorName: string;
  isPinned: boolean;
}

export type SolvedStatusFilter = 'all' | 'unsolved' | 'correct' | 'incorrect';

export interface CreatorHistory {
  examTargets: string[];
  subtopics: string[];
}

export type MainCategory = 'aspirant' | 'mcq-central' | 'academy';

export interface StoredPDFDocument {
  id: string;
  title: string;
  fileName: string;
  examTarget: string;
  subject: string;
  uploadDate: string;
  fileSizeBytes: number;
  sizeFormatted: string;
  dataUrl?: string; // base64 data url for viewing / downloading
  pageCount?: number;
  notes?: string;
  tags: string[];
}

export interface SyllabusTopic {
  id: string;
  title: string;
  completed: boolean;
  highYield?: boolean;
}

export interface SyllabusSubject {
  id: string;
  title: string;
  examTarget: string;
  stream: ExamStream;
  topics: SyllabusTopic[];
}

export interface StudySessionLog {
  id: string;
  date: string;
  minutes: number;
  subject: string;
  notes?: string;
}

export interface AnnouncementNotice {
  id: string;
  title: string;
  content: string;
  date: string;
  active: boolean;
  priority: 'normal' | 'urgent';
}

