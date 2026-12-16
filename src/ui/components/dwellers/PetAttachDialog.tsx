import { useMemo, useState } from 'react';
import * as Dialog from '../ModalDialog.tsx';
import type { GameData } from '../../../domain/gamedata/gameData.ts';
import { petBonusRange, petSpecialName } from '../../../domain/gamedata/gameData.ts';
import type { Pet } from '../../../domain/gamedata/schemas.ts';
import type { NewPet } from '../../../domain/ops/dwellerOps.ts';
import type { PetRow } from '../../../domain/selectors/petSelectors.ts';
import { UnifiedTable } from '../table/UnifiedTable.tsx';
import { petInstanceSchema } from '../table/schemas/petInstanceSchema.tsx';
import { petCatalogSchema } from '../table/schemas/petCatalogSchema.tsx';
import { NumberField } from '../forms/NumberField.tsx';
import { MODAL_LARGE } from '../../lib/modalClasses.ts';
import { useT } from '../../../i18n/index.ts';

// Pet attach/edit dialog: bonus effect is locked to the breed, only value and name are editable.
// Owned/Catalog tabs reuse the Pets-screen columns; attaching lands on Edit. State resets on each open.

/** The currently-equipped pet, for the editor view. */
export interface CurrentPet {
  id: string;
  uniqueName: string;
  bonus: string;
  bonusValue: number;
}

interface PetAttachDialogProps {
  onClose: () => void;
  gameData: GameData | null;
  /** Every owned pet instance (equipped + stored), for the "Owned" reassign table. */
  ownedPets: PetRow[];
  current: CurrentPet | null;
  allowOutOfRange: boolean;
  /** Reassign an existing owned instance (wherever it lives) onto this dweller. */
  onAssign: (pet: PetRow) => void;
  /** Mint + equip a fresh instance for a catalog breed. */
  onCreate: (pet: NewPet) => void;
  onEdit: (changes: { uniqueName?: string; bonusValue?: number }) => void;
  onDetach: () => void;
  /** Delete the equipped instance outright (not returned to storage). */
  onDelete: () => void;
  virtualized?: boolean;
}

type View = 'edit' | 'owned' | 'catalog';

/** Lightly humanize an EBonusEffect id for display (e.g. "DamageBoost" → "Damage Boost"). */
const prettyBonus = (bonus: string): string => bonus.replace(/([a-z0-9])([A-Z])/g, '$1 $2');

/** A fresh pet instance for a catalog breed at its best legal value (matches the Catalog tab). */
const newPetFor = (pet: Pet): NewPet => ({
  petId: pet.id,
  uniqueName: petSpecialName(pet),
  bonus: pet.bonus,
  bonusValue: pet.bonusMax,
});

const tabClass = (active: boolean): string =>
  `rounded px-3 py-1.5 text-sm ${
    active ? 'bg-amber-500/20 text-amber-300' : 'text-neutral-300 hover:bg-neutral-800'
  }`;

export function PetAttachDialog({
  onClose,
  gameData,
  ownedPets,
  current,
  allowOutOfRange,
  onAssign,
  onCreate,
  onEdit,
  onDetach,
  onDelete,
  virtualized = true,
}: PetAttachDialogProps) {
  const t = useT();
  const [view, setView] = useState<View>(current ? 'edit' : 'owned');

  const editRange = current && gameData ? petBonusRange(gameData, current.id) : null;

  // Reuse the Pets-screen tables verbatim: the Owned roster columns and the breed×rarity
  // catalog columns, both with their sort/filter behaviour.
  const ownedTable = useMemo(() => petInstanceSchema(t), [t]);
  const catalogTable = useMemo(() => petCatalogSchema(t), [t]);
  const catalogPets = useMemo(() => gameData?.pets ?? [], [gameData]);

  const header = current ? t('petAttach.titlePet') : t('petAttach.titleAttach');

  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content className={`${MODAL_LARGE} p-5`}>
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-base font-semibold">{header}</Dialog.Title>
            <Dialog.Close
              aria-label={t('dialogs.close')}
              className="rounded px-2 py-1 text-neutral-400 hover:text-neutral-100"
            >
              ✕
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">{t('petAttach.description')}</Dialog.Description>

          <div className="mt-3 flex gap-1 border-b border-neutral-800 pb-2">
            {current && (
              <button
                type="button"
                className={tabClass(view === 'edit')}
                onClick={() => setView('edit')}
              >
                {t('petAttach.tabEdit')}
              </button>
            )}
            <button
              type="button"
              className={tabClass(view === 'owned')}
              onClick={() => setView('owned')}
            >
              {t('petAttach.tabOwned')}
            </button>
            <button
              type="button"
              className={tabClass(view === 'catalog')}
              onClick={() => setView('catalog')}
            >
              {t('petAttach.tabCatalog')}
            </button>
          </div>

          {/* Edit the equipped pet ------------------------------------------------ */}
          {view === 'edit' && current && (
            <div className="mt-4 flex flex-col gap-3">
              <div className="text-sm text-neutral-300">
                <span className="text-neutral-400">{t('petAttach.bonusLocked')} </span>
                {prettyBonus(current.bonus)}
                {editRange && (
                  <span className="text-neutral-400">
                    {' '}
                    {t('petAttach.legalRange', { min: editRange.min, max: editRange.max })}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-end gap-4">
                <NumberField
                  label={t('petAttach.bonusValue')}
                  value={current.bonusValue}
                  onCommit={(v) => onEdit({ bonusValue: v })}
                  min={editRange?.min ?? 0}
                  max={editRange?.max ?? 9999}
                  allowOutOfRange={allowOutOfRange}
                />
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] uppercase tracking-wide text-neutral-400">
                    {t('petAttach.uniqueName')}
                  </span>
                  <input
                    type="text"
                    aria-label={t('petAttach.uniqueName')}
                    defaultValue={current.uniqueName}
                    key={`petname-${current.id}-${current.uniqueName}`}
                    onBlur={(e) => onEdit({ uniqueName: e.target.value })}
                    className="rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm text-neutral-100"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDetach();
                    onClose();
                  }}
                  className="rounded border border-red-800 px-3 py-1.5 text-sm text-red-300 hover:bg-red-900/30"
                >
                  {t('petAttach.detach')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete();
                    onClose();
                  }}
                  className="rounded border border-red-700 bg-red-900/40 px-3 py-1.5 text-sm text-red-200 hover:bg-red-900/60"
                >
                  {t('petAttach.deletePet')}
                </button>
              </div>
            </div>
          )}

          {/* Assign an owned instance (equipped on anyone, or in storage) --------- */}
          {view === 'owned' && (
            <UnifiedTable<PetRow>
              className="mt-3 min-h-0 flex-1"
              virtualized={virtualized}
              schema={ownedTable}
              persistKey="petAttach.owned"
              data={ownedPets}
              getRowId={(r) => r.rowId}
              enableGlobalFilter
              onRowClick={(r) => {
                onAssign(r);
                setView('edit'); // jump to Edit so the just-attached pet can be tuned without reopening
              }}
              emptyState={t('petAttach.emptyOwned')}
            />
          )}

          {/* Equip a fresh instance from the full catalog ------------------------- */}
          {view === 'catalog' && (
            <UnifiedTable<Pet>
              className="mt-3 min-h-0 flex-1"
              virtualized={virtualized}
              schema={catalogTable}
              persistKey="petAttach.catalog"
              data={catalogPets}
              getRowId={(p) => p.id}
              enableGlobalFilter
              onRowClick={(p) => {
                onCreate(newPetFor(p));
                setView('edit'); // jump to Edit so the freshly-minted pet can be tuned without reopening
              }}
              emptyState={t('petAttach.emptyCatalog')}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
