export type PMNavSection =
  | 'overview'
  | 'projects'
  | 'board'
  | 'milestones'
  | 'checklists'
  | 'time-logs'
  | 'team'
  | 'reports'
  | 'settings';

export type ProjectStatus = 'Planning' | 'Active' | 'On Hold' | 'Completed';

export type TaskStatus = 'Backlog' | 'To Do' | 'In Progress' | 'In Review' | 'Done';

export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Urgent';

export type MilestoneStatus = 'Upcoming' | 'In Progress' | 'Completed';

export type MemberStatus = 'Active' | 'Away' | 'Inactive';

export type ChecklistCategory =
  | 'Sprint Prep'
  | 'Release'
  | 'Design Review'
  | 'QA Testing'
  | 'Onboarding'
  | 'Operations';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'AUD' | 'CAD';

export type DateFormatOption = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';

export type ThemeMode = 'light' | 'dark';

export interface Project {
  id: string;
  code: string;
  name: string;
  clientOrOwner: string;
  description: string;
  status: ProjectStatus;
  priority: PriorityLevel;
  startDate: string; // YYYY-MM-DD
  targetDate: string; // YYYY-MM-DD
  budget: number;
  leadMemberId?: string;
  createdAt: string;
}

export interface SubTaskItem {
  id: string;
  label: string;
  done: boolean;
}

export interface PMTask {
  id: string;
  projectId?: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: PriorityLevel;
  assigneeId?: string;
  dueDate: string; // YYYY-MM-DD
  estimatedHours: number;
  tags: string[];
  subtasks: SubTaskItem[];
  createdAt: string;
}

export interface Milestone {
  id: string;
  projectId?: string;
  title: string;
  description: string;
  dueDate: string; // YYYY-MM-DD
  status: MilestoneStatus;
  ownerId?: string;
  createdAt: string;
}

export interface ChecklistStep {
  id: string;
  label: string;
  done: boolean;
}

export interface PMChecklist {
  id: string;
  projectId?: string;
  title: string;
  description: string;
  category: ChecklistCategory;
  dueDate?: string; // YYYY-MM-DD
  steps: ChecklistStep[];
  createdAt: string;
}

export interface TimeLog {
  id: string;
  projectId?: string;
  taskId?: string;
  memberId?: string;
  date: string; // YYYY-MM-DD
  hours: number;
  hourlyRate: number;
  billable: boolean;
  notes: string;
  createdAt: string;
}

export interface TeamMember {
  id: string;
  fullName: string;
  role: string;
  department: string;
  email: string;
  phone: string;
  weeklyCapacityHours: number;
  hourlyRate: number;
  status: MemberStatus;
  createdAt: string;
}

export interface PMActivityLog {
  id: string;
  title: string;
  description: string;
  timestamp: string; // ISO string
}

export interface PMSettings {
  appName: string;
  organizationName: string;
  currency: CurrencyCode;
  dateFormat: DateFormatOption;
  theme: ThemeMode;
}

export interface PMDatabaseSnapshot {
  version: number;
  exportedAt: string;
  settings: PMSettings;
  projects: Project[];
  tasks: PMTask[];
  milestones: Milestone[];
  checklists: PMChecklist[];
  timeLogs: TimeLog[];
  teamMembers: TeamMember[];
  activities: PMActivityLog[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export const PROJECT_STATUSES: ProjectStatus[] = [
  'Planning',
  'Active',
  'On Hold',
  'Completed',
];

export const TASK_STATUSES: TaskStatus[] = [
  'Backlog',
  'To Do',
  'In Progress',
  'In Review',
  'Done',
];

export const PRIORITY_LEVELS: PriorityLevel[] = [
  'Low',
  'Medium',
  'High',
  'Urgent',
];

export const MILESTONE_STATUSES: MilestoneStatus[] = [
  'Upcoming',
  'In Progress',
  'Completed',
];

export const MEMBER_STATUSES: MemberStatus[] = [
  'Active',
  'Away',
  'Inactive',
];

export const CHECKLIST_CATEGORIES: ChecklistCategory[] = [
  'Sprint Prep',
  'Release',
  'Design Review',
  'QA Testing',
  'Onboarding',
  'Operations',
];
