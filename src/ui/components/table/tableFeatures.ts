import {
  columnFacetingFeature,
  columnFilteringFeature,
  columnOrderingFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createFacetedMinMaxValues,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createSortedRowModel,
  filterFns,
  globalFilteringFeature,
  metaHelper,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  type Column as TanStackColumn,
  type ColumnDef as TanStackColumnDef,
  type FilterFn as TanStackFilterFn,
  type FilterFnOption as TanStackFilterFnOption,
  type Row as TanStackRow,
  type RowData,
  type Table as TanStackTable,
} from '@tanstack/react-table';

// Общие возможности и модели строк для всех таблиц приложения.
export interface TableColumnMeta {
  filterVariant?: 'text' | 'range' | 'select';
  headerLabel?: string;
  headerAlign?: 'center' | 'end';
  stretch?: boolean;
  cellClassName?: string;
}

export const DATA_TABLE_FEATURES = tableFeatures({
  columnFacetingFeature,
  columnFilteringFeature,
  columnOrderingFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowSelectionFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  facetedMinMaxValues: createFacetedMinMaxValues(),
  filterFns,
  sortFns,
  columnMeta: metaHelper<TableColumnMeta>(),
});

export type ColumnDef<TData extends RowData, TValue = unknown> = TanStackColumnDef<
  typeof DATA_TABLE_FEATURES,
  TData,
  TValue
>;

export type Column<TData extends RowData, TValue = unknown> = TanStackColumn<
  typeof DATA_TABLE_FEATURES,
  TData,
  TValue
>;

export type Row<TData extends RowData> = TanStackRow<typeof DATA_TABLE_FEATURES, TData>;

export type Table<TData extends RowData> = TanStackTable<typeof DATA_TABLE_FEATURES, TData>;

export type FilterFn<TData extends RowData> = TanStackFilterFn<typeof DATA_TABLE_FEATURES, TData>;

export type FilterFnOption<TData extends RowData> = TanStackFilterFnOption<
  typeof DATA_TABLE_FEATURES,
  TData
>;
