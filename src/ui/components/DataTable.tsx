import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useT } from '../../i18n/index.ts';
import {
  flexRender,
  useTable,
  type ColumnFiltersState,
  type ColumnSizingState,
  type ColumnVisibilityState,
  type OnChangeFn,
  type RowData,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ColumnFilter } from './ColumnFilter.tsx';
import {
  DATA_TABLE_FEATURES,
  type ColumnDef,
  type FilterFnOption,
  type Row,
} from './table/tableFeatures.ts';

// Reusable headless data table: TanStack Table + Virtual, domain agnostic. ARIA grid roles
// (not a <table>) let virtual rows be absolutely positioned while staying navigable.
// Sort/filter/visibility/order are controllable for persistence via uiStore.

export interface DataTableProps<T extends RowData> {
  data: T[];
  /** Use plain `ColumnDef<T>` literals (TValue defaults to `unknown`). */
  columns: ColumnDef<T>[];
  getRowId?: (row: T, index: number) => string;
  enableSorting?: boolean;
  /** Controlled sort state; falls back to internal state when omitted. */
  sorting?: SortingState;
  onSortingChange?: (value: SortingState) => void;
  initialSorting?: SortingState;
  enableGlobalFilter?: boolean;
  /** Controlled global search value; falls back to internal state when omitted. */
  globalFilter?: string;
  onGlobalFilterChange?: (value: string) => void;
  globalFilterFn?: FilterFnOption<T>;
  /** Controlled per-column filters; falls back to internal state when omitted. */
  columnFilters?: ColumnFiltersState;
  onColumnFiltersChange?: (value: ColumnFiltersState) => void;
  /** Controlled column visibility; falls back to internal state when omitted. */
  columnVisibility?: ColumnVisibilityState;
  onColumnVisibilityChange?: (value: ColumnVisibilityState) => void;
  /** Controlled column order; falls back to internal state when omitted. */
  columnOrder?: string[];
  onColumnOrderChange?: (value: string[]) => void;
  /** Controlled column widths (drag-to-resize); falls back to internal state when omitted. */
  columnSizing?: ColumnSizingState;
  onColumnSizingChange?: (value: ColumnSizingState) => void;
  enableRowSelection?: boolean;
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: (selection: RowSelectionState) => void;
  onRowClick?: (row: T) => void;
  /**
   * Row id (matches `getRowId`) of the row whose detail is open in a master-detail screen; gets
   * an active highlight separate from the checkbox `rowSelection`.
   */
  activeRowId?: string;
  /**
   * Row id (matches `getRowId`) to scroll into view and briefly flash when it changes (cross-tab
   * jump arrival); distinct from `activeRowId`, and typically fed from the URL `:detail` param.
   */
  focusRowId?: string | null;
  virtualized?: boolean;
  estimateRowHeight?: number;
  overscan?: number;
  /** Rendered above the table (custom search box, facet filters, bulk bar). */
  toolbar?: ReactNode;
  /** Pinned control rendered at the right edge of the header row. */
  headerActions?: ReactNode;
  /** Rendered in place of the body when there are no rows. */
  emptyState?: ReactNode;
  className?: string;
}

/** A piece of state that is controlled when a value is supplied, else internal. */
function useControllable<S>(
  controlled: S | undefined,
  onControlledChange: ((value: S) => void) | undefined,
  initial: S,
): [S, OnChangeFn<S>] {
  const [internal, setInternal] = useState<S>(initial);
  const value = controlled ?? internal;
  const onChange: OnChangeFn<S> = (updater) => {
    const next = typeof updater === 'function' ? (updater as (old: S) => S)(value) : updater;
    setInternal(next);
    onControlledChange?.(next);
  };
  return [value, onChange];
}

export function DataTable<T extends RowData>({
  data,
  columns,
  getRowId,
  enableSorting = true,
  sorting: controlledSorting,
  onSortingChange: controlledOnSortingChange,
  initialSorting,
  enableGlobalFilter = false,
  globalFilter: controlledGlobalFilter,
  onGlobalFilterChange: controlledOnGlobalFilterChange,
  globalFilterFn = 'includesString',
  columnFilters: controlledColumnFilters,
  onColumnFiltersChange: controlledOnColumnFiltersChange,
  columnVisibility: controlledColumnVisibility,
  onColumnVisibilityChange: controlledOnColumnVisibilityChange,
  columnOrder: controlledColumnOrder,
  onColumnOrderChange: controlledOnColumnOrderChange,
  columnSizing: controlledColumnSizing,
  onColumnSizingChange: controlledOnColumnSizingChange,
  enableRowSelection = false,
  rowSelection: controlledRowSelection,
  onRowSelectionChange: controlledOnRowSelectionChange,
  onRowClick,
  activeRowId,
  focusRowId,
  virtualized = true,
  estimateRowHeight,
  overscan = 8,
  toolbar,
  headerActions,
  emptyState,
  className,
}: DataTableProps<T>) {
  const t = useT();
  // Tables are uniformly compact: tight cell padding + row height for dense rosters.
  const cellPadding = 'px-2 py-1';
  const rowHeight = estimateRowHeight ?? 36;
  const [sorting, onSortingChange] = useControllable<SortingState>(
    controlledSorting,
    controlledOnSortingChange,
    initialSorting ?? [],
  );
  const [globalFilter, onGlobalFilterChange] = useControllable<string>(
    controlledGlobalFilter,
    controlledOnGlobalFilterChange,
    '',
  );
  const [columnFilters, onColumnFiltersChange] = useControllable<ColumnFiltersState>(
    controlledColumnFilters,
    controlledOnColumnFiltersChange,
    [],
  );
  const [columnVisibility, onColumnVisibilityChange] = useControllable<ColumnVisibilityState>(
    controlledColumnVisibility,
    controlledOnColumnVisibilityChange,
    {},
  );
  const [columnOrder, onColumnOrderChange] = useControllable<string[]>(
    controlledColumnOrder,
    controlledOnColumnOrderChange,
    [],
  );
  const [columnSizing, onColumnSizingChange] = useControllable<ColumnSizingState>(
    controlledColumnSizing,
    controlledOnColumnSizingChange,
    {},
  );
  const [rowSelection, onRowSelectionChange] = useControllable<RowSelectionState>(
    controlledRowSelection,
    controlledOnRowSelectionChange,
    {},
  );

  const table = useTable({
    features: DATA_TABLE_FEATURES,
    data,
    columns,
    state: {
      sorting,
      globalFilter,
      columnFilters,
      columnVisibility,
      columnOrder,
      columnSizing,
      rowSelection,
    },
    onSortingChange,
    onGlobalFilterChange,
    onColumnFiltersChange,
    onColumnVisibilityChange,
    onColumnOrderChange,
    onColumnSizingChange,
    onRowSelectionChange,
    enableSorting,
    enableRowSelection,
    enableColumnResizing: true,
    columnResizeMode: 'onChange',
    globalFilterFn,
    ...(getRowId ? { getRowId } : {}),
  });

  const rows = table.getRowModel().rows;
  const scrollRef = useRef<HTMLDivElement>(null);
  // The header is a sibling above the scrolling body: keep it horizontally in sync by an
  // imperative translateX in the scroll handler, avoiding a React render per frame.
  const headerScrollRef = useRef<HTMLDivElement>(null);
  const syncHeaderScroll = (scrollLeft: number): void => {
    if (headerScrollRef.current) {
      headerScrollRef.current.style.transform = `translateX(${-scrollLeft}px)`;
    }
  };
  // TanStack Virtual returns non-memoizable functions by design; the React Compiler
  // lint rule flags this library as incompatible, which is expected.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan,
    enabled: virtualized,
  });

  const gridTemplateColumns = table
    .getVisibleLeafColumns()
    .map((col) => (col.columnDef.meta?.stretch ? 'minmax(44px, 1fr)' : `${col.getSize()}px`))
    .join(' ');
  // Total width of all columns. Rows are sized to this (with a 100% floor) so the row
  // background + active/focus highlight span every column even when the table is wider
  // than its viewport and scrolled horizontally - without it the highlight stopped at
  // the visible edge instead of running the full width of the table.
  const totalColumnsWidth = table.getTotalSize();

  const renderCells = (row: Row<T>): ReactNode =>
    row.getVisibleCells().map((cell) => {
      const cellClass = cell.column.columnDef.meta?.cellClassName ?? 'truncate';
      return (
        <div
          role="cell"
          key={cell.id}
          className={`${cellClass} ${cellPadding} text-sm text-neutral-200`}
        >
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </div>
      );
    });

  // Every row is clickable and keyboard-navigable. A row with `onRowClick` opens its detail;
  // others use an internal picked-row highlight. Roving tabindex keeps the grid one Tab stop.
  const [pickedRowId, setPickedRowId] = useState<string | null>(null);
  const activateRow = (row: Row<T>): void => {
    if (onRowClick) onRowClick(row.original);
    else setPickedRowId(row.id);
  };
  // The highlighted row: the controlled master-detail selection when present, else the
  // internally picked row. One concept everywhere so every table highlights consistently.
  const highlightId = activeRowId ?? pickedRowId;

  const [focusedIndex, setFocusedIndex] = useState(-1);
  // Tab enters on the focused row if there is one, else the highlighted row, else the top.
  const activeIndex = highlightId != null ? rows.findIndex((r) => r.id === highlightId) : -1;
  const rovingIndex = focusedIndex >= 0 ? focusedIndex : activeIndex >= 0 ? activeIndex : 0;

  // Focusing a virtualized row that isn't mounted yet can't happen synchronously, so the
  // move records a pending target + scrolls it into view; this effect (which runs after
  // every render) focuses the row once the virtualizer has rendered it, then clears it.
  const pendingFocusRef = useRef<number | null>(null);
  const focusRow = (index: number): void => {
    const el = scrollRef.current?.querySelector(`[role="row"][data-index="${index}"]`);
    if (el instanceof HTMLElement) {
      el.focus();
      pendingFocusRef.current = null;
    }
  };
  useEffect(() => {
    if (pendingFocusRef.current != null) focusRow(pendingFocusRef.current);
  });

  // Cross-tab jump: when `focusRowId` changes, scroll the row into view and pick it. Mark it
  // handled only once the rAF loop starts (StrictMode double-invokes effects), and pin
  // `scrollTop` for a short window to override the virtualizer's mount-time reset.
  const handledFocusRef = useRef<string | null>(null);
  useEffect(() => {
    if (focusRowId == null || focusRowId === handledFocusRef.current) return;
    const index = rows.findIndex((r) => r.id === focusRowId);
    if (index < 0) return; // not present yet (data still loading) - retries when rows arrive
    const targetId = focusRowId;
    setPickedRowId(targetId);
    if (!virtualized) {
      handledFocusRef.current = targetId;
      const rowEl = scrollRef.current?.querySelector(`[role="row"][data-index="${index}"]`);
      // scrollIntoView is absent in jsdom (and some non-DOM environments); guard it.
      if (rowEl instanceof HTMLElement && typeof rowEl.scrollIntoView === 'function') {
        rowEl.scrollIntoView({ block: 'center' });
      }
      return;
    }
    const want = (e: HTMLElement): number =>
      Math.max(0, index * rowHeight - e.clientHeight / 2 + rowHeight / 2);
    let raf = 0;
    let frames = 0;
    const PIN_FRAMES = 20;
    const step = (): void => {
      frames += 1;
      // Mark handled only now (inside the rAF, past StrictMode's synchronous cleanup+re-setup),
      // so the surviving setup is the one that owns the scroll.
      handledFocusRef.current = targetId;
      const e = scrollRef.current;
      if (e) {
        if (frames <= PIN_FRAMES) {
          e.scrollTop = want(e); // pin through the virtualizer's mount-time offset reset
        } else {
          virtualizer.scrollToIndex(index, { align: 'auto' }); // refine to measured position
        }
      }
      if (frames <= PIN_FRAMES) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // rows.length (not the unstable rows array) re-runs this when data first loads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRowId, rows.length, virtualized]);

  const moveFocus = (target: number): void => {
    if (rows.length === 0) return;
    const clamped = Math.max(0, Math.min(rows.length - 1, target));
    setFocusedIndex(clamped);
    pendingFocusRef.current = clamped;
    if (virtualized) virtualizer.scrollToIndex(clamped, { align: 'auto' });
    focusRow(clamped); // immediate when already rendered; the effect covers the scroll case
  };

  const handleRowKeyDown =
    (row: Row<T>, index: number) =>
    (event: React.KeyboardEvent<HTMLDivElement>): void => {
      switch (event.key) {
        case 'Enter':
        case ' ':
          event.preventDefault();
          activateRow(row);
          break;
        case 'ArrowDown':
          event.preventDefault();
          moveFocus(index + 1);
          break;
        case 'ArrowUp':
          event.preventDefault();
          moveFocus(index - 1);
          break;
        case 'Home':
          event.preventDefault();
          moveFocus(0);
          break;
        case 'End':
          event.preventDefault();
          moveFocus(rows.length - 1);
          break;
        default:
          break;
      }
    };

  // The highlighted row gets a distinct amber highlight + inset ring, kept visually separate
  // from the checkbox bulk-selection. The ring is inset so it never shifts the grid layout;
  // `transition-colors` makes the highlight move smoothly as the user picks a different row.
  const rowStateClass = (isActive: boolean): string =>
    `border-t border-neutral-800 transition-colors hover:bg-neutral-800/50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400${
      isActive ? ' bg-amber-500/10 ring-1 ring-inset ring-amber-500/40' : ''
    }`;

  // Shared row markup so the virtualized + non-virtualized branches can't drift on the
  // interactive/active/focus behaviour. `positioned` rows are absolutely placed by the
  // virtualizer; `measureRef`/`dataIndex` wire its dynamic measurement.
  const renderRow = (
    row: Row<T>,
    index: number,
    opts: {
      style: CSSProperties;
      positioned?: boolean;
      measureRef?: (node: Element | null) => void;
    },
  ): ReactNode => {
    const isActive = highlightId != null && row.id === highlightId;
    return (
      <div
        role="row"
        key={row.id}
        ref={opts.measureRef}
        data-index={index}
        tabIndex={index === rovingIndex ? 0 : -1}
        aria-selected={isActive}
        onClick={() => activateRow(row)}
        onKeyDown={handleRowKeyDown(row, index)}
        onFocus={() => setFocusedIndex(index)}
        className={`${opts.positioned ? 'absolute left-0 ' : ''}grid ${rowStateClass(isActive)}`}
        style={{ ...opts.style, width: totalColumnsWidth, minWidth: '100%' }}
      >
        {renderCells(row)}
      </div>
    );
  };

  return (
    <div className={`flex min-h-0 flex-col ${className ?? ''}`}>
      {toolbar ??
        (enableGlobalFilter && (
          <input
            type="search"
            value={globalFilter}
            onChange={(e) => onGlobalFilterChange(e.target.value)}
            placeholder={t('table.searchPlaceholder')}
            aria-label={t('table.searchAria')}
            className="mb-2 w-64 rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm text-neutral-100 placeholder-neutral-500"
          />
        ))}

      <div
        role="table"
        aria-rowcount={rows.length}
        // `isolate` scopes the sticky header's z-20 to this table, so it can't paint over a portaled
        // modal. `overflow-x-clip` contains the header's sideways overflow while keeping the Y axis
        // visible, so filter/columns popovers can open past a short body.
        className="isolate flex min-h-0 flex-col overflow-x-clip overflow-y-visible rounded border border-neutral-800"
      >
        {/* Заголовок синхронизируется с прокруткой тела; правое меню закреплено вне него. */}
        <div className="relative z-20 flex shrink-0 bg-neutral-900/80">
          <div className="relative min-w-0 flex-1 overflow-x-clip">
            <div role="rowgroup" ref={headerScrollRef} className="will-change-transform">
              {table.getHeaderGroups().map((headerGroup) => (
                <div
                  role="row"
                  key={headerGroup.id}
                  className="grid"
                  style={{ gridTemplateColumns }}
                >
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const sorted = header.column.getIsSorted();
                    const content = header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext());
                    const headerMeta = header.column.columnDef.meta;
                    const showFilter =
                      !header.isPlaceholder &&
                      !!header.column.columnDef.meta?.filterVariant &&
                      header.column.getCanFilter();
                    return (
                      <div
                        role="columnheader"
                        key={header.id}
                        aria-sort={
                          sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'
                        }
                        className={`relative flex items-center gap-1 ${cellPadding} text-left text-xs font-medium text-neutral-400 ${
                          headerMeta?.headerAlign === 'center'
                            ? 'justify-center'
                            : headerMeta?.headerAlign === 'end'
                              ? 'justify-end'
                              : ''
                        }`}
                      >
                        {canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            title={header.column.columnDef.meta?.headerLabel}
                            className="flex min-w-0 items-center gap-1 whitespace-nowrap hover:text-neutral-100"
                          >
                            <span className="truncate">{content}</span>
                            <span
                              aria-hidden="true"
                              className="w-3 shrink-0 text-center text-neutral-400"
                            >
                              {sorted === 'asc' ? '▲' : sorted === 'desc' ? '▼' : ''}
                            </span>
                          </button>
                        ) : (
                          <span
                            title={headerMeta?.headerLabel}
                            className="min-w-0 truncate whitespace-nowrap"
                          >
                            {content}
                          </span>
                        )}
                        {showFilter && (
                          <span className="shrink-0">
                            <ColumnFilter column={header.column} />
                          </span>
                        )}
                        {header.column.getCanResize() && (
                          // Drag-to-resize handle on the column's right edge. Pointer drag uses
                          // TanStack's resize handler (live, columnResizeMode 'onChange');
                          // ←/→ nudge it from the keyboard; double-click resets to default.
                          <div
                            role="separator"
                            aria-orientation="vertical"
                            aria-label={t('table.resizeColumn', {
                              column: header.column.columnDef.meta?.headerLabel ?? header.column.id,
                            })}
                            tabIndex={0}
                            onMouseDown={header.getResizeHandler()}
                            onTouchStart={header.getResizeHandler()}
                            onClick={(e) => e.stopPropagation()}
                            onDoubleClick={() => header.column.resetSize()}
                            onKeyDown={(e) => {
                              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                              e.preventDefault();
                              const delta = e.key === 'ArrowLeft' ? -16 : 16;
                              const min = header.column.columnDef.minSize ?? 20;
                              const next = Math.max(min, header.getSize() + delta);
                              table.setColumnSizing((old) => ({
                                ...old,
                                [header.column.id]: next,
                              }));
                            }}
                            className={`absolute right-0 top-0 z-10 h-full w-1.5 cursor-col-resize touch-none select-none focus:outline-none focus-visible:bg-amber-400 ${
                              header.column.getIsResizing()
                                ? 'bg-amber-400'
                                : 'bg-transparent hover:bg-neutral-600'
                            }`}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          {headerActions ? (
            <div className="flex w-11 shrink-0 items-center justify-center border-l border-neutral-800/60">
              {headerActions}
            </div>
          ) : null}
        </div>

        {rows.length === 0 ? (
          <div className="p-6 text-sm text-neutral-400">{emptyState ?? 'No rows.'}</div>
        ) : (
          <div
            ref={scrollRef}
            role="rowgroup"
            className="min-h-0 flex-1 overflow-auto"
            onScroll={(e) => syncHeaderScroll(e.currentTarget.scrollLeft)}
          >
            {virtualized ? (
              <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
                {virtualizer.getVirtualItems().map((virtualRow) => {
                  const row = rows[virtualRow.index];
                  return renderRow(row, virtualRow.index, {
                    positioned: true,
                    measureRef: virtualizer.measureElement,
                    style: {
                      gridTemplateColumns,
                      transform: `translateY(${virtualRow.start}px)`,
                    },
                  });
                })}
              </div>
            ) : (
              rows.map((row, index) => renderRow(row, index, { style: { gridTemplateColumns } }))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
