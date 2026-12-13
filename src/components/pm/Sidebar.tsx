import React from 'react';
import {
  ArrowLeft,
  BarChart3,
  Clock,
  Flag,
  FolderKanban,
  KanbanSquare,
  LayoutDashboard,
  ListChecks,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { PMNavSection } from '../../types/pm';
import { usePM } from '../../context/PMContext';
import { getTodayISO } from '../../utils/format';

interface SidebarProps {
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  onBackToHome?: () => void;
  onOpenSearch?: () => void;
}

interface NavItem {
  id: PMNavSection;
  label: string;
  icon: React.ElementType;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Workspace',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'projects', label: 'Projects', icon: FolderKanban },
      { id: 'board', label: 'Task Board', icon: KanbanSquare },
    ],
  },
  {
    title: 'Execution',
    items: [
      { id: 'milestones', label: 'Milestones', icon: Flag },
      { id: 'checklists', label: 'Checklists', icon: ListChecks },
      { id: 'time-logs', label: 'Time & Budget', icon: Clock },
    ],
  },
  {
    title: 'Organization',
    items: [
      { id: 'team', label: 'Team Members', icon: Users },
      { id: 'reports', label: 'Reports', icon: BarChart3 },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen,
  setMobileOpen,
  onBackToHome,
  onOpenSearch,
}) => {
  const {
    activeNav,
    setActiveNav,
    settings,
    updateSettings,
    projects,
    tasks,
    milestones,
    checklists,
    teamMembers,
  } = usePM();

  const todayISO = getTodayISO();

  const activeProjectsCount = projects.filter((p) => p.status === 'Active').length;
  const openTasksCount = tasks.filter((t) => t.status !== 'Done').length;
  const overdueTasksCount = tasks.filter(
    (t) => t.status !== 'Done' && Boolean(t.dueDate) && t.dueDate < todayISO
  ).length;
  const upcomingMilestonesCount = milestones.filter((m) => m.status !== 'Completed').length;
  const activeChecklistsCount = checklists.filter(
    (c) => c.steps.length === 0 || c.steps.some((s) => !s.done)
  ).length;
  const activeTeamCount = teamMembers.filter((m) => m.status === 'Active').length;

  const handleSelect = (id: PMNavSection) => {
    setActiveNav(id);
    setMobileOpen(false);
  };

  const navContent = (
    <div className="flex flex-col h-full">
      {onBackToHome && (
        <div className="px-3 pt-3 pb-2 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onBackToHome();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Back to WeSphere Home</span>
          </button>
        </div>
      )}

      {/* Brand Lockup */}
      <div className="h-15 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
        >
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <FolderKanban className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {settings.appName || 'Project Hub'}
            </span>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {settings.organizationName || 'My Workspace'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Quick Global Search */}
      {onOpenSearch && (
        <div className="px-3 pt-3 pb-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenSearch();
            }}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Search projects &amp; tasks...</span>
            </span>
            <kbd className="hidden sm:inline-block font-mono text-[10px] px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 shrink-0">
              Ctrl K
            </kbd>
          </button>
        </div>
      )}

      {/* Navigation Groups */}
      <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto" aria-label="Project navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      <span className="truncate whitespace-nowrap">{item.label}</span>
                    </span>

                    {item.id === 'projects' && activeProjectsCount > 0 && (
                      <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                        {activeProjectsCount}
                      </span>
                    )}
                    {item.id === 'board' && openTasksCount > 0 && (
                      <span
                        className={`text-xs font-mono tabular-nums shrink-0 ${
                          overdueTasksCount > 0
                            ? 'font-semibold text-red-600 dark:text-red-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {openTasksCount}
                      </span>
                    )}
                    {item.id === 'milestones' && upcomingMilestonesCount > 0 && (
                      <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                        {upcomingMilestonesCount}
                      </span>
                    )}
                    {item.id === 'checklists' && activeChecklistsCount > 0 && (
                      <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                        {activeChecklistsCount}
                      </span>
                    )}
                    {item.id === 'team' && activeTeamCount > 0 && (
                      <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                        {activeTeamCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Theme Toggle */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() =>
            updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
          }
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {settings.theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-500" />
            ) : (
              <Moon className="w-4 h-4 text-slate-500" />
            )}
            <span>{settings.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white/60 backdrop-blur-2xl dark:bg-slate-900/90 border-r border-white/75 dark:border-slate-800 z-30">
        {navContent}
      </aside>

      <header className="lg:hidden sticky top-0 z-30 h-14 glass-header dark:bg-slate-900/90 dark:border-slate-800 px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 -ml-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
            {settings.appName || 'Project Hub'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search workspace"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          )}
          {onBackToHome && (
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/70 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold border border-white/80 dark:border-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Home
            </button>
          )}
        </div>
      </header>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-white/85 backdrop-blur-2xl dark:bg-slate-900/95 h-full shadow-xl border-r border-white/80 dark:border-slate-800 z-10">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
