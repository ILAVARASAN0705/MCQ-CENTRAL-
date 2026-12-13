import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  Edit3,
  FolderKanban,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { usePM } from '../../context/PMContext';
import {
  PRIORITY_LEVELS,
  PROJECT_STATUSES,
  PriorityLevel,
  Project,
  ProjectStatus,
} from '../../types/pm';
import {
  exportToCSV,
  formatCurrency,
  formatDisplayDate,
  getOffsetDateISO,
  getTodayISO,
} from '../../utils/format';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  getPriorityColor,
  getProjectStatusColor,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from './ui';

interface ProjectFormState {
  code: string;
  name: string;
  clientOrOwner: string;
  description: string;
  status: ProjectStatus;
  priority: PriorityLevel;
  startDate: string;
  targetDate: string;
  budget: string;
  leadMemberId: string;
}

const emptyForm = (): ProjectFormState => ({
  code: '',
  name: '',
  clientOrOwner: '',
  description: '',
  status: 'Active',
  priority: 'Medium',
  startDate: getTodayISO(),
  targetDate: getOffsetDateISO(30),
  budget: '',
  leadMemberId: '',
});

export const ProjectsPage: React.FC = () => {
  const {
    projects,
    tasks,
    timeLogs,
    teamMembers,
    settings,
    addProject,
    updateProject,
    deleteProject,
    setSelectedProjectFilter,
    setActiveNav,
  } = usePM();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ProjectStatus>('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [form, setForm] = useState<ProjectFormState>(emptyForm);
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.clientOrOwner.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [projects, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setIsModalOpen(true);
  };

  const openEdit = (project: Project) => {
    setEditing(project);
    setForm({
      code: project.code,
      name: project.name,
      clientOrOwner: project.clientOrOwner,
      description: project.description,
      status: project.status,
      priority: project.priority,
      startDate: project.startDate,
      targetDate: project.targetDate,
      budget: project.budget ? String(project.budget) : '',
      leadMemberId: project.leadMemberId || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload = {
      code:
        form.code.trim().toUpperCase() ||
        form.name
          .trim()
          .replace(/[^a-zA-Z0-9]/g, '')
          .slice(0, 4)
          .toUpperCase() ||
        'PRJ',
      name: form.name.trim(),
      clientOrOwner: form.clientOrOwner.trim() || 'Internal',
      description: form.description.trim(),
      status: form.status,
      priority: form.priority,
      startDate: form.startDate || getTodayISO(),
      targetDate: form.targetDate || getOffsetDateISO(30),
      budget: Math.max(0, Number(form.budget) || 0),
      leadMemberId: form.leadMemberId || undefined,
    };

    if (editing) {
      updateProject(editing.id, payload);
    } else {
      addProject(payload);
    }
    setIsModalOpen(false);
  };

  const handleExportCSV = () => {
    exportToCSV(
      `project-hub-projects-${getTodayISO()}.csv`,
      ['ID', 'Code', 'Name', 'Owner / Client', 'Status', 'Priority', 'Start Date', 'Target Date', 'Budget'],
      filtered.map((p) => [
        p.id,
        p.code,
        p.name,
        p.clientOrOwner,
        p.status,
        p.priority,
        p.startDate,
        p.targetDate,
        p.budget,
      ])
    );
  };

  const getLeadName = (id?: string) =>
    teamMembers.find((m) => m.id === id)?.fullName || 'Unassigned';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        subtitle="Plan, track, and deliver initiatives with budgets, timelines, and task progress."
        actions={
          <>
            {projects.length > 0 && (
              <button
                type="button"
                onClick={handleExportCSV}
                className={secondaryBtnClassName}
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            )}
            <button
              type="button"
              onClick={openCreate}
              className={primaryBtnClassName}
            >
              <Plus className="w-4 h-4" />
              <span>New Project</span>
            </button>
          </>
        }
      />

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 w-fit">
          {(['All', ...PROJECT_STATUSES] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === status
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            className={`${inputClassName} pl-9`}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="w-5 h-5" />}
          title={projects.length === 0 ? 'No projects yet' : 'No matching projects'}
          description={
            projects.length === 0
              ? 'Create your first project to organize tasks, milestones, budgets, and team assignments.'
              : 'Try clearing your search or status filter.'
          }
          action={
            projects.length === 0 ? (
              <button type="button" onClick={openCreate} className={primaryBtnClassName}>
                <Plus className="w-4 h-4" />
                <span>Create Project</span>
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((project) => {
            const pTasks = tasks.filter((t) => t.projectId === project.id);
            const doneCount = pTasks.filter((t) => t.status === 'Done').length;
            const pct =
              pTasks.length > 0
                ? Math.round((doneCount / pTasks.length) * 100)
                : project.status === 'Completed'
                ? 100
                : 0;
            const hoursLogged = timeLogs
              .filter((l) => l.projectId === project.id)
              .reduce((acc, l) => acc + l.hours, 0);

            return (
              <div
                key={project.id}
                className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {project.code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={getProjectStatusColor(project.status)}>
                          {project.status}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={getPriorityColor(project.priority)}>
                          {project.priority}
                        </span>
                      </div>
                      <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                        {project.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(project)}
                        aria-label="Edit project"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingProject(project)}
                        aria-label="Delete project"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {project.description && (
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {project.description}
                    </p>
                  )}

                  {/* Progress bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-500 dark:text-slate-400">Completion</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {pct}% ({doneCount}/{pTasks.length})
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-slate-400 block text-[11px]">Owner / Lead</span>
                      <span className="font-medium text-slate-700 dark:text-slate-300 truncate block">
                        {project.leadMemberId ? getLeadName(project.leadMemberId) : project.clientOrOwner}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-400 block text-[11px]">Target Date</span>
                      <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                        {formatDisplayDate(project.targetDate, settings.dateFormat)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {formatCurrency(project.budget, settings.currency)} · {hoursLogged.toFixed(1)}h
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProjectFilter(project.id);
                        setActiveNav('board');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      <span>Open Board</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Project Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editing ? 'Edit Project' : 'New Project'}
        subtitle="Define scope, timeline, owner, and budget."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className={labelClassName}>Project Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Website Redesign"
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Project Code</label>
              <input
                type="text"
                maxLength={5}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="e.g. WEB"
                className={`${inputClassName} font-mono uppercase`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Client or Department</label>
              <input
                type="text"
                value={form.clientOrOwner}
                onChange={(e) => setForm({ ...form, clientOrOwner: e.target.value })}
                placeholder="e.g. Internal, Product Team"
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Project Lead</label>
              <select
                value={form.leadMemberId}
                onChange={(e) => setForm({ ...form, leadMemberId: e.target.value })}
                className={inputClassName}
              >
                <option value="">Unassigned</option>
                {teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelClassName}>Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })}
                className={inputClassName}
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as PriorityLevel })}
                className={inputClassName}
              >
                {PRIORITY_LEVELS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Budget ({settings.currency})</label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: e.target.value })}
                placeholder="0"
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Start Date</label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Target Date</label>
              <input
                type="date"
                value={form.targetDate}
                onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
                className={inputClassName}
              />
            </div>
          </div>

          <div>
            <label className={labelClassName}>Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Goals, deliverables, and key notes..."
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
              {editing ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingProject)}
        onClose={() => setDeletingProject(null)}
        onConfirm={() => deletingProject && deleteProject(deletingProject.id)}
        title="Delete Project"
        message={`Delete "${deletingProject?.name}"? Existing tasks will remain on the Task Board as unassigned so no work is lost.`}
      />
    </div>
  );
};
