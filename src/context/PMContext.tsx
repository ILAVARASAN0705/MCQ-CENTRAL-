import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  ChecklistStep,
  Milestone,
  MilestoneStatus,
  PMActivityLog,
  PMChecklist,
  PMDatabaseSnapshot,
  PMNavSection,
  PMSettings,
  PMTask,
  Project,
  SubTaskItem,
  TaskStatus,
  TeamMember,
  TimeLog,
  ToastMessage,
} from '../types/pm';
import { DEFAULT_PM_SETTINGS, pmStorage } from '../services/pmStorage';
import { generateNextId } from '../utils/format';

interface PMContextValue {
  activeNav: PMNavSection;
  setActiveNav: (nav: PMNavSection) => void;
  selectedProjectFilter: string;
  setSelectedProjectFilter: (projectId: string) => void;

  settings: PMSettings;
  updateSettings: (patch: Partial<PMSettings>) => void;

  projects: Project[];
  tasks: PMTask[];
  milestones: Milestone[];
  checklists: PMChecklist[];
  timeLogs: TimeLog[];
  teamMembers: TeamMember[];
  activities: PMActivityLog[];

  toasts: ToastMessage[];
  addToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  // Projects
  addProject: (input: Omit<Project, 'id' | 'createdAt'>) => Project;
  updateProject: (id: string, patch: Partial<Omit<Project, 'id' | 'createdAt'>>) => void;
  deleteProject: (id: string) => void;

  // Tasks
  addTask: (input: Omit<PMTask, 'id' | 'createdAt'>) => PMTask;
  updateTask: (id: string, patch: Partial<Omit<PMTask, 'id' | 'createdAt'>>) => void;
  moveTaskStatus: (id: string, status: TaskStatus) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  addSubtask: (taskId: string, label: string) => void;
  deleteTask: (id: string) => void;

  // Milestones
  addMilestone: (input: Omit<Milestone, 'id' | 'createdAt'>) => Milestone;
  updateMilestone: (id: string, patch: Partial<Omit<Milestone, 'id' | 'createdAt'>>) => void;
  setMilestoneStatus: (id: string, status: MilestoneStatus) => void;
  deleteMilestone: (id: string) => void;

  // Checklists
  addChecklist: (input: Omit<PMChecklist, 'id' | 'createdAt'>) => PMChecklist;
  updateChecklist: (id: string, patch: Partial<Omit<PMChecklist, 'id' | 'createdAt'>>) => void;
  toggleChecklistStep: (checklistId: string, stepId: string) => void;
  addChecklistStep: (checklistId: string, label: string) => void;
  deleteChecklistStep: (checklistId: string, stepId: string) => void;
  deleteChecklist: (id: string) => void;

  // Time Logs
  addTimeLog: (input: Omit<TimeLog, 'id' | 'createdAt'>) => TimeLog;
  deleteTimeLog: (id: string) => void;

  // Team Members
  addTeamMember: (input: Omit<TeamMember, 'id' | 'createdAt'>) => TeamMember;
  updateTeamMember: (id: string, patch: Partial<Omit<TeamMember, 'id' | 'createdAt'>>) => void;
  deleteTeamMember: (id: string) => void;

  // Data Management
  exportSnapshot: () => PMDatabaseSnapshot;
  importSnapshot: (raw: unknown) => { ok: boolean; error?: string };
  clearAllData: () => void;
}

const PMContext = createContext<PMContextValue | null>(null);

export const PMProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => pmStorage.loadAll(), []);

  const [activeNav, setActiveNav] = useState<PMNavSection>('overview');
  const [selectedProjectFilter, setSelectedProjectFilter] = useState<string>('ALL');

  const [settings, setSettings] = useState<PMSettings>(initial.settings);
  const [projects, setProjects] = useState<Project[]>(initial.projects);
  const [tasks, setTasks] = useState<PMTask[]>(initial.tasks);
  const [milestones, setMilestones] = useState<Milestone[]>(initial.milestones);
  const [checklists, setChecklists] = useState<PMChecklist[]>(initial.checklists);
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>(initial.timeLogs);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(initial.teamMembers);
  const [activities, setActivities] = useState<PMActivityLog[]>(initial.activities);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Sync dark mode and document title while inside Project Hub
  useEffect(() => {
    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    const title = settings.appName.trim() || 'Project Hub';
    document.title = `${title} — Project Management`;
  }, [settings.theme, settings.appName]);

  // Persist tables
  useEffect(() => {
    pmStorage.saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    pmStorage.saveTable('projects', projects);
  }, [projects]);

  useEffect(() => {
    pmStorage.saveTable('tasks', tasks);
  }, [tasks]);

  useEffect(() => {
    pmStorage.saveTable('milestones', milestones);
  }, [milestones]);

  useEffect(() => {
    pmStorage.saveTable('checklists', checklists);
  }, [checklists]);

  useEffect(() => {
    pmStorage.saveTable('timeLogs', timeLogs);
  }, [timeLogs]);

  useEffect(() => {
    pmStorage.saveTable('teamMembers', teamMembers);
  }, [teamMembers]);

  useEffect(() => {
    pmStorage.saveTable('activities', activities);
  }, [activities]);

  const addToast = (message: string, type: ToastMessage['type'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const logActivity = (title: string, description: string) => {
    const entry: PMActivityLog = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      description,
      timestamp: new Date().toISOString(),
    };
    setActivities((prev) => [entry, ...prev].slice(0, 80));
  };

  const updateSettings = (patch: Partial<PMSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  // Projects CRUD
  const addProject = (input: Omit<Project, 'id' | 'createdAt'>): Project => {
    const id = generateNextId(
      'PRJ',
      projects.map((p) => p.id),
      101
    );
    const created: Project = {
      ...input,
      id,
      code: (input.code || input.name.slice(0, 3)).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'PRJ',
      createdAt: new Date().toISOString(),
    };
    setProjects((prev) => [created, ...prev]);
    logActivity('Project created', `${created.code} · ${created.name}`);
    addToast(`Project "${created.name}" created.`);
    return created;
  };

  const updateProject = (id: string, patch: Partial<Omit<Project, 'id' | 'createdAt'>>) => {
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    addToast('Project updated.');
  };

  const deleteProject = (id: string) => {
    const target = projects.find((p) => p.id === id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    // Unlink project references on tasks/milestones/checklists/timeLogs rather than losing work silently
    setTasks((prev) => prev.map((t) => (t.projectId === id ? { ...t, projectId: undefined } : t)));
    setMilestones((prev) => prev.map((m) => (m.projectId === id ? { ...m, projectId: undefined } : m)));
    setChecklists((prev) => prev.map((c) => (c.projectId === id ? { ...c, projectId: undefined } : c)));
    setTimeLogs((prev) => prev.map((l) => (l.projectId === id ? { ...l, projectId: undefined } : l)));
    if (selectedProjectFilter === id) {
      setSelectedProjectFilter('ALL');
    }
    if (target) {
      logActivity('Project removed', target.name);
      addToast(`Project "${target.name}" deleted.`, 'info');
    }
  };

  // Tasks CRUD
  const addTask = (input: Omit<PMTask, 'id' | 'createdAt'>): PMTask => {
    const id = generateNextId(
      'TSK',
      tasks.map((t) => t.id),
      101
    );
    const created: PMTask = {
      ...input,
      id,
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => [created, ...prev]);
    logActivity('Task added', `${created.id} · ${created.title}`);
    addToast(`Task "${created.title}" added.`);
    return created;
  };

  const updateTask = (id: string, patch: Partial<Omit<PMTask, 'id' | 'createdAt'>>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    addToast('Task updated.');
  };

  const moveTaskStatus = (id: string, status: TaskStatus) => {
    const target = tasks.find((t) => t.id === id);
    if (!target || target.status === status) return;
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    logActivity(`Task moved to ${status}`, `${target.id} · ${target.title}`);
  };

  const toggleSubtask = (taskId: string, subtaskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          subtasks: t.subtasks.map((st) =>
            st.id === subtaskId ? { ...st, done: !st.done } : st
          ),
        };
      })
    );
  };

  const addSubtask = (taskId: string, label: string) => {
    const cleaned = label.trim();
    if (!cleaned) return;
    const newStep: SubTaskItem = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      label: cleaned,
      done: false,
    };
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, subtasks: [...t.subtasks, newStep] } : t))
    );
  };

  const deleteTask = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (target) {
      logActivity('Task deleted', target.title);
      addToast(`Task "${target.title}" deleted.`, 'info');
    }
  };

  // Milestones CRUD
  const addMilestone = (input: Omit<Milestone, 'id' | 'createdAt'>): Milestone => {
    const id = generateNextId(
      'MLS',
      milestones.map((m) => m.id),
      101
    );
    const created: Milestone = {
      ...input,
      id,
      createdAt: new Date().toISOString(),
    };
    setMilestones((prev) => [created, ...prev]);
    logActivity('Milestone created', created.title);
    addToast(`Milestone "${created.title}" created.`);
    return created;
  };

  const updateMilestone = (
    id: string,
    patch: Partial<Omit<Milestone, 'id' | 'createdAt'>>
  ) => {
    setMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    addToast('Milestone updated.');
  };

  const setMilestoneStatus = (id: string, status: MilestoneStatus) => {
    const target = milestones.find((m) => m.id === id);
    setMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
    if (target) {
      logActivity(`Milestone marked ${status}`, target.title);
    }
  };

  const deleteMilestone = (id: string) => {
    const target = milestones.find((m) => m.id === id);
    setMilestones((prev) => prev.filter((m) => m.id !== id));
    if (target) {
      addToast(`Milestone "${target.title}" deleted.`, 'info');
    }
  };

  // Checklists CRUD
  const addChecklist = (input: Omit<PMChecklist, 'id' | 'createdAt'>): PMChecklist => {
    const id = generateNextId(
      'CHK',
      checklists.map((c) => c.id),
      101
    );
    const created: PMChecklist = {
      ...input,
      id,
      createdAt: new Date().toISOString(),
    };
    setChecklists((prev) => [created, ...prev]);
    logActivity('Checklist created', created.title);
    addToast(`Checklist "${created.title}" created.`);
    return created;
  };

  const updateChecklist = (
    id: string,
    patch: Partial<Omit<PMChecklist, 'id' | 'createdAt'>>
  ) => {
    setChecklists((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    addToast('Checklist updated.');
  };

  const toggleChecklistStep = (checklistId: string, stepId: string) => {
    setChecklists((prev) =>
      prev.map((c) => {
        if (c.id !== checklistId) return c;
        return {
          ...c,
          steps: c.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s)),
        };
      })
    );
  };

  const addChecklistStep = (checklistId: string, label: string) => {
    const cleaned = label.trim();
    if (!cleaned) return;
    const step: ChecklistStep = {
      id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      label: cleaned,
      done: false,
    };
    setChecklists((prev) =>
      prev.map((c) => (c.id === checklistId ? { ...c, steps: [...c.steps, step] } : c))
    );
  };

  const deleteChecklistStep = (checklistId: string, stepId: string) => {
    setChecklists((prev) =>
      prev.map((c) =>
        c.id === checklistId
          ? { ...c, steps: c.steps.filter((s) => s.id !== stepId) }
          : c
      )
    );
  };

  const deleteChecklist = (id: string) => {
    const target = checklists.find((c) => c.id === id);
    setChecklists((prev) => prev.filter((c) => c.id !== id));
    if (target) {
      addToast(`Checklist "${target.title}" deleted.`, 'info');
    }
  };

  // Time Logs CRUD
  const addTimeLog = (input: Omit<TimeLog, 'id' | 'createdAt'>): TimeLog => {
    const id = generateNextId(
      'LOG',
      timeLogs.map((l) => l.id),
      101
    );
    const created: TimeLog = {
      ...input,
      id,
      createdAt: new Date().toISOString(),
    };
    setTimeLogs((prev) => [created, ...prev]);
    logActivity('Time logged', `${created.hours}h recorded`);
    addToast(`Logged ${created.hours}h.`);
    return created;
  };

  const deleteTimeLog = (id: string) => {
    setTimeLogs((prev) => prev.filter((l) => l.id !== id));
    addToast('Time entry deleted.', 'info');
  };

  // Team Members CRUD
  const addTeamMember = (input: Omit<TeamMember, 'id' | 'createdAt'>): TeamMember => {
    const id = generateNextId(
      'MEM',
      teamMembers.map((m) => m.id),
      101
    );
    const created: TeamMember = {
      ...input,
      id,
      createdAt: new Date().toISOString(),
    };
    setTeamMembers((prev) => [created, ...prev]);
    logActivity('Team member added', `${created.fullName} · ${created.role}`);
    addToast(`${created.fullName} added to the team.`);
    return created;
  };

  const updateTeamMember = (
    id: string,
    patch: Partial<Omit<TeamMember, 'id' | 'createdAt'>>
  ) => {
    setTeamMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    addToast('Team member updated.');
  };

  const deleteTeamMember = (id: string) => {
    const target = teamMembers.find((m) => m.id === id);
    setTeamMembers((prev) => prev.filter((m) => m.id !== id));
    setTasks((prev) =>
      prev.map((t) => (t.assigneeId === id ? { ...t, assigneeId: undefined } : t))
    );
    setProjects((prev) =>
      prev.map((p) => (p.leadMemberId === id ? { ...p, leadMemberId: undefined } : p))
    );
    if (target) {
      logActivity('Team member removed', target.fullName);
      addToast(`${target.fullName} removed.`, 'info');
    }
  };

  // Backup / Restore / Clear
  const exportSnapshot = (): PMDatabaseSnapshot =>
    pmStorage.createSnapshot({
      settings,
      projects,
      tasks,
      milestones,
      checklists,
      timeLogs,
      teamMembers,
      activities,
    });

  const importSnapshot = (raw: unknown): { ok: boolean; error?: string } => {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, error: 'Invalid backup file format.' };
    }
    const obj = raw as Partial<PMDatabaseSnapshot>;
    if (!Array.isArray(obj.projects) || !Array.isArray(obj.tasks)) {
      return { ok: false, error: 'Backup file is missing Project Hub tables.' };
    }
    const nextSettings: PMSettings = {
      ...DEFAULT_PM_SETTINGS,
      ...(obj.settings || {}),
    };
    setSettings(nextSettings);
    setProjects(obj.projects);
    setTasks(obj.tasks);
    setMilestones(Array.isArray(obj.milestones) ? obj.milestones : []);
    setChecklists(Array.isArray(obj.checklists) ? obj.checklists : []);
    setTimeLogs(Array.isArray(obj.timeLogs) ? obj.timeLogs : []);
    setTeamMembers(Array.isArray(obj.teamMembers) ? obj.teamMembers : []);
    setActivities(Array.isArray(obj.activities) ? obj.activities : []);
    addToast('Workspace backup restored.');
    return { ok: true };
  };

  const clearAllData = () => {
    pmStorage.clearAll();
    setSettings(DEFAULT_PM_SETTINGS);
    setProjects([]);
    setTasks([]);
    setMilestones([]);
    setChecklists([]);
    setTimeLogs([]);
    setTeamMembers([]);
    setActivities([]);
    setSelectedProjectFilter('ALL');
    addToast('All Project Hub data cleared.', 'info');
  };

  return (
    <PMContext.Provider
      value={{
        activeNav,
        setActiveNav,
        selectedProjectFilter,
        setSelectedProjectFilter,
        settings,
        updateSettings,
        projects,
        tasks,
        milestones,
        checklists,
        timeLogs,
        teamMembers,
        activities,
        toasts,
        addToast,
        dismissToast,
        addProject,
        updateProject,
        deleteProject,
        addTask,
        updateTask,
        moveTaskStatus,
        toggleSubtask,
        addSubtask,
        deleteTask,
        addMilestone,
        updateMilestone,
        setMilestoneStatus,
        deleteMilestone,
        addChecklist,
        updateChecklist,
        toggleChecklistStep,
        addChecklistStep,
        deleteChecklistStep,
        deleteChecklist,
        addTimeLog,
        deleteTimeLog,
        addTeamMember,
        updateTeamMember,
        deleteTeamMember,
        exportSnapshot,
        importSnapshot,
        clearAllData,
      }}
    >
      {children}
    </PMContext.Provider>
  );
};

export function usePM(): PMContextValue {
  const ctx = useContext(PMContext);
  if (!ctx) {
    throw new Error('usePM must be used inside PMProvider');
  }
  return ctx;
}
