import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useId,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

// Модальное окно на портале с блокировкой скролла, Escape и удержанием фокуса.

interface DialogContextValue {
  titleId: string;
  descriptionId: string;
  close: () => void;
}

const DialogContext = createContext<DialogContextValue | null>(null);

function useDialogContext(): DialogContextValue {
  const context = useContext(DialogContext);
  if (!context) throw new Error('Dialog components must be used inside Dialog.Root');
  return context;
}

let scrollLockCount = 0;
let previousBodyOverflow = '';

function lockScroll(): void {
  if (scrollLockCount === 0) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  scrollLockCount += 1;
}

function unlockScroll(): void {
  scrollLockCount = Math.max(0, scrollLockCount - 1);
  if (scrollLockCount === 0) document.body.style.overflow = previousBodyOverflow;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Root({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const context = useMemo<DialogContextValue>(
    () => ({ titleId, descriptionId, close: () => onOpenChange?.(false) }),
    [titleId, descriptionId, onOpenChange],
  );
  if (!open) return null;
  return <DialogContext.Provider value={context}>{children}</DialogContext.Provider>;
}

export function Portal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body);
}

export function Overlay({ className }: { className?: string }) {
  const { close } = useDialogContext();
  return (
    <div
      aria-hidden="true"
      className={className}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    />
  );
}

export function Content({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  const { titleId, descriptionId, close } = useDialogContext();
  const closeRef = useRef(close);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    closeRef.current = close;
  }, [close]);

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const node = contentRef.current;
    node?.focus();
    lockScroll();

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab' || !node) return;
      const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (item) => item.tabIndex !== -1 && !item.hasAttribute('disabled'),
      );
      if (items.length === 0) {
        event.preventDefault();
        node.focus();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === node || active === first || !node.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      unlockScroll();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  return (
    <div
      ref={contentRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      tabIndex={-1}
      className={className}
      {...rest}
    >
      {children}
    </div>
  );
}

export function Title({ className, children, ...rest }: HTMLAttributes<HTMLHeadingElement>) {
  const { titleId } = useDialogContext();
  return (
    <h2 id={titleId} className={className} {...rest}>
      {children}
    </h2>
  );
}

export function Description({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLParagraphElement>) {
  const { descriptionId } = useDialogContext();
  return (
    <p id={descriptionId} className={className} {...rest}>
      {children}
    </p>
  );
}

export function Close({ onClick, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { close } = useDialogContext();
  return (
    <button
      type="button"
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) close();
      }}
      {...rest}
    >
      {children}
    </button>
  );
}
