import React from 'react';

export interface FloatingNavItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: number;
  avatarInitials?: string;
  avatarBgClass?: string;
  onClick: () => void;
}

interface FloatingPillNavProps {
  items: FloatingNavItem[];
  activeId: string;
  /** 'fixed' anchors to the viewport bottom; 'absolute' anchors inside a relative container (e.g., sidebar pane) */
  positioning?: 'fixed' | 'absolute';
  ariaLabel?: string;
  className?: string;
}

/**
 * Kanso Telegram-inspired Floating Pill Bottom Navigation
 * Detached frosted-white capsule, soft sky-blue active pill enclosing icon + label,
 * tabular numeric badge, and optional circular initials avatar for Profile.
 */
export const FloatingPillNav: React.FC<FloatingPillNavProps> = ({
  items,
  activeId,
  positioning = 'fixed',
  ariaLabel = 'Primary Navigation',
  className = '',
}) => {
  const wrapperClass =
    positioning === 'fixed'
      ? 'fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-16px)] sm:w-[calc(100%-24px)] max-w-[390px] pointer-events-none pb-[env(safe-area-inset-bottom,0px)]'
      : 'absolute bottom-[max(12px,env(safe-area-inset-bottom,0px))] left-2.5 right-2.5 sm:left-3 sm:right-3 z-20 pointer-events-none';

  return (
    <nav aria-label={ariaLabel} className={`${wrapperClass} ${className}`}>
      <div
        className="pointer-events-auto grid items-center gap-0.5 sm:gap-1 rounded-full glass-chrome p-1 sm:p-1.5"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[48px] sm:min-h-[50px] rounded-full px-1 sm:px-1.5 py-1.5 flex flex-col items-center justify-center transition-all duration-150 active:scale-95 cursor-pointer select-none ${
                isActive
                  ? 'bg-[#0088cc]/14 dark:bg-sky-400/20 text-[#0077b6] dark:text-sky-300 ring-1 ring-inset ring-[#0088cc]/20 dark:ring-sky-300/30'
                  : 'text-slate-800 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <div className="relative flex items-center justify-center h-[22px]">
                {item.avatarInitials ? (
                  <span
                    className={`w-[22px] h-[22px] rounded-full text-white text-[10px] font-bold tracking-tight flex items-center justify-center transition-transform ${
                      item.avatarBgClass || 'bg-[#3b98dc]'
                    } ${isActive ? 'ring-2 ring-[#0088cc]/40 dark:ring-sky-300/45' : ''}`}
                  >
                    {item.avatarInitials}
                  </span>
                ) : (
                  item.icon
                )}

                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#249be5] text-white text-[10px] font-mono tabular-nums font-bold flex items-center justify-center leading-none ring-2 ${
                      isActive
                        ? 'ring-[#e6f3fc] dark:ring-slate-900'
                        : 'ring-white/90 dark:ring-slate-900'
                    }`}
                  >
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>

              <span
                className={`mt-0.5 text-[10.5px] sm:text-[11px] leading-tight tracking-tight truncate max-w-full ${
                  isActive
                    ? 'font-semibold text-[#0077b6] dark:text-sky-300'
                    : 'font-medium text-slate-800 dark:text-slate-200'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
