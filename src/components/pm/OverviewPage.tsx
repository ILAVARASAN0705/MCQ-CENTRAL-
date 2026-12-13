import React from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Flag,
  FolderKanban,
  KanbanSquare,
  Plus,
  Users,
} from 'lucide-react';
import { usePM } from '../../context/PMContext';
import {
  formatCurrency,
  formatDisplayDate,
  formatRelativeTimestamp,
  getTodayISO,
} from '../../utils/format';
import {
  EmptyState,
  PageHeader,
  getMilestoneStatusColor,
  getPriorityColor,
  getProjectStatusColor,
  primaryBtnClassName,
  secondaryBtnClassName,
} from './ui';

export const OverviewPage: React.FC = () => {
  const {
    projects,
    tasks,
    milestones,
    timeLogs,
    teamMembers,
    activities,
    settings,
    setActiveNav,
    setSelectedProjectFilter,
  } = usePM();

  const todayISO = getTodayISO();

  const activeProjects = projects.filter((p) => p.status === 'Active');
  const openTasks = tasks.filter((t) => t.status !== 'Done');
  const doneTasks = tasks.filter((t) => t.status === 'Done');
  const overdueTasks = openTasks.filter((t) => Boolean(t.dueDate) && t.dueDate < todayISO);
  const totalHoursLogged = timeLogs.reduce((acc, l) => acc + l.hours, 0);
  const totalBudget = projects.reduce((acc, p) => acc + (p.budget || 0), 0);

  const completionRate =
    tasks.length > 0 ? Math.round((doneTasks.length / tasks.length) * 100) : 0;

  const upcomingMilestones = milestones
    .filter((m) => m.status !== 'Completed')
    .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'))
    .slice(0, 5);

  const isWorkspaceEmpty =
    projects.length === 0 &&
    tasks.length === 0 &&
    milestones.length === 0 &&
    teamMembers.length === 0;

  const getProjectName = (projectId?: string) =>
    projects.find((p) => p.id === projectId)?.name || 'Unassigned';

  const getMemberName = (memberId?: string) =>
    teamMembers.find((m) => m.id === memberId)?.fullName || 'Unassigned';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspace Overview"
        subtitle={`${settings.organizationName || 'My Workspace'} · Live delivery, task velocity, and team workload`}
        actions={
          <>
            <button
              type="button"
              onClick={() => setActiveNav('board')}
              className={secondaryBtnClassName}
            >
              <KanbanSquare className="w-4 h-4" />
              <span>Task Board</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('projects')}
              className={primaryBtnClassName}
            >
              <Plus className="w-4 h-4" />
              <span>New Project</span>
            </button>
          </>
        }
      />

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Projects
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {activeProjects.length}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {projects.length} total
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Open Tasks
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {openTasks.length}
            </span>
            <span
              className={`text-xs font-mono tabular-nums ${
                overdueTasks.length > 0
                  ? 'text-red-600 dark:text-red-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {overdueTasks.length > 0 ? `${overdueTasks.length} overdue` : `${completionRate}% done`}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Hours Logged
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {totalHoursLogged.toFixed(1)}h
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {formatCurrency(totalBudget, settings.currency)} budget
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Team Members
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {teamMembers.length}
            </span>
            <span className="text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {teamMembers.filter((m) => m.status === 'Active').length} active
            </span>
          </div>
        </div>
      </div>

      {isWorkspaceEmpty ? (
        <EmptyState
          icon={<FolderKanban className="w-5 h-5" />}
          title="Start your first project"
          description="Your Project Hub workspace is completely clean and ready. Create a project, invite team members, and organize deliverables on the Kanban board."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setActiveNav('projects')}
                className={primaryBtnClassName}
              >
                <Plus className="w-4 h-4" />
                <span>Create First Project</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveNav('team')}
                className={secondaryBtnClassName}
              >
                <Users className="w-4 h-4" />
                <span>Add Team Members</span>
              </button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 cols: Project Delivery Tracker */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Projects Progress
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveNav('projects')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>View all</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {projects.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No projects created yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {projects.slice(0, 6).map((project) => {
                    const projectTasks = tasks.filter((t) => t.projectId === project.id);
                    const completedCount = projectTasks.filter((t) => t.status === 'Done').length;
                    const pct =
                      projectTasks.length > 0
                        ? Math.round((completedCount / projectTasks.length) * 100)
                        : project.status === 'Completed'
                        ? 100
                        : 0;

                    return (
                      <div
                        key={project.id}
                        onClick={() => {
                          setSelectedProjectFilter(project.id);
                          setActiveNav('board');
                        }}
                        className="px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                                {project.code}
                              </span>
                              <span className="truncate">{project.name}</span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                              <span className={getProjectStatusColor(project.status)}>
                                {project.status}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className={getPriorityColor(project.priority)}>
                                {project.priority}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                Due {formatDisplayDate(project.targetDate, settings.dateFormat)}
                              </span>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                              {pct}%
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {completedCount}/{projectTasks.length} tasks
                            </div>
                          </div>
                        </div>

                        <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-blue-600 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Priority & Overdue Tasks */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Attention Required
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveNav('board')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Open board</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {openTasks.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <span>No open tasks pending.</span>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {openTasks
                    .slice()
                    .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'))
                    .slice(0, 6)
                    .map((task) => {
                      const overdue = Boolean(task.dueDate) && task.dueDate < todayISO;
                      return (
                        <div
                          key={task.id}
                          onClick={() => setActiveNav('board')}
                          className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {task.title}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                              <span className="font-mono">{task.id}</span>
                              <span aria-hidden="true">·</span>
                              <span>{getProjectName(task.projectId)}</span>
                              <span aria-hidden="true">·</span>
                              <span>{getMemberName(task.assigneeId)}</span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className={`text-xs ${getPriorityColor(task.priority)}`}>
                              {task.priority}
                            </div>
                            <div
                              className={`text-[11px] font-mono tabular-nums ${
                                overdue
                                  ? 'text-red-600 dark:text-red-400 font-semibold'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {task.dueDate
                                ? formatDisplayDate(task.dueDate, settings.dateFormat)
                                : 'No due date'}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>

          {/* Right 5 cols: Milestones & Activity */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Upcoming Milestones
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveNav('milestones')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Manage</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {upcomingMilestones.length === 0 ? (
                <div className="p-7 text-center text-sm text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
                  <Flag className="w-4 h-4 text-slate-400" />
                  <span>No upcoming milestones scheduled.</span>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {upcomingMilestones.map((m) => (
                    <div key={m.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {m.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <span>{getProjectName(m.projectId)}</span>
                          <span aria-hidden="true">·</span>
                          <span className={getMilestoneStatusColor(m.status)}>{m.status}</span>
                        </div>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {formatDisplayDate(m.dueDate, settings.dateFormat)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Recent Activity
                </h2>
                <Clock className="w-4 h-4 text-slate-400" />
              </div>

              {activities.length === 0 ? (
                <div className="p-7 text-center text-sm text-slate-500 dark:text-slate-400">
                  Actions across projects and tasks will appear here.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activities.slice(0, 7).map((act) => (
                    <div key={act.id} className="px-5 py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {act.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {act.description}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                        {formatRelativeTimestamp(act.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
