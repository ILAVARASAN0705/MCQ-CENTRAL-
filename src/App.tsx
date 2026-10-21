import React, { useState } from 'react';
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
import { TopicOnboardingModal } from './components/TopicOnboardingModal';
import { TelegramView } from './components/TelegramView';
import { Bookmark, X } from 'lucide-react';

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
  } = useMCQ();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createDraftText, setCreateDraftText] = useState('');

  const handleOpenCreateModal = (draftText?: string) => {
    setCreateDraftText(draftText || '');
    setIsCreateModalOpen(true);
  };

  // If user enabled the Telegram Web Channel View (from the screenshot):
  if (themeLayout === 'telegram') {
    return (
      <>
        <TelegramView onOpenCreateModal={handleOpenCreateModal} />
        <TopicOnboardingModal />
        <SettingsModal />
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
            <div className="bg-slate-900 text-white text-xs px-4 py-3 rounded-xl shadow-2xl border border-blue-500/40 flex items-center gap-3 backdrop-blur-md">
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
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBFBFA] text-slate-900 flex flex-col w-full max-w-full overflow-x-hidden relative">
      {/* 1-Row 3-Zone Top Bar */}
      <Header onOpenCreateModal={() => setIsCreateModalOpen(true)} />

      {/* Main Content Viewport (Desktop 1440px target, tablet & mobile responsive with bottom padding for glass nav) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 xl:px-8 py-4 sm:py-6 pb-24 lg:pb-6 relative z-10 overflow-hidden">
        {currentView === 'profile' ? (
          <UserProfileView />
        ) : (
          <div className="flex flex-col lg:flex-row gap-4 lg:gap-5 xl:gap-6 items-start w-full max-w-full">
            {/* Left Sidebar: Global Domains, Level Filters, and Collections */}
            <LeftSidebar />

            {/* Central Stage: Live Feed, Explore, Leaderboard */}
            <div className="flex-1 min-w-0 w-full max-w-full">
              {currentView === 'leaderboard' ? (
                <LeaderboardView />
              ) : currentView === 'topics' ? (
                <TopicExploreView />
              ) : (
                <MainFeed onOpenCreateModal={() => setIsCreateModalOpen(true)} />
              )}
            </div>

            {/* Right Sidebar: World Diagnostic metrics, Trending Global Topics */}
            <RightSidebar />
          </div>
        )}
      </main>

      {/* Footer (Quiet Copyright & Platform Information - Anti-Slop Compliant) */}
      <footer className="mt-auto py-6 border-t border-slate-200/80 bg-white/70 lg:bg-white text-slate-500 text-xs hidden lg:block">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700">MCQ Central</span>
            <span aria-hidden="true">·</span>
            <span>Global Open Knowledge & Live Quiz Network</span>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-slate-600">
            <span className="flex items-center gap-1 text-rose-600 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
              LIVE Worldwide Arena
            </span>
            <span aria-hidden="true">·</span>
            <span>Real-time Peer Solving</span>
            <span aria-hidden="true">·</span>
            <span>Instant Rationale</span>
            <span aria-hidden="true">·</span>
            <span>Open Knowledge</span>
          </div>
        </div>
      </footer>

      {/* Mobile & Tablet Glassmorphic Bottom Navigation Bar */}
      <MobileBottomNav onOpenCreateModal={() => setIsCreateModalOpen(true)} />

      {/* Compose & Edit MCQ Modal */}
      <CreateMCQModal
        isOpen={isCreateModalOpen || isEditModalOpen}
        editPost={editingMCQ}
        onClose={() => {
          setIsCreateModalOpen(false);
          closeEditModal();
        }}
      />

      {/* Save to Collection Modal with Visualization Effects */}
      <SaveToCollectionModal
        isOpen={isSaveModalOpen}
        onClose={closeSaveModal}
      />

      {/* Global Display & Layout Settings Modal */}
      <TopicOnboardingModal />
      <SettingsModal />

      {/* Visual Toast Notification for Saved Questions */}
      {lastSavedToast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="bg-slate-900 text-white text-xs px-4 py-3 rounded-xl shadow-2xl border border-emerald-500/40 flex items-center gap-3 backdrop-blur-md">
            <div className="w-6 h-6 rounded-md bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <Bookmark className="w-3.5 h-3.5 fill-emerald-400" />
            </div>
            <div>
              <p className="font-semibold">{lastSavedToast.message}</p>
              <button
                onClick={() => {
                  setActiveCollectionId(lastSavedToast.collectionId);
                  setCurrentView('collection');
                  clearLastSavedToast();
                }}
                className="text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold underline mt-0.5 block"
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
    <MCQProvider>
      <AppContent />
    </MCQProvider>
  );
}
