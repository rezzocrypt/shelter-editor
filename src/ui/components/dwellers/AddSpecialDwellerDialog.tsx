import { useMemo, useState } from 'react';
import * as Dialog from '../ModalDialog.tsx';
import type { RowSelectionState } from '@tanstack/react-table';
import type { ColumnDef } from '../table/tableFeatures.ts';

import type { GameData } from '../../../domain/gamedata/gameData.ts';
import type { Special, UniqueDweller } from '../../../domain/gamedata/schemas.ts';
import { UnifiedTable } from '../table/UnifiedTable.tsx';
import { selectColumn } from '../table/columnKit.tsx';
import { specialDwellerSchema, type SpecialRow } from '../table/schemas/specialDwellerSchema.tsx';
import { MODAL_LARGE } from '../../lib/modalClasses.ts';
import { useT, type MessageKey } from '../../../i18n/index.ts';

// Add special/legendary named dwellers from the full catalog with multi-select; "Add N selected"
// adds all in one undo step. Mounted only while open; tests pass `virtualized={false}` (jsdom).

interface AddSpecialDwellerDialogProps {
  open: boolean;
  onClose: () => void;
  catalog: Record<string, UniqueDweller>;
  gameData: GameData | null;
  onAdd: (uniqueIds: string[]) => void;
  virtualized?: boolean;
  /** Total addable: free vault slots + free door-queue places. Selecting more disables Add. */
  maxAdd?: number;
  /** Free in-vault slots; picks beyond this wait at the door. */
  vaultFree?: number;
}

const SPECIAL_LABELS = ['S', 'P', 'E', 'C', 'I', 'A', 'L'] as const;

/** English needs a singular and a plural form; Russian reuses one count-agnostic wording. */
const byCount = (count: number, one: MessageKey, other: MessageKey): MessageKey =>
  count === 1 ? one : other;

/** Outfit SPECIAL bonus → "+3 S +2 P" (matches the roster's outfit column). */
function summarizeOutfitSpecial(special: Special | null | undefined): string {
  if (!special) return '';
  return SPECIAL_LABELS.filter((k) => special[k] > 0)
    .map((k) => `+${special[k]} ${k}`)
    .join(' ');
}

function buildRows(
  catalog: Record<string, UniqueDweller>,
  gameData: GameData | null,
  t: (key: MessageKey, params?: Record<string, string | number>) => string,
): SpecialRow[] {
  const outfitName = (id: string): string => gameData?.outfitById.get(id)?.name ?? id;
  const weaponName = (id: string): string =>
    id ? (gameData?.weaponById.get(id)?.name ?? id) : 'Fist';
  const weaponDamage = (id: string): string => {
    const w = id ? gameData?.weaponById.get(id) : undefined;
    return w ? `${w.damageMin}–${w.damageMax}` : '';
  };
  return Object.entries(catalog)
    .map(([uniqueId, e]) => ({
      uniqueId,
      fullName: `${e.name} ${e.lastName}`.trim() || uniqueId,
      genderLabel: e.gender === 1 ? t('dwellerCommon.female') : t('dwellerCommon.male'),
      stats: e.stats,
      outfitId: e.outfitId,
      outfit: outfitName(e.outfitId),
      outfitBonus: summarizeOutfitSpecial(gameData?.outfitById.get(e.outfitId)?.special),
      weaponId: e.weaponId,
      weapon: weaponName(e.weaponId),
      weaponDamage: weaponDamage(e.weaponId),
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export function AddSpecialDwellerDialog({
  open,
  onClose,
  catalog,
  gameData,
  onAdd,
  virtualized = true,
  maxAdd,
  vaultFree,
}: AddSpecialDwellerDialogProps) {
  const t = useT();
  const rows = useMemo(() => buildRows(catalog, gameData, t), [catalog, gameData, t]);
  const schema = useMemo(() => specialDwellerSchema(t), [t]);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const leading = useMemo<ColumnDef<SpecialRow>[]>(
    () => [selectColumn<SpecialRow>((r) => r.fullName)],
    [],
  );

  const selectedIds = useMemo(
    () => Object.keys(rowSelection).filter((id) => rowSelection[id]),
    [rowSelection],
  );
  const overCap = maxAdd !== undefined && selectedIds.length > maxAdd;
  const toDoorCount = vaultFree !== undefined ? Math.max(0, selectedIds.length - vaultFree) : 0;
  const allWait = toDoorCount === selectedIds.length;
  const freeSlots = maxAdd ?? 0;

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content className={`${MODAL_LARGE} p-5`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-base font-semibold">
                {t('addSpecial.title')}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs text-neutral-400">
                {t('addSpecial.description', { count: rows.length })}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={t('dialogs.close')}
              className="rounded px-2 py-1 text-neutral-400 hover:text-neutral-100"
            >
              ✕
            </Dialog.Close>
          </div>

          <UnifiedTable<SpecialRow>
            className="mt-3 min-h-0 flex-1"
            virtualized={virtualized}
            schema={schema}
            persistKey="addSpecialDweller"
            leading={leading}
            data={rows}
            getRowId={(r) => r.uniqueId}
            enableGlobalFilter
            enableRowSelection
            rowSelection={rowSelection}
            onRowSelectionChange={setRowSelection}
            initialSorting={[{ id: 'fullName', desc: false }]}
            onRowClick={(r) =>
              setRowSelection((prev) => {
                const next = { ...prev };
                if (next[r.uniqueId]) delete next[r.uniqueId];
                else next[r.uniqueId] = true;
                return next;
              })
            }
            emptyState={t('addSpecial.empty')}
          />

          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs text-neutral-400">
              {t('dwellerCommon.selectedCount', { count: selectedIds.length })}
              {overCap && (
                <span className="ml-2 text-amber-400">
                  {t(byCount(freeSlots, 'addSpecial.onlySlots_one', 'addSpecial.onlySlots_other'), {
                    count: freeSlots,
                  })}
                </span>
              )}
              {!overCap && toDoorCount > 0 && (
                <span className="ml-2 text-amber-400">
                  {allWait
                    ? t('addSpecial.toDoorAll')
                    : t(
                        byCount(
                          toDoorCount,
                          'addSpecial.toDoorCount_one',
                          'addSpecial.toDoorCount_other',
                        ),
                        { count: toDoorCount },
                      )}
                </span>
              )}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded px-3 py-1.5 text-sm text-neutral-400 hover:text-neutral-100"
              >
                {t('dialogs.cancel')}
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0 || overCap}
                title={overCap ? t('addSpecial.overCapTitle', { count: freeSlots }) : undefined}
                onClick={() => {
                  onAdd(selectedIds);
                  onClose();
                }}
                className="rounded border border-emerald-700 px-3 py-1.5 text-sm text-emerald-300 hover:bg-emerald-900/40 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t(
                  byCount(
                    selectedIds.length,
                    'addSpecial.addButton_one',
                    'addSpecial.addButton_other',
                  ),
                  { count: selectedIds.length },
                )}
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
