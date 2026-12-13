import {
  Milestone,
  PMActivityLog,
  PMChecklist,
  PMDatabaseSnapshot,
  PMSettings,
  PMTask,
  Project,
  TeamMember,
  TimeLog,
} from '../types/pm';

const STORAGE_KEYS = {
  settings: 'wesphere_pm_settings_v1',
  projects: 'wesphere_pm_projects_v1',
  tasks: 'wesphere_pm_tasks_v1',
  milestones: 'wesphere_pm_milestones_v1',
  checklists: 'wesphere_pm_checklists_v1',
  timeLogs: 'wesphere_pm_timelogs_v1',
  teamMembers: 'wesphere_pm_team_v1',
  activities: 'wesphere_pm_activities_v1',
} as const;

export const DEFAULT_PM_SETTINGS: PMSettings = {
  appName: 'Project Hub',
  organizationName: 'My Workspace',
  currency: 'INR',
  dateFormat: 'DD/MM/YYYY',
  theme: 'light',
};

function purgeLegacyCrmStorage(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('crm_lite_') || k.startsWith('wesphere_crm_'))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore storage access issues
  }
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export interface PMWorkspaceData {
  settings: PMSettings;
  projects: Project[];
  tasks: PMTask[];
  milestones: Milestone[];
  checklists: PMChecklist[];
  timeLogs: TimeLog[];
  teamMembers: TeamMember[];
  activities: PMActivityLog[];
}

export const pmStorage = {
  loadAll(): PMWorkspaceData {
    purgeLegacyCrmStorage();
    return {
      settings: {
        ...DEFAULT_PM_SETTINGS,
        ...readJSON<Partial<PMSettings>>(STORAGE_KEYS.settings, {}),
      },
      projects: readJSON<Project[]>(STORAGE_KEYS.projects, []),
      tasks: readJSON<PMTask[]>(STORAGE_KEYS.tasks, []),
      milestones: readJSON<Milestone[]>(STORAGE_KEYS.milestones, []),
      checklists: readJSON<PMChecklist[]>(STORAGE_KEYS.checklists, []),
      timeLogs: readJSON<TimeLog[]>(STORAGE_KEYS.timeLogs, []),
      teamMembers: readJSON<TeamMember[]>(STORAGE_KEYS.teamMembers, []),
      activities: readJSON<PMActivityLog[]>(STORAGE_KEYS.activities, []),
    };
  },

  saveSettings(settings: PMSettings): void {
    writeJSON(STORAGE_KEYS.settings, settings);
  },

  saveTable<K extends keyof Omit<PMWorkspaceData, 'settings'>>(
    table: K,
    data: PMWorkspaceData[K]
  ): void {
    writeJSON(STORAGE_KEYS[table], data);
  },

  saveAll(data: PMWorkspaceData): void {
    this.saveSettings(data.settings);
    this.saveTable('projects', data.projects);
    this.saveTable('tasks', data.tasks);
    this.saveTable('milestones', data.milestones);
    this.saveTable('checklists', data.checklists);
    this.saveTable('timeLogs', data.timeLogs);
    this.saveTable('teamMembers', data.teamMembers);
    this.saveTable('activities', data.activities);
  },

  clearAll(): void {
    Object.values(STORAGE_KEYS).forEach((key) => {
      try {
        localStorage.removeItem(key);
      } catch {
        // ignore
      }
    });
  },

  createSnapshot(data: PMWorkspaceData): PMDatabaseSnapshot {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      ...data,
    };
  },
};
