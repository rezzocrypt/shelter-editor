import { useState, type KeyboardEvent } from 'react';
import { useHoldRepeat } from '../../hooks/useHoldRepeat.ts';
import { useT } from '../../../i18n/index.ts';

// Numeric editor: typing is buffered and commits on blur/Enter/stepper, clamped to [min, max]
// unless allowOutOfRange, so each deliberate change is one undo step.

interface NumberFieldProps {
  label: string;
  value: number;
  onCommit: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  allowOutOfRange?: boolean;
  disabled?: boolean;
  className?: string;
}

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

export function NumberField({
  label,
  value,
  onCommit,
  min,
  max,
  step = 1,
  allowOutOfRange = false,
  disabled = false,
  className,
}: NumberFieldProps) {
  const [text, setText] = useState(String(value));
  const [lastValue, setLastValue] = useState(value);
  const t = useT();

  // Re-sync the buffer when the committed value changes outside this field (undo,
  // external edit) - the React-endorsed "adjust state during render" pattern rather
  // than an effect, so a stale buffer never flashes.
  if (value !== lastValue) {
    setLastValue(value);
    setText(String(value));
  }

  const bound = (n: number): number => (allowOutOfRange ? n : clamp(n, min, max));

  const commit = (raw: string): void => {
    const parsed = Number(raw);
    if (raw.trim() === '' || Number.isNaN(parsed)) {
      setText(String(value)); // revert invalid/empty input
      return;
    }
    const next = bound(Math.trunc(parsed));
    setText(String(next));
    if (next !== value) onCommit(next);
  };

  const stepBy = (delta: number): void => {
    const next = bound(value + delta);
    if (next !== value) onCommit(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter') e.currentTarget.blur();
  };

  const decrementHandlers = useHoldRepeat(() => stepBy(-step), { disabled });
  const incrementHandlers = useHoldRepeat(() => stepBy(step), { disabled });

  return (
    <label className={`flex flex-col gap-0.5 ${className ?? ''}`}>
      <span className="whitespace-nowrap text-[11px] uppercase tracking-wide text-neutral-400">
        {label}
      </span>
      <span className="flex items-stretch">
        <button
          type="button"
          aria-label={t('forms.decrease', { label })}
          disabled={disabled}
          {...decrementHandlers}
          className="w-6 shrink-0 rounded-l border border-neutral-700 bg-neutral-800 text-neutral-300 hover:bg-neutral-700 disabled:opacity-40 pointer-coarse:w-9"
        >
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          aria-label={label}
          disabled={disabled}
          value={text}
          min={allowOutOfRange ? undefined : min}
          max={allowOutOfRange ? undefined : max}
          step={step}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 border-y border-neutral-700 bg-neutral-950 px-2 py-1 text-center text-sm tabular-nums text-neutral-100 disabled:opacity-40 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          aria-label={t('forms.increase', { label })}
          disabled={disabled}
          {...incrementHandlers}
          className="w-6 shrink-0 rounded-r border border-neutral-700 bg-neutral-800 text-neutral-300 hover:bg-neutral-700 disabled:opacity-40 pointer-coarse:w-9"
        >
          +
        </button>
      </span>
    </label>
  );
}
