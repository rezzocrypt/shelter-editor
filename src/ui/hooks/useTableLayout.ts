import { useMemo } from 'react';
import type { ColumnSizingState, SortingState, ColumnVisibilityState } from '@tanstack/react-table';
import { useUIStore, type TableLayout } from '../../state/uiStore.ts';

// Binds a table location to its persisted uiStore layout (sort, visibility, order, sizing).
// Search, column filters and row selection stay session-only in the views.

export interface TableLayoutBinding {
  sorting: SortingState;
  setSorting: (sorting: SortingState) => void;
  columnVisibility: ColumnVisibilityState;
  setColumnVisibility: (visibility: ColumnVisibilityState) => void;
  columnOrder: string[];
  setColumnOrder: (order: string[]) => void;
  columnSizing: ColumnSizingState;
  setColumnSizing: (sizing: ColumnSizingState) => void;
}

/** Persisted layout for table `key`: `defaults` seeds it only until the user changes something;
 *  pass a stable (memoized) `defaults` so the seed doesn't churn. */
export function useTableLayout(key: string, defaults?: Partial<TableLayout>): TableLayoutBinding {
  const layout = useUIStore((s) => s.tableLayouts[key]);
  const setTableLayout = useUIStore((s) => s.setTableLayout);

  return useMemo<TableLayoutBinding>(() => {
    const sorting = layout?.sorting ?? defaults?.sorting ?? [];
    const columnVisibility = layout?.columnVisibility ?? defaults?.columnVisibility ?? {};
    const columnOrder = layout?.columnOrder ?? defaults?.columnOrder ?? [];
    const columnSizing = layout?.columnSizing ?? defaults?.columnSizing ?? {};
    return {
      sorting,
      setSorting: (value) => setTableLayout(key, { sorting: value }),
      columnVisibility,
      setColumnVisibility: (value) => setTableLayout(key, { columnVisibility: value }),
      columnOrder,
      setColumnOrder: (value) => setTableLayout(key, { columnOrder: value }),
      columnSizing,
      setColumnSizing: (value) => setTableLayout(key, { columnSizing: value }),
    };
    // `defaults` is intentionally read only as a first-seen seed; callers pass a stable ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, layout, setTableLayout]);
}
