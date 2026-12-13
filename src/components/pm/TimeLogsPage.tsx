import React, { useMemo, useState } from 'react';
import { Clock, Download, Plus, Trash2 } from 'lucide-react';
import { usePM } from '../../context/PMContext';
import {
  exportToCSV,
  formatCurrency,
  formatDisplayDate,
  getTodayISO,
} from '../../utils/format';
import {
  EmptyState,
  Modal,
  PageHeader,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from './ui';

export const TimeLogsPage: React.FC = () => {
  const {
    projects,
    tasks,
    teamMembers,
    timeLogs,
    settings,
    addTimeLog,
    deleteTimeLog,
  } = usePM();

  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [memberFilter, setMemberFilter] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [projectId, setProjectId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [memberId, setMemberId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [hours, setHours] = useState('1');
  const [hourlyRate, setHourlyRate] = useState('');
  const [billable, setBillable] = useState(true);
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    return timeLogs.filter((l) => {
      if (projectFilter !== 'ALL' && l.projectId !== projectFilter) return false;
      if (memberFilter !== 'ALL' && l.memberId !== memberFilter) return false;
      return true;
    });
  }, [timeLogs, projectFilter, memberFilter]);

  const totalHours = filtered.reduce((acc, l) => acc + l.hours, 0);
  const billableHours = filtered
    .filter((l) => l.billable)
    .reduce((acc, l) => acc + l.hours, 0);
  const totalBillableAmount = filtered
    .filter((l) => l.billable)
    .reduce((acc, l) => acc + l.hours * (l.hourlyRate || 0), 0);

  const projectTasks = useMemo(
    () => (projectId ? tasks.filter((t) => t.projectId === projectId) : tasks),
    [tasks, projectId]
  );

  const handleMemberChange = (nextId: string) => {
    setMemberId(nextId);
    const member = teamMembers.find((m) => m.id === nextId);
    if (member && member.hourlyRate > 0 && !hourlyRate) {
      setHourlyRate(String(member.hourlyRate));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericHours = Number(hours);
    if (!Number.isFinite(numericHours) || numericHours <= 0) return;

    addTimeLog({
      projectId: projectId || undefined,
      taskId: taskId || undefined,
      memberId: memberId || undefined,
      date: date || getTodayISO(),
      hours: numericHours,
      hourlyRate: Math.max(0, Number(hourlyRate) || 0),
      billable,
      notes: notes.trim(),
    });

    setHours('1');
    setNotes('');
    setIsModalOpen(false);
  };

  const handleExportCSV = () => {
    exportToCSV(
      `project-hub-timelogs-${getTodayISO()}.csv`,
      ['Date', 'Project', 'Task', 'Team Member', 'Hours', 'Rate', 'Billable', 'Value', 'Notes'],
      filtered.map((l) => [
        l.date,
        projects.find((p) => p.id === l.projectId)?.name || 'General',
        tasks.find((t) => t.id === l.taskId)?.title || '—',
        teamMembers.find((m) => m.id === l.memberId)?.fullName || 'Unassigned',
        l.hours,
        l.hourlyRate,
        l.billable ? 'Yes' : 'No',
        l.billable ? l.hours * l.hourlyRate : 0,
        l.notes,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Time & Budget"
        subtitle="Record project hours, billable effort, and cost burn against project budgets."
        actions={
          <>
            {timeLogs.length > 0 && (
              <button type="button" onClick={handleExportCSV} className={secondaryBtnClassName}>
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className={primaryBtnClassName}
            >
              <Plus className="w-4 h-4" />
              <span>Log Time</span>
            </button>
          </>
        }
      />

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Logged
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {totalHours.toFixed(1)}h
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Billable Hours
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
            {billableHours.toFixed(1)}h
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Billable Value
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatCurrency(totalBillableAmount, settings.currency)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          aria-label="Filter logs by project"
          className={`${inputClassName} sm:w-64`}
        >
          <option value="ALL">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} · {p.name}
            </option>
          ))}
        </select>

        <select
          value={memberFilter}
          onChange={(e) => setMemberFilter(e.target.value)}
          aria-label="Filter logs by member"
          className={`${inputClassName} sm:w-64`}
        >
          <option value="ALL">All Team Members</option>
          {teamMembers.map((m) => (
            <option key={m.id} value={m.id}>
              {m.fullName}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Clock className="w-5 h-5" />}
          title="No time logged yet"
          description="Log work hours by project and team member to track delivery effort and billable costs."
          action={
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className={primaryBtnClassName}
            >
              <Plus className="w-4 h-4" />
              <span>Log First Entry</span>
            </button>
          }
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Project &amp; Task</th>
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Hours</th>
                <th className="py-3 px-4 text-right">Value</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filtered.map((log) => {
                const project = projects.find((p) => p.id === log.projectId);
                const task = tasks.find((t) => t.id === log.taskId);
                const member = teamMembers.find((m) => m.id === log.memberId);
                return (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {formatDisplayDate(log.date, settings.dateFormat)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {project ? `${project.code} · ${project.name}` : 'General'}
                      </div>
                      {(task || log.notes) && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-md">
                          {task ? task.title : ''}
                          {task && log.notes ? ' · ' : ''}
                          {log.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {member ? member.fullName : 'Unassigned'}
                    </td>
                    <td className="py-2.5 px-4 text-xs">
                      <span
                        className={
                          log.billable
                            ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {log.billable ? 'Billable' : 'Non-billable'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {log.hours.toFixed(1)}h
                    </td>
                    <td className="py-2.5 px-4 text-right text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {log.billable
                        ? formatCurrency(log.hours * (log.hourlyRate || 0), settings.currency)
                        : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => deleteTimeLog(log.id)}
                        aria-label="Delete time log"
                        className="p-1.5 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Log Work Time"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Project</label>
              <select
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setTaskId('');
                }}
                className={inputClassName}
              >
                <option value="">General</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Task (Optional)</label>
              <select
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
                className={inputClassName}
              >
                <option value="">None</option>
                {projectTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.id} · {t.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Team Member</label>
              <select
                value={memberId}
                onChange={(e) => handleMemberChange(e.target.value)}
                className={inputClassName}
              >
                <option value="">Unassigned</option>
                {teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputClassName}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Hours *</label>
              <input
                type="number"
                required
                min="0.25"
                step="0.25"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Hourly Rate ({settings.currency})</label>
              <input
                type="number"
                min="0"
                step="any"
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
                placeholder="0"
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={billable}
              onChange={(e) => setBillable(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            <span>Billable work entry</span>
          </label>

          <div>
            <label className={labelClassName}>Work Summary</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What was accomplished..."
              className={inputClassName}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className={secondaryBtnClassName}
            >
              Cancel
            </button>
            <button type="submit" className={primaryBtnClassName}>
              Save Entry
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
