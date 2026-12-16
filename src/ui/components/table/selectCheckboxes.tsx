import type { RowData } from '@tanstack/react-table';
import { useT } from '../../../i18n/index.ts';
import { IndeterminateCheckbox, RowSelectCheckbox } from '../dwellers/dwellerCells.tsx';
import type { Row, Table } from './tableFeatures.ts';

/** Select-all header checkbox (translated; subscribes to the locale store). */
export function SelectAllCheckbox<T extends RowData>({ table }: { table: Table<T> }) {
  const t = useT();
  return (
    <IndeterminateCheckbox
      label={t('tableExtra.selectAll')}
      checked={table.getIsAllRowsSelected()}
      indeterminate={table.getIsSomeRowsSelected()}
      onChange={table.getToggleAllRowsSelectedHandler()}
    />
  );
}

/** Per-row select checkbox with a translated, row-specific aria label. */
export function SelectRowCheckbox<T extends RowData>({
  row,
  table,
  getLabel,
}: {
  row: Row<T>;
  table: Table<T>;
  getLabel: (row: T) => string;
}) {
  const t = useT();
  return (
    <RowSelectCheckbox
      row={row}
      table={table}
      label={t('tableExtra.selectRow', { name: getLabel(row.original) })}
    />
  );
}
