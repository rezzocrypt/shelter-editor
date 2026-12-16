import {
  cloneElement,
  useCallback,
  useId,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useT } from '../../i18n/index.ts';

// Accessible "what this does in-game" tooltips: InfoTooltip (info icon) and HoverTooltip
// (wrapped trigger), shown on hover and focus, wired via aria-describedby. The bubble is
// position:fixed so overflow ancestors can't clip it.

// Gap kept between the bubble and the viewport edge when it has to be nudged inward.
const EDGE_MARGIN = 8;

// Shared bubble state: measured via a ref callback (runs at commit, before paint) so
// the bubble never paints off-screen - centered under the trigger, clamped to the
// viewport sides, and FLIPPED above the trigger when the bottom edge would clip it
// (bottom-of-screen triggers: the bulk bar's Remove, the sheet's Delete dweller).
function useTooltipBubble() {
  const [open, setOpen] = useState(false);
  // Fixed-position coordinates for the bubble; null until measured (first paint renders
  // the bubble invisibly off-screen so its size can be read).
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  // The trigger element is held in STATE via a callback ref, not a useRef: the React
  // Compiler lint treats a hook return that carries a ref as unreadable during render.
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  const id = useId();

  const measure = useCallback(
    (node: HTMLSpanElement | null) => {
      if (!node || !trigger) return;
      const rect = trigger.getBoundingClientRect();
      const width = node.offsetWidth;
      const height = node.offsetHeight;
      const vw = document.documentElement.clientWidth;
      const vh = document.documentElement.clientHeight;
      const left = Math.min(
        Math.max(rect.left + rect.width / 2 - width / 2, EDGE_MARGIN),
        vw - EDGE_MARGIN - width,
      );
      // Below the trigger; flip above when that would run past the bottom edge, then
      // clamp to the top edge - with the bubble's max-height capped at the viewport,
      // the text stays fully reachable (scrolls) instead of clipping.
      let top = rect.bottom + 4;
      if (top + height > vh - EDGE_MARGIN) top = rect.top - 4 - height;
      top = Math.max(top, EDGE_MARGIN);
      setPos((prev) => (prev && prev.top === top && prev.left === left ? prev : { top, left }));
    },
    [trigger],
  );

  const show = (): void => setOpen(true);
  const hide = (): void => {
    setOpen(false);
    setPos(null);
  };

  return { open, pos, id, setTriggerRef: setTrigger, measure, show, hide };
}

function Bubble({
  pos,
  id,
  measure,
  text,
}: {
  pos: { top: number; left: number } | null;
  id: string;
  measure: (node: HTMLSpanElement | null) => void;
  text: ReactNode;
}) {
  return (
    <span
      ref={measure}
      id={id}
      role="tooltip"
      style={
        pos
          ? {
              position: 'fixed',
              top: pos.top,
              left: pos.left,
              maxHeight: `calc(100vh - ${EDGE_MARGIN * 2}px)`,
            }
          : undefined
      }
      className={`z-50 w-56 overflow-y-auto rounded border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-xs font-normal normal-case leading-relaxed tracking-normal text-neutral-200 shadow-lg ${
        pos ? '' : 'fixed left-0 top-0 invisible'
      }`}
    >
      {text}
    </span>
  );
}

export function InfoTooltip({ text, label }: { text: ReactNode; label?: string }) {
  const { open, pos, id, setTriggerRef, measure, show, hide } = useTooltipBubble();
  const t = useT();
  return (
    <span className="relative inline-flex align-middle">
      <button
        ref={setTriggerRef}
        type="button"
        aria-label={label ?? t('forms.whatThisDoes')}
        aria-describedby={open ? id : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-neutral-600 text-[9px] font-semibold leading-none text-neutral-400 hover:border-neutral-400 hover:text-neutral-200 focus:border-amber-500 focus:text-amber-300 focus:outline-none"
      >
        i
      </button>
      {open && <Bubble pos={pos} id={id} measure={measure} text={text} />}
    </span>
  );
}

/** Viewport-clamped tooltip where the wrapped element is the trigger (replaces native `title`);
 *  adds `aria-describedby` while open. Pass `className="block"` for a full-width child. */
export function HoverTooltip({
  text,
  children,
  className = 'relative inline-flex',
}: {
  text: ReactNode;
  children: ReactElement<{ 'aria-describedby'?: string | undefined }>;
  className?: string;
}) {
  const { open, pos, id, setTriggerRef, measure, show, hide } = useTooltipBubble();
  return (
    <span
      ref={setTriggerRef}
      className={className}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {cloneElement(children, { 'aria-describedby': open ? id : undefined })}
      {open && <Bubble pos={pos} id={id} measure={measure} text={text} />}
    </span>
  );
}
