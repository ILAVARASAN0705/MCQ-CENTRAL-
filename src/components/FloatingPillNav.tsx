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
      : 'absolute bottom-[max(10px,env(safe-area-inset-bottom,0px))] left-2 right-2 lg:left-2 lg:right-2 z-20 pointer-events-none';

  return (
    <nav aria-label={ariaLabel} className={`${wrapperClass} ${className}`}>
      <div
        className="pointer-events-auto grid items-center gap-0.5 rounded-full glass-popover p-1"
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
              className={`min-h-[46px] lg:min-h-[42px] rounded-full px-1 lg:px-0.5 py-1 flex flex-col items-center justify-center transition-all duration-150 active:scale-95 cursor-pointer select-none ${
                isActive
                  ? 'bg-[#0088cc]/14 dark:bg-sky-400/20 text-[#0077b6] dark:text-sky-300 ring-1 ring-inset ring-[#0088cc]/25 dark:ring-sky-300/35'
                  : 'text-slate-800 dark:text-slate-200 hover:bg-white/75 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <div className="relative flex items-center justify-center h-[20px]">
                {item.avatarInitials ? (
                  <span
                    className={`w-[20px] h-[20px] rounded-full text-white text-[9.5px] font-bold tracking-tight flex items-center justify-center transition-transform ${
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
                    className={`absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#249be5] text-white text-[9.5px] font-mono tabular-nums font-bold flex items-center justify-center leading-none ring-2 ${
                      isActive
                        ? 'ring-[#e6f3fc] dark:ring-slate-900'
                        : 'ring-white/95 dark:ring-slate-900'
                    }`}
                  >
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>

              <span
                className={`mt-0.5 text-[10px] leading-tight tracking-tight truncate max-w-full ${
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
