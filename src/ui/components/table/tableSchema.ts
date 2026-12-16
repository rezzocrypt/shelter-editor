import type { ColumnVisibilityState, RowData } from '@tanstack/react-table';
import type { ColumnDef } from './tableFeatures.ts';

// Unified table system: a TableSchema is the single source of truth for one row type's table
// (all data columns + Columns-menu metadata); locations pick a preset and add their own edge columns.

export interface HideableColumn {
  id: string;
  label: string;
}

export interface TableSchema<T extends RowData> {
  /** Stable name for the type (used to namespace persistence keys, e.g. 'dweller'). */
  name: string;
  /** The full set of DATA columns - the source of truth - in natural left-to-right order. */
  columns: ColumnDef<T>[];
  /** Columns the Columns menu can hide/reorder, in natural order (everything user-toggle-able). */
  hideable: ReadonlyArray<HideableColumn>;
}

/** Natural order of a schema's hideable column ids. */
export function hideableOrder<T extends RowData>(schema: TableSchema<T>): string[] {
  return schema.hideable.map((c) => c.id);
}

/**
 * Build the default visibility for a preset: among the schema's hideable columns, show only
 * those whose id is in `presetIds`. `undefined` means "show all" (no overrides). Columns not
 * in `hideable` (location-supplied select/badge/actions) are always shown.
 */
export function visibilityForPreset<T extends RowData>(
  schema: TableSchema<T>,
  presetIds?: readonly string[],
): ColumnVisibilityState {
  if (!presetIds) return {};
  const shown = new Set(presetIds);
  const visibility: ColumnVisibilityState = {};
  for (const col of schema.hideable) visibility[col.id] = shown.has(col.id);
  return visibility;
}
