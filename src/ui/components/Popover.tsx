import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

// Minimal click-away popover (no extra dependency). Dialog is reserved for
// true modal flows; column-filter and column-visibility menus just need a small
// anchored panel that closes on outside-click or Escape.

interface PopoverProps {
  /** Renders the trigger; `open` reflects state, `toggle` opens/closes the panel. */
  trigger: (state: { open: boolean; toggle: () => void }) => ReactNode;
  children: ReactNode;
  align?: 'start' | 'end';
  className?: string;
}

export function Popover({ trigger, children, align = 'start', className }: PopoverProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Shift the panel left to stay inside its nearest X-clipping ancestor (the table clips X with
  // `overflow-x-clip` for the sticky header); Y stays visible so it can open past a short body.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    panel.style.transform = '';
    let clipRight = document.documentElement.clientWidth;
    for (let el = panel.parentElement; el; el = el.parentElement) {
      const style = getComputedStyle(el);
      if (/(auto|scroll|hidden|clip)/.test(style.overflowX + style.overflow)) {
        clipRight = Math.min(clipRight, el.getBoundingClientRect().right);
        break;
      }
    }
    const overflow = panel.getBoundingClientRect().right - (clipRight - 4);
    if (overflow > 0) panel.style.transform = `translateX(${-overflow}px)`;
  }, [open]);

  // Outside-click listens in the CAPTURE phase: d3-zoom/d3-drag on the React Flow canvas calls
  // stopImmediatePropagation() on mousedown, so a bubble-phase listener never fires. The
  // `contains` check still exempts the trigger and panel.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative inline-block">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div
          ref={panelRef}
          className={`absolute z-30 mt-1 min-w-44 rounded border border-neutral-700 bg-neutral-900 p-2 shadow-xl ${
            align === 'end' ? 'right-0' : 'left-0'
          } ${className ?? ''}`}
        >
          {children}
        </div>
      )}
    </div>
  );
}
