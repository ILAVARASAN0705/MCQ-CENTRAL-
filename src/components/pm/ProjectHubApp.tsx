import React, { useEffect, useRef, useState } from 'react';
import { PMProvider, usePM } from '../../context/PMContext';
import { PMNavSection } from '../../types/pm';
import { Sidebar } from './Sidebar';
import { OverviewPage } from './OverviewPage';
import { ProjectsPage } from './ProjectsPage';
import { BoardPage } from './BoardPage';
import { MilestonesPage } from './MilestonesPage';
import { ChecklistsPage } from './ChecklistsPage';
import { TimeLogsPage } from './TimeLogsPage';
import { TeamMembersPage } from './TeamMembersPage';
import { ReportsPage } from './ReportsPage';
import { SettingsPage } from './SettingsPage';
import { GlobalSearchModal } from './GlobalSearchModal';
import { ToastStack } from './ui';
import { FloatingBackButton } from '../FloatingBackButton';

interface ProjectHubAppProps {
  onBackToHome: () => void;
}

const ProjectHubShell: React.FC<ProjectHubAppProps> = ({ onBackToHome }) => {
  const { activeNav, setActiveNav, toasts, dismissToast } = usePM();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const navHistoryRef = useRef<PMNavSection[]>([]);
  const prevNavRef = useRef<PMNavSection>(activeNav);
  const isPoppingRef = useRef(false);

  useEffect(() => {
    if (isPoppingRef.current) {
      isPoppingRef.current = false;
      prevNavRef.current = activeNav;
      return;
    }
    if (prevNavRef.current !== activeNav) {
      navHistoryRef.current.push(prevNavRef.current);
      prevNavRef.current = activeNav;
    }
  }, [activeNav]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    return () => {
      document.documentElement.classList.remove('dark');
      document.title = 'WeSphere — All-in-One Super App';
    };
  }, []);

  const handleBack = () => {
    if (searchOpen) {
      setSearchOpen(false);
      return;
    }
    if (mobileOpen) {
      setMobileOpen(false);
      return;
    }
    const previousSection = navHistoryRef.current.pop();
    if (previousSection) {
      isPoppingRef.current = true;
      setActiveNav(previousSection);
    } else if (activeNav !== 'overview') {
      isPoppingRef.current = true;
      setActiveNav('overview');
    } else {
      onBackToHome();
    }
  };

  const renderPage = () => {
    switch (activeNav) {
      case 'overview':
        return <OverviewPage />;
      case 'projects':
        return <ProjectsPage />;
      case 'board':
        return <BoardPage />;
      case 'milestones':
        return <MilestonesPage />;
      case 'checklists':
        return <ChecklistsPage />;
      case 'time-logs':
        return <TimeLogsPage />;
      case 'team':
        return <TeamMembersPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
    }
  };

  return (
    <div className="min-h-screen glass-canvas dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row transition-colors w-full">
      <Sidebar
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        onBackToHome={onBackToHome}
        onOpenSearch={() => setSearchOpen(true)}
      />

      <main className="flex-1 lg:pl-64 min-w-0 w-full pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {renderPage()}
        </div>
      </main>

      <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
      <FloatingBackButton onClick={handleBack} label="Back" />
    </div>
  );
};

export const ProjectHubApp: React.FC<ProjectHubAppProps> = ({ onBackToHome }) => (
  <PMProvider>
    <ProjectHubShell onBackToHome={onBackToHome} />
  </PMProvider>
);
