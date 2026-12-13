import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';

interface FloatingBackButtonProps {
  onClick: () => void;
  label?: string;
  feedbackText?: string | null;
  defaultBottom?: number;
  defaultRight?: number;
}

const POS_STORAGE_KEY = 'wesphere_floating_back_pos_v1';

export const FloatingBackButton: React.FC<FloatingBackButtonProps> = ({
  onClick,
  label = 'Back',
  feedbackText = null,
  defaultBottom = 24,
  defaultRight = 24,
}) => {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const raw = localStorage.getItem(POS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return null;
  });

  const dragState = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const btnRef = useRef<HTMLButtonElement>(null);

  // Keep button inside viewport on window resize
  useEffect(() => {
    const clampOnResize = () => {
      setPos((prev) => {
        if (!prev) return null;
        const maxX = Math.max(12, window.innerWidth - 110);
        const maxY = Math.max(12, window.innerHeight - 56);
        return {
          x: Math.min(Math.max(12, prev.x), maxX),
          y: Math.min(Math.max(12, prev.y), maxY),
        };
      });
    };
    window.addEventListener('resize', clampOnResize);
    return () => window.removeEventListener('resize', clampOnResize);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const rect = btnRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragState.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragState.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) > 6) {
      state.moved = true;
    }
    if (state.moved) {
      const rect = btnRef.current?.getBoundingClientRect();
      const width = rect?.width || 100;
      const height = rect?.height || 44;
      const nextX = Math.min(Math.max(12, state.origX + dx), window.innerWidth - width - 12);
      const nextY = Math.min(Math.max(12, state.origY + dy), window.innerHeight - height - 12);
      setPos({ x: nextX, y: nextY });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragState.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const wasDragged = state.moved;
    dragState.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (wasDragged) {
      setPos((current) => {
        if (current) {
          try {
            localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(current));
          } catch {
            // ignore
          }
        }
        return current;
      });
    } else {
      onClick();
    }
  };

  const positionStyle: React.CSSProperties = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px` }
    : { bottom: `${defaultBottom}px`, right: `${defaultRight}px` };

  return (
    <div
      style={positionStyle}
      className="fixed z-[70] flex flex-col items-end gap-1.5 select-none touch-none"
    >
      {feedbackText && (
        <div className="px-2.5 py-1 rounded-lg bg-slate-900/90 text-white text-[11px] font-medium shadow-md whitespace-nowrap">
          {feedbackText}
        </div>
      )}

      <button
        ref={btnRef}
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        aria-label="Go Back"
        title="Click to go back · Drag to move"
        className="inline-flex items-center gap-2 rounded-full glass-chrome hover:bg-white/85 dark:hover:bg-slate-800/90 active:scale-95 text-slate-900 dark:text-slate-100 px-4 py-2.5 text-sm font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap"
      >
        <ArrowLeft className="w-4 h-4 stroke-[2.3] text-[#0088cc] dark:text-sky-400 shrink-0" />
        <span>{label}</span>
      </button>
    </div>
  );
};
