import React, { createContext, useContext, useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { 
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  updateDoc,
  deleteDoc 
} from 'firebase/firestore';
import { 
  onAuthStateChanged, 
  signInAnonymously, 
  signInWithPopup, 
  signOut, 
  User as FirebaseUser 
} from 'firebase/auth';
import { db, auth, googleProvider } from '../firebase';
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
  AppThemeLayout
} from '../types';
import { SEED_MCQS, SEED_COMMENTS } from '../data/seedMCQs';
import { generateSeedActivity } from '../data/seedActivity';
import { 
  SEED_ACADEMY_PROFILE, 
  SEED_MOCK_TESTS, 
  SEED_BATCHES, 
  SEED_STUDENTS 
} from '../data/seedAcademy';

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
      overview: String(raw.explanation?.overview || 'Review the solution steps carefully.'),
      keyTakeaway: String(raw.explanation?.keyTakeaway || 'Active recall reinforces conceptual retention.'),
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
  signInWithGoogle: () => Promise<void>;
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
  updateMCQ: (mcqId: string, input: CreateMCQInput) => Promise<boolean>;
  deleteMCQ: (mcqId: string) => Promise<boolean>;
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
  telegramWallpaper: string;
  setTelegramWallpaper: (wallpaper: string) => void;
  isSettingsModalOpen: boolean;
  setIsSettingsModalOpen: (open: boolean) => void;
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
    ];
    legacyKeys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

const STORAGE_KEYS = {
  MCQS: 'mcq_central_posts_prod_v1',
  USER_VOTES: 'mcq_central_votes_prod_v1',
  REVEALED: 'mcq_central_revealed_prod_v1',
  BOOKMARKS: 'mcq_central_bookmarks_prod_v1',
  LIKES: 'mcq_central_likes_prod_v1',
  REPOSTS: 'mcq_central_reposts_prod_v1',
  COMMENTS: 'mcq_central_comments_prod_v1',
  STREAK: 'mcq_central_streak_prod_v1',
  PROFILE: 'mcq_central_profile_prod_v1',
  ACTIVITY: 'mcq_central_activity_prod_v1',
  APP_MODE: 'mcq_central_app_mode_prod_v1',
  ACADEMY_PROFILE: 'mcq_central_academy_profile_prod_v1',
  MOCK_TESTS: 'mcq_central_mock_tests_prod_v1',
  BATCHES: 'mcq_central_batches_prod_v1',
  COLLECTIONS: 'mcq_central_collections_prod_v1',
  THEME_LAYOUT: 'mcq_central_theme_layout_v1',
  TELEGRAM_WALLPAPER: 'mcq_central_telegram_wallpaper_v1',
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

const DEFAULT_PROFILE: UserProfileData = {
  id: 'aspirant-live-01',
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
    // Academy feature is locked in development stage
    if (mode === 'academy') {
      console.warn('Academy Enterprise Console is currently locked in development.');
      setAppModeState('aspirant');
      localStorage.setItem(STORAGE_KEYS.APP_MODE, 'aspirant');
      return;
    }
    setAppModeState(mode);
    localStorage.setItem(STORAGE_KEYS.APP_MODE, mode);
  };

  // Academy Profile & Console State
  const [academyProfile, setAcademyProfile] = useState<AcademyProfile>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ACADEMY_PROFILE);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return SEED_ACADEMY_PROFILE;
  });

  const [mockTests, setMockTests] = useState<MockTestSeries[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MOCK_TESTS);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return SEED_MOCK_TESTS;
  });

  const [batches, setBatches] = useState<BatchInfo[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BATCHES);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return SEED_BATCHES;
  });

  const [students] = useState<StudentPerformance[]>(SEED_STUDENTS);

  // Firebase Auth State & Cloud Sync
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState<boolean>(true);

  // User profile state
  const [userProfile, setUserProfile] = useState<UserProfileData>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PROFILE);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return DEFAULT_PROFILE;
  });

  // Listen to Firebase Auth state (Auto anonymous sign-in or persistent Google session)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setFirebaseUser(user);
        if (user.displayName) {
          setUserProfile((prev) => ({
            ...prev,
            id: user.uid,
            name: user.displayName || prev.name,
            handle: user.email ? user.email.split('@')[0] : prev.handle,
          }));
        } else {
          setUserProfile((prev) => ({ ...prev, id: user.uid }));
        }
      } else {
        try {
          const cred = await signInAnonymously(auth);
          setFirebaseUser(cred.user);
          setUserProfile((prev) => ({ ...prev, id: cred.user.uid }));
        } catch (e) {
          console.warn('Firebase anonymous sign-in error:', e);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  const currentUser = {
    id: firebaseUser?.uid || userProfile.id,
    name: userProfile.name,
    handle: userProfile.handle,
    avatarColor: userProfile.avatarColor,
    examFocus: userProfile.examFocus,
  };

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

  // Load or initialize state with local fallback & real-time Cloud Sync
  const [mcqs, setMcqs] = useState<MCQPost[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MCQS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((item) => normalizeMCQ(item));
        }
      }
    } catch {
      // fallback
    }
    return SEED_MCQS.map((item) => normalizeMCQ(item));
  });

  // Ref to prevent duplicate initial seeding
  const hasSeededCloudRef = React.useRef(false);

  // Real-time Firestore synchronization for all community MCQs across all users and devices
  useEffect(() => {
    try {
      const mcqCol = collection(db, 'mcqs');
      const unsubscribe = onSnapshot(
        mcqCol,
        (snapshot) => {
          const cloudMap = new Map<string, MCQPost>();
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (data) {
              const normalized = normalizeMCQ(data, docSnap.id);
              cloudMap.set(normalized.id, normalized);
            }
          });

          // If cloud is empty on first load, seed initial high-yield MCQs to cloud database
          if (snapshot.empty && !hasSeededCloudRef.current) {
            hasSeededCloudRef.current = true;
            SEED_MCQS.forEach((seedItem) => {
              const normalizedSeed = normalizeMCQ(seedItem);
              setDoc(doc(db, 'mcqs', normalizedSeed.id), cleanFirestoreData(normalizedSeed)).catch((e) =>
                console.warn('Initial cloud seed notice:', e)
              );
            });
          }

          // Merge: Base seed questions + cached user questions + live Firestore cloud questions
          setMcqs((prevLocal) => {
            const combinedMap = new Map<string, MCQPost>();

            // 1. Base seed questions
            SEED_MCQS.forEach((m) => {
              const norm = normalizeMCQ(m);
              combinedMap.set(norm.id, norm);
            });

            // 2. Previously cached user-created questions
            prevLocal.forEach((m) => {
              if (m && m.userCreated) {
                const norm = normalizeMCQ(m);
                combinedMap.set(norm.id, norm);
              }
            });

            // 3. Live Cloud questions (take priority, including other users' uploaded questions!)
            cloudMap.forEach((cloudMcq, id) => {
              combinedMap.set(id, normalizeMCQ(cloudMcq, id));
            });

            // Return with newest questions at the very top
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
  }, []);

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

  const [telegramWallpaper, setTelegramWallpaperState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TELEGRAM_WALLPAPER);
      if (saved) return saved;
    } catch {
      // fallback
    }
    return 'blue-doodle';
  });

  const setTelegramWallpaper = (wp: string) => {
    setTelegramWallpaperState(wp);
    try {
      localStorage.setItem(STORAGE_KEYS.TELEGRAM_WALLPAPER, wp);
    } catch {
      // ignore
    }
  };

  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);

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
  const [currentView, setCurrentView] = useState<ViewTab>('feed');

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
          colors: ['#10B981', '#6366F1', '#F59E0B'],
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
          colors: ['#10B981', '#34D399', '#F59E0B', '#6366F1', '#EC4899'],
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
          colors: ['#10B981', '#34D399', '#F59E0B', '#6366F1', '#EC4899'],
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
    const authorUid = auth.currentUser?.uid || currentUser.id;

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
    setCurrentView('feed');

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

  // Editing state and modal control
  const [editingMCQ, setEditingMCQ] = useState<MCQPost | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const openEditModal = (post: MCQPost) => {
    setEditingMCQ(post);
    setIsEditModalOpen(true);
  };

  const closeEditModal = () => {
    setEditingMCQ(null);
    setIsEditModalOpen(false);
  };

  // Update existing MCQ in local state and Firestore cloud database
  const updateMCQ = async (mcqId: string, input: CreateMCQInput): Promise<boolean> => {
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
      closeEditModal();
      return true;
    } catch (err) {
      console.error('Failed to update MCQ in Firestore:', err);
      closeEditModal();
      return false;
    }
  };

  // Permanently delete MCQ from local state, bookmarks, and Firestore cloud database
  const deleteMCQ = async (mcqId: string): Promise<boolean> => {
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

  const signInWithGoogle = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      setFirebaseUser(result.user);
      if (result.user.displayName) {
        setUserProfile((prev) => ({
          ...prev,
          id: result.user.uid,
          name: result.user.displayName || prev.name,
          handle: result.user.email ? result.user.email.split('@')[0] : prev.handle,
        }));
      }
    } catch (err) {
      console.error('Google sign in error:', err);
    }
  };

  const signOutUser = async () => {
    try {
      await signOut(auth);
      const cred = await signInAnonymously(auth);
      setFirebaseUser(cred.user);
    } catch (err) {
      console.error('Sign out error:', err);
    }
  };

  const updateUserProfile = (data: Partial<UserProfileData>) => {
    setUserProfile((prev) => ({ ...prev, ...data }));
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
    setAcademyProfile(SEED_ACADEMY_PROFILE);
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
        signInWithGoogle,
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
        updateMCQ,
        deleteMCQ,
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
        telegramWallpaper,
        setTelegramWallpaper,
        isSettingsModalOpen,
        setIsSettingsModalOpen,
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
