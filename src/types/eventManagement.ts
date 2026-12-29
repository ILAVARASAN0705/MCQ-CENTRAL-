import type { EventAccessRole } from '../hooks/useEventTeamAccess';

export type EventCategory =
  | 'Wedding'
  | 'Conference'
  | 'Reception'
  | 'Corporate'
  | 'Concert & Show'
  | 'Workshop';

export type EventStatus = 'Upcoming' | 'Live' | 'Completed' | 'Draft';

export interface EventScheduleSession {
  id: string;
  time: string;
  endTime: string;
  title: string;
  owner: string;
  location: string;
  date: string;
}

export interface EventGuestAttendee {
  id: string;
  name: string;
  phone: string;
  email: string;
  group: string;
  rsvpStatus: 'Confirmed' | 'Pending' | 'Declined';
  guestsCount: number;
  checkedIn: boolean;
  checkedInAt?: string;
  ticketCode: string;
}

export interface EventBudgetItem {
  id: string;
  item: string;
  category:
    | 'Venue'
    | 'Catering'
    | 'Decor & Lighting'
    | 'Photography'
    | 'Music & Entertainment'
    | 'Logistics';
  vendorName: string;
  vendorPhone: string;
  amount: number;
  paidAmount: number;
  status: 'Paid' | 'Advance Paid' | 'Pending';
}

export type ChecklistTimePreset =
  | ''
  | '15m'
  | '30m'
  | '60m'
  | '120m'
  | '240m'
  | 'custom';

export interface EventTaskItem {
  id: string;
  title: string;
  assignee: string;
  assigneeRole?: string;
  projectId?: string;
  projectName?: string;
  dueTime: string;
  deadlineAt?: string;
  completed: boolean;
  category: string;
}

export interface EventAssignedTaskItem {
  id: string;
  title: string;
  assignee: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'To Do' | 'In Progress' | 'Done';
  dueDate: string;
}

export type EventShippingStatus = 'preparing' | 'ready' | 'shipped';

export interface EventProjectItem {
  id: string;
  name: string;
  lead: string;
  manager?: string;
  managerUid?: string;
  workers?: string[];
  status: 'Active' | 'Planning' | 'Completed';
  shippingStatus?: EventShippingStatus;
  progress: number;
  deadline: string;
  summary: string;
}

export type GaragePermission = 'view' | 'tools';

export interface EventTeamMemberItem {
  id: string;
  name: string;
  role: string;
  category: string;
  department: string;
  phone: string;
  availability: 'On Site' | 'Available' | 'Busy';
  memberUid?: string;
  email?: string;
  garagePermission?: GaragePermission;
}

export interface EventVenueItem {
  id: string;
  name: string;
  city: string;
  address: string;
  capacity: number;
  bookedDate: string;
  contactPerson: string;
  contactPhone: string;
  rentalCost: number;
  status: 'Confirmed' | 'Shortlisted' | 'Visited';
  isPrimary?: boolean;
}

export interface SubEventItem {
  id: string;
  title: string;
  eventType: string;
  clientName?: string;
  date: string;
  startTime: string;
  time: string;
  venueName: string;
  placeAddress?: string;
  expectedGuests: number;
  totalAmount?: number;
  advancePaid?: number;
  status: 'Confirmed' | 'Planning' | 'Completed';
  notes: string;
  movedToProjectId?: string;
  googleCalendarEventId?: string;
  googleCalendarHtmlLink?: string;
}

export interface ChatNoteEntry {
  id: string;
  channel: EventChannelId;
  text: string;
  timestamp: string;
}

export type EventActivityAction =
  | 'assigned'
  | 'completed'
  | 'reopened'
  | 'created'
  | 'updated'
  | 'status'
  | 'deleted';

export interface EventActivityLogEntry {
  id: string;
  timestamp: string;
  actorRole: EventAccessRole;
  actorName: string;
  channel: EventChannelId;
  action: EventActivityAction;
  title: string;
  detail?: string;
}

export type EventGarageToolHealth =
  | 'Good'
  | 'Need Service'
  | 'Dirty'
  | 'Broken';

export interface EventGarageToolItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  inUseCount?: number;
  status: 'Available' | 'In Use';
  health?: EventGarageToolHealth;
}

export interface EventToolRequestLineItem {
  toolId: string;
  toolName: string;
  quantity: number;
  category?: string;
}

export type EventToolRequestStatus = 'pending' | 'approved' | 'rejected' | 'returned';

export interface EventToolRequestItem {
  id: string;
  projectId: string;
  projectName: string;
  requestedByUid: string;
  requestedByName: string;
  status: EventToolRequestStatus;
  items: EventToolRequestLineItem[];
  note?: string;
  createdAt: string;
  updatedAt?: string;
  decidedAt?: string;
  decidedBy?: string;
  returnedAt?: string;
}

export interface ManagedEventItem {
  id: string;
  title: string;
  subtitle: string;
  category: EventCategory;
  status: EventStatus;
  date: string;
  startTime: string;
  endTime: string;
  venueName: string;
  addressOrLink: string;
  organizer: string;
  totalCapacity: number;
  totalBudgetLimit: number;
  sessions: EventScheduleSession[];
  guests: EventGuestAttendee[];
  budgetItems: EventBudgetItem[];
  tasks: EventTaskItem[];
  assignedTasks?: EventAssignedTaskItem[];
  projects?: EventProjectItem[];
  teamMembers?: EventTeamMemberItem[];
  teamCategories?: string[];
  garageTools?: EventGarageToolItem[];
  venues: EventVenueItem[];
  subEvents: SubEventItem[];
  chatNotes: ChatNoteEntry[];
  activityLogs?: EventActivityLogEntry[];
  toolRequests?: EventToolRequestItem[];
  createdAt: string;
}

export type EventChannelId =
  | 'dashboard'
  | 'checklist'
  | 'tasks'
  | 'projects'
  | 'teams'
  | 'garage'
  | 'calendar'
  | 'upcoming-events'
  | 'guests'
  | 'budget'
  | 'venues';

export type BottomNavTab = 'chats' | 'updates' | 'communities' | 'calls';
