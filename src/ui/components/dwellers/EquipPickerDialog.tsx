import { useMemo, type ReactNode } from 'react';
import * as Dialog from '../ModalDialog.tsx';
import type { ColumnDef } from '../table/tableFeatures.ts';
import type { RowData } from '@tanstack/react-table';

import { UnifiedTable } from '../table/UnifiedTable.tsx';
import { badgeColumn } from '../table/columnKit.tsx';
import type { TableSchema } from '../table/tableSchema.ts';
import { MODAL_LARGE } from '../../lib/modalClasses.ts';
import { useT } from '../../../i18n/index.ts';

// Generic item picker modal: row click equips and closes, footer resets the slot to its default.
// Column layout persists via `persistKey`; tests pass `virtualized={false}` (jsdom has no layout).

interface EquipPickerDialogProps<T extends RowData> {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Summary of what's currently equipped, shown in the header. */
  currentSummary: ReactNode;
  data: T[];
  /** The type's full column schema (source of truth). */
  schema: TableSchema<T>;
  /** Persistence key for the picker's column layout (e.g. 'equip.weapon'). */
  persistKey: string;
  /** Hideable column ids visible by default; omit to show all. */
  preset?: readonly string[];
  getRowId: (row: T) => string;
  /** Id of the currently-equipped item, to badge its row. */
  equippedId: string | null;
  onEquip: (id: string) => void;
  /** Reset the slot to its default (unequip). */
  onReset: () => void;
  resetLabel: string;
  virtualized?: boolean;
}

export function EquipPickerDialog<T extends RowData>({
  open,
  onClose,
  title,
  currentSummary,
  data,
  schema,
  persistKey,
  preset,
  getRowId,
  equippedId,
  onEquip,
  onReset,
  resetLabel,
  virtualized = true,
}: EquipPickerDialogProps<T>) {
  const t = useT();
  // Prepend a non-interactive "Equipped" badge column so the current item is obvious.
  const leading = useMemo<ColumnDef<T>[]>(
    () => [
      badgeColumn<T>({
        id: '_equipped',
        label: t('equipPicker.equipped'),
        predicate: (row) => getRowId(row) === equippedId,
      }),
    ],
    [getRowId, equippedId, t],
  );

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content className={`${MODAL_LARGE} p-5`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-base font-semibold">{title}</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs text-neutral-400">
                {t('equipPicker.currentlyEquipped')} {currentSummary}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={t('dialogs.close')}
              className="rounded px-2 py-1 text-neutral-400 hover:text-neutral-100"
            >
              ✕
            </Dialog.Close>
          </div>

          <UnifiedTable<T>
            className="mt-3 min-h-0 flex-1"
            virtualized={virtualized}
            schema={schema}
            persistKey={persistKey}
            {...(preset ? { preset } : {})}
            leading={leading}
            data={data}
            getRowId={getRowId}
            enableGlobalFilter
            initialSorting={[{ id: 'name', desc: false }]}
            onRowClick={(r) => {
              onEquip(getRowId(r));
              onClose();
            }}
            emptyState={t('equipPicker.empty')}
          />

          <div className="mt-4 flex justify-between">
            <button
              type="button"
              onClick={() => {
                onReset();
                onClose();
              }}
              className="rounded border border-neutral-700 px-3 py-1.5 text-sm text-neutral-300 hover:bg-neutral-800"
            >
              {resetLabel}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded px-3 py-1.5 text-sm text-neutral-400 hover:text-neutral-100"
            >
              {t('dialogs.close')}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
