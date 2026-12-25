import React from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Loader2,
  X,
  AlertTriangle,
  Check,
  Trash2,
  RefreshCw,
} from 'lucide-react';

/**
 * Official Google Sign-In button following Google Identity branding guidelines.
 */
export const GoogleCalendarConnectButton: React.FC<{
  onClick: () => void;
  loading?: boolean;
  label?: string;
  compact?: boolean;
}> = ({
  onClick,
  loading = false,
  label = 'Sign in with Google',
  compact = false,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={loading}
    className={`inline-flex items-center justify-center gap-2.5 rounded-xl bg-white hover:bg-[#f8faff] active:bg-[#f1f5f9] text-[#1f1f1f] border border-[#dadce0] shadow-2xs font-medium transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap shrink-0 ${
      compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs sm:text-[13px]'
    }`}
  >
    {loading ? (
      <Loader2 className="w-4 h-4 animate-spin text-slate-600 shrink-0" />
    ) : (
      <svg
        className="w-4 h-4 shrink-0"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
        />
        <path
          fill="#34A853"
          d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
        />
        <path
          fill="#EA4335"
          d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
        />
      </svg>
    )}
    <span>{loading ? 'Connecting...' : label}</span>
  </button>
);

export interface GoogleCalendarPreviewItem {
  title: string;
  date: string;
  time?: string;
  location?: string;
  reminderNote?: string;
}

export interface GoogleCalendarConfirmRequest {
  mode: 'create' | 'update' | 'bulk-create' | 'delete';
  title: string;
  description: string;
  items: GoogleCalendarPreviewItem[];
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

interface GoogleCalendarConfirmModalProps {
  request: GoogleCalendarConfirmRequest | null;
  accountEmail: string | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Explicit user-confirmation dialog required before any mutating or destructive
 * Google Calendar operation (create, update, bulk sync, or delete).
 */
export const GoogleCalendarConfirmModal: React.FC<
  GoogleCalendarConfirmModalProps
> = ({
  request,
  accountEmail,
  isSubmitting,
  errorMessage,
  onCancel,
  onConfirm,
}) => {
  if (!request) return null;

  const isDelete = request.mode === 'delete';
  const isUpdate = request.mode === 'update';

  return (
    <div
      onClick={() => {
        if (!isSubmitting) onCancel();
      }}
      className="fixed inset-0 z-[70] bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-modal rounded-3xl max-w-md w-full p-5 space-y-4 text-slate-900 dark:text-slate-100"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                isDelete
                  ? 'bg-rose-50 text-rose-600'
                  : 'bg-slate-900 text-white'
              }`}
            >
              {isDelete ? (
                <Trash2 className="w-4 h-4" />
              ) : isUpdate ? (
                <RefreshCw className="w-4 h-4" />
              ) : (
                <Calendar className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {request.title}
              </h3>
              {accountEmail && (
                <p className="text-[11px] text-slate-500 truncate">
                  Google Calendar · {accountEmail}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer disabled:opacity-50"
            aria-label="Close confirmation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary */}
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {request.description}
        </p>

        {/* Exact Event Preview List */}
        <div className="max-h-56 overflow-y-auto divide-y divide-slate-200/70 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 px-3.5">
          {request.items.map((item, idx) => (
            <div key={`${item.title}-${idx}`} className="py-2.5 space-y-1">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {item.title}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  <span>{item.date}</span>
                </span>
                {item.time && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>{item.time}</span>
                    </span>
                  </>
                )}
                {item.location && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 font-sans">
                      <MapPin className="w-3 h-3" />
                      <span className="truncate max-w-[180px]">
                        {item.location}
                      </span>
                    </span>
                  </>
                )}
              </div>
              {item.reminderNote && !isDelete && (
                <div className="text-[10px] text-slate-500">
                  {item.reminderNote}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Error feedback */}
        {errorMessage && (
          <div className="flex items-start gap-2 text-xs text-rose-700 bg-rose-50/90 border border-rose-200 rounded-xl p-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Explicit Cancel / Confirm Actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-60 ${
              isDelete
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-[#3a4149] hover:bg-black'
            }`}
          >
            {isSubmitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isDelete ? (
              <Trash2 className="w-3.5 h-3.5" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            <span>{isSubmitting ? 'Working...' : request.confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
