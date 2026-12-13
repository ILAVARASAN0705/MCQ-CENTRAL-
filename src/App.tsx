import React, { useEffect, useRef, useState } from 'react';
import { MCQProvider, useMCQ } from './context/MCQContext';
import { Header } from './components/Header';
import { LeftSidebar } from './components/LeftSidebar';
import { RightSidebar } from './components/RightSidebar';
import { MainFeed } from './components/MainFeed';
import { LeaderboardView } from './components/LeaderboardView';
import { TopicExploreView } from './components/TopicExploreView';
import { CreateMCQModal } from './components/CreateMCQModal';
import { UserProfileView } from './components/UserProfileView';

import { MobileBottomNav } from './components/MobileBottomNav';
import { SaveToCollectionModal } from './components/SaveToCollectionModal';
import { SettingsModal } from './components/SettingsModal';
import { HomeSettingsModal } from './components/HomeSettingsModal';
import { TopicOnboardingModal } from './components/TopicOnboardingModal';
import { AuthModal } from './components/AuthModal';
import { TelegramView } from './components/TelegramView';
import { FlashcardView } from './components/FlashcardView';
import { MindmapView } from './components/MindmapView';
import { SuperAppHome } from './components/SuperAppHome';
import { CalendarAppView, formatDateKey, loadCalendarEvents } from './components/CalendarAppView';
import { DocStoreAppView } from './components/DocStoreAppView';
import { ClickAppView } from './components/ClickAppView';
import { EventManagementAppView } from './components/EventManagementAppView';
import { ProjectHubApp } from './components/pm/ProjectHubApp';
import { FloatingBackButton } from './components/FloatingBackButton';
import { FloatingPillNav } from './components/FloatingPillNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { ViewTab } from './types';
import { ArrowLeft, Bookmark, Calendar, CalendarDays, Clock, LayoutGrid, Plus, X } from 'lucide-react';

// Feature gate: pause public access to MCQ Central while focusing on Business Apps
const MCQ_CENTRAL_UNDER_DEVELOPMENT = true;

const AppContent: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    isEditModalOpen,
    closeEditModal,
    editingMCQ,
    isSaveModalOpen,
    closeSaveModal,
    lastSavedToast,
    clearLastSavedToast,
    setActiveCollectionId,
    themeLayout,
    isSettingsModalOpen,
    setIsSettingsModalOpen,
    isAuthModalOpen,
    setIsAuthModalOpen,
  } = useMCQ();

  const upcomingCalendarBadge = (() => {
    const today = formatDateKey(new Date());
    return loadCalendarEvents().filter((e) => !e.completed && e.date >= today).length;
  })();

  const renderSuperAppFloatingNav = (activeId: string) => (
    <FloatingPillNav
      ariaLabel="Super App Navigation"
      activeId={activeId}
      items={[
        {
          id: 'home',
          label: 'Home',
          icon: <LayoutGrid className="w-[20px] h-[20px] stroke-[1.9]" />,
          onClick: () => setCurrentView('home'),
        },
        {
          id: 'calendar',
          label: 'Calendar',
          icon: <Calendar className="w-[20px] h-[20px] stroke-[1.9]" />,
          badge: upcomingCalendarBadge > 0 ? upcomingCalendarBadge : undefined,
          onClick: () => setCurrentView('calendar'),
        },
      ]}
    />
  );

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createDraftText, setCreateDraftText] = useState('');
  const [isStandaloneAppOpen, setIsStandaloneAppOpen] = useState(false);
  const [homeBackSignal, setHomeBackSignal] = useState(0);
  const [backFeedback, setBackFeedback] = useState<string | null>(null);

  // Auto-open Event Management when arriving via a team invite link (?join=EVT-XXXX)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('join')) {
        setCurrentView('event-management');
      }
    } catch {
      // ignore URL parsing errors
    }
  }, [setCurrentView]);

  // Track navigation history so the floating Back button returns to the previous view (or Home)
  const historyRef = useRef<ViewTab[]>([]);
  const prevViewRef = useRef<ViewTab>(currentView);
  const isPoppingRef = useRef(false);

  useEffect(() => {
    if (isPoppingRef.current) {
      isPoppingRef.current = false;
      prevViewRef.current = currentView;
      return;
    }
    if (prevViewRef.current !== currentView) {
      if (currentView === 'home') {
        historyRef.current = [];
      } else {
        historyRef.current.push(prevViewRef.current);
      }
      prevViewRef.current = currentView;
    }
  }, [currentView]);

  const showBriefFeedback = (msg: string) => {
    setBackFeedback(msg);
    window.setTimeout(() => {
      setBackFeedback((cur) => (cur === msg ? null : cur));
    }, 1600);
  };

  const handleGoBack = () => {
    // 1. Close any open modal first
    if (isSettingsModalOpen) {
      setIsSettingsModalOpen(false);
      return;
    }
    if (isAuthModalOpen) {
      setIsAuthModalOpen(false);
      return;
    }
    if (isCreateModalOpen || isEditModalOpen) {
      setIsCreateModalOpen(false);
      setCreateDraftText('');
      closeEditModal();
      return;
    }
    if (isSaveModalOpen) {
      closeSaveModal();
      return;
    }

    // 2. Exit standalone mini-apps (Notes Studio, Peer Channels, etc.) back to Home
    if (currentView === 'home' && isStandaloneAppOpen) {
      setHomeBackSignal((n) => n + 1);
      return;
    }

    // 3. Navigate back through view history (or return to Home)
    if (currentView !== 'home') {
      const previous = historyRef.current.pop() ?? 'home';
      isPoppingRef.current = true;
      setCurrentView(previous);
      return;
    }

    // 4. Already at root Home screen
    showBriefFeedback('On Home screen');
  };

  const handleOpenCreateModal = (draftText?: string) => {
    setCreateDraftText(draftText || '');
    setIsCreateModalOpen(true);
  };

  // Project Hub Mini-App inside WeSphere Super App (has its own internal Back history)
  if (currentView === 'project-hub') {
    return <ProjectHubApp onBackToHome={() => setCurrentView('home')} />;
  }

  // Click Business Auto-Link Opener Mini-App
  if (currentView === 'click-app') {
    return (
      <div className="min-h-screen glass-canvas text-slate-900 flex flex-col w-full max-w-full overflow-x-hidden relative">
        <ClickAppView />
        <HomeSettingsModal />
        <AuthModal />
        <FloatingBackButton onClick={handleGoBack} label="Back" />
      </div>
    );
  }

  // Event Management Business Mini-App (Kanso Glassmorphic Workspace)
  if (currentView === 'event-management') {
    return (
      <div className="min-h-screen glass-canvas text-slate-900 flex flex-col w-full max-w-full overflow-x-hidden relative">
        <EventManagementAppView />
        <HomeSettingsModal />
        <AuthModal />
        <FloatingBackButton onClick={handleGoBack} label="Back" defaultBottom={96} />
      </div>
    );
  }

  // Super App All-in-One Home Page (WeSphere Mini-Programs Launcher)
  if (currentView === 'home') {
    return (
      <div
        className={`min-h-screen glass-canvas text-slate-900 dark:text-slate-100 flex flex-col w-full max-w-full overflow-x-hidden relative transition-colors duration-200 ${
          isStandaloneAppOpen ? '' : 'pb-24'
        }`}
      >
        <SuperAppHome
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
          backSignal={homeBackSignal}
          onStandaloneChange={setIsStandaloneAppOpen}
        />
        <TopicOnboardingModal />
        <HomeSettingsModal />
        <AuthModal />
        <CreateMCQModal
          isOpen={isCreateModalOpen || isEditModalOpen}
          editPost={editingMCQ}
          initialQuestionText={createDraftText}
          onClose={() => {
            setIsCreateModalOpen(false);
            setCreateDraftText('');
            closeEditModal();
          }}
        />
        {!isStandaloneAppOpen && renderSuperAppFloatingNav('home')}
        <FloatingBackButton
          onClick={handleGoBack}
          label="Back"
          feedbackText={backFeedback}
          defaultBottom={96}
        />
      </div>
    );
  }

  // Smart Calendar Mini-App inside WeSphere Hub
  if (currentView === 'calendar') {
    return (
      <div
        className="min-h-screen glass-canvas text-slate-900 dark:text-slate-100 flex flex-col w-full max-w-full overflow-x-hidden relative transition-colors duration-200 pb-24"
      >
        <CalendarAppView />
        <TopicOnboardingModal />
        <HomeSettingsModal />
        <AuthModal />
        {renderSuperAppFloatingNav('calendar')}
        <FloatingBackButton onClick={handleGoBack} label="Back" defaultBottom={96} />
      </div>
    );
  }

  // Document Store Mini-App inside WeSphere Hub
  if (currentView === 'doc-store') {
    return (
      <div
        className="min-h-screen glass-canvas text-slate-900 dark:text-slate-100 flex flex-col w-full max-w-full overflow-x-hidden relative transition-colors duration-200 pb-24"
      >
        <DocStoreAppView />
        <TopicOnboardingModal />
        <HomeSettingsModal />
        <AuthModal />
        {renderSuperAppFloatingNav('home')}
        <FloatingBackButton onClick={handleGoBack} label="Back" defaultBottom={96} />
      </div>
    );
  }

  // Block all MCQ Central routes while under development
  if (MCQ_CENTRAL_UNDER_DEVELOPMENT) {
    return (
      <div className="min-h-screen glass-canvas text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 relative transition-colors duration-200">
        <div className="w-full max-w-md glass-modal rounded-3xl p-6 sm:p-8 text-center space-y-5 animate-in fade-in zoom-in-95 duration-150">
          <div className="mx-auto w-14 h-14 rounded-2xl glass-inset flex items-center justify-center text-slate-800 dark:text-slate-100">
            <Clock className="w-6 h-6" />
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-widest text-amber-700 dark:text-amber-300 font-semibold">
              Under Development · Coming Soon
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              MCQ Central is Coming Soon
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              MCQ Central is currently under development and temporarily unavailable while we focus on Business Apps, data security, and team workflows.
            </p>
          </div>

          <div className="pt-1 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setCurrentView('home')}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white hover:bg-black dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentView('event-management')}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl glass-inset hover:bg-white/80 dark:hover:bg-white/15 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <CalendarDays className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
              <span>Open Event Management</span>
            </button>
          </div>
        </div>

        <HomeSettingsModal />
        <AuthModal />
        <FloatingBackButton onClick={() => setCurrentView('home')} label="Home" />
      </div>
    );
  }

  // If user enabled the Telegram Web Channel View inside MCQ Central:
  if (themeLayout === 'telegram') {
    return (
      <>
        <TelegramView onOpenCreateModal={handleOpenCreateModal} />
        <TopicOnboardingModal />
        <SettingsModal />
        <AuthModal />
        <CreateMCQModal
          isOpen={isCreateModalOpen || isEditModalOpen}
          editPost={editingMCQ}
          initialQuestionText={createDraftText}
          onClose={() => {
            setIsCreateModalOpen(false);
            setCreateDraftText('');
            closeEditModal();
          }}
        />
        <SaveToCollectionModal
          isOpen={isSaveModalOpen}
          onClose={closeSaveModal}
        />
        {lastSavedToast && (
          <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 animate-in fade-in slide-in-from-bottom-3 duration-200">
            <div className="bg-slate-900 text-white text-xs px-4 py-3 rounded-xl shadow-2xl border border-blue-500/40 flex items-center justify-center gap-3 backdrop-blur-md">
              <div className="w-6 h-6 rounded-md bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                <Bookmark className="w-3.5 h-3.5 fill-blue-400" />
              </div>
              <div>
                <p className="font-semibold">{lastSavedToast.message}</p>
                <button
                  onClick={() => {
                    setActiveCollectionId(lastSavedToast.collectionId);
                    setCurrentView('collection');
                    clearLastSavedToast();
                  }}
                  className="text-[11px] text-blue-400 hover:text-blue-300 font-semibold underline mt-0.5 block"
                >
                  Open {lastSavedToast.collectionName} →
                </button>
              </div>
              <button
                onClick={clearLastSavedToast}
                className="text-slate-400 hover:text-white p-1 ml-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
        <FloatingBackButton onClick={handleGoBack} label="Back" />
      </>
    );
  }

  return (
    <div
      className={`min-h-screen ${
        currentView === 'mindmap' ? 'bg-white dark:bg-slate-950' : 'glass-canvas'
      } text-slate-900 dark:text-slate-100 flex flex-col w-full max-w-full overflow-x-hidden relative transition-colors duration-200`}
    >
      {currentView === 'mindmap' ? (
        <main className="flex-1 w-full min-h-screen bg-white relative z-10 overflow-hidden">
          <MindmapView onOpenCreateModal={() => setIsCreateModalOpen(true)} />
        </main>
      ) : (
        <>
          <Header onOpenCreateModal={() => setIsCreateModalOpen(true)} />

          <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 xl:px-8 py-4 sm:py-6 pb-24 lg:pb-6 relative z-10 overflow-hidden">
            {currentView === 'profile' ? (
              <UserProfileView />
            ) : (
              <div className="flex flex-col lg:flex-row gap-4 lg:gap-5 xl:gap-6 items-start w-full max-w-full">
                <LeftSidebar />

                <div className="flex-1 min-w-0 w-full max-w-full">
                  {currentView === 'leaderboard' ? (
                    <LeaderboardView />
                  ) : currentView === 'topics' ? (
                    <TopicExploreView />
                  ) : currentView === 'flashcards' ? (
                    <FlashcardView onOpenCreateModal={() => setIsCreateModalOpen(true)} />
                  ) : (
                    <MainFeed onOpenCreateModal={() => setIsCreateModalOpen(true)} />
                  )}
                </div>

                <RightSidebar />
              </div>
            )}
          </main>

          <footer className="mt-auto py-6 glass-header border-t border-white/70 border-b-0 text-slate-600 text-xs hidden lg:block">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700">MCQ Central</span>
                <span aria-hidden="true">·</span>
                <span>Global Open Knowledge &amp; Live Quiz Network</span>
              </div>
              <div className="flex items-center gap-4 text-[11px] text-slate-600">
                <span>Real-time Peer Solving</span>
                <span aria-hidden="true">·</span>
                <span>Instant Rationale</span>
                <span aria-hidden="true">·</span>
                <span>Open Knowledge</span>
              </div>
            </div>
          </footer>

          <MobileBottomNav onOpenCreateModal={() => setIsCreateModalOpen(true)} />
        </>
      )}

      <CreateMCQModal
        isOpen={isCreateModalOpen || isEditModalOpen}
        editPost={editingMCQ}
        onClose={() => {
          setIsCreateModalOpen(false);
          closeEditModal();
        }}
      />

      <SaveToCollectionModal
        isOpen={isSaveModalOpen}
        onClose={closeSaveModal}
      />

      <TopicOnboardingModal />
      <SettingsModal />
      <AuthModal />

      {/* Elevated above Create MCQ button on MCQ Central views */}
      <FloatingBackButton
        onClick={handleGoBack}
        label="Back"
        defaultBottom={92}
        defaultRight={24}
      />

      <button
        onClick={() => setIsCreateModalOpen(true)}
        aria-label="Create New MCQ"
        title="Create New MCQ"
        className="fixed bottom-20 lg:bottom-7 right-4 sm:right-6 lg:right-8 z-40 flex items-center gap-2.5 bg-[#3a4149] hover:bg-black active:bg-neutral-900 text-white px-4 sm:px-5 py-3.5 sm:py-4 rounded-2xl shadow-[0_12px_32px_rgba(0,0,0,0.28)] hover:shadow-[0_16px_40px_rgba(0,0,0,0.38)] border border-white/15 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 group cursor-pointer"
      >
        <div className="w-6 h-6 rounded-lg bg-white/15 flex items-center justify-center group-hover:rotate-90 transition-transform duration-200">
          <Plus className="w-4 h-4 stroke-[3]" />
        </div>
        <span className="font-bold text-xs sm:text-sm tracking-tight pr-0.5">
          Create MCQ
        </span>
      </button>

      {lastSavedToast && (
        <div className="fixed bottom-36 lg:bottom-24 right-4 sm:right-6 lg:right-8 z-50 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="bg-[#3a4149] text-white text-xs px-4 py-3 rounded-xl shadow-2xl border border-neutral-700 flex items-center gap-3 backdrop-blur-md">
            <div className="w-6 h-6 rounded-md bg-white/15 text-white flex items-center justify-center shrink-0">
              <Bookmark className="w-3.5 h-3.5 fill-white" />
            </div>
            <div>
              <p className="font-semibold">{lastSavedToast.message}</p>
              <button
                onClick={() => {
                  setActiveCollectionId(lastSavedToast.collectionId);
                  setCurrentView('collection');
                  clearLastSavedToast();
                }}
                className="text-[11px] text-neutral-300 hover:text-white font-semibold underline mt-0.5 block"
              >
                Open {lastSavedToast.collectionName} →
              </button>
            </div>
            <button
              onClick={clearLastSavedToast}
              className="text-slate-400 hover:text-white p-1 ml-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppErrorBoundary>
      <MCQProvider>
        <OfflineIndicator />
        <AppContent />
      </MCQProvider>
    </AppErrorBoundary>
  );
}
