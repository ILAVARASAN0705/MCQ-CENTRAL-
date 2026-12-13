import React from 'react';
import { BarChart3, Download } from 'lucide-react';
import { usePM } from '../../context/PMContext';
import { TASK_STATUSES } from '../../types/pm';
import { exportToCSV, formatCurrency, getTodayISO } from '../../utils/format';
import { EmptyState, PageHeader, getTaskStatusColor, secondaryBtnClassName } from './ui';

export const ReportsPage: React.FC = () => {
  const { projects, tasks, milestones, timeLogs, teamMembers, settings } = usePM();

  const totalHours = timeLogs.reduce((acc, l) => acc + l.hours, 0);
  const billableValue = timeLogs
    .filter((l) => l.billable)
    .reduce((acc, l) => acc + l.hours * (l.hourlyRate || 0), 0);

  const handleExportProjectReport = () => {
    exportToCSV(
      `project-hub-report-${getTodayISO()}.csv`,
      ['Project Code', 'Project Name', 'Status', 'Total Tasks', 'Done Tasks', 'Completion %', 'Logged Hours', 'Budget', 'Logged Cost'],
      projects.map((p) => {
        const pTasks = tasks.filter((t) => t.projectId === p.id);
        const done = pTasks.filter((t) => t.status === 'Done').length;
        const pct = pTasks.length > 0 ? Math.round((done / pTasks.length) * 100) : 0;
        const pLogs = timeLogs.filter((l) => l.projectId === p.id);
        const hrs = pLogs.reduce((acc, l) => acc + l.hours, 0);
        const cost = pLogs.reduce((acc, l) => acc + l.hours * (l.hourlyRate || 0), 0);
        return [p.code, p.name, p.status, pTasks.length, done, `${pct}%`, hrs, p.budget, cost];
      })
    );
  };

  const hasAnyData = projects.length > 0 || tasks.length > 0 || timeLogs.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Track delivery velocity, stage distribution, budget burn, and team workload."
        actions={
          projects.length > 0 ? (
            <button
              type="button"
              onClick={handleExportProjectReport}
              className={secondaryBtnClassName}
            >
              <Download className="w-4 h-4" />
              <span>Export Summary CSV</span>
            </button>
          ) : undefined
        }
      />

      {!hasAnyData ? (
        <EmptyState
          icon={<BarChart3 className="w-5 h-5" />}
          title="No analytics data yet"
          description="Create projects, move tasks on the board, and log hours to populate live project reports."
        />
      ) : (
        <>
          {/* Summary Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Projects</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {projects.length}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Milestones Completed</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {milestones.filter((m) => m.status === 'Completed').length}/{milestones.length}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Effort</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {totalHours.toFixed(1)}h
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Billable Logged</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                {formatCurrency(billableValue, settings.currency)}
              </div>
            </div>
          </div>

          {/* Workflow Stage Breakdown */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
              Task Distribution by Stage
            </h2>
            <div className="space-y-3">
              {TASK_STATUSES.map((status) => {
                const count = tasks.filter((t) => t.status === status).length;
                const pct = tasks.length > 0 ? Math.round((count / tasks.length) * 100) : 0;
                return (
                  <div key={status} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-semibold ${getTaskStatusColor(status)}`}>{status}</span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Project Budget & Progress Table */}
          {projects.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Project Delivery &amp; Budget Summary
                </h2>
              </div>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Tasks Done</th>
                    <th className="py-3 px-4 text-right">Hours</th>
                    <th className="py-3 px-4 text-right">Budget</th>
                    <th className="py-3 px-4 text-right">Logged Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {projects.map((p) => {
                    const pTasks = tasks.filter((t) => t.projectId === p.id);
                    const done = pTasks.filter((t) => t.status === 'Done').length;
                    const pLogs = timeLogs.filter((l) => l.projectId === p.id);
                    const hrs = pLogs.reduce((acc, l) => acc + l.hours, 0);
                    const cost = pLogs.reduce((acc, l) => acc + l.hours * (l.hourlyRate || 0), 0);
                    return (
                      <tr key={p.id}>
                        <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                          <span className="font-mono text-xs text-slate-400 mr-2">{p.code}</span>
                          {p.name}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                          {p.status}
                        </td>
                        <td className="py-2.5 px-4 text-right text-xs font-mono tabular-nums">
                          {done}/{pTasks.length}
                        </td>
                        <td className="py-2.5 px-4 text-right text-xs font-mono tabular-nums">
                          {hrs.toFixed(1)}h
                        </td>
                        <td className="py-2.5 px-4 text-right text-xs font-mono tabular-nums">
                          {formatCurrency(p.budget, settings.currency)}
                        </td>
                        <td className="py-2.5 px-4 text-right text-xs font-mono tabular-nums">
                          {formatCurrency(cost, settings.currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Team Workload Table */}
          {teamMembers.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Team Workload
                </h2>
              </div>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4 text-right">Open Tasks</th>
                    <th className="py-3 px-4 text-right">Completed</th>
                    <th className="py-3 px-4 text-right">Logged Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {teamMembers.map((m) => {
                    const mTasks = tasks.filter((t) => t.assigneeId === m.id);
                    const open = mTasks.filter((t) => t.status !== 'Done').length;
                    const done = mTasks.filter((t) => t.status === 'Done').length;
                    const hrs = timeLogs
                      .filter((l) => l.memberId === m.id)
                      .reduce((acc, l) => acc + l.hours, 0);
                    return (
                      <tr key={m.id}>
                        <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                          {m.fullName}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                          {m.role}
                        </td>
                        <td className="py-2.5 px-4 text-right text-xs font-mono tabular-nums">
                          {open}
                        </td>
                        <td className="py-2.5 px-4 text-right text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                          {done}
                        </td>
                        <td className="py-2.5 px-4 text-right text-xs font-mono tabular-nums">
                          {hrs.toFixed(1)}h
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
};
