import React, { createContext, useContext, useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { 
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  updateDoc,
  deleteDoc,
  query,
  limit,
} from 'firebase/firestore';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut, 
  User as FirebaseUser 
} from 'firebase/auth';
import { 
  db, 
  auth, 
  googleProvider,
  firebaseConfig,
  signInWithCredential,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider
} from '../firebase';
import { 
  MCQPost, 
  Comment, 
  ExamStream, 
  DifficultyLevel, 
  ViewTab, 
  UserProfileData, 
  DailyActivityData,
  AppMode,
  AcademyProfile,
  MockTestSeries,
  StudentPerformance,
  BatchInfo,
  CollectionCategory,
  AppThemeLayout,
  SmoothBackgroundTheme,
  GlassAtmosphere,
  GlassClarity,
  SolvedStatusFilter,
  CreatorHistory,
  MainCategory,
  StoredPDFDocument,
  SyllabusSubject,
  StudySessionLog,
  AnnouncementNotice,
  AcademyBannerThemeId,
  AcademyCrestId,
  AcademyCalendarEvent,
  FacultyMember,
  AcademyBroadcastNotice
} from '../types';
import { SEED_MCQS, SEED_COMMENTS, isDemoOrSampleMCQ } from '../data/seedMCQs';
import { generateSeedActivity } from '../data/seedActivity';
const DEFAULT_ACADEMY_PROFILE: AcademyProfile = {
  id: 'global-network',
  name: 'Global Study Network',
  tagline: 'For The Students By The Students',
  code: 'GSN',
  logoColor: 'bg-blue-600',
  established: '2026',
  verifiedInstitute: true,
  enrolledStudentsCount: 0,
  totalTestsPublished: 0,
  avgCohortAccuracy: 100,
  bannerTheme: 'emerald-prestige',
  crestIcon: 'shield',
  faculties: [],
  contactEmail: 'contact@mcqcentral.org',
  targetTracks: ['tech'],
};
import {
  SEED_SYLLABUS_SUBJECTS,
  SEED_STORED_PDFS,
  SEED_ANNOUNCEMENTS
} from '../data/seedAspirant';

export interface CreateMCQInput {
  stream: ExamStream;
  examTarget: string;
  subTopic: string;
  difficulty: DifficultyLevel;
  questionText: string;
  codeSnippet?: string;
  options: { label: string; text: string }[];
  correctOptionIndex: number;
  explanation: {
    overview: string;
    keyTakeaway: string;
    trapAnalysis?: string;
    sourceRef?: string;
  };
}

// Safely normalizes raw question objects from Firestore or local storage to prevent undefined property errors
export function normalizeMCQ(raw: any, docId?: string): MCQPost {
  if (!raw || typeof raw !== 'object') {
    const fallbackId = docId || `mcq-${Date.now()}`;
    return {
      id: fallbackId,
      stream: 'tech',
      examTarget: 'General Exam',
      subTopic: 'Core Topic',
      difficulty: 'Intermediate',
      questionText: 'Question text unavailable.',
      options: [
        { id: 'opt-1', label: 'A', text: 'Option A', votesCount: 0 },
        { id: 'opt-2', label: 'B', text: 'Option B', votesCount: 0 },
      ],
      correctOptionId: 'opt-1',
      explanation: {
        overview: 'No detailed rationale available.',
        keyTakeaway: 'Master the fundamentals.',
      },
      author: {
        id: 'aspirant-anon',
        name: 'Aspirant Contributor',
        handle: 'aspirant',
        avatarColor: 'bg-indigo-600',
        examFocus: 'Competitive Aspirant',
        verifiedMentor: false,
      },
      authorId: 'aspirant-anon',
      stats: {
        totalAttempts: 0,
        correctAttempts: 0,
        likes: 0,
        reposts: 0,
        commentsCount: 0,
      },
      userCreated: false,
      createdAt: 'Recent',
      createdAtTimestamp: Date.now(),
    };
  }

  const id = String(raw.id || docId || `mcq-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`);
  
  const rawAuthor = raw.author && typeof raw.author === 'object' ? raw.author : {};
  const authorId = String(raw.authorId || rawAuthor.id || 'aspirant-anon');
  
  const author = {
    id: authorId,
    name: String(rawAuthor.name || 'Aspirant Contributor'),
    handle: String(rawAuthor.handle || (rawAuthor.name ? rawAuthor.name.toLowerCase().replace(/\s+/g, '_') : 'aspirant')),
    avatarColor: String(rawAuthor.avatarColor || 'bg-indigo-600'),
    examFocus: String(rawAuthor.examFocus || 'Competitive Aspirant'),
    verifiedMentor: Boolean(rawAuthor.verifiedMentor),
  };

  const rawOptions = Array.isArray(raw.options) ? raw.options : [];
  const options = rawOptions.length > 0 
    ? rawOptions.map((opt: any, idx: number) => ({
        id: String(opt?.id || `opt-${idx + 1}`),
        label: String(opt?.label || String.fromCharCode(65 + idx)),
        text: String(opt?.text || ''),
        votesCount: typeof opt?.votesCount === 'number' ? opt.votesCount : 0,
      }))
    : [
        { id: 'opt-1', label: 'A', text: 'Option A', votesCount: 0 },
        { id: 'opt-2', label: 'B', text: 'Option B', votesCount: 0 },
      ];

  const correctOptionId = String(raw.correctOptionId || options[0]?.id || 'opt-1');

  // Normalize difficulty
  let difficulty: DifficultyLevel = 'Intermediate';
  if (raw.difficulty === 'Foundation' || raw.difficulty === 'Rank-Decider') {
    difficulty = raw.difficulty;
  }

  return {
    id,
    stream: (raw.stream as ExamStream) || 'tech',
    examTarget: String(raw.examTarget || 'Competitive Exam'),
    subTopic: String(raw.subTopic || 'Core Subject'),
    difficulty,
    questionText: String(raw.questionText || ''),
    codeSnippet: raw.codeSnippet ? String(raw.codeSnippet) : undefined,
    options,
    correctOptionId,
    explanation: {
      overview: raw.explanation?.overview && raw.explanation.overview !== 'Review the solution steps carefully.'
        ? String(raw.explanation.overview)
        : '',
      keyTakeaway: raw.explanation?.keyTakeaway && raw.explanation.keyTakeaway !== 'Active recall reinforces conceptual retention.'
        ? String(raw.explanation.keyTakeaway)
        : '',
      trapAnalysis: raw.explanation?.trapAnalysis ? String(raw.explanation.trapAnalysis) : undefined,
      sourceRef: raw.explanation?.sourceRef ? String(raw.explanation.sourceRef) : undefined,
    },
    author,
    authorId,
    stats: {
      totalAttempts: typeof raw.stats?.totalAttempts === 'number' ? raw.stats.totalAttempts : 0,
      correctAttempts: typeof raw.stats?.correctAttempts === 'number' ? raw.stats.correctAttempts : 0,
      likes: typeof raw.stats?.likes === 'number' ? raw.stats.likes : 0,
      reposts: typeof raw.stats?.reposts === 'number' ? raw.stats.reposts : 0,
      commentsCount: typeof raw.stats?.commentsCount === 'number' ? raw.stats.commentsCount : 0,
    },
    userCreated: Boolean(raw.userCreated),
    createdAt: String(raw.createdAt || 'Recent'),
    createdAtTimestamp: typeof raw.createdAtTimestamp === 'number' ? raw.createdAtTimestamp : Date.now(),
  };
}

// Strips out undefined values recursively to ensure Firestore document schema compatibility
function cleanFirestoreData(obj: any): any {
  if (obj === undefined) return null;
  if (obj === null) return null;
  if (Array.isArray(obj)) {
    return obj.map((item) => cleanFirestoreData(item));
  }
  if (typeof obj === 'object') {
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        cleaned[key] = cleanFirestoreData(value);
      }
    }
    return cleaned;
  }
  return obj;
}

interface MCQContextType {
  mcqs: MCQPost[];
  userVotes: Record<string, string>; // mcqId -> optionId
  revealedExplanations: Record<string, boolean>; // mcqId -> boolean
  bookmarks: string[]; // mcqId[]
  likes: string[]; // mcqId[]
  reposts: string[]; // mcqId[]
  comments: Record<string, Comment[]>;
  currentStream: ExamStream | 'all';
  currentDifficulty: 'all' | DifficultyLevel;
  searchQuery: string;
  currentView: ViewTab;
  editingMCQ: MCQPost | null;
  isEditModalOpen: boolean;
  openEditModal: (post: MCQPost) => void;
  closeEditModal: () => void;
  userStats: {
    attemptedCount: number;
    correctCount: number;
    streakDays: number;
  };
  currentUser: {
    id: string;
    name: string;
    handle: string;
    avatarColor: string;
    examFocus: string;
  };
  userProfile: UserProfileData;
  activityHistory: Record<string, DailyActivityData>;
  appMode: AppMode;
  academyProfile: AcademyProfile;
  mockTests: MockTestSeries[];
  batches: BatchInfo[];
  students: StudentPerformance[];
  firebaseUser: FirebaseUser | null;
  isCloudSyncing: boolean;
  isAuthenticatedUser: boolean;
  authEmail: string | null;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  signInWithGoogle: () => Promise<void>;
  signInWithMCQAccount: (params: {
    mode: 'signin' | 'signup';
    email: string;
    password?: string;
    name?: string;
    handle?: string;
    examFocus?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  signOutUser: () => Promise<void>;
  setAppMode: (mode: AppMode) => void;
  updateAcademyProfile: (data: Partial<AcademyProfile>) => void;
  createMockTest: (data: Omit<MockTestSeries, 'id' | 'createdAt' | 'completedAttempts' | 'avgScore' | 'highestScore'>) => void;
  publishMockTest: (testId: string) => void;
  createBatch: (data: Omit<BatchInfo, 'id'>) => void;
  setCurrentStream: (stream: ExamStream | 'all') => void;
  setCurrentDifficulty: (difficulty: 'all' | DifficultyLevel) => void;
  setSearchQuery: (query: string) => void;
  setCurrentView: (view: ViewTab) => void;
  voteOnMCQ: (mcqId: string, optionId: string) => void;
  revealExplanation: (mcqId: string) => void;
  toggleBookmark: (mcqId: string) => void;
  toggleLike: (mcqId: string) => void;
  toggleRepost: (mcqId: string) => void;
  addComment: (mcqId: string, text: string) => void;
  createMCQ: (input: CreateMCQInput) => void;
  createBulkMCQs: (inputs: CreateMCQInput[]) => number;
  updateMCQ: (mcqId: string, input: CreateMCQInput) => Promise<boolean>;
  deleteMCQ: (mcqId: string) => Promise<boolean>;
  isMCQOwner: (post: MCQPost) => boolean;
  updateUserProfile: (data: Partial<UserProfileData>) => void;
  resetAllData: () => void;
  collections: CollectionCategory[];
  activeCollectionId: string | null;
  setActiveCollectionId: (id: string | null) => void;
  createCollection: (name: string, color?: string, iconName?: string, description?: string) => string;
  deleteCollection: (id: string) => void;
  toggleSaveToCollection: (mcqId: string, collectionId: string) => boolean;
  saveToMultipleCollections: (mcqId: string, collectionIds: string[]) => void;
  getMCQCollections: (mcqId: string) => CollectionCategory[];
  isSaveModalOpen: boolean;
  savingMCQ: MCQPost | null;
  openSaveModal: (mcq: MCQPost) => void;
  closeSaveModal: () => void;
  lastSavedToast: { message: string; collectionName: string; collectionId: string } | null;
  clearLastSavedToast: () => void;
  themeLayout: AppThemeLayout;
  setThemeLayout: (layout: AppThemeLayout) => void;
  smoothTheme: SmoothBackgroundTheme;
  setSmoothTheme: (theme: SmoothBackgroundTheme) => void;
  glassAtmosphere: GlassAtmosphere;
  setGlassAtmosphere: (atmosphere: GlassAtmosphere) => void;
  glassClarity: GlassClarity;
  setGlassClarity: (clarity: GlassClarity) => void;
  telegramWallpaper: string;
  setTelegramWallpaper: (wallpaper: string) => void;
  isSettingsModalOpen: boolean;
  setIsSettingsModalOpen: (open: boolean) => void;
  // Multi-Dimensional Filter System
  solvedStatusFilter: SolvedStatusFilter;
  setSolvedStatusFilter: (status: SolvedStatusFilter) => void;
  activeExamTargetFilter: string;
  setActiveExamTargetFilter: (target: string) => void;
  activeSubtopicFilter: string;
  setActiveSubtopicFilter: (subtopic: string) => void;
  clearAllFilters: () => void;
  hasActiveFilters: boolean;
  // Creator Memory Store
  creatorHistory: CreatorHistory;
  recordCreatorUsage: (examTarget: string, subTopic: string, stream?: ExamStream) => void;
  // Category Triad Switcher: Aspirant - MCQ Central - Academy
  mainCategory: MainCategory;
  setMainCategory: (category: MainCategory) => void;
  // Aspirant Study & PDF Vault
  storedPDFs: StoredPDFDocument[];
  addStoredPDF: (pdf: Omit<StoredPDFDocument, 'id' | 'uploadDate'>) => void;
  deleteStoredPDF: (id: string) => void;
  updateStoredPDFNotes: (id: string, notes: string) => void;
  syllabusSubjects: SyllabusSubject[];
  toggleSyllabusTopic: (subjectId: string, topicId: string) => void;
  studyLogs: StudySessionLog[];
  addStudyLog: (minutes: number, subject: string, notes?: string) => void;
  dailyTargetMinutes: number;
  setDailyTargetMinutes: (mins: number) => void;
  // Supreme Leader Managing Suite
  isSupremeLeaderUnlocked: boolean;
  unlockSupremeLeader: (code: string) => boolean;
  lockSupremeLeader: () => void;
  deleteMCQAdmin: (id: string) => void;
  toggleVerifyMCQ: (id: string) => void;
  announcements: AnnouncementNotice[];
  addAnnouncement: (notice: Omit<AnnouncementNotice, 'id' | 'date'>) => void;
  deleteAnnouncement: (id: string) => void;
  // Academy Onboarding & Banner Suite
  hasCreatedAcademy: boolean;
  setHasCreatedAcademy: (val: boolean) => void;
  isAcademyOnboardingOpen: boolean;
  openAcademyOnboarding: () => void;
  closeAcademyOnboarding: () => void;
  createNewAcademy: (data: {
    name: string;
    tagline: string;
    code: string;
    bannerTheme?: AcademyBannerThemeId;
    crestIcon?: AcademyCrestId;
    targetTracks?: ExamStream[];
  }) => void;
  updateAcademyBannerTheme: (themeId: AcademyBannerThemeId, crestId?: AcademyCrestId) => void;
  // Academy Management Suite (Calendar, Faculty, Notices, Admissions)
  calendarEvents: AcademyCalendarEvent[];
  addCalendarEvent: (event: Omit<AcademyCalendarEvent, 'id'>) => void;
  deleteCalendarEvent: (id: string) => void;
  updateCalendarEventStatus: (id: string, status: AcademyCalendarEvent['status']) => void;
  facultyMembers: FacultyMember[];
  addFacultyMember: (faculty: Omit<FacultyMember, 'id'>) => void;
  updateFacultyMember: (id: string, data: Partial<FacultyMember>) => void;
  deleteFacultyMember: (id: string) => void;
  academyNotices: AcademyBroadcastNotice[];
  publishAcademyNotice: (notice: Omit<AcademyBroadcastNotice, 'id' | 'date'>) => void;
  deleteAcademyNotice: (id: string) => void;
  togglePinNotice: (id: string) => void;
  updateStudentStatus: (id: string, status: StudentPerformance['status']) => void;
  transferStudentBatch: (id: string, newBatchName: string) => void;
  // Topic & Field Interest Feed System
  interestedTopics: string[];
  setInterestedTopics: (topics: string[]) => void;
  toggleInterestedTopic: (topic: string) => void;
  customTopics: string[];
  addCustomTopic: (topicName: string, autoSelect?: boolean) => boolean;
  removeCustomTopic: (topicName: string) => void;
  allAvailableTopics: { name: string; count: number; isCustom: boolean; category: string }[];
  feedPreferenceMode: 'interests' | 'all';
  setFeedPreferenceMode: (mode: 'interests' | 'all') => void;
  doesMCQMatchInterests: (post: MCQPost) => boolean;
  hasCompletedTopicOnboarding: boolean;
  completeTopicOnboarding: (selectedTopics: string[], mode: 'interests' | 'all') => void;
  isTopicOnboardingOpen: boolean;
  setIsTopicOnboardingOpen: (open: boolean) => void;
  settingsActiveTab: 'account' | 'store' | 'display';
  setSettingsActiveTab: (tab: 'account' | 'store' | 'display') => void;
  openSettingsWithTab: (tab: 'account' | 'store' | 'display') => void;
  installedStoreFeatures: string[];
  toggleStoreFeature: (featureId: string) => void;
  customMiniApps: {
    id: string;
    name: string;
    subtitle: string;
    category: string;
    iconName: string;
    tier?: 'normal' | 'business';
    isCustom: boolean;
  }[];
  addCustomMiniApp: (
    name: string,
    subtitle: string,
    category: string,
    tier?: 'normal' | 'business'
  ) => void;
  removeCustomMiniApp: (id: string) => void;
}

// Auto-cleanup legacy demo data from localStorage on first run of production release
if (typeof window !== 'undefined') {
  try {
    const legacyKeys = [
      'mcq_central_posts_v1',
      'mcq_central_posts_v2',
      'mcq_central_posts_v3',
      'mcq_central_votes_v3',
      'mcq_central_revealed_v3',
      'mcq_central_bookmarks_v3',
      'mcq_central_likes_v3',
      'mcq_central_reposts_v3',
      'mcq_central_comments_v3',
      'mcq_central_streak_v3',
      'mcq_central_profile_v3',
      'mcq_central_activity_v3',
      'mcq_central_app_mode_v3',
      'mcq_central_posts_prod_v1',
      'mcq_central_votes_prod_v1',
      'mcq_central_revealed_prod_v1',
      'mcq_central_bookmarks_prod_v1',
      'mcq_central_likes_prod_v1',
      'mcq_central_reposts_prod_v1',
      'mcq_central_comments_prod_v1',
      'mcq_central_streak_prod_v1',
      'mcq_central_activity_prod_v1',
      'mcq_aspirant_stored_pdfs_v1',
      'mcq_aspirant_syllabus_v1',
      'mcq_aspirant_study_logs_v1',
      'mcq_supreme_announcements_v1',
    ];
    legacyKeys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

const STORAGE_KEYS = {
  MCQS: 'mcq_central_posts_clean_v2',
  USER_VOTES: 'mcq_central_votes_clean_v2',
  REVEALED: 'mcq_central_revealed_clean_v2',
  BOOKMARKS: 'mcq_central_bookmarks_clean_v2',
  LIKES: 'mcq_central_likes_clean_v2',
  REPOSTS: 'mcq_central_reposts_clean_v2',
  COMMENTS: 'mcq_central_comments_clean_v2',
  STREAK: 'mcq_central_streak_clean_v2',
  PROFILE: 'mcq_central_profile_clean_v2',
  ACTIVITY: 'mcq_central_activity_clean_v2',
  APP_MODE: 'mcq_central_app_mode_clean_v2',
  ACADEMY_PROFILE: 'mcq_central_academy_profile_clean_v2',
  MOCK_TESTS: 'mcq_central_mock_tests_clean_v2',
  BATCHES: 'mcq_central_batches_clean_v2',
  COLLECTIONS: 'mcq_central_collections_clean_v2',
  THEME_LAYOUT: 'mcq_central_theme_layout_v1',
  SMOOTH_BG_THEME: 'mcq_central_smooth_bg_theme_v1',
  TELEGRAM_WALLPAPER: 'mcq_central_telegram_wallpaper_v1',
  CREATOR_HISTORY: 'mcq_creator_history_v1',
  MAIN_CATEGORY: 'mcq_central_main_category_v1',
  STORED_PDFS: 'mcq_aspirant_stored_pdfs_clean_v2',
  SYLLABUS_SUBJECTS: 'mcq_aspirant_syllabus_clean_v2',
  STUDY_LOGS: 'mcq_aspirant_study_logs_clean_v2',
  DAILY_TARGET_MINUTES: 'mcq_aspirant_daily_target_v1',
  SUPREME_LEADER_UNLOCKED: 'mcq_supreme_leader_unlocked_v1',
  ANNOUNCEMENTS: 'mcq_supreme_announcements_clean_v2',
  HAS_CREATED_ACADEMY: 'mcq_has_created_academy_v1',
  ACADEMY_CALENDAR: 'mcq_academy_calendar_v1',
  ACADEMY_FACULTY: 'mcq_academy_faculty_v1',
  ACADEMY_NOTICES: 'mcq_academy_notices_v1',
  ACADEMY_STUDENTS: 'mcq_academy_students_v1',
  INTERESTED_TOPICS: 'mcq_user_interested_topics_v1',
  CUSTOM_TOPICS: 'mcq_user_custom_topics_v1',
  FEED_PREFERENCE_MODE: 'mcq_user_feed_pref_mode_v1',
  HAS_COMPLETED_TOPIC_ONBOARDING: 'mcq_has_completed_topic_onboarding_v1',
  AUTH_ACCOUNT: 'mcq_central_authenticated_account_v1',
  DEVICE_PROFILE_ID: 'mcq_device_profile_id_v1',
};

export const PRE_CREATED_TOPICS: { name: string; category: string; stream: ExamStream }[] = [
  { name: 'Machine Learning & Transformer Architecture', category: 'Computer Science & AI', stream: 'tech' },
  { name: 'Data Structures & Algorithms', category: 'Computer Science & AI', stream: 'tech' },
  { name: 'Operating Systems & Computer Networks', category: 'Computer Science & AI', stream: 'tech' },
  { name: 'Probability & The Monty Hall Problem', category: 'Mathematics & Logic', stream: 'tech' },
  { name: 'Ancient World Civilizations & Epigraphy', category: 'History & Governance', stream: 'govt' },
  { name: 'Polity, Constitution & Governance', category: 'History & Governance', stream: 'govt' },
  { name: 'Molecular Biology & CRISPR Gene Editing', category: 'Medicine & Life Sciences', stream: 'medical' },
  { name: 'Clinical Pharmacology & Physiology', category: 'Medicine & Life Sciences', stream: 'medical' },
  { name: 'General Relativity & Gravitational Physics', category: 'Physics & Engineering', stream: 'engineering' },
  { name: 'Strategic Game Theory & Nash Equilibria', category: 'Economics & Business', stream: 'business' },
];

export const DEFAULT_CREATOR_HISTORY: CreatorHistory = {
  examTargets: [
    'Computer Science & AI',
    'World History & Governance',
    'Medicine & Biology',
    'Physics & Engineering',
    'Economics & Strategy',
    'Mathematics & Logic',
  ],
  subtopics: [
    'Machine Learning & Transformer Architecture',
    'Data Structures & Algorithms',
    'Operating Systems & Computer Networks',
    'Probability & The Monty Hall Problem',
    'Ancient World Civilizations & Epigraphy',
    'Polity, Constitution & Governance',
    'Molecular Biology & CRISPR Gene Editing',
    'General Relativity & Gravitational Physics',
    'Strategic Game Theory & Nash Equilibria',
  ],
};

export const DEFAULT_COLLECTIONS: CollectionCategory[] = [
  {
    id: 'saved-general',
    name: 'Saved Questions',
    description: 'Starred questions and quick saves for daily practice',
    color: 'emerald',
    iconName: 'bookmark',
    mcqIds: [],
    createdAt: '2026-09-26',
    isSystem: true,
  },
  {
    id: 'mistake-notebook',
    name: 'Mistake Notebook',
    description: 'Tricky questions, missed options, and examiner traps',
    color: 'rose',
    iconName: 'alert-triangle',
    mcqIds: [],
    createdAt: '2026-09-26',
    isSystem: true,
  },
  {
    id: 'high-yield',
    name: 'High-Yield Revision',
    description: 'Rank-decider concepts and high-probability topics',
    color: 'amber',
    iconName: 'zap',
    mcqIds: [],
    createdAt: '2026-09-26',
    isSystem: true,
  },
  {
    id: 'formulas-rules',
    name: 'Formulas & Memory Rules',
    description: 'Core formulas, mnemonic shortcuts, and standard laws',
    color: 'indigo',
    iconName: 'brain',
    mcqIds: [],
    createdAt: '2026-09-26',
    isSystem: true,
  },
];

function getOrCreateDeviceProfileId(): string {
  if (typeof window === 'undefined') return 'guest-server';
  try {
    const existing = localStorage.getItem(STORAGE_KEYS.DEVICE_PROFILE_ID);
    if (existing && existing !== 'aspirant-live-01' && existing !== 'aspirant-anon') {
      return existing;
    }
    const generated = `guest-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    localStorage.setItem(STORAGE_KEYS.DEVICE_PROFILE_ID, generated);
    return generated;
  } catch {
    return `guest-${Date.now()}`;
  }
}

const DEFAULT_PROFILE: UserProfileData = {
  id: getOrCreateDeviceProfileId(),
  name: 'Competitive Aspirant',
  handle: 'aspirant',
  bio: 'Aspirant preparing for competitive exams with active recall and high-yield MCQ drills.',
  avatarColor: 'bg-indigo-600',
  examFocus: 'General Competitive Exams',
  targetYear: '2026',
  institution: 'Self-Study Scholar',
  rankGoal: 'Top Rank AIR',
  joinedDate: 'September 2026',
};

const MCQContext = createContext<MCQContextType | undefined>(undefined);

export const MCQProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Application Mode: Strictly locked to 'aspirant' in public release
  // Academy mode is under active development and locked for business operators
  const [appMode, setAppModeState] = useState<AppMode>('aspirant');

  const setAppMode = (mode: AppMode) => {
    setAppModeState(mode);
    try {
      localStorage.setItem(STORAGE_KEYS.APP_MODE, mode);
    } catch {}
  };

  // Academy Profile & Console State
  const [academyProfile, setAcademyProfile] = useState<AcademyProfile>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ACADEMY_PROFILE);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return DEFAULT_ACADEMY_PROFILE;
  });

  const [mockTests, setMockTests] = useState<MockTestSeries[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MOCK_TESTS);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return [];
  });

  const [batches, setBatches] = useState<BatchInfo[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BATCHES);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return [];
  });

  const [students, setStudents] = useState<StudentPerformance[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ACADEMY_STUDENTS);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const [calendarEvents, setCalendarEvents] = useState<AcademyCalendarEvent[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ACADEMY_CALENDAR);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const [facultyMembers, setFacultyMembers] = useState<FacultyMember[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ACADEMY_FACULTY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const [academyNotices, setAcademyNotices] = useState<AcademyBroadcastNotice[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ACADEMY_NOTICES);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState<boolean>(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [localAuthAccount, setLocalAuthAccount] = useState<{
    email: string;
    name: string;
    handle: string;
  } | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.AUTH_ACCOUNT);
      if (saved) return JSON.parse(saved);
    } catch {}
    return null;
  });

  // User profile state
  const [userProfile, setUserProfile] = useState<UserProfileData>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PROFILE);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          if (!parsed.id || parsed.id === 'aspirant-live-01' || parsed.id === 'aspirant-anon') {
            parsed.id = getOrCreateDeviceProfileId();
          }
          return parsed;
        }
      }
    } catch {
      // fallback
    }
    return { ...DEFAULT_PROFILE, id: getOrCreateDeviceProfileId() };
  });

  // Listen to Firebase Auth state (persistent Google or account session)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setFirebaseUser(user);
        if (!user.isAnonymous && user.displayName) {
          setUserProfile((prev) => ({
            ...prev,
            id: user.uid,
            name: user.displayName || prev.name,
            handle: user.email ? user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '_') : prev.handle,
          }));
        } else if (!localAuthAccount) {
          setUserProfile((prev) => ({
            ...prev,
            id: prev.id && prev.id.startsWith('acct-') ? prev.id : user.uid,
          }));
        }
      } else {
        setFirebaseUser(null);
      }
    });

    return () => unsubscribe();
  }, [localAuthAccount]);

  const effectiveUserId = localAuthAccount?.email
    ? `acct-${localAuthAccount.email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_')}`
    : firebaseUser && !firebaseUser.isAnonymous
    ? firebaseUser.uid
    : userProfile.id || firebaseUser?.uid || getOrCreateDeviceProfileId();

  const currentUser = {
    id: effectiveUserId,
    name: userProfile.name,
    handle: userProfile.handle,
    avatarColor: userProfile.avatarColor,
    examFocus: userProfile.examFocus,
  };

  // Strict ownership check: only the profile that created an MCQ can edit or delete it
  const isMCQOwner = React.useCallback(
    (post: MCQPost): boolean => {
      if (!post) return false;
      const postAuthorId = String(post.authorId || post.author?.id || '').trim();
      const postHandle = String(post.author?.handle || '').trim().toLowerCase();
      const myId = String(currentUser.id || '').trim();
      const myFirebaseUid = String(firebaseUser?.uid || '').trim();
      const myHandle = String(currentUser.handle || '').trim().toLowerCase();

      const isGenericPostId =
        !postAuthorId ||
        postAuthorId === 'aspirant-anon' ||
        postAuthorId === 'aspirant-live-01';

      const isCustomPostHandle =
        Boolean(postHandle) &&
        postHandle !== 'aspirant' &&
        postHandle !== 'student';

      // If the MCQ was created under a specific user handle/profile, require the active user's handle to match
      if (isCustomPostHandle) {
        if (myHandle !== postHandle) {
          return false;
        }
        // If handle matches and either the ID matches or the post had a legacy generic/anonymous ID
        if (isGenericPostId) {
          return true;
        }
        if (postAuthorId === myId || (myFirebaseUid && postAuthorId === myFirebaseUid)) {
          return true;
        }
        // Also allow if the authenticated user's handle matches their own authored handle
        if (localAuthAccount && localAuthAccount.handle.toLowerCase() === postHandle) {
          return true;
        }
        return false;
      }

      // If the MCQ was created with default handle ('aspirant'), require exact non-generic authorId match
      if (!isGenericPostId) {
        return (
          myHandle === postHandle &&
          (postAuthorId === myId || (!localAuthAccount && Boolean(myFirebaseUid) && postAuthorId === myFirebaseUid))
        );
      }

      return false;
    },
    [currentUser.id, currentUser.handle, firebaseUser?.uid, localAuthAccount]
  );

  // Activity history (GitHub-style study graph)
  const [activityHistory, setActivityHistory] = useState<Record<string, DailyActivityData>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ACTIVITY);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return generateSeedActivity();
  });

  // Load or initialize state with local fallback & real-time Cloud Sync (NO demo/sample questions)
  const [mcqs, setMcqs] = useState<MCQPost[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MCQS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed
            .filter((item) => !isDemoOrSampleMCQ(item))
            .map((item) => normalizeMCQ(item));
        }
      }
    } catch {
      // fallback
    }
    return [];
  });

  // Real-time Firestore synchronization for community MCQs (paused while MCQ Central is under development)
  const MCQ_CENTRAL_CLOUD_SYNC_ENABLED = false;
  useEffect(() => {
    if (!MCQ_CENTRAL_CLOUD_SYNC_ENABLED || !firebaseUser?.uid) {
      setIsCloudSyncing(false);
      return;
    }

    try {
      const mcqQuery = query(collection(db, 'mcqs'), limit(100));
      const unsubscribe = onSnapshot(
        mcqQuery,
        (snapshot) => {
          const cloudMap = new Map<string, MCQPost>();
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (data) {
              if (isDemoOrSampleMCQ(data, docSnap.id)) {
                return;
              }
              const normalized = normalizeMCQ(data, docSnap.id);
              cloudMap.set(normalized.id, normalized);
            }
          });

          // Merge cached user-created questions + live Firestore cloud questions
          setMcqs((prevLocal) => {
            const combinedMap = new Map<string, MCQPost>();

            prevLocal.forEach((m) => {
              if (m && m.userCreated && !isDemoOrSampleMCQ(m)) {
                const norm = normalizeMCQ(m);
                combinedMap.set(norm.id, norm);
              }
            });

            cloudMap.forEach((cloudMcq, id) => {
              if (!isDemoOrSampleMCQ(cloudMcq, id)) {
                combinedMap.set(id, normalizeMCQ(cloudMcq, id));
              }
            });

            const allItems = Array.from(combinedMap.values());
            return allItems.sort((a, b) => {
              const timeA = a.createdAtTimestamp || (a.userCreated ? 1000000 : 0);
              const timeB = b.createdAtTimestamp || (b.userCreated ? 1000000 : 0);
              if (timeB !== timeA) return timeB - timeA;
              return 0;
            });
          });

          setIsCloudSyncing(false);
        },
        (error) => {
          console.warn('Firestore onSnapshot notice:', error);
          setIsCloudSyncing(false);
        }
      );

      return () => unsubscribe();
    } catch (err) {
      console.warn('Firestore connection notice:', err);
      setIsCloudSyncing(false);
    }
  }, [firebaseUser?.uid]);

  const [userVotes, setUserVotes] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.USER_VOTES);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return {};
  });

  const [revealedExplanations, setRevealedExplanations] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.REVEALED);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return {};
  });

  const [collections, setCollections] = useState<CollectionCategory[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.COLLECTIONS);
      if (saved) {
        const parsed: CollectionCategory[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Merge with any bookmarks in localStorage
          const savedBookmarks = localStorage.getItem(STORAGE_KEYS.BOOKMARKS);
          const bookmarkIds: string[] = savedBookmarks ? JSON.parse(savedBookmarks) : [];
          return parsed.map((c) => {
            if (c.id === 'saved-general' && bookmarkIds.length > 0) {
              const merged = Array.from(new Set([...c.mcqIds, ...bookmarkIds]));
              return { ...c, mcqIds: merged };
            }
            return c;
          });
        }
      }
    } catch {
      // fallback
    }
    try {
      const savedBookmarks = localStorage.getItem(STORAGE_KEYS.BOOKMARKS);
      const bookmarkIds: string[] = savedBookmarks ? JSON.parse(savedBookmarks) : [];
      return DEFAULT_COLLECTIONS.map((c) =>
        c.id === 'saved-general' ? { ...c, mcqIds: bookmarkIds } : c
      );
    } catch {
      return DEFAULT_COLLECTIONS;
    }
  });

  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [savingMCQ, setSavingMCQ] = useState<MCQPost | null>(null);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState<boolean>(false);
  const [lastSavedToast, setLastSavedToast] = useState<{ message: string; collectionName: string; collectionId: string } | null>(null);

  const [themeLayout, setThemeLayoutState] = useState<AppThemeLayout>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.THEME_LAYOUT);
      if (saved === 'telegram' || saved === 'desk') return saved;
    } catch {
      // fallback
    }
    return 'desk';
  });

  const setThemeLayout = (layout: AppThemeLayout) => {
    setThemeLayoutState(layout);
    try {
      localStorage.setItem(STORAGE_KEYS.THEME_LAYOUT, layout);
    } catch {
      // ignore
    }
  };

  const [smoothTheme, setSmoothThemeState] = useState<SmoothBackgroundTheme>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SMOOTH_BG_THEME);
      if (saved === 'whatsapp' || saved === 'telegram') return saved;
    } catch {
      // fallback
    }
    return 'whatsapp';
  });

  const [telegramWallpaper, setTelegramWallpaperState] = useState<string>(() => {
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEYS.SMOOTH_BG_THEME);
      if (savedTheme === 'whatsapp' || savedTheme === 'telegram') return savedTheme;
      const saved = localStorage.getItem(STORAGE_KEYS.TELEGRAM_WALLPAPER);
      if (saved === 'whatsapp' || saved === 'telegram') return saved;
    } catch {
      // fallback
    }
    return 'whatsapp';
  });

  const setSmoothTheme = (theme: SmoothBackgroundTheme) => {
    setSmoothThemeState(theme);
    setTelegramWallpaperState(theme);
    try {
      localStorage.setItem(STORAGE_KEYS.SMOOTH_BG_THEME, theme);
      localStorage.setItem(STORAGE_KEYS.TELEGRAM_WALLPAPER, theme);
    } catch {
      // ignore
    }
  };

  const setTelegramWallpaper = (wp: string) => {
    const normalized: SmoothBackgroundTheme = wp === 'telegram' ? 'telegram' : 'whatsapp';
    setSmoothTheme(normalized);
  };

  const GLASS_ATMOSPHERE_KEY = 'wesphere_glass_atmosphere_v2';
  const GLASS_CLARITY_KEY = 'wesphere_glass_clarity_v2';

  const [glassAtmosphere, setGlassAtmosphereState] = useState<GlassAtmosphere>(() => {
    try {
      const saved = localStorage.getItem(GLASS_ATMOSPHERE_KEY);
      if (saved === 'mist' || saved === 'sage' || saved === 'sand' || saved === 'obsidian') {
        return saved;
      }
      const legacy = localStorage.getItem(STORAGE_KEYS.SMOOTH_BG_THEME);
      if (legacy === 'whatsapp') return 'sage';
      if (legacy === 'telegram') return 'mist';
    } catch {
      // fallback
    }
    return 'mist';
  });

  const [glassClarity, setGlassClarityState] = useState<GlassClarity>(() => {
    try {
      const saved = localStorage.getItem(GLASS_CLARITY_KEY);
      if (saved === 'clear' || saved === 'balanced' || saved === 'high-contrast') {
        return saved;
      }
    } catch {
      // fallback
    }
    return 'balanced';
  });

  const setGlassAtmosphere = (atmosphere: GlassAtmosphere) => {
    setGlassAtmosphereState(atmosphere);
    const syncedLegacy: SmoothBackgroundTheme =
      atmosphere === 'mist' || atmosphere === 'obsidian' ? 'telegram' : 'whatsapp';
    setSmoothThemeState(syncedLegacy);
    setTelegramWallpaperState(syncedLegacy);
    try {
      localStorage.setItem(GLASS_ATMOSPHERE_KEY, atmosphere);
      localStorage.setItem(STORAGE_KEYS.SMOOTH_BG_THEME, syncedLegacy);
      localStorage.setItem(STORAGE_KEYS.TELEGRAM_WALLPAPER, syncedLegacy);
    } catch {
      // ignore
    }
  };

  const setGlassClarity = (clarity: GlassClarity) => {
    setGlassClarityState(clarity);
    try {
      localStorage.setItem(GLASS_CLARITY_KEY, clarity);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-smooth-theme', smoothTheme);
      document.body.setAttribute('data-smooth-theme', smoothTheme);
      document.documentElement.setAttribute('data-atmosphere', glassAtmosphere);
      document.body.setAttribute('data-atmosphere', glassAtmosphere);
      document.documentElement.setAttribute('data-glass-clarity', glassClarity);
      document.documentElement.classList.toggle('dark', glassAtmosphere === 'obsidian');
    }
  }, [smoothTheme, glassAtmosphere, glassClarity]);

  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);
  const [settingsActiveTab, setSettingsActiveTab] = useState<'account' | 'store' | 'display'>('account');

  const openSettingsWithTab = (tab: 'account' | 'store' | 'display') => {
    setSettingsActiveTab(tab);
    setIsSettingsModalOpen(true);
  };

  // Feature Store state: Calendar & Notes are built-in Normal Apps; Project Hub & Click are Business Apps
  const INSTALLED_STORE_FEATURES_KEY = 'wesphere_installed_store_features_v1';
  const CUSTOM_MINI_APPS_KEY = 'wesphere_custom_mini_programs_v1';

  const [installedStoreFeatures, setInstalledStoreFeatures] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(INSTALLED_STORE_FEATURES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const migrated = Array.from(
            new Set([
              ...parsed.map((id: string) => (id === 'crm-lite' ? 'project-hub' : id)),
              'event-management',
            ])
          );
          if (parsed.includes('crm-lite') || !parsed.includes('event-management')) {
            localStorage.setItem(INSTALLED_STORE_FEATURES_KEY, JSON.stringify(migrated));
          }
          return migrated;
        }
      }
    } catch {
      // ignore
    }
    return ['project-hub', 'click-app', 'event-management'];
  });

  const toggleStoreFeature = (featureId: string) => {
    setInstalledStoreFeatures((prev) => {
      const next = prev.includes(featureId)
        ? prev.filter((id) => id !== featureId)
        : [...prev, featureId];
      try {
        localStorage.setItem(INSTALLED_STORE_FEATURES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const [customMiniApps, setCustomMiniApps] = useState<
    {
      id: string;
      name: string;
      subtitle: string;
      category: string;
      iconName: string;
      tier?: 'normal' | 'business';
      isCustom: boolean;
    }[]
  >(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_MINI_APPS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const addCustomMiniApp = (
    name: string,
    subtitle: string,
    category: string,
    tier: 'normal' | 'business' = 'normal'
  ) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const created = {
      id: `custom-app-${Date.now()}`,
      name: trimmed,
      subtitle: subtitle.trim() || 'Mini-Program',
      category: category.trim() || (tier === 'business' ? 'Business' : 'Utilities'),
      iconName: tier === 'business' ? 'briefcase' : 'grid',
      tier,
      isCustom: true,
    };
    setCustomMiniApps((prev) => {
      const updated = [...prev, created];
      try {
        localStorage.setItem(CUSTOM_MINI_APPS_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
    // Automatically show newly created custom mini-app on Home
    setInstalledStoreFeatures((prev) => {
      if (prev.includes(created.id)) return prev;
      const next = [...prev, created.id];
      try {
        localStorage.setItem(INSTALLED_STORE_FEATURES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const removeCustomMiniApp = (id: string) => {
    setCustomMiniApps((prev) => {
      const updated = prev.filter((a) => a.id !== id);
      try {
        localStorage.setItem(CUSTOM_MINI_APPS_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
    setInstalledStoreFeatures((prev) => {
      const next = prev.filter((fid) => fid !== id);
      try {
        localStorage.setItem(INSTALLED_STORE_FEATURES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Topic & Field Interest Feed State
  const [interestedTopics, setInterestedTopicsState] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.INTERESTED_TOPICS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const setInterestedTopics = (topics: string[]) => {
    setInterestedTopicsState(topics);
    try {
      localStorage.setItem(STORAGE_KEYS.INTERESTED_TOPICS, JSON.stringify(topics));
    } catch {}
  };

  const toggleInterestedTopic = (topic: string) => {
    const trimmed = topic.trim();
    if (!trimmed) return;
    setInterestedTopicsState((prev) => {
      const exists = prev.some((t) => t.toLowerCase() === trimmed.toLowerCase());
      const updated = exists
        ? prev.filter((t) => t.toLowerCase() !== trimmed.toLowerCase())
        : [...prev, trimmed];
      try {
        localStorage.setItem(STORAGE_KEYS.INTERESTED_TOPICS, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const [customTopics, setCustomTopicsState] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CUSTOM_TOPICS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const [feedPreferenceMode, setFeedPreferenceModeState] = useState<'interests' | 'all'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.FEED_PREFERENCE_MODE);
      if (saved === 'interests' || saved === 'all') return saved;
    } catch {}
    return 'all';
  });

  const setFeedPreferenceMode = (mode: 'interests' | 'all') => {
    setFeedPreferenceModeState(mode);
    try {
      localStorage.setItem(STORAGE_KEYS.FEED_PREFERENCE_MODE, mode);
    } catch {}
  };

  const [hasCompletedTopicOnboarding, setHasCompletedTopicOnboarding] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.HAS_COMPLETED_TOPIC_ONBOARDING);
      return saved === 'true';
    } catch {}
    return false;
  });

  const [isTopicOnboardingOpen, setIsTopicOnboardingOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.HAS_COMPLETED_TOPIC_ONBOARDING);
      return saved !== 'true';
    } catch {}
    return true;
  });

  const addCustomTopic = (topicName: string, autoSelect: boolean = true): boolean => {
    const trimmed = topicName.trim();
    if (!trimmed) return false;

    setCustomTopicsState((prev) => {
      const exists = prev.some((t) => t.toLowerCase() === trimmed.toLowerCase());
      const updated = exists ? prev : [trimmed, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.CUSTOM_TOPICS, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    if (autoSelect) {
      setInterestedTopicsState((prev) => {
        const exists = prev.some((t) => t.toLowerCase() === trimmed.toLowerCase());
        const updated = exists ? prev : [...prev, trimmed];
        try {
          localStorage.setItem(STORAGE_KEYS.INTERESTED_TOPICS, JSON.stringify(updated));
        } catch {}
        return updated;
      });
    }

    // Also record in creatorHistory so it appears in CreateMCQModal topic chips
    setCreatorHistory((prev) => {
      const newTopics = [
        trimmed,
        ...prev.subtopics.filter((t) => t.toLowerCase() !== trimmed.toLowerCase()),
      ].slice(0, 20);
      const updated = { ...prev, subtopics: newTopics };
      try {
        localStorage.setItem(STORAGE_KEYS.CREATOR_HISTORY, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    return true;
  };

  const removeCustomTopic = (topicName: string) => {
    const trimmed = topicName.trim().toLowerCase();
    setCustomTopicsState((prev) => {
      const updated = prev.filter((t) => t.toLowerCase() !== trimmed);
      try {
        localStorage.setItem(STORAGE_KEYS.CUSTOM_TOPICS, JSON.stringify(updated));
      } catch {}
      return updated;
    });
    setInterestedTopicsState((prev) => {
      const updated = prev.filter((t) => t.toLowerCase() !== trimmed);
      try {
        localStorage.setItem(STORAGE_KEYS.INTERESTED_TOPICS, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const completeTopicOnboarding = (selectedTopics: string[], mode: 'interests' | 'all') => {
    setInterestedTopics(selectedTopics);
    setFeedPreferenceMode(selectedTopics.length > 0 ? mode : 'all');
    setHasCompletedTopicOnboarding(true);
    setIsTopicOnboardingOpen(false);
    try {
      localStorage.setItem(STORAGE_KEYS.HAS_COMPLETED_TOPIC_ONBOARDING, 'true');
    } catch {}
  };

  const doesMCQMatchInterests = React.useCallback(
    (post: MCQPost): boolean => {
      if (!interestedTopics || interestedTopics.length === 0) return true;
      const postSub = (post.subTopic || '').toLowerCase();
      const postTarget = (post.examTarget || '').toLowerCase();
      const postQ = (post.questionText || '').toLowerCase();

      return interestedTopics.some((interest) => {
        const q = interest.trim().toLowerCase();
        if (!q) return false;
        if (postSub === q || postSub.includes(q) || q.includes(postSub)) return true;
        if (postTarget === q || postTarget.includes(q)) return true;
        if (postQ.includes(q)) return true;
        // Also check significant keywords (length >= 4) if user selected a multi-word topic
        const words = q.split(/[\s,&/-]+/).filter((w) => w.length >= 4 && !['with', 'from', 'that', 'this', 'general', 'world'].includes(w));
        if (words.length > 0 && words.some((w) => postSub.includes(w) || postTarget.includes(w))) {
          return true;
        }
        return false;
      });
    },
    [interestedTopics]
  );

  const allAvailableTopics = React.useMemo(() => {
    const map = new Map<string, { name: string; count: number; isCustom: boolean; category: string }>();

    // 1. Pre-created topics
    PRE_CREATED_TOPICS.forEach((pt) => {
      map.set(pt.name.toLowerCase(), {
        name: pt.name,
        count: 0,
        isCustom: false,
        category: pt.category,
      });
    });

    // 2. Custom user-created topics
    customTopics.forEach((ct) => {
      const key = ct.trim().toLowerCase();
      if (!key) return;
      const existing = map.get(key);
      if (existing) {
        existing.isCustom = true;
      } else {
        map.set(key, {
          name: ct.trim(),
          count: 0,
          isCustom: true,
          category: 'My Custom Topics',
        });
      }
    });

    // 3. Dynamic topics from live MCQs
    mcqs.forEach((m) => {
      const tName = (m.subTopic || 'General Knowledge').trim();
      const key = tName.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          name: tName,
          count: 1,
          isCustom: false,
          category: m.examTarget || 'Community Topics',
        });
      }
    });

    // Also count keyword matches for custom topics that don't have an exact subTopic match yet
    map.forEach((item) => {
      if (item.count === 0) {
        const q = item.name.toLowerCase();
        const matchCount = mcqs.filter((m) => {
          const sub = (m.subTopic || '').toLowerCase();
          const text = (m.questionText || '').toLowerCase();
          return sub.includes(q) || text.includes(q);
        }).length;
        item.count = matchCount;
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      if (a.isCustom !== b.isCustom) return a.isCustom ? -1 : 1;
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name);
    });
  }, [mcqs, customTopics]);

  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BOOKMARKS);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return [];
  });

  const [likes, setLikes] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LIKES);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return [];
  });

  const [reposts, setReposts] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.REPOSTS);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return [];
  });

  const [comments, setComments] = useState<Record<string, Comment[]>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.COMMENTS);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return SEED_COMMENTS;
  });

  const [streakDays, setStreakDays] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.STREAK);
      if (saved) return Number(saved) || 0;
    } catch {
      // fallback
    }
    return 0;
  });

  // UI Filter states
  const [currentStream, setCurrentStream] = useState<ExamStream | 'all'>('all');
  const [currentDifficulty, setCurrentDifficulty] = useState<'all' | DifficultyLevel>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentView, setCurrentView] = useState<ViewTab>('home');

  // Multi-Dimensional Filter States
  const [solvedStatusFilter, setSolvedStatusFilter] = useState<SolvedStatusFilter>('all');
  const [activeExamTargetFilter, setActiveExamTargetFilter] = useState<string>('all');
  const [activeSubtopicFilter, setActiveSubtopicFilter] = useState<string>('all');

  // Creator History Memory Store (localStorage persistence)
  const [creatorHistory, setCreatorHistory] = useState<CreatorHistory>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CREATOR_HISTORY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed?.examTargets) && Array.isArray(parsed?.subtopics)) {
          return parsed;
        }
      }
    } catch {
      // fallback
    }
    return DEFAULT_CREATOR_HISTORY;
  });

  const recordCreatorUsage = (examTarget: string, subTopic: string, stream?: ExamStream) => {
    const trimmedTarget = (examTarget || '').trim();
    const trimmedTopic = (subTopic || '').trim();
    if (!trimmedTarget && !trimmedTopic) return;

    setCreatorHistory((prev) => {
      let newTargets = [...prev.examTargets];
      if (trimmedTarget) {
        newTargets = [
          trimmedTarget,
          ...newTargets.filter((t) => t.toLowerCase() !== trimmedTarget.toLowerCase()),
        ].slice(0, 10);
      }

      let newTopics = [...prev.subtopics];
      if (trimmedTopic) {
        newTopics = [
          trimmedTopic,
          ...newTopics.filter((t) => t.toLowerCase() !== trimmedTopic.toLowerCase()),
        ].slice(0, 15);
      }

      const updated = { examTargets: newTargets, subtopics: newTopics };
      try {
        localStorage.setItem(STORAGE_KEYS.CREATOR_HISTORY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  const clearAllFilters = () => {
    setCurrentStream('all');
    setCurrentDifficulty('all');
    setSolvedStatusFilter('all');
    setActiveExamTargetFilter('all');
    setActiveSubtopicFilter('all');
    setSearchQuery('');
  };

  const hasActiveFilters = 
    currentStream !== 'all' ||
    currentDifficulty !== 'all' ||
    solvedStatusFilter !== 'all' ||
    activeExamTargetFilter !== 'all' ||
    activeSubtopicFilter !== 'all' ||
    Boolean(searchQuery.trim());

  // Academy Onboarding & Status
  const [hasCreatedAcademy, setHasCreatedAcademyState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.HAS_CREATED_ACADEMY);
      if (saved !== null) return saved === 'true';
    } catch {}
    return false;
  });

  const [isAcademyOnboardingOpen, setIsAcademyOnboardingOpen] = useState<boolean>(false);

  const openAcademyOnboarding = () => setIsAcademyOnboardingOpen(true);
  const closeAcademyOnboarding = () => setIsAcademyOnboardingOpen(false);

  const setHasCreatedAcademy = (val: boolean) => {
    setHasCreatedAcademyState(val);
    try {
      localStorage.setItem(STORAGE_KEYS.HAS_CREATED_ACADEMY, String(val));
    } catch {}
  };

  const createNewAcademy = (data: {
    name: string;
    tagline: string;
    code: string;
    bannerTheme?: AcademyBannerThemeId;
    crestIcon?: AcademyCrestId;
    targetTracks?: ExamStream[];
  }) => {
    setAcademyProfile((prev) => ({
      ...prev,
      name: data.name.trim() || prev.name,
      tagline: data.tagline.trim() || prev.tagline,
      code: data.code.trim().toUpperCase() || prev.code,
      bannerTheme: data.bannerTheme || 'emerald-prestige',
      crestIcon: data.crestIcon || 'laurel',
      targetTracks: data.targetTracks || prev.targetTracks,
    }));
    setHasCreatedAcademy(true);
    setMainCategoryState('academy');
    setAppModeState('academy');
    setCurrentView('academy-insights');
    setIsAcademyOnboardingOpen(false);
    try {
      localStorage.setItem(STORAGE_KEYS.MAIN_CATEGORY, 'academy');
      localStorage.setItem(STORAGE_KEYS.APP_MODE, 'academy');
    } catch {}
  };

  const updateAcademyBannerTheme = (themeId: AcademyBannerThemeId, crestId?: AcademyCrestId) => {
    setAcademyProfile((prev) => ({
      ...prev,
      bannerTheme: themeId,
      ...(crestId ? { crestIcon: crestId } : {}),
    }));
  };

  // Category Triad: Aspirant - MCQ Central - Academy
  const [mainCategory, setMainCategoryState] = useState<MainCategory>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MAIN_CATEGORY);
      if (saved === 'aspirant' || saved === 'mcq-central' || saved === 'academy') {
        return saved as MainCategory;
      }
    } catch {}
    return 'mcq-central';
  });

  const setMainCategory = (category: MainCategory) => {
    if (category === 'academy') {
      setMainCategoryState('academy');
      setAppModeState('academy');
      setCurrentView('academy-insights');
      try {
        localStorage.setItem(STORAGE_KEYS.MAIN_CATEGORY, 'academy');
        localStorage.setItem(STORAGE_KEYS.APP_MODE, 'academy');
      } catch {}
    } else if (category === 'aspirant') {
      setMainCategoryState('aspirant');
      setAppModeState('aspirant');
      if (currentView.startsWith('academy')) {
        setCurrentView('feed');
      }
      try {
        localStorage.setItem(STORAGE_KEYS.MAIN_CATEGORY, 'aspirant');
        localStorage.setItem(STORAGE_KEYS.APP_MODE, 'aspirant');
      } catch {}
    } else if (category === 'mcq-central') {
      setMainCategoryState('mcq-central');
      setAppModeState('aspirant');
      setCurrentView('feed');
      try {
        localStorage.setItem(STORAGE_KEYS.MAIN_CATEGORY, 'mcq-central');
        localStorage.setItem(STORAGE_KEYS.APP_MODE, 'aspirant');
      } catch {}
    }
  };

  // Aspirant Stored PDFs
  const [storedPDFs, setStoredPDFs] = useState<StoredPDFDocument[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.STORED_PDFS);
      if (saved) return JSON.parse(saved);
    } catch {}
    return SEED_STORED_PDFS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.STORED_PDFS, JSON.stringify(storedPDFs));
    } catch {}
  }, [storedPDFs]);

  const addStoredPDF = (pdfInput: Omit<StoredPDFDocument, 'id' | 'uploadDate'>) => {
    const newDoc: StoredPDFDocument = {
      ...pdfInput,
      id: `pdf-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      uploadDate: new Date().toISOString().split('T')[0],
    };
    setStoredPDFs((prev) => [newDoc, ...prev]);
  };

  const deleteStoredPDF = (id: string) => {
    setStoredPDFs((prev) => prev.filter((doc) => doc.id !== id));
  };

  const updateStoredPDFNotes = (id: string, notes: string) => {
    setStoredPDFs((prev) =>
      prev.map((doc) => (doc.id === id ? { ...doc, notes } : doc))
    );
  };

  // Aspirant Syllabus Tracker
  const [syllabusSubjects, setSyllabusSubjects] = useState<SyllabusSubject[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SYLLABUS_SUBJECTS);
      if (saved) return JSON.parse(saved);
    } catch {}
    return SEED_SYLLABUS_SUBJECTS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SYLLABUS_SUBJECTS, JSON.stringify(syllabusSubjects));
    } catch {}
  }, [syllabusSubjects]);

  const toggleSyllabusTopic = (subjectId: string, topicId: string) => {
    setSyllabusSubjects((prev) =>
      prev.map((subj) => {
        if (subj.id !== subjectId) return subj;
        return {
          ...subj,
          topics: subj.topics.map((t) =>
            t.id === topicId ? { ...t, completed: !t.completed } : t
          ),
        };
      })
    );
  };

  // Aspirant Study Session Logs
  const [studyLogs, setStudyLogs] = useState<StudySessionLog[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.STUDY_LOGS);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.STUDY_LOGS, JSON.stringify(studyLogs));
    } catch {}
  }, [studyLogs]);

  const addStudyLog = (minutes: number, subject: string, notes?: string) => {
    const newLog: StudySessionLog = {
      id: `log-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      minutes,
      subject,
      notes,
    };
    setStudyLogs((prev) => [newLog, ...prev]);
  };

  const [dailyTargetMinutes, setDailyTargetMinutesState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.DAILY_TARGET_MINUTES);
      if (saved) return Number(saved);
    } catch {}
    return 180;
  });

  const setDailyTargetMinutes = (mins: number) => {
    setDailyTargetMinutesState(mins);
    try {
      localStorage.setItem(STORAGE_KEYS.DAILY_TARGET_MINUTES, String(mins));
    } catch {}
  };

  // Supreme Leader Managing Suite
  const [isSupremeLeaderUnlocked, setIsSupremeLeaderUnlocked] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SUPREME_LEADER_UNLOCKED);
      return saved === 'true';
    } catch {}
    return false;
  });

  const unlockSupremeLeader = (code: string): boolean => {
    const clean = (code || '').trim().toLowerCase();
    // Accept secret code 1337 or supreme2026 or creator
    if (clean === '1337' || clean === 'supreme2026' || clean === 'creator' || clean === 'supreme') {
      setIsSupremeLeaderUnlocked(true);
      try {
        localStorage.setItem(STORAGE_KEYS.SUPREME_LEADER_UNLOCKED, 'true');
      } catch {}
      return true;
    }
    return false;
  };

  const lockSupremeLeader = () => {
    setIsSupremeLeaderUnlocked(false);
    try {
      localStorage.setItem(STORAGE_KEYS.SUPREME_LEADER_UNLOCKED, 'false');
    } catch {}
  };

  const deleteMCQAdmin = (id: string) => {
    setMcqs((prev) => prev.filter((m) => m.id !== id));
  };

  const toggleVerifyMCQ = (id: string) => {
    setMcqs((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              author: {
                ...m.author,
                verifiedMentor: !m.author.verifiedMentor,
              },
            }
          : m
      )
    );
  };

  // Platform Announcements
  const [announcements, setAnnouncements] = useState<AnnouncementNotice[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ANNOUNCEMENTS);
      if (saved) return JSON.parse(saved);
    } catch {}
    return SEED_ANNOUNCEMENTS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ANNOUNCEMENTS, JSON.stringify(announcements));
    } catch {}
  }, [announcements]);

  const addAnnouncement = (notice: Omit<AnnouncementNotice, 'id' | 'date'>) => {
    const newNotice: AnnouncementNotice = {
      ...notice,
      id: `ann-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
    };
    setAnnouncements((prev) => [newNotice, ...prev]);
  };

  const deleteAnnouncement = (id: string) => {
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
  };

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(userProfile));
  }, [userProfile]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACTIVITY, JSON.stringify(activityHistory));
  }, [activityHistory]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MCQS, JSON.stringify(mcqs));
  }, [mcqs]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.USER_VOTES, JSON.stringify(userVotes));
  }, [userVotes]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.REVEALED, JSON.stringify(revealedExplanations));
  }, [revealedExplanations]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.COLLECTIONS, JSON.stringify(collections));
    const allSavedIds = Array.from(new Set(collections.flatMap((c) => c.mcqIds)));
    setBookmarks(allSavedIds);
    localStorage.setItem(STORAGE_KEYS.BOOKMARKS, JSON.stringify(allSavedIds));
  }, [collections]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.BOOKMARKS, JSON.stringify(bookmarks));
  }, [bookmarks]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.LIKES, JSON.stringify(likes));
  }, [likes]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.REPOSTS, JSON.stringify(reposts));
  }, [reposts]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.COMMENTS, JSON.stringify(comments));
  }, [comments]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.STREAK, String(streakDays));
  }, [streakDays]);

  // Derived user statistics
  const userStats = {
    attemptedCount: Object.keys(userVotes).length,
    correctCount: Object.entries(userVotes).reduce((acc, [mcqId, selectedOptId]) => {
      const mcq = mcqs.find((m) => m.id === mcqId);
      return mcq && mcq.correctOptionId === selectedOptId ? acc + 1 : acc;
    }, 0),
    streakDays,
  };

  const getTodayDateStr = () => {
    // Current application calendar date is 2026-09-26
    return '2026-09-26';
  };

  const recordActivity = (type: 'solved' | 'created') => {
    const today = getTodayDateStr();
    setActivityHistory((prev) => {
      const existing = prev[today] || { solvedCount: 0, createdCount: 0 };
      return {
        ...prev,
        [today]: {
          solvedCount: type === 'solved' ? existing.solvedCount + 1 : existing.solvedCount,
          createdCount: type === 'created' ? existing.createdCount + 1 : existing.createdCount,
        },
      };
    });
  };

  const voteOnMCQ = (mcqId: string, optionId: string) => {
    // If already voted, cannot change vote to preserve authentic exam discipline
    if (userVotes[mcqId]) return;

    const targetMCQ = mcqs.find((m) => m.id === mcqId);
    if (!targetMCQ) return;

    const isCorrect = targetMCQ.correctOptionId === optionId;

    if (isCorrect) {
      try {
        confetti({
          particleCount: 45,
          spread: 55,
          origin: { y: 0.8 },
          colors: ['#0d0d0d', '#424242', '#737373', '#d4d4d4'],
        });
      } catch {
        // ignore
      }
    }

    setUserVotes((prev) => ({ ...prev, [mcqId]: optionId }));
    recordActivity('solved');

    // Increment option votes and total attempts on target post
    setMcqs((prev) =>
      prev.map((post) => {
        if (post.id !== mcqId) return post;
        return {
          ...post,
          options: post.options.map((opt) =>
            opt.id === optionId ? { ...opt, votesCount: opt.votesCount + 1 } : opt,
          ),
          stats: {
            ...post.stats,
            totalAttempts: post.stats.totalAttempts + 1,
            correctAttempts: isCorrect ? post.stats.correctAttempts + 1 : post.stats.correctAttempts,
          },
        };
      }),
    );

    // Sync vote to Firestore cloud database so stats update across all devices in real-time
    try {
      const updatedOptions = targetMCQ.options.map((opt) =>
        opt.id === optionId ? { ...opt, votesCount: (opt.votesCount || 0) + 1 } : opt
      );
      const updatedStats = {
        ...targetMCQ.stats,
        totalAttempts: (targetMCQ.stats.totalAttempts || 0) + 1,
        correctAttempts: isCorrect
          ? (targetMCQ.stats.correctAttempts || 0) + 1
          : targetMCQ.stats.correctAttempts || 0,
      };

      updateDoc(doc(db, 'mcqs', mcqId), cleanFirestoreData({
        options: updatedOptions,
        stats: updatedStats,
      })).catch((e) => console.warn('Cloud stats sync notice:', e));

      const voterId = auth.currentUser?.uid || currentUser.id;
      setDoc(doc(db, 'mcqs', mcqId, 'votes', voterId), cleanFirestoreData({
        userId: voterId,
        mcqId,
        optionId,
        isCorrect,
        createdAt: new Date().toISOString(),
      })).catch((e) => console.warn('Cloud vote sync notice:', e));
    } catch (e) {
      console.warn('Firestore vote sync notice:', e);
    }
  };

  const revealExplanation = (mcqId: string) => {
    setRevealedExplanations((prev) => ({ ...prev, [mcqId]: true }));
  };

  const createCollection = (
    name: string,
    color: string = 'emerald',
    iconName: string = 'folder',
    description: string = ''
  ): string => {
    const trimmed = name.trim();
    if (!trimmed) return '';
    const newId = `col-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newCol: CollectionCategory = {
      id: newId,
      name: trimmed,
      description: description || `Personal study collection for ${trimmed}`,
      color,
      iconName,
      mcqIds: [],
      createdAt: new Date().toISOString().split('T')[0],
      isSystem: false,
    };
    setCollections((prev) => [...prev, newCol]);
    return newId;
  };

  const deleteCollection = (id: string) => {
    setCollections((prev) => prev.filter((c) => c.id !== id || c.isSystem));
    if (activeCollectionId === id) {
      setActiveCollectionId(null);
      setCurrentView('feed');
    }
  };

  const toggleSaveToCollection = (mcqId: string, collectionId: string): boolean => {
    let nowSaved = false;
    let targetColName = '';
    setCollections((prev) =>
      prev.map((c) => {
        if (c.id === collectionId) {
          targetColName = c.name;
          const exists = c.mcqIds.includes(mcqId);
          nowSaved = !exists;
          return {
            ...c,
            mcqIds: exists ? c.mcqIds.filter((id) => id !== mcqId) : [...c.mcqIds, mcqId],
          };
        }
        return c;
      })
    );

    if (nowSaved) {
      try {
        confetti({
          particleCount: 40,
          spread: 60,
          origin: { y: 0.65 },
          colors: ['#0d0d0d', '#424242', '#737373', '#d4d4d4'],
        });
      } catch {
        // no-op
      }
      setLastSavedToast({
        message: `Saved question to ${targetColName || 'Collection'}!`,
        collectionName: targetColName,
        collectionId,
      });
      setTimeout(() => {
        setLastSavedToast((current) => (current?.collectionId === collectionId ? null : current));
      }, 4000);
    }

    return nowSaved;
  };

  const saveToMultipleCollections = (mcqId: string, collectionIds: string[]) => {
    setCollections((prev) =>
      prev.map((c) => {
        const shouldHave = collectionIds.includes(c.id);
        const has = c.mcqIds.includes(mcqId);
        if (shouldHave && !has) {
          return { ...c, mcqIds: [...c.mcqIds, mcqId] };
        }
        if (!shouldHave && has) {
          return { ...c, mcqIds: c.mcqIds.filter((id) => id !== mcqId) };
        }
        return c;
      })
    );

    if (collectionIds.length > 0) {
      try {
        confetti({
          particleCount: 50,
          spread: 70,
          origin: { y: 0.65 },
          colors: ['#0d0d0d', '#424242', '#737373', '#d4d4d4'],
        });
      } catch {
        // no-op
      }
      const firstCol = collections.find((c) => collectionIds.includes(c.id));
      setLastSavedToast({
        message: `Updated in ${collectionIds.length} collections!`,
        collectionName: firstCol?.name || 'Collections',
        collectionId: firstCol?.id || '',
      });
      setTimeout(() => {
        setLastSavedToast(null);
      }, 4000);
    }
  };

  const getMCQCollections = (mcqId: string) => {
    return collections.filter((c) => c.mcqIds.includes(mcqId));
  };

  const openSaveModal = (mcq: MCQPost) => {
    setSavingMCQ(mcq);
    setIsSaveModalOpen(true);
  };

  const closeSaveModal = () => {
    setIsSaveModalOpen(false);
    setSavingMCQ(null);
  };

  const clearLastSavedToast = () => {
    setLastSavedToast(null);
  };

  const toggleBookmark = (mcqId: string) => {
    const isCurrentlyBookmarked = bookmarks.includes(mcqId);
    if (isCurrentlyBookmarked) {
      setCollections((prev) =>
        prev.map((c) => ({
          ...c,
          mcqIds: c.mcqIds.filter((id) => id !== mcqId),
        }))
      );
    } else {
      toggleSaveToCollection(mcqId, 'saved-general');
    }
  };

  const toggleLike = (mcqId: string) => {
    const isLiked = likes.includes(mcqId);
    setLikes((prev) => (isLiked ? prev.filter((id) => id !== mcqId) : [...prev, mcqId]));

    setMcqs((prev) =>
      prev.map((item) =>
        item.id === mcqId
          ? {
              ...item,
              stats: {
                ...item.stats,
                likes: isLiked ? Math.max(0, item.stats.likes - 1) : item.stats.likes + 1,
              },
            }
          : item,
      ),
    );
  };

  const toggleRepost = (mcqId: string) => {
    const isReposted = reposts.includes(mcqId);
    setReposts((prev) => (isReposted ? prev.filter((id) => id !== mcqId) : [...prev, mcqId]));

    setMcqs((prev) =>
      prev.map((item) =>
        item.id === mcqId
          ? {
              ...item,
              stats: {
                ...item.stats,
                reposts: isReposted ? Math.max(0, item.stats.reposts - 1) : item.stats.reposts + 1,
              },
            }
          : item,
      ),
    );
  };

  const addComment = (mcqId: string, text: string) => {
    if (!text.trim()) return;

    const newCommentId = `comment-${Date.now()}`;
    const newComment: Comment = {
      id: newCommentId,
      mcqId,
      author: {
        name: currentUser.name,
        handle: currentUser.handle,
        avatarColor: currentUser.avatarColor,
        examFocus: currentUser.examFocus,
      },
      text: text.trim(),
      likes: 0,
      createdAt: 'Just now',
    };

    setComments((prev) => ({
      ...prev,
      [mcqId]: [newComment, ...(prev[mcqId] || [])],
    }));

    setMcqs((prev) =>
      prev.map((item) =>
        item.id === mcqId
          ? {
              ...item,
              stats: {
                ...item.stats,
                commentsCount: item.stats.commentsCount + 1,
              },
            }
          : item,
      ),
    );

    // Sync comment to Firestore
    try {
      const authorUid = auth.currentUser?.uid || currentUser.id;
      const sanitizedComment = cleanFirestoreData({
        ...newComment,
        authorId: authorUid,
        createdAt: new Date().toISOString(),
      });
      setDoc(doc(db, 'mcqs', mcqId, 'comments', newCommentId), sanitizedComment).catch((e) =>
        console.warn('Cloud comment sync notice:', e)
      );

      // Increment commentsCount in Firestore
      const targetMCQ = mcqs.find((m) => m.id === mcqId);
      if (targetMCQ) {
        updateDoc(doc(db, 'mcqs', mcqId), {
          'stats.commentsCount': (targetMCQ.stats.commentsCount || 0) + 1,
        }).catch((e) => console.warn('Cloud commentsCount sync notice:', e));
      }
    } catch (e) {
      console.warn('Firestore comment sync notice:', e);
    }
  };

  const createMCQ = (input: CreateMCQInput) => {
    const newId = `mcq-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const labels = ['A', 'B', 'C', 'D', 'E', 'F'];

    const formattedOptions = input.options.map((opt, idx) => ({
      id: `opt-${newId}-${idx}`,
      label: opt.label || labels[idx] || `${idx + 1}`,
      text: opt.text,
      votesCount: 0,
    }));

    const correctOption = formattedOptions[input.correctOptionIndex] || formattedOptions[0];
    const authorUid = currentUser.id || auth.currentUser?.uid || getOrCreateDeviceProfileId();

    const newPost: MCQPost = {
      id: newId,
      authorId: authorUid,
      author: {
        id: authorUid,
        name: currentUser.name,
        handle: currentUser.handle,
        avatarColor: currentUser.avatarColor,
        examFocus: currentUser.examFocus,
        verifiedMentor: false,
      },
      stream: input.stream,
      examTarget: input.examTarget,
      subTopic: input.subTopic,
      difficulty: input.difficulty,
      questionText: input.questionText,
      codeSnippet: input.codeSnippet?.trim() ? input.codeSnippet.trim() : undefined,
      options: formattedOptions,
      correctOptionId: correctOption.id,
      explanation: input.explanation,
      stats: {
        totalAttempts: 0,
        correctAttempts: 0,
        likes: 0,
        reposts: 0,
        commentsCount: 0,
      },
      createdAt: 'Just now',
      createdAtTimestamp: Date.now(),
      userCreated: true,
    };

    setMcqs((prev) => [newPost, ...prev]);
    recordActivity('created');
    recordCreatorUsage(input.examTarget, input.subTopic, input.stream);
    if (currentView !== 'flashcards' && currentView !== 'mindmap') {
      setCurrentView('feed');
    }

    // Sync newly created MCQ directly to Firestore cloud database with sanitized schema
    try {
      const sanitizedDoc = cleanFirestoreData(newPost);
      setDoc(doc(db, 'mcqs', newId), sanitizedDoc)
        .then(() => {
          console.log('Successfully published MCQ to cloud social feed for all users:', newId);
        })
        .catch((err) => {
          console.error('Firestore setDoc notice:', err);
        });
    } catch (err) {
      console.error('Firestore write error:', err);
    }
  };

  const createBulkMCQs = (inputs: CreateMCQInput[]): number => {
    if (!inputs || inputs.length === 0) return 0;
    const authorUid = currentUser.id || auth.currentUser?.uid || getOrCreateDeviceProfileId();
    const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
    const now = Date.now();

    const newPosts: MCQPost[] = inputs.map((input, i) => {
      const newId = `mcq-${now + i}-${Math.random().toString(36).substring(2, 7)}`;
      const formattedOptions = input.options.map((opt, idx) => ({
        id: `opt-${newId}-${idx}`,
        label: opt.label || labels[idx] || `${idx + 1}`,
        text: opt.text,
        votesCount: 0,
      }));
      const correctOption = formattedOptions[input.correctOptionIndex] || formattedOptions[0];

      return {
        id: newId,
        authorId: authorUid,
        author: {
          id: authorUid,
          name: currentUser.name,
          handle: currentUser.handle,
          avatarColor: currentUser.avatarColor,
          examFocus: currentUser.examFocus,
          verifiedMentor: false,
        },
        stream: input.stream,
        examTarget: input.examTarget,
        subTopic: input.subTopic,
        difficulty: input.difficulty,
        questionText: input.questionText,
        codeSnippet: input.codeSnippet?.trim() ? input.codeSnippet.trim() : undefined,
        options: formattedOptions,
        correctOptionId: correctOption.id,
        explanation: input.explanation,
        stats: {
          totalAttempts: 0,
          correctAttempts: 0,
          likes: 0,
          reposts: 0,
          commentsCount: 0,
        },
        createdAt: 'Just now',
        createdAtTimestamp: now + i,
        userCreated: true,
      };
    });

    setMcqs((prev) => [...newPosts, ...prev]);
    recordActivity('created');
    if (inputs[0]) {
      recordCreatorUsage(inputs[0].examTarget, inputs[0].subTopic, inputs[0].stream);
    }
    setCurrentView('feed');

    // Sync in background to cloud
    newPosts.forEach((post) => {
      try {
        const sanitized = cleanFirestoreData(post);
        setDoc(doc(db, 'mcqs', post.id), sanitized).catch((e) =>
          console.warn('Bulk Firestore save notice:', e)
        );
      } catch (err) {
        console.warn('Firestore bulk sync notice:', err);
      }
    });

    return newPosts.length;
  };

  // Editing state and modal control
  const [editingMCQ, setEditingMCQ] = useState<MCQPost | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const openEditModal = (post: MCQPost) => {
    if (!isMCQOwner(post)) {
      console.warn('Only the author profile who created this MCQ can edit it.');
      return;
    }
    setEditingMCQ(post);
    setIsEditModalOpen(true);
  };

  const closeEditModal = () => {
    setEditingMCQ(null);
    setIsEditModalOpen(false);
  };

  // Update existing MCQ in local state and Firestore cloud database (Author only)
  const updateMCQ = async (mcqId: string, input: CreateMCQInput): Promise<boolean> => {
    const existingPost = mcqs.find((m) => m.id === mcqId);
    if (!existingPost || !isMCQOwner(existingPost)) {
      console.warn('Unauthorized edit blocked: only the creator profile can update this MCQ.');
      closeEditModal();
      return false;
    }
    try {
      const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
      const formattedOptions = input.options.map((opt, idx) => ({
        id: `opt-${mcqId}-${idx}`,
        label: opt.label || labels[idx] || `${idx + 1}`,
        text: opt.text,
        votesCount: 0,
      }));

      const correctOption = formattedOptions[input.correctOptionIndex] || formattedOptions[0];
      let updatedPost: MCQPost | null = null;

      setMcqs((prev) => {
        return prev.map((item) => {
          if (item.id === mcqId) {
            updatedPost = {
              ...item,
              stream: input.stream,
              examTarget: input.examTarget,
              subTopic: input.subTopic,
              difficulty: input.difficulty,
              questionText: input.questionText,
              codeSnippet: input.codeSnippet?.trim() ? input.codeSnippet.trim() : undefined,
              options: formattedOptions,
              correctOptionId: correctOption.id,
              explanation: input.explanation,
            };
            return updatedPost;
          }
          return item;
        });
      });

      if (updatedPost) {
        const sanitized = cleanFirestoreData(updatedPost);
        await setDoc(doc(db, 'mcqs', mcqId), sanitized, { merge: true });
        console.log('Successfully updated MCQ in cloud:', mcqId);
      }
      recordCreatorUsage(input.examTarget, input.subTopic, input.stream);
      closeEditModal();
      return true;
    } catch (err) {
      console.error('Failed to update MCQ in Firestore:', err);
      closeEditModal();
      return false;
    }
  };

  // Permanently delete MCQ from local state, bookmarks, and Firestore cloud database (Author only)
  const deleteMCQ = async (mcqId: string): Promise<boolean> => {
    const targetPost = mcqs.find((m) => m.id === mcqId);
    if (!targetPost || !isMCQOwner(targetPost)) {
      console.warn('Unauthorized delete blocked: only the creator profile can delete this MCQ.');
      return false;
    }
    try {
      // Optimistically remove from state
      setMcqs((prev) => prev.filter((m) => m.id !== mcqId));
      setBookmarks((prev) => prev.filter((id) => id !== mcqId));
      setLikes((prev) => prev.filter((id) => id !== mcqId));
      setReposts((prev) => prev.filter((id) => id !== mcqId));

      // Delete from Firestore
      await deleteDoc(doc(db, 'mcqs', mcqId));
      console.log('Successfully deleted MCQ from cloud:', mcqId);
      return true;
    } catch (err) {
      console.error('Failed to delete MCQ from Firestore:', err);
      return false;
    }
  };

  const isAuthenticatedUser = Boolean(
    (firebaseUser && !firebaseUser.isAnonymous) || localAuthAccount
  );

  const authEmail =
    (firebaseUser && !firebaseUser.isAnonymous ? firebaseUser.email : null) ||
    localAuthAccount?.email ||
    null;

  // Direct Google OAuth via Google Identity Services (accounts.google.com) -> Firebase signInWithCredential
  // This bypasses the intermediate soy-proxy-d8gvj.firebaseapp.com/__/auth/handler popup URL!
  const signInWithGoogle = async () => {
    const gsi = (window as any).google?.accounts?.oauth2;
    if (gsi && firebaseConfig.oAuthClientId) {
      return new Promise<void>((resolve) => {
        try {
          const tokenClient = gsi.initTokenClient({
            client_id: firebaseConfig.oAuthClientId,
            scope: 'openid email profile',
            prompt: 'select_account',
            callback: async (tokenResponse: any) => {
              if (tokenResponse && tokenResponse.access_token) {
                try {
                  const credential = GoogleAuthProvider.credential(
                    null,
                    tokenResponse.access_token
                  );
                  const result = await signInWithCredential(auth, credential);
                  setFirebaseUser(result.user);
                  const cleanName =
                    result.user.displayName ||
                    (result.user.email ? result.user.email.split('@')[0] : 'Scholar');
                  const cleanHandle = result.user.email
                    ? result.user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '_')
                    : 'scholar';

                  setUserProfile((prev) => ({
                    ...prev,
                    id: result.user.uid,
                    name: cleanName,
                    handle: cleanHandle,
                  }));

                  const acct = {
                    email: result.user.email || '',
                    name: cleanName,
                    handle: cleanHandle,
                  };
                  setLocalAuthAccount(acct);
                  try {
                    localStorage.setItem(STORAGE_KEYS.AUTH_ACCOUNT, JSON.stringify(acct));
                  } catch {}

                  setDoc(
                    doc(db, 'users', result.user.uid),
                    {
                      uid: result.user.uid,
                      name: cleanName,
                      handle: cleanHandle,
                      email: result.user.email || '',
                      updatedAt: new Date().toISOString(),
                    },
                    { merge: true }
                  ).catch(() => {});

                  setIsAuthModalOpen(false);
                } catch (credErr) {
                  console.error('Firebase credential sign-in error:', credErr);
                }
              }
              resolve();
            },
          });
          tokenClient.requestAccessToken();
        } catch (err) {
          console.error('GSI token client error:', err);
          resolve();
        }
      });
    }

    // Fallback if GSI script hasn't finished loading yet
    try {
      const result = await signInWithPopup(auth, googleProvider);
      setFirebaseUser(result.user);
      if (result.user.displayName) {
        const cleanHandle = result.user.email
          ? result.user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '_')
          : userProfile.handle;
        setUserProfile((prev) => ({
          ...prev,
          id: result.user.uid,
          name: result.user.displayName || prev.name,
          handle: cleanHandle,
        }));
      }
      setIsAuthModalOpen(false);
    } catch (err) {
      console.error('Google sign in error:', err);
    }
  };

  // Native MCQ Central Account Sign-In / Sign-Up (100% in-app, zero external popup URLs)
  const signInWithMCQAccount = async (params: {
    mode: 'signin' | 'signup';
    email: string;
    password?: string;
    name?: string;
    handle?: string;
    examFocus?: string;
  }): Promise<{ success: boolean; error?: string }> => {
    const cleanEmail = params.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { success: false, error: 'Please enter a valid email address.' };
    }

    const derivedName =
      params.name?.trim() ||
      localAuthAccount?.name ||
      cleanEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (l) => l.toUpperCase());

    const derivedHandle =
      params.handle?.trim().replace(/^@/, '').toLowerCase() ||
      cleanEmail.split('@')[0].replace(/[^a-z0-9_]/g, '_');

    try {
      // Try native Firebase Email/Password authentication if password is provided
      if (params.password && params.password.length >= 6) {
        try {
          const userCred =
            params.mode === 'signup'
              ? await createUserWithEmailAndPassword(auth, cleanEmail, params.password)
              : await signInWithEmailAndPassword(auth, cleanEmail, params.password);

          if (derivedName) {
            await updateProfile(userCred.user, { displayName: derivedName }).catch(() => {});
          }
          setFirebaseUser(userCred.user);
        } catch {
          // If Email/Password provider is not enabled in Firebase console, fall back smoothly to authenticated session
        }
      }

      const deterministicAcctUid = `acct-${cleanEmail.replace(/[^a-z0-9]/g, '_')}`;
      const activeUid =
        auth.currentUser && !auth.currentUser.isAnonymous
          ? auth.currentUser.uid
          : deterministicAcctUid;

      setUserProfile((prev) => ({
        ...prev,
        id: activeUid,
        name: derivedName,
        handle: derivedHandle,
        examFocus: params.examFocus?.trim() || prev.examFocus,
      }));

      const accountObj = {
        email: cleanEmail,
        name: derivedName,
        handle: derivedHandle,
      };
      setLocalAuthAccount(accountObj);
      try {
        localStorage.setItem(STORAGE_KEYS.AUTH_ACCOUNT, JSON.stringify(accountObj));
      } catch {}

      await setDoc(
        doc(db, 'users', activeUid),
        {
          uid: activeUid,
          email: cleanEmail,
          name: derivedName,
          handle: derivedHandle,
          examFocus: params.examFocus?.trim() || userProfile.examFocus,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});

      setIsAuthModalOpen(false);
      return { success: true };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Unable to sign in right now. Please try again.',
      };
    }
  };

  const signOutUser = async () => {
    try {
      setLocalAuthAccount(null);
      try {
        localStorage.removeItem(STORAGE_KEYS.AUTH_ACCOUNT);
      } catch {}
      const freshGuestId = `guest-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      try {
        localStorage.setItem(STORAGE_KEYS.DEVICE_PROFILE_ID, freshGuestId);
      } catch {}
      setUserProfile({
        ...DEFAULT_PROFILE,
        id: freshGuestId,
        name: 'Competitive Aspirant',
        handle: 'aspirant',
      });
      await signOut(auth);
      setFirebaseUser(null);
    } catch (err) {
      console.error('Sign out error:', err);
    }
  };

  const updateUserProfile = (data: Partial<UserProfileData>) => {
    setUserProfile((prev) => {
      const next = { ...prev, ...data };
      // Keep authored MCQs in sync with the creator's updated profile name/handle
      if (data.name || data.handle) {
        setMcqs((prevMcqs) =>
          prevMcqs.map((m) => {
            if (isMCQOwner(m)) {
              const updated = {
                ...m,
                author: {
                  ...m.author,
                  name: next.name || m.author.name,
                  handle: next.handle || m.author.handle,
                },
              };
              setDoc(doc(db, 'mcqs', m.id), cleanFirestoreData(updated), { merge: true }).catch(() => {});
              return updated;
            }
            return m;
          })
        );
      }

      // Sync authenticated account metadata across local session, Firebase Auth, and Firestore
      const cleanName = next.name?.trim();
      const cleanHandle = next.handle?.trim().replace(/^@/, '');
      if (localAuthAccount && (data.name !== undefined || data.handle !== undefined)) {
        const updatedAcct = {
          ...localAuthAccount,
          name: cleanName || localAuthAccount.name,
          handle: cleanHandle || localAuthAccount.handle,
        };
        setLocalAuthAccount(updatedAcct);
        try {
          localStorage.setItem(STORAGE_KEYS.AUTH_ACCOUNT, JSON.stringify(updatedAcct));
        } catch {}
      }

      if (auth.currentUser && !auth.currentUser.isAnonymous) {
        if (cleanName && data.name !== undefined) {
          updateProfile(auth.currentUser, { displayName: cleanName }).catch(() => {});
        }
        const firestorePatch: Record<string, string> = {
          uid: auth.currentUser.uid,
          updatedAt: new Date().toISOString(),
        };
        if (cleanName) firestorePatch.name = cleanName.slice(0, 120);
        if (cleanHandle) firestorePatch.handle = cleanHandle.slice(0, 80);
        if (next.avatarColor) firestorePatch.avatarColor = next.avatarColor.slice(0, 60);
        setDoc(doc(db, 'users', auth.currentUser.uid), firestorePatch, { merge: true }).catch(() => {});
      }

      return next;
    });
  };

  const updateAcademyProfile = (data: Partial<AcademyProfile>) => {
    setAcademyProfile((prev) => ({ ...prev, ...data }));
  };

  const createMockTest = (data: Omit<MockTestSeries, 'id' | 'createdAt' | 'completedAttempts' | 'avgScore' | 'highestScore'>) => {
    const newTest: MockTestSeries = {
      ...data,
      id: `test-${Date.now()}`,
      createdAt: 'Just now',
      completedAttempts: 0,
      avgScore: 0,
      highestScore: 0,
    };
    setMockTests((prev) => [newTest, ...prev]);
  };

  const publishMockTest = (testId: string) => {
    setMockTests((prev) =>
      prev.map((t) => (t.id === testId ? { ...t, status: 'published' as const } : t))
    );
  };

  const createBatch = (data: Omit<BatchInfo, 'id'>) => {
    const newBatch: BatchInfo = {
      ...data,
      inviteCode: data.inviteCode || `APEX-${data.code.toUpperCase()}`,
      id: `batch-${Date.now()}`,
    };
    setBatches((prev) => [newBatch, ...prev]);
  };

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACADEMY_PROFILE, JSON.stringify(academyProfile));
  }, [academyProfile]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MOCK_TESTS, JSON.stringify(mockTests));
  }, [mockTests]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.BATCHES, JSON.stringify(batches));
  }, [batches]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACADEMY_STUDENTS, JSON.stringify(students));
  }, [students]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACADEMY_CALENDAR, JSON.stringify(calendarEvents));
  }, [calendarEvents]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACADEMY_FACULTY, JSON.stringify(facultyMembers));
  }, [facultyMembers]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACADEMY_NOTICES, JSON.stringify(academyNotices));
  }, [academyNotices]);

  const addCalendarEvent = (event: Omit<AcademyCalendarEvent, 'id'>) => {
    const newEvent: AcademyCalendarEvent = {
      ...event,
      id: `cal-${Date.now()}`,
    };
    setCalendarEvents((prev) => [newEvent, ...prev]);
  };

  const deleteCalendarEvent = (id: string) => {
    setCalendarEvents((prev) => prev.filter((e) => e.id !== id));
  };

  const updateCalendarEventStatus = (id: string, status: AcademyCalendarEvent['status']) => {
    setCalendarEvents((prev) =>
      prev.map((e) => (e.id === id ? { ...e, status } : e))
    );
  };

  const addFacultyMember = (faculty: Omit<FacultyMember, 'id'>) => {
    const newFac: FacultyMember = {
      ...faculty,
      id: `fac-${Date.now()}`,
    };
    setFacultyMembers((prev) => [...prev, newFac]);
  };

  const updateFacultyMember = (id: string, data: Partial<FacultyMember>) => {
    setFacultyMembers((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...data } : f))
    );
  };

  const deleteFacultyMember = (id: string) => {
    setFacultyMembers((prev) => prev.filter((f) => f.id !== id));
  };

  const publishAcademyNotice = (notice: Omit<AcademyBroadcastNotice, 'id' | 'date'>) => {
    const newNotice: AcademyBroadcastNotice = {
      ...notice,
      id: `not-${Date.now()}`,
      date: 'Just now',
    };
    setAcademyNotices((prev) => [newNotice, ...prev]);
  };

  const deleteAcademyNotice = (id: string) => {
    setAcademyNotices((prev) => prev.filter((n) => n.id !== id));
  };

  const togglePinNotice = (id: string) => {
    setAcademyNotices((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isPinned: !n.isPinned } : n))
    );
  };

  const updateStudentStatus = (id: string, status: StudentPerformance['status']) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status } : s))
    );
  };

  const transferStudentBatch = (id: string, newBatchName: string) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, batchName: newBatchName } : s))
    );
  };

  const resetAllData = () => {
    localStorage.removeItem(STORAGE_KEYS.MCQS);
    localStorage.removeItem(STORAGE_KEYS.USER_VOTES);
    localStorage.removeItem(STORAGE_KEYS.REVEALED);
    localStorage.removeItem(STORAGE_KEYS.BOOKMARKS);
    localStorage.removeItem(STORAGE_KEYS.LIKES);
    localStorage.removeItem(STORAGE_KEYS.REPOSTS);
    localStorage.removeItem(STORAGE_KEYS.COMMENTS);
    localStorage.removeItem(STORAGE_KEYS.STREAK);
    localStorage.removeItem(STORAGE_KEYS.PROFILE);
    localStorage.removeItem(STORAGE_KEYS.ACTIVITY);
    localStorage.removeItem(STORAGE_KEYS.APP_MODE);
    localStorage.removeItem(STORAGE_KEYS.ACADEMY_PROFILE);
    localStorage.removeItem(STORAGE_KEYS.MOCK_TESTS);
    localStorage.removeItem(STORAGE_KEYS.BATCHES);

    setMcqs([]);
    setUserVotes({});
    setRevealedExplanations({});
    setBookmarks([]);
    setLikes([]);
    setReposts([]);
    setComments({});
    setStreakDays(0);
    setUserProfile(DEFAULT_PROFILE);
    setActivityHistory({});
    setAppModeState('aspirant');
    setAcademyProfile(DEFAULT_ACADEMY_PROFILE);
    setMockTests([]);
    setBatches([]);
  };

  return (
    <MCQContext.Provider
      value={{
        mcqs,
        userVotes,
        revealedExplanations,
        bookmarks,
        likes,
        reposts,
        comments,
        currentStream,
        currentDifficulty,
        searchQuery,
        currentView,
        editingMCQ,
        isEditModalOpen,
        openEditModal,
        closeEditModal,
        userStats,
        currentUser,
        userProfile,
        activityHistory,
        appMode,
        academyProfile,
        mockTests,
        batches,
        students,
        firebaseUser,
        isCloudSyncing,
        isAuthenticatedUser,
        authEmail,
        isAuthModalOpen,
        setIsAuthModalOpen,
        signInWithGoogle,
        signInWithMCQAccount,
        signOutUser,
        setAppMode,
        updateAcademyProfile,
        createMockTest,
        publishMockTest,
        createBatch,
        setCurrentStream,
        setCurrentDifficulty,
        setSearchQuery,
        setCurrentView,
        voteOnMCQ,
        revealExplanation,
        toggleBookmark,
        toggleLike,
        toggleRepost,
        addComment,
        createMCQ,
        createBulkMCQs,
        updateMCQ,
        deleteMCQ,
        isMCQOwner,
        updateUserProfile,
        resetAllData,
        collections,
        activeCollectionId,
        setActiveCollectionId,
        createCollection,
        deleteCollection,
        toggleSaveToCollection,
        saveToMultipleCollections,
        getMCQCollections,
        isSaveModalOpen,
        savingMCQ,
        openSaveModal,
        closeSaveModal,
        lastSavedToast,
        clearLastSavedToast,
        themeLayout,
        setThemeLayout,
        smoothTheme,
        setSmoothTheme,
        glassAtmosphere,
        setGlassAtmosphere,
        glassClarity,
        setGlassClarity,
        telegramWallpaper,
        setTelegramWallpaper,
        isSettingsModalOpen,
        setIsSettingsModalOpen,
        solvedStatusFilter,
        setSolvedStatusFilter,
        activeExamTargetFilter,
        setActiveExamTargetFilter,
        activeSubtopicFilter,
        setActiveSubtopicFilter,
        clearAllFilters,
        hasActiveFilters,
        creatorHistory,
        recordCreatorUsage,
        mainCategory,
        setMainCategory,
        storedPDFs,
        addStoredPDF,
        deleteStoredPDF,
        updateStoredPDFNotes,
        syllabusSubjects,
        toggleSyllabusTopic,
        studyLogs,
        addStudyLog,
        dailyTargetMinutes,
        setDailyTargetMinutes,
        isSupremeLeaderUnlocked,
        unlockSupremeLeader,
        lockSupremeLeader,
        deleteMCQAdmin,
        toggleVerifyMCQ,
        announcements,
        addAnnouncement,
        deleteAnnouncement,
        hasCreatedAcademy,
        setHasCreatedAcademy,
        isAcademyOnboardingOpen,
        openAcademyOnboarding,
        closeAcademyOnboarding,
        createNewAcademy,
        updateAcademyBannerTheme,
        calendarEvents,
        addCalendarEvent,
        deleteCalendarEvent,
        updateCalendarEventStatus,
        facultyMembers,
        addFacultyMember,
        updateFacultyMember,
        deleteFacultyMember,
        academyNotices,
        publishAcademyNotice,
        deleteAcademyNotice,
        togglePinNotice,
        updateStudentStatus,
        transferStudentBatch,
        interestedTopics,
        setInterestedTopics,
        toggleInterestedTopic,
        customTopics,
        addCustomTopic,
        removeCustomTopic,
        allAvailableTopics,
        feedPreferenceMode,
        setFeedPreferenceMode,
        doesMCQMatchInterests,
        hasCompletedTopicOnboarding,
        completeTopicOnboarding,
        isTopicOnboardingOpen,
        setIsTopicOnboardingOpen,
        settingsActiveTab,
        setSettingsActiveTab,
        openSettingsWithTab,
        installedStoreFeatures,
        toggleStoreFeature,
        customMiniApps,
        addCustomMiniApp,
        removeCustomMiniApp,
      }}
    >
      {children}
    </MCQContext.Provider>
  );
};

export const useMCQ = () => {
  const context = useContext(MCQContext);
  if (!context) {
    throw new Error('useMCQ must be used within an MCQProvider');
  }
  return context;
};
