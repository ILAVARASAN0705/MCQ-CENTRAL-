import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  ListChecks,
  Plus,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { usePM } from '../../context/PMContext';
import {
  CHECKLIST_CATEGORIES,
  ChecklistCategory,
  PMChecklist,
} from '../../types/pm';
import { formatDisplayDate } from '../../utils/format';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from './ui';

export const ChecklistsPage: React.FC = () => {
  const {
    projects,
    checklists,
    settings,
    addChecklist,
    toggleChecklistStep,
    addChecklistStep,
    deleteChecklistStep,
    deleteChecklist,
  } = usePM();

  const [categoryFilter, setCategoryFilter] = useState<'All' | ChecklistCategory>('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<PMChecklist | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ChecklistCategory>('Release');
  const [projectId, setProjectId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [initialStepsText, setInitialStepsText] = useState('');
  const [quickStepDrafts, setQuickStepDrafts] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    return checklists.filter((c) => {
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      return true;
    });
  }, [checklists, categoryFilter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const steps = initialStepsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((label, idx) => ({
        id: `step-${Date.now()}-${idx}`,
        label,
        done: false,
      }));

    addChecklist({
      title: title.trim(),
      description: description.trim(),
      category,
      projectId: projectId || undefined,
      dueDate: dueDate || undefined,
      steps,
    });
    setTitle('');
    setDescription('');
    setProjectId('');
    setDueDate('');
    setInitialStepsText('');
    setIsModalOpen(false);
  };

  const getProjectName = (id?: string) =>
    projects.find((p) => p.id === id)?.name || 'General';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Checklists"
        subtitle="Standardize release launches, sprint readiness, and QA verification steps."
        actions={
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className={primaryBtnClassName}
          >
            <Plus className="w-4 h-4" />
            <span>New Checklist</span>
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 w-fit">
        {(['All', ...CHECKLIST_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              categoryFilter === cat
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="w-5 h-5" />}
          title={checklists.length === 0 ? 'No checklists yet' : 'No checklists in this category'}
          description="Create reusable checklists for launches, design reviews, or QA runs."
          action={
            checklists.length === 0 ? (
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className={primaryBtnClassName}
              >
                <Plus className="w-4 h-4" />
                <span>Create Checklist</span>
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((cl) => {
            const doneCount = cl.steps.filter((s) => s.done).length;
            const pct = cl.steps.length > 0 ? Math.round((doneCount / cl.steps.length) * 100) : 0;
            const draft = quickStepDrafts[cl.id] || '';
            return (
              <div
                key={cl.id}
                className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-blue-600 dark:text-blue-400">
                          {cl.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{getProjectName(cl.projectId)}</span>
                        {cl.dueDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Due {formatDisplayDate(cl.dueDate, settings.dateFormat)}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                        {cl.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDeleting(cl)}
                      aria-label="Delete checklist"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {cl.description && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {cl.description}
                    </p>
                  )}

                  <div className="mt-3">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-500 dark:text-slate-400">Progress</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {doneCount}/{cl.steps.length} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 space-y-1.5">
                    {cl.steps.map((step) => (
                      <div
                        key={step.id}
                        className="flex items-center justify-between gap-2 py-1 group"
                      >
                        <button
                          type="button"
                          onClick={() => toggleChecklistStep(cl.id, step.id)}
                          className="flex items-center gap-2.5 text-left text-sm text-slate-700 dark:text-slate-300 min-w-0 flex-1 cursor-pointer"
                        >
                          {step.done ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span
                            className={`truncate ${
                              step.done ? 'line-through text-slate-400 dark:text-slate-500' : ''
                            }`}
                          >
                            {step.label}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteChecklistStep(cl.id, step.id)}
                          aria-label="Remove step"
                          className="p-1 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!draft.trim()) return;
                    addChecklistStep(cl.id, draft);
                    setQuickStepDrafts((prev) => ({ ...prev, [cl.id]: '' }));
                  }}
                  className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) =>
                      setQuickStepDrafts((prev) => ({ ...prev, [cl.id]: e.target.value }))
                    }
                    placeholder="Add a checklist item..."
                    className={inputClassName}
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    className={secondaryBtnClassName}
                  >
                    Add
                  </button>
                </form>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="New Checklist"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className={labelClassName}>Checklist Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Production Release Checklist"
              className={inputClassName}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelClassName}>Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ChecklistCategory)}
                className={inputClassName}
              >
                {CHECKLIST_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Project</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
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
              <label className={labelClassName}>Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={inputClassName}
              />
            </div>
          </div>

          <div>
            <label className={labelClassName}>Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional summary..."
              className={inputClassName}
            />
          </div>

          <div>
            <label className={labelClassName}>Checklist Steps (one per line)</label>
            <textarea
              rows={4}
              value={initialStepsText}
              onChange={(e) => setInitialStepsText(e.target.value)}
              placeholder={'Run build checks\nVerify responsive layout\nSign off with stakeholders'}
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
              Create Checklist
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteChecklist(deleting.id)}
        title="Delete Checklist"
        message={`Delete "${deleting?.title}" and all its steps?`}
      />
    </div>
  );
};
