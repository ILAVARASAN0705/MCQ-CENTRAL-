import { onAuthStateChanged, signInWithPopup } from 'firebase/auth';
import { auth, GoogleAuthProvider } from '../firebase';

/**
 * Least-privilege scope for viewing, creating, updating, and deleting
 * events on the user's primary Google Calendar.
 */
export const GOOGLE_CALENDAR_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
];

const CALENDAR_EVENTS_API =
  'https://www.googleapis.com/calendar/v3/calendars/primary/events';

export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  date: string; // YYYY-MM-DD in local time
  startTime: string; // HH:mm in local time
  endTime: string; // HH:mm in local time
  isAllDay: boolean;
  startIso: string;
  endIso: string;
  status?: string;
}

export interface GoogleCalendarWritePayload {
  summary: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm (24h)
  durationMinutes?: number;
  location?: string;
  description?: string;
  reminderMinutes?: number[];
}

export interface GoogleCalendarAuthState {
  isConnected: boolean;
  accountEmail: string | null;
  accountName: string | null;
  lastSyncedAt: number | null;
}

export class GoogleCalendarError extends Error {
  code: 'NOT_CONNECTED' | 'TOKEN_EXPIRED' | 'INSUFFICIENT_SCOPE' | 'API_ERROR' | 'POPUP_CANCELLED';

  constructor(
    message: string,
    code: GoogleCalendarError['code'] = 'API_ERROR'
  ) {
    super(message);
    this.name = 'GoogleCalendarError';
    this.code = code;
  }
}

// ============================================================================
// STRICT IN-MEMORY TOKEN & EVENT CACHE (Never persisted to localStorage)
// ============================================================================
let cachedAccessToken: string | null = null;
let cachedAccountEmail: string | null = null;
let cachedAccountName: string | null = null;
let cachedEvents: GoogleCalendarEvent[] = [];
let cachedLastSyncedAt: number | null = null;

type AuthListener = (state: GoogleCalendarAuthState) => void;
type EventsListener = (events: GoogleCalendarEvent[]) => void;

const authListeners = new Set<AuthListener>();
const eventsListeners = new Set<EventsListener>();

const emitAuthState = () => {
  const snapshot = getGoogleCalendarAuthState();
  authListeners.forEach((listener) => listener(snapshot));
};

const emitEvents = () => {
  const snapshot = [...cachedEvents];
  eventsListeners.forEach((listener) => listener(snapshot));
};

export const clearGoogleCalendarSession = () => {
  cachedAccessToken = null;
  cachedAccountEmail = null;
  cachedAccountName = null;
  cachedEvents = [];
  cachedLastSyncedAt = null;
  emitAuthState();
  emitEvents();
};

// Automatically clear in-memory OAuth token whenever the user signs out of Firebase
onAuthStateChanged(auth, (user) => {
  if (!user && cachedAccessToken) {
    clearGoogleCalendarSession();
  }
});

export const getGoogleCalendarAuthState = (): GoogleCalendarAuthState => ({
  isConnected: Boolean(cachedAccessToken),
  accountEmail: cachedAccountEmail,
  accountName: cachedAccountName,
  lastSyncedAt: cachedLastSyncedAt,
});

export const getCachedGoogleCalendarEvents = (): GoogleCalendarEvent[] => [
  ...cachedEvents,
];

export const subscribeGoogleCalendarAuth = (
  listener: AuthListener
): (() => void) => {
  authListeners.add(listener);
  listener(getGoogleCalendarAuthState());
  return () => {
    authListeners.delete(listener);
  };
};

export const subscribeGoogleCalendarEvents = (
  listener: EventsListener
): (() => void) => {
  eventsListeners.add(listener);
  listener(getCachedGoogleCalendarEvents());
  return () => {
    eventsListeners.delete(listener);
  };
};

// ============================================================================
// DATE & RFC3339 HELPERS (Local Timezone Aware)
// ============================================================================
const getLocalTimeZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

const pad2 = (n: number): string => String(n).padStart(2, '0');

const formatLocalDateKey = (d: Date): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

const formatLocalTime24 = (d: Date): string =>
  `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

const normalizeTime24 = (rawTime?: string): string => {
  if (!rawTime) return '10:00';
  const trimmed = rawTime.trim();
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const h = Math.min(23, Math.max(0, Number(match24[1])));
    const m = Math.min(59, Math.max(0, Number(match24[2])));
    return `${pad2(h)}:${pad2(m)}`;
  }
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    let h = Number(match12[1]) % 12;
    const m = Math.min(59, Math.max(0, Number(match12[2])));
    if (match12[3].toUpperCase() === 'PM') h += 12;
    return `${pad2(h)}:${pad2(m)}`;
  }
  return '10:00';
};

const toRfc3339Local = (dateStr: string, timeStr: string, addMinutes = 0): string => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = normalizeTime24(timeStr).split(':').map(Number);
  const dt = new Date(
    y || new Date().getFullYear(),
    (m || 1) - 1,
    d || 1,
    hh || 9,
    (mm || 0) + addMinutes,
    0
  );

  const offsetMin = -dt.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const absOff = Math.abs(offsetMin);
  const offH = pad2(Math.floor(absOff / 60));
  const offM = pad2(absOff % 60);

  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}T${pad2(dt.getHours())}:${pad2(dt.getMinutes())}:00${sign}${offH}:${offM}`;
};

interface RawGoogleCalendarEvent {
  id?: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  status?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

const normalizeGoogleEvent = (
  raw: RawGoogleCalendarEvent
): GoogleCalendarEvent | null => {
  if (!raw.id || raw.status === 'cancelled') return null;

  const isAllDay = Boolean(raw.start?.date && !raw.start?.dateTime);
  if (isAllDay && raw.start?.date) {
    return {
      id: raw.id,
      summary: raw.summary?.trim() || '(Untitled Event)',
      description: raw.description,
      location: raw.location,
      htmlLink: raw.htmlLink,
      date: raw.start.date,
      startTime: '09:00',
      endTime: '10:00',
      isAllDay: true,
      startIso: raw.start.date,
      endIso: raw.end?.date || raw.start.date,
      status: raw.status,
    };
  }

  const startIso = raw.start?.dateTime;
  if (!startIso) return null;

  const startDate = new Date(startIso);
  if (Number.isNaN(startDate.getTime())) return null;

  const endIso = raw.end?.dateTime || startIso;
  const endDate = new Date(endIso);

  return {
    id: raw.id,
    summary: raw.summary?.trim() || '(Untitled Event)',
    description: raw.description,
    location: raw.location,
    htmlLink: raw.htmlLink,
    date: formatLocalDateKey(startDate),
    startTime: formatLocalTime24(startDate),
    endTime: Number.isNaN(endDate.getTime())
      ? formatLocalTime24(startDate)
      : formatLocalTime24(endDate),
    isAllDay: false,
    startIso,
    endIso,
    status: raw.status,
  };
};

// ============================================================================
// AUTHENTICATION (Client-Side Popup using Existing Firebase Auth Instance)
// ============================================================================
export const connectGoogleCalendar = async (): Promise<GoogleCalendarAuthState> => {
  const provider = new GoogleAuthProvider();
  GOOGLE_CALENDAR_SCOPES.forEach((scope) => provider.addScope(scope));
  provider.setCustomParameters({
    prompt: 'consent',
  });

  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken || null;

    if (!accessToken) {
      throw new GoogleCalendarError(
        'Google sign-in succeeded, but no Calendar access token was returned. Please try again and approve Calendar access.',
        'INSUFFICIENT_SCOPE'
      );
    }

    cachedAccessToken = accessToken;
    cachedAccountEmail = result.user.email || null;
    cachedAccountName = result.user.displayName || null;
    emitAuthState();

    // Immediately pull upcoming events (read-only) so conflicts & agenda are live
    await fetchGoogleCalendarEvents({ forceRefresh: true });
    return getGoogleCalendarAuthState();
  } catch (err: unknown) {
    if (err instanceof GoogleCalendarError) throw err;
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: string }).code)
        : '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new GoogleCalendarError(
        'Google sign-in popup was closed before completing.',
        'POPUP_CANCELLED'
      );
    }
    if (code === 'auth/popup-blocked') {
      throw new GoogleCalendarError(
        'Sign-in popup was blocked by your browser. Please allow popups for this page and try again.',
        'API_ERROR'
      );
    }
    throw new GoogleCalendarError(
      err instanceof Error
        ? err.message
        : 'Unable to connect Google Calendar right now.',
      'API_ERROR'
    );
  }
};

export const disconnectGoogleCalendar = () => {
  clearGoogleCalendarSession();
};

// ============================================================================
// CORE REST HELPER
// ============================================================================
const calendarFetch = async <T>(
  url: string,
  init: RequestInit = {}
): Promise<T> => {
  if (!cachedAccessToken) {
    throw new GoogleCalendarError(
      'Please connect your Google Calendar first.',
      'NOT_CONNECTED'
    );
  }

  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${cachedAccessToken}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, { ...init, headers });

  if (response.status === 401) {
    clearGoogleCalendarSession();
    throw new GoogleCalendarError(
      'Your Google Calendar session expired. Please reconnect with Google.',
      'TOKEN_EXPIRED'
    );
  }

  if (response.status === 403) {
    const errText = await response.text().catch(() => '');
    if (errText.toLowerCase().includes('insufficient') || errText.toLowerCase().includes('scope')) {
      clearGoogleCalendarSession();
      throw new GoogleCalendarError(
        'Calendar permission was not granted. Please reconnect and allow Google Calendar access.',
        'INSUFFICIENT_SCOPE'
      );
    }
    throw new GoogleCalendarError(
      'Google Calendar denied access to this action.',
      'API_ERROR'
    );
  }

  if (response.status === 204 || response.status === 410) {
    return undefined as unknown as T;
  }

  if (!response.ok) {
    const errJson = await response.json().catch(() => null);
    const msg =
      errJson?.error?.message ||
      `Google Calendar request failed (${response.status}).`;
    throw new GoogleCalendarError(msg, 'API_ERROR');
  }

  return (await response.json()) as T;
};

// ============================================================================
// READ: LIST UPCOMING EVENTS (For Agenda Sync & Double-Booking Detection)
// ============================================================================
export const fetchGoogleCalendarEvents = async (options?: {
  daysBack?: number;
  daysForward?: number;
  maxResults?: number;
  forceRefresh?: boolean;
}): Promise<GoogleCalendarEvent[]> => {
  const {
    daysBack = 7,
    daysForward = 120,
    maxResults = 150,
    forceRefresh = false,
  } = options || {};

  if (!cachedAccessToken) {
    throw new GoogleCalendarError(
      'Please connect your Google Calendar first.',
      'NOT_CONNECTED'
    );
  }

  if (
    !forceRefresh &&
    cachedLastSyncedAt &&
    Date.now() - cachedLastSyncedAt < 15_000 &&
    cachedEvents.length > 0
  ) {
    return getCachedGoogleCalendarEvents();
  }

  const now = new Date();
  const minDate = new Date(now);
  minDate.setDate(now.getDate() - daysBack);
  minDate.setHours(0, 0, 0, 0);

  const maxDate = new Date(now);
  maxDate.setDate(now.getDate() + daysForward);
  maxDate.setHours(23, 59, 59, 999);

  const params = new URLSearchParams({
    singleEvents: 'true',
    orderBy: 'startTime',
    timeMin: minDate.toISOString(),
    timeMax: maxDate.toISOString(),
    maxResults: String(maxResults),
  });

  const data = await calendarFetch<{ items?: RawGoogleCalendarEvent[] }>(
    `${CALENDAR_EVENTS_API}?${params.toString()}`
  );

  const normalized = (data.items || [])
    .map(normalizeGoogleEvent)
    .filter((item): item is GoogleCalendarEvent => Boolean(item));

  cachedEvents = normalized;
  cachedLastSyncedAt = Date.now();
  emitAuthState();
  emitEvents();

  return getCachedGoogleCalendarEvents();
};

// ============================================================================
// MUTATIONS (Caller MUST obtain explicit user confirmation before invoking!)
// ============================================================================
const buildGoogleEventRequestBody = (payload: GoogleCalendarWritePayload) => {
  const timeZone = getLocalTimeZone();
  const duration = Math.max(15, payload.durationMinutes || 60);
  const reminderList =
    payload.reminderMinutes && payload.reminderMinutes.length > 0
      ? payload.reminderMinutes
      : [1440, 60]; // 1 day + 1 hour popup reminder

  return {
    summary: payload.summary.trim(),
    location: payload.location?.trim() || undefined,
    description: payload.description?.trim() || undefined,
    start: {
      dateTime: toRfc3339Local(payload.date, payload.startTime, 0),
      timeZone,
    },
    end: {
      dateTime: toRfc3339Local(payload.date, payload.startTime, duration),
      timeZone,
    },
    reminders: {
      useDefault: false,
      overrides: reminderList.map((minutes) => ({
        method: 'popup',
        minutes,
      })),
    },
  };
};

export const createGoogleCalendarEvent = async (
  payload: GoogleCalendarWritePayload
): Promise<GoogleCalendarEvent> => {
  const created = await calendarFetch<RawGoogleCalendarEvent>(
    CALENDAR_EVENTS_API,
    {
      method: 'POST',
      body: JSON.stringify(buildGoogleEventRequestBody(payload)),
    }
  );

  const normalized = normalizeGoogleEvent(created);
  if (!normalized) {
    throw new GoogleCalendarError(
      'Event was created, but Google Calendar returned an unexpected response.',
      'API_ERROR'
    );
  }

  cachedEvents = [...cachedEvents.filter((e) => e.id !== normalized.id), normalized].sort(
    (a, b) => a.startIso.localeCompare(b.startIso)
  );
  cachedLastSyncedAt = Date.now();
  emitEvents();
  emitAuthState();
  return normalized;
};

export const updateGoogleCalendarEvent = async (
  eventId: string,
  payload: GoogleCalendarWritePayload
): Promise<GoogleCalendarEvent> => {
  const updated = await calendarFetch<RawGoogleCalendarEvent>(
    `${CALENDAR_EVENTS_API}/${encodeURIComponent(eventId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(buildGoogleEventRequestBody(payload)),
    }
  );

  const normalized = normalizeGoogleEvent(updated);
  if (!normalized) {
    throw new GoogleCalendarError(
      'Event was updated, but Google Calendar returned an unexpected response.',
      'API_ERROR'
    );
  }

  cachedEvents = [...cachedEvents.filter((e) => e.id !== normalized.id), normalized].sort(
    (a, b) => a.startIso.localeCompare(b.startIso)
  );
  cachedLastSyncedAt = Date.now();
  emitEvents();
  emitAuthState();
  return normalized;
};

export const deleteGoogleCalendarEvent = async (
  eventId: string
): Promise<void> => {
  try {
    await calendarFetch<void>(
      `${CALENDAR_EVENTS_API}/${encodeURIComponent(eventId)}`,
      { method: 'DELETE' }
    );
  } catch (err) {
    // If already deleted in Google Calendar, treat cleanly as unlinked
    if (
      err instanceof GoogleCalendarError &&
      err.message.includes('404')
    ) {
      // continue cleanup
    } else {
      throw err;
    }
  }

  cachedEvents = cachedEvents.filter((e) => e.id !== eventId);
  cachedLastSyncedAt = Date.now();
  emitEvents();
  emitAuthState();
};

// ============================================================================
// OPTIMIZATION UTILITIES: DOUBLE-BOOKING DETECTION & CLEAN PAYLOAD BUILDERS
// ============================================================================
export const findDateConflicts = (
  googleEvents: GoogleCalendarEvent[],
  targetDate: string,
  excludeGoogleEventId?: string
): GoogleCalendarEvent[] => {
  if (!targetDate) return [];
  return googleEvents.filter(
    (ev) => ev.date === targetDate && ev.id !== excludeGoogleEventId
  );
};

export const buildEventManagementCalendarPayload = (sub: {
  title: string;
  eventType?: string;
  clientName?: string;
  date: string;
  startTime?: string;
  time?: string;
  venueName?: string;
  placeAddress?: string;
  status?: string;
  notes?: string;
}): GoogleCalendarWritePayload => {
  const locationParts = [sub.venueName, sub.placeAddress]
    .map((v) => v?.trim())
    .filter(Boolean);
  const uniqueLocation = Array.from(new Set(locationParts)).join(', ');

  // Intentionally omits private Owner financial totals (Advance/Balance ₹)
  const descLines = [
    sub.eventType ? `Category: ${sub.eventType}` : '',
    sub.status ? `Booking Status: ${sub.status}` : '',
    sub.clientName ? `Event Giver: ${sub.clientName}` : '',
    uniqueLocation ? `Venue: ${uniqueLocation}` : '',
    sub.notes ? `Notes: ${sub.notes}` : '',
    'Synced from WeSphere Event Management',
  ].filter(Boolean);

  return {
    summary: sub.eventType ? `${sub.title} · ${sub.eventType}` : sub.title,
    date: sub.date,
    startTime: normalizeTime24(sub.startTime || sub.time || '10:00'),
    durationMinutes: 180, // 3-hour default event block
    location: uniqueLocation || undefined,
    description: descLines.join('\n'),
    reminderMinutes: [1440, 120], // 1 day + 2 hours before event
  };
};
