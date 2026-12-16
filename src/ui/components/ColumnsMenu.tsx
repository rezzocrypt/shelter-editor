import type { ColumnVisibilityState } from '@tanstack/react-table';
import { Popover } from './Popover.tsx';
import { useT } from '../../i18n/index.ts';

// Column visibility + reorder menu for a roster table (reorderable/hideable).
// Prop-driven so both the Dwellers and Pets tables reuse it,
// each binding its own persisted uiStore slice. Reorder uses up/down buttons rather
// than drag-and-drop - full control without the drag complexity; any `pinned` columns
// (e.g. the select checkbox / sprite) stay fixed at the front of the order.

interface ColumnsMenuProps {
  /** Hideable/reorderable columns, in their natural order. */
  hideable: ReadonlyArray<{ id: string; label: string }>;
  /** The table's full natural column order (pinned columns first). */
  fullOrder: readonly string[];
  /** Columns pinned at the front of the order, never hidden/moved (default none). */
  pinned?: readonly string[];
  visibility: ColumnVisibilityState;
  setVisibility: (visibility: ColumnVisibilityState) => void;
  order: string[];
  setOrder: (order: string[]) => void;
}

export function ColumnsMenu({
  hideable,
  fullOrder,
  pinned = [],
  visibility,
  setVisibility,
  order,
  setOrder,
}: ColumnsMenuProps) {
  const t = useT();
  const labelById = new Map(hideable.map((c) => [c.id, c.label]));
  const baseOrder = order.length > 0 ? order : fullOrder;
  const ordered = baseOrder.filter((id) => labelById.has(id));

  const isShown = (id: string): boolean => visibility[id] !== false;
  const toggle = (id: string): void => setVisibility({ ...visibility, [id]: !isShown(id) });

  const move = (index: number, delta: number): void => {
    const target = index + delta;
    if (target < 0 || target >= ordered.length) return;
    const next = [...ordered];
    [next[index], next[target]] = [next[target], next[index]];
    setOrder([...pinned, ...next]);
  };

  return (
    <Popover
      align="end"
      trigger={({ toggle: open }) => (
        <button
          type="button"
          onClick={open}
          aria-label={t('table.columns')}
          title={t('table.columns')}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      )}
    >
      <ul className="max-h-80 w-56 overflow-auto">
        {ordered.map((id, index) => (
          <li key={id} className="flex items-center gap-1 rounded px-1 py-0.5 hover:bg-neutral-800">
            <label className="flex flex-1 cursor-pointer items-center gap-2 text-sm text-neutral-200">
              <input type="checkbox" checked={isShown(id)} onChange={() => toggle(id)} />
              <span className="truncate">{labelById.get(id)}</span>
            </label>
            <button
              type="button"
              aria-label={t('table.moveUp', { column: labelById.get(id) ?? id })}
              disabled={index === 0}
              onClick={() => move(index, -1)}
              className="px-1 text-xs text-neutral-400 hover:text-neutral-200 disabled:opacity-30"
            >
              ▲
            </button>
            <button
              type="button"
              aria-label={t('table.moveDown', { column: labelById.get(id) ?? id })}
              disabled={index === ordered.length - 1}
              onClick={() => move(index, 1)}
              className="px-1 text-xs text-neutral-400 hover:text-neutral-200 disabled:opacity-30"
            >
              ▼
            </button>
          </li>
        ))}
      </ul>
    </Popover>
  );
}
