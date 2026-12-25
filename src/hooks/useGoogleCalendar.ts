import { useState, useEffect, useCallback } from 'react';
import {
  connectGoogleCalendar,
  disconnectGoogleCalendar,
  fetchGoogleCalendarEvents,
  getCachedGoogleCalendarEvents,
  getGoogleCalendarAuthState,
  GoogleCalendarError,
  subscribeGoogleCalendarAuth,
  subscribeGoogleCalendarEvents,
  type GoogleCalendarAuthState,
  type GoogleCalendarEvent,
} from '../services/googleCalendarService';
import type { GoogleCalendarConfirmRequest } from '../components/GoogleCalendarConfirmModal';

export function useGoogleCalendar() {
  const [authState, setAuthState] = useState<GoogleCalendarAuthState>(() =>
    getGoogleCalendarAuthState()
  );
  const [googleEvents, setGoogleEvents] = useState<GoogleCalendarEvent[]>(() =>
    getCachedGoogleCalendarEvents()
  );
  const [isConnecting, setIsConnecting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [pendingConfirm, setPendingConfirm] =
    useState<GoogleCalendarConfirmRequest | null>(null);
  const [isConfirmSubmitting, setIsConfirmSubmitting] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  useEffect(() => {
    const unsubAuth = subscribeGoogleCalendarAuth(setAuthState);
    const unsubEvents = subscribeGoogleCalendarEvents(setGoogleEvents);
    return () => {
      unsubAuth();
      unsubEvents();
    };
  }, []);

  const clearFeedback = useCallback(() => {
    setErrorMessage(null);
    setStatusMessage(null);
  }, []);

  const connect = useCallback(async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsConnecting(true);
    try {
      const next = await connectGoogleCalendar();
      setStatusMessage(
        next.accountEmail
          ? `Connected to Google Calendar (${next.accountEmail})`
          : 'Connected to Google Calendar'
      );
      return true;
    } catch (err) {
      if (err instanceof GoogleCalendarError && err.code === 'POPUP_CANCELLED') {
        return false;
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to connect to Google Calendar.'
      );
      return false;
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    disconnectGoogleCalendar();
    setErrorMessage(null);
    setStatusMessage('Disconnected from Google Calendar.');
  }, []);

  const refreshEvents = useCallback(async () => {
    setErrorMessage(null);
    setIsRefreshing(true);
    try {
      const list = await fetchGoogleCalendarEvents({ forceRefresh: true });
      setStatusMessage(`Synced ${list.length} events from Google Calendar.`);
      return list;
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to refresh Google Calendar events.'
      );
      return null;
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const requestConfirm = useCallback(
    (req: GoogleCalendarConfirmRequest) => {
      setConfirmError(null);
      setPendingConfirm(req);
    },
    []
  );

  const cancelConfirm = useCallback(() => {
    if (isConfirmSubmitting) return;
    setConfirmError(null);
    setPendingConfirm(null);
  }, [isConfirmSubmitting]);

  const executeConfirm = useCallback(async () => {
    if (!pendingConfirm || isConfirmSubmitting) return;
    setConfirmError(null);
    setIsConfirmSubmitting(true);
    try {
      await pendingConfirm.onConfirm();
      setPendingConfirm(null);
    } catch (err) {
      setConfirmError(
        err instanceof Error
          ? err.message
          : 'Google Calendar operation failed. Please try again.'
      );
    } finally {
      setIsConfirmSubmitting(false);
    }
  }, [pendingConfirm, isConfirmSubmitting]);

  return {
    authState,
    googleEvents,
    isConnecting,
    isRefreshing,
    errorMessage,
    statusMessage,
    setStatusMessage,
    setErrorMessage,
    clearFeedback,
    connect,
    disconnect,
    refreshEvents,
    pendingConfirm,
    isConfirmSubmitting,
    confirmError,
    requestConfirm,
    cancelConfirm,
    executeConfirm,
  };
}
