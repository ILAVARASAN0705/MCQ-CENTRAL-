import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  KanbanSquare,
  LayoutList,
  Plus,
  Search,
  Square,
  Trash2,
} from 'lucide-react';
import { usePM } from '../../context/PMContext';
import {
  PRIORITY_LEVELS,
  PMTask,
  PriorityLevel,
  TASK_STATUSES,
  TaskStatus,
} from '../../types/pm';
import { exportToCSV, formatDisplayDate, getTodayISO } from '../../utils/format';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  getPriorityColor,
  getTaskStatusColor,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from './ui';

interface TaskFormState {
  title: string;
  description: string;
  projectId: string;
  status: TaskStatus;
  priority: PriorityLevel;
  assigneeId: string;
  dueDate: string;
  estimatedHours: string;
  tagsText: string;
}

const emptyTaskForm = (defaultProjectId: string, defaultStatus: TaskStatus = 'To Do'): TaskFormState => ({
  title: '',
  description: '',
  projectId: defaultProjectId === 'ALL' ? '' : defaultProjectId,
  status: defaultStatus,
  priority: 'Medium',
  assigneeId: '',
  dueDate: '',
  estimatedHours: '',
  tagsText: '',
});

export const BoardPage: React.FC = () => {
  const {
    projects,
    tasks,
    teamMembers,
    settings,
    selectedProjectFilter,
    setSelectedProjectFilter,
    addTask,
    updateTask,
    moveTaskStatus,
    toggleSubtask,
    addSubtask,
    deleteTask,
  } = usePM();

  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<PMTask | null>(null);
  const [form, setForm] = useState<TaskFormState>(() => emptyTaskForm(selectedProjectFilter));
  const [newSubtaskText, setNewSubtaskText] = useState('');
  const [deletingTask, setDeletingTask] = useState<PMTask | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);

  const todayISO = getTodayISO();

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (selectedProjectFilter !== 'ALL' && t.projectId !== selectedProjectFilter) return false;
      if (assigneeFilter !== 'ALL' && (t.assigneeId || 'UNASSIGNED') !== assigneeFilter) return false;
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [tasks, selectedProjectFilter, assigneeFilter, priorityFilter, search]);

  const openCreate = (initialStatus: TaskStatus = 'To Do') => {
    setEditingTask(null);
    setForm(emptyTaskForm(selectedProjectFilter, initialStatus));
    setNewSubtaskText('');
    setIsModalOpen(true);
  };

  const openEdit = (task: PMTask) => {
    setEditingTask(task);
    setForm({
      title: task.title,
      description: task.description,
      projectId: task.projectId || '',
      status: task.status,
      priority: task.priority,
      assigneeId: task.assigneeId || '',
      dueDate: task.dueDate,
      estimatedHours: task.estimatedHours ? String(task.estimatedHours) : '',
      tagsText: task.tags.join(', '),
    });
    setNewSubtaskText('');
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const tags = form.tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      projectId: form.projectId || undefined,
      status: form.status,
      priority: form.priority,
      assigneeId: form.assigneeId || undefined,
      dueDate: form.dueDate,
      estimatedHours: Math.max(0, Number(form.estimatedHours) || 0),
      tags,
    };

    if (editingTask) {
      updateTask(editingTask.id, payload);
    } else {
      addTask({ ...payload, subtasks: [] });
    }
    setIsModalOpen(false);
  };

  const handleStepStatus = (task: PMTask, direction: -1 | 1) => {
    const idx = TASK_STATUSES.indexOf(task.status);
    const nextIdx = idx + direction;
    if (nextIdx >= 0 && nextIdx < TASK_STATUSES.length) {
      moveTaskStatus(task.id, TASK_STATUSES[nextIdx]);
    }
  };

  const handleExportCSV = () => {
    exportToCSV(
      `project-hub-tasks-${getTodayISO()}.csv`,
      ['ID', 'Title', 'Project', 'Status', 'Priority', 'Assignee', 'Due Date', 'Est. Hours'],
      filteredTasks.map((t) => [
        t.id,
        t.title,
        projects.find((p) => p.id === t.projectId)?.name || 'Unassigned',
        t.status,
        t.priority,
        teamMembers.find((m) => m.id === t.assigneeId)?.fullName || 'Unassigned',
        t.dueDate,
        t.estimatedHours,
      ])
    );
  };

  const getProjectCode = (projectId?: string) =>
    projects.find((p) => p.id === projectId)?.code || 'GEN';

  const getAssigneeName = (assigneeId?: string) =>
    teamMembers.find((m) => m.id === assigneeId)?.fullName || 'Unassigned';

  // Live editingTask reference so subtask toggles inside modal stay synchronized
  const activeEditingTask = editingTask
    ? tasks.find((t) => t.id === editingTask.id) || editingTask
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Task Board"
        subtitle="Drag tasks across workflow stages or switch to compact table view."
        actions={
          <>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  viewMode === 'kanban'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <KanbanSquare className="w-3.5 h-3.5" />
                <span>Board</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
            </div>

            {tasks.length > 0 && (
              <button type="button" onClick={handleExportCSV} className={secondaryBtnClassName}>
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            )}
            <button type="button" onClick={() => openCreate()} className={primaryBtnClassName}>
              <Plus className="w-4 h-4" />
              <span>New Task</span>
            </button>
          </>
        }
      />

      {/* Filters Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks or tags..."
            className={`${inputClassName} pl-9`}
          />
        </div>

        <select
          value={selectedProjectFilter}
          onChange={(e) => setSelectedProjectFilter(e.target.value)}
          aria-label="Filter by project"
          className={inputClassName}
        >
          <option value="ALL">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} · {p.name}
            </option>
          ))}
        </select>

        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          aria-label="Filter by assignee"
          className={inputClassName}
        >
          <option value="ALL">All Assignees</option>
          <option value="UNASSIGNED">Unassigned</option>
          {teamMembers.map((m) => (
            <option key={m.id} value={m.id}>
              {m.fullName}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as 'All' | PriorityLevel)}
          aria-label="Filter by priority"
          className={inputClassName}
        >
          <option value="All">All Priorities</option>
          {PRIORITY_LEVELS.map((p) => (
            <option key={p} value={p}>
              {p} Priority
            </option>
          ))}
        </select>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon={<KanbanSquare className="w-5 h-5" />}
          title="No tasks on the board"
          description="Add your first task to start tracking progress across Backlog, To Do, In Progress, In Review, and Done."
          action={
            <button type="button" onClick={() => openCreate('To Do')} className={primaryBtnClassName}>
              <Plus className="w-4 h-4" />
              <span>Add First Task</span>
            </button>
          }
        />
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3.5 items-start">
          {TASK_STATUSES.map((colStatus, colIdx) => {
            const colTasks = filteredTasks.filter((t) => t.status === colStatus);
            const isOver = dragOverCol === colStatus;
            return (
              <div
                key={colStatus}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(colStatus);
                }}
                onDragLeave={() => {
                  if (dragOverCol === colStatus) setDragOverCol(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverCol(null);
                  const id = draggedTaskId || e.dataTransfer.getData('text/plain');
                  if (id) moveTaskStatus(id, colStatus);
                  setDraggedTaskId(null);
                }}
                className={`rounded-xl border transition-colors p-3 min-h-[260px] ${
                  isOver
                    ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`text-xs font-bold ${getTaskStatusColor(colStatus)}`}>
                      {colStatus}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      {colTasks.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreate(colStatus)}
                    aria-label={`Add task in ${colStatus}`}
                    className="p-1 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  {colTasks.map((task) => {
                    const overdue =
                      task.status !== 'Done' && Boolean(task.dueDate) && task.dueDate < todayISO;
                    const subDone = task.subtasks.filter((s) => s.done).length;
                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedTaskId(task.id);
                          e.dataTransfer.setData('text/plain', task.id);
                        }}
                        onDragEnd={() => {
                          setDraggedTaskId(null);
                          setDragOverCol(null);
                        }}
                        className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2 cursor-grab active:cursor-grabbing hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono">
                            {getProjectCode(task.projectId)}-{task.id.replace('TSK-', '')}
                          </span>
                          <span className={getPriorityColor(task.priority)}>{task.priority}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => openEdit(task)}
                          className="text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 leading-snug block w-full cursor-pointer"
                        >
                          {task.title}
                        </button>

                        {task.subtasks.length > 0 && (
                          <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            Subtasks: {subDone}/{task.subtasks.length}
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-500 dark:text-slate-400 truncate">
                            {getAssigneeName(task.assigneeId)}
                          </span>
                          {task.dueDate && (
                            <span
                              className={`font-mono tabular-nums shrink-0 ${
                                overdue
                                  ? 'text-red-600 dark:text-red-400 font-semibold'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {formatDisplayDate(task.dueDate, settings.dateFormat)}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-1 pt-1">
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              disabled={colIdx === 0}
                              onClick={() => handleStepStatus(task, -1)}
                              aria-label="Move task left"
                              className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={colIdx === TASK_STATUSES.length - 1}
                              onClick={() => handleStepStatus(task, 1)}
                              aria-label="Move task right"
                              className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => openEdit(task)}
                              aria-label="Edit task"
                              className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingTask(task)}
                              aria-label="Delete task"
                              className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Task</th>
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Assignee</th>
                <th className="py-3 px-4 text-right">Due Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filteredTasks.map((task) => {
                const overdue =
                  task.status !== 'Done' && Boolean(task.dueDate) && task.dueDate < todayISO;
                return (
                  <tr
                    key={task.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => openEdit(task)}
                        className="font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 text-left cursor-pointer"
                      >
                        {task.title}
                      </button>
                      <div className="text-xs font-mono text-slate-400">{task.id}</div>
                    </td>
                    <td className="py-2.5 px-4 text-xs font-mono text-slate-600 dark:text-slate-400">
                      {getProjectCode(task.projectId)}
                    </td>
                    <td className="py-2.5 px-4">
                      <select
                        value={task.status}
                        onChange={(e) => moveTaskStatus(task.id, e.target.value as TaskStatus)}
                        className={`text-xs font-semibold bg-transparent border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 ${getTaskStatusColor(task.status)}`}
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s} value={s} className="text-slate-900">
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className={`py-2.5 px-4 text-xs ${getPriorityColor(task.priority)}`}>
                      {task.priority}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {getAssigneeName(task.assigneeId)}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-xs font-mono tabular-nums text-right ${
                        overdue
                          ? 'text-red-600 dark:text-red-400 font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {formatDisplayDate(task.dueDate, settings.dateFormat)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(task)}
                          className="p-1.5 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 cursor-pointer"
                          aria-label="Edit task"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTask(task)}
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                          aria-label="Delete task"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Task Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTask ? `Edit Task · ${editingTask.id}` : 'New Task'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={labelClassName}>Task Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Design onboarding flow"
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
                <option value="">General (No Project)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Assignee</label>
              <select
                value={form.assigneeId}
                onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelClassName}>Stage</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}
                className={inputClassName}
              >
                {TASK_STATUSES.map((s) => (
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
              <label className={labelClassName}>Est. Hours</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={form.estimatedHours}
                onChange={(e) => setForm({ ...form, estimatedHours: e.target.value })}
                placeholder="0"
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Due Date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Tags (comma separated)</label>
              <input
                type="text"
                value={form.tagsText}
                onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
                placeholder="frontend, sprint-1"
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
              placeholder="Acceptance criteria, links, or notes..."
              className={inputClassName}
            />
          </div>

          {/* Subtasks when editing an existing task */}
          {activeEditingTask && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <label className={labelClassName}>
                Subtasks ({activeEditingTask.subtasks.filter((s) => s.done).length}/
                {activeEditingTask.subtasks.length})
              </label>
              <div className="space-y-1.5">
                {activeEditingTask.subtasks.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => toggleSubtask(activeEditingTask.id, st.id)}
                    className="w-full flex items-center gap-2 text-left text-xs py-1 text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    {st.done ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className={st.done ? 'line-through text-slate-400' : ''}>
                      {st.label}
                    </span>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newSubtaskText}
                  onChange={(e) => setNewSubtaskText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (newSubtaskText.trim()) {
                        addSubtask(activeEditingTask.id, newSubtaskText);
                        setNewSubtaskText('');
                      }
                    }
                  }}
                  placeholder="Add a subtask..."
                  className={inputClassName}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newSubtaskText.trim()) {
                      addSubtask(activeEditingTask.id, newSubtaskText);
                      setNewSubtaskText('');
                    }
                  }}
                  className={secondaryBtnClassName}
                >
                  Add
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className={secondaryBtnClassName}
            >
              Cancel
            </button>
            <button type="submit" className={primaryBtnClassName}>
              {editingTask ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={() => deletingTask && deleteTask(deletingTask.id)}
        title="Delete Task"
        message={`Permanently delete "${deletingTask?.title}"?`}
      />
    </div>
  );
};
