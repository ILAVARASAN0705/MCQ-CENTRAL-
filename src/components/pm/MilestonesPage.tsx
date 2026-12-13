import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Edit3,
  Flag,
  Plus,
  Trash2,
} from 'lucide-react';
import { usePM } from '../../context/PMContext';
import {
  MILESTONE_STATUSES,
  Milestone,
  MilestoneStatus,
} from '../../types/pm';
import { formatDisplayDate, getOffsetDateISO, getTodayISO } from '../../utils/format';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  getMilestoneStatusColor,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from './ui';

interface MilestoneFormState {
  title: string;
  description: string;
  projectId: string;
  dueDate: string;
  status: MilestoneStatus;
  ownerId: string;
}

const emptyForm = (): MilestoneFormState => ({
  title: '',
  description: '',
  projectId: '',
  dueDate: getOffsetDateISO(14),
  status: 'Upcoming',
  ownerId: '',
});

export const MilestonesPage: React.FC = () => {
  const {
    projects,
    milestones,
    teamMembers,
    settings,
    addMilestone,
    updateMilestone,
    setMilestoneStatus,
    deleteMilestone,
  } = usePM();

  const [statusFilter, setStatusFilter] = useState<'All' | MilestoneStatus>('All');
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Milestone | null>(null);
  const [form, setForm] = useState<MilestoneFormState>(emptyForm);
  const [deleting, setDeleting] = useState<Milestone | null>(null);

  const todayISO = getTodayISO();

  const filtered = useMemo(() => {
    return milestones
      .filter((m) => {
        if (statusFilter !== 'All' && m.status !== statusFilter) return false;
        if (projectFilter !== 'ALL' && m.projectId !== projectFilter) return false;
        return true;
      })
      .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'));
  }, [milestones, statusFilter, projectFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setIsModalOpen(true);
  };

  const openEdit = (m: Milestone) => {
    setEditing(m);
    setForm({
      title: m.title,
      description: m.description,
      projectId: m.projectId || '',
      dueDate: m.dueDate,
      status: m.status,
      ownerId: m.ownerId || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      projectId: form.projectId || undefined,
      dueDate: form.dueDate,
      status: form.status,
      ownerId: form.ownerId || undefined,
    };
    if (editing) {
      updateMilestone(editing.id, payload);
    } else {
      addMilestone(payload);
    }
    setIsModalOpen(false);
  };

  const getProjectName = (id?: string) =>
    projects.find((p) => p.id === id)?.name || 'General';

  const getOwnerName = (id?: string) =>
    teamMembers.find((m) => m.id === id)?.fullName || 'Unassigned';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Milestones"
        subtitle="Track sprint goals, major phase handoffs, and target delivery dates."
        actions={
          <button type="button" onClick={openCreate} className={primaryBtnClassName}>
            <Plus className="w-4 h-4" />
            <span>New Milestone</span>
          </button>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 w-fit">
          {(['All', ...MILESTONE_STATUSES] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === status
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          aria-label="Filter milestones by project"
          className={`${inputClassName} sm:w-60`}
        >
          <option value="ALL">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} · {p.name}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Flag className="w-5 h-5" />}
          title={milestones.length === 0 ? 'No milestones yet' : 'No matching milestones'}
          description="Set clear project checkpoints and release dates so your team stays aligned."
          action={
            milestones.length === 0 ? (
              <button type="button" onClick={openCreate} className={primaryBtnClassName}>
                <Plus className="w-4 h-4" />
                <span>Create Milestone</span>
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.map((m) => {
            const overdue =
              m.status !== 'Completed' && Boolean(m.dueDate) && m.dueDate < todayISO;
            const isDone = m.status === 'Completed';
            return (
              <div
                key={m.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      setMilestoneStatus(m.id, isDone ? 'In Progress' : 'Completed')
                    }
                    aria-label={isDone ? 'Reopen milestone' : 'Complete milestone'}
                    className="mt-0.5 text-slate-400 hover:text-emerald-600 cursor-pointer shrink-0"
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-semibold ${
                        isDone
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {m.title}
                    </div>
                    {m.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {m.description}
                      </p>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{m.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{getProjectName(m.projectId)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Owner: {getOwnerName(m.ownerId)}</span>
                      <span aria-hidden="true">·</span>
                      <span className={getMilestoneStatusColor(m.status)}>{m.status}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-8 sm:pl-0">
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      overdue
                        ? 'text-red-600 dark:text-red-400 font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {overdue ? 'Overdue · ' : 'Due '}
                    {formatDisplayDate(m.dueDate, settings.dateFormat)}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(m)}
                      aria-label="Edit milestone"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(m)}
                      aria-label="Delete milestone"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editing ? 'Edit Milestone' : 'New Milestone'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={labelClassName}>Milestone Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Beta Launch Ready"
              className={inputClassName}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Project</label>
              <select
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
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
              <label className={labelClassName}>Owner</label>
              <select
                value={form.ownerId}
                onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Target Date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as MilestoneStatus })}
                className={inputClassName}
              >
                {MILESTONE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelClassName}>Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Deliverables required for sign-off..."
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
              {editing ? 'Save Changes' : 'Create Milestone'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMilestone(deleting.id)}
        title="Delete Milestone"
        message={`Delete milestone "${deleting?.title}"?`}
      />
    </div>
  );
};
