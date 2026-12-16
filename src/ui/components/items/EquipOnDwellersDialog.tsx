import { useMemo, useState } from 'react';
import * as Dialog from '../ModalDialog.tsx';
import type { RowSelectionState } from '@tanstack/react-table';
import type { ColumnDef } from '../table/tableFeatures.ts';

import type { DwellerRow } from '../../../domain/selectors/dwellerSelectors.ts';
import { UnifiedTable } from '../table/UnifiedTable.tsx';
import { selectColumn } from '../table/columnKit.tsx';
import { dwellerSchema } from '../table/schemas/dwellerSchema.tsx';
import { MODAL_LARGE } from '../../lib/modalClasses.ts';
import { useT, type MessageKey } from '../../../i18n/index.ts';

// Single catalog item → many dwellers: chooser lists location, current slot item and SPECIAL stats, and
// returns selected serializeIds for one undo step. Mounted while open, so selection resets each time.

export type EquipSlot = 'Weapon' | 'Outfit' | 'Pet';

const SLOT_LABEL_KEY: Record<EquipSlot, MessageKey> = {
  Weapon: 'catalogs.slotWeapon',
  Outfit: 'catalogs.slotOutfit',
  Pet: 'catalogs.slotPet',
};

/** The dweller's current item name for the slot being equipped (or "–" when empty). */
function currentSlotLabel(dweller: DwellerRow, slot: EquipSlot): string {
  if (slot === 'Weapon') return dweller.weapon?.name ?? '–';
  if (slot === 'Outfit') return dweller.outfit?.name ?? '–';
  const pet = dweller.pet;
  return pet ? pet.uniqueName || pet.breed : '–';
}

interface EquipOnDwellersDialogProps {
  open: boolean;
  onClose: () => void;
  slot: EquipSlot;
  itemName: string;
  dwellers: DwellerRow[];
  onConfirm: (serializeIds: number[]) => void;
  virtualized?: boolean;
}

export function EquipOnDwellersDialog({
  open,
  onClose,
  slot,
  itemName,
  dwellers,
  onConfirm,
  virtualized = true,
}: EquipOnDwellersDialogProps) {
  const t = useT();
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const selectedIds = useMemo(
    () =>
      Object.keys(rowSelection)
        .filter((id) => rowSelection[id])
        .map(Number)
        .sort((a, b) => a - b),
    [rowSelection],
  );

  const slotTitle = t(SLOT_LABEL_KEY[slot]);
  const slotNoun = slotTitle.toLowerCase();
  const slotKey = slot.toLowerCase();

  const schema = useMemo(() => dwellerSchema({ t }), [t]);
  // Pinned columns the chooser always shows: the select checkbox and this slot's CURRENT
  // item (which the equip will replace). The rest come from the dweller schema via the
  // preset below, and the Columns button reveals anything else.
  const leading = useMemo<ColumnDef<DwellerRow>[]>(() => {
    const slotLabel = t(SLOT_LABEL_KEY[slot]);
    return [
      selectColumn<DwellerRow>((d) => d.name || `#${d.serializeId}`),
      {
        id: 'current',
        accessorFn: (d) => currentSlotLabel(d, slot),
        header: t('catalogs.currentSlot', { slot: slotLabel }),
        cell: ({ getValue }) => {
          const label = getValue<string>();
          return <span title={label}>{label}</span>;
        },
        size: 170,
        enableColumnFilter: false,
      },
    ];
  }, [slot, t]);
  // Location matters most for outfits (the room's SPECIAL drives the choice) + the SPECIAL
  // stats; name + level round it out.
  const preset = ['name', 'assignment', 'level', 's', 'p', 'e', 'c', 'i', 'a', 'l'];

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content className={`${MODAL_LARGE} p-5`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-base font-semibold">
                {t('catalogs.equipTitle', { item: itemName })}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs text-neutral-400">
                {t('catalogs.equipDescription', { slot: slotNoun })}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={t('catalogs.close')}
              className="rounded px-2 py-1 text-neutral-400 hover:text-neutral-100"
            >
              ✕
            </Dialog.Close>
          </div>

          <UnifiedTable<DwellerRow>
            className="mt-3 min-h-0 flex-1"
            virtualized={virtualized}
            schema={schema}
            persistKey={`equipOnDwellers.${slotKey}`}
            preset={preset}
            leading={leading}
            data={dwellers}
            getRowId={(d) => String(d.serializeId)}
            enableGlobalFilter
            enableRowSelection
            rowSelection={rowSelection}
            onRowSelectionChange={setRowSelection}
            initialSorting={[{ id: 'name', desc: false }]}
            emptyState={t('catalogs.noDwellersToEquip')}
          />

          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs text-neutral-400">
              {t('catalogs.selected', { count: selectedIds.length })}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded px-3 py-1.5 text-sm text-neutral-400 hover:text-neutral-100"
              >
                {t('catalogs.cancel')}
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => {
                  onConfirm(selectedIds);
                  onClose();
                }}
                className="rounded border border-sky-700 px-3 py-1.5 text-sm text-sky-300 hover:bg-sky-900/40 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {selectedIds.length === 1
                  ? t('catalogs.equipOnOne')
                  : t('catalogs.equipOnMany', { count: selectedIds.length })}
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
