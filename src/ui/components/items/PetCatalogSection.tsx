import { useMemo, useState } from 'react';
import { useSaveStore } from '../../../state/saveStore.ts';
import { useUIStore } from '../../../state/uiStore.ts';
import { useGameData } from '../../hooks/useGameData.ts';
import { selectDwellerRows } from '../../../domain/selectors/dwellerSelectors.ts';
import type { Pet } from '../../../domain/gamedata/schemas.ts';
import { createPet, type NewPet } from '../../../domain/ops/dwellerOps.ts';
import { petSpecialName } from '../../../domain/gamedata/gameData.ts';
import { addPet } from '../../../domain/ops/storageOps.ts';
import { computeItemCapacity } from '../../../domain/selectors/vaultSelectors.ts';
import { pushToast } from '../../../state/toastStore.ts';
import { CatalogTableView, type CatalogAddItem } from './CatalogTableView.tsx';
import { EquipOnDwellersDialog } from './EquipOnDwellersDialog.tsx';
import { petCatalogSchema } from '../table/schemas/petCatalogSchema.tsx';
import { useStorageCapacityGuard } from '../storage/StorageCapacityNotice.tsx';
import { useT } from '../../../i18n/index.ts';

// Pet catalog: pets are instances, so add/equip mint a fresh one at the breed's top legal value
// (`addPet` / `createPet`; the latter returns the previous pet to storage). Custom rolls stay in Owned.

/** Build a fresh pet instance for a catalog id at its best legal value. */
function newPetFor(pet: Pet): NewPet {
  return {
    petId: pet.id,
    uniqueName: petSpecialName(pet),
    bonus: pet.bonus,
    bonusValue: pet.bonusMax,
  };
}

export function PetCatalogSection({ virtualized = true }: { virtualized?: boolean } = {}) {
  const t = useT();
  const save = useSaveStore((s) => s.save);
  const applyEdit = useSaveStore((s) => s.applyEdit);
  const { data: gameData, status: gameDataStatus } = useGameData();

  const [equipId, setEquipId] = useState<string | null>(null);

  const pets = useMemo(() => gameData?.pets ?? [], [gameData]);
  const schema = useMemo(() => petCatalogSchema(t), [t]);
  const dwellerRows = useMemo(
    () => (save ? selectDwellerRows(save, gameData ?? undefined) : []),
    [save, gameData],
  );

  const equipPet = equipId ? (pets.find((p) => p.id === equipId) ?? null) : null;

  // Storage-capacity guardrail, shared with the other catalog tabs: stored pets count
  // against the vault's item capacity like any other inventory item, so adds are blocked
  // past capacity unless the remembered bypass is on. (Equip is a swap, so it stays open.)
  const slotsFree = useMemo(
    () =>
      save && gameData?.roomCapacity
        ? computeItemCapacity(save, gameData.roomCapacity) -
          (save.vault?.inventory?.items?.length ?? 0)
        : null,
    [save, gameData],
  );
  const { blocked, notice } = useStorageCapacityGuard(slotsFree, 1);
  const bypassCapacity = useUIStore((s) => s.storageBypassCapacity);

  const onAddToStorage = (items: CatalogAddItem[]): void => {
    const grants = items
      .map((it) => ({ pet: pets.find((p) => p.id === it.id) ?? null, count: it.count }))
      .filter((g): g is { pet: Pet; count: number } => g.pet !== null);
    const total = grants.reduce((n, g) => n + g.count, 0);
    if (total === 0) return;
    if (blocked) return; // buttons are disabled; belt-and-braces for keyboard flows
    if (slotsFree !== null && !bypassCapacity && total > Math.max(0, slotsFree)) {
      // Full is handled by `blocked`; this catches a partial overflow (e.g. 3 free, add 5).
      pushToast(t('catalogs.notEnoughSpace', { count: Math.max(0, slotsFree) }));
      return;
    }
    // Pets are instances, so a count of N mints N fresh instances of the breed (each at its
    // top legal value) rather than bumping a fungible stack.
    applyEdit((s) => {
      let next = s;
      for (const { pet, count } of grants) {
        for (let i = 0; i < count; i += 1) next = addPet(next, newPetFor(pet));
      }
      return next;
    }, `Add ${total} pets to storage`);
    pushToast(
      t('catalogs.addedToStorage', {
        count: total,
        noun: total === 1 ? t('catalogs.petOne') : t('catalogs.petMany'),
      }),
    );
  };

  const onConfirmEquip = (serializeIds: number[]): void => {
    if (!equipPet || serializeIds.length === 0) return;
    const pet = newPetFor(equipPet);
    applyEdit(
      (s) => serializeIds.reduce((acc, did) => createPet(acc, did, pet), s),
      `Equip ${petSpecialName(equipPet)}`,
    );
    pushToast(
      serializeIds.length === 1
        ? t('catalogs.equippedOne', { item: petSpecialName(equipPet) })
        : t('catalogs.equippedMany', {
            item: petSpecialName(equipPet),
            count: serializeIds.length,
          }),
    );
  };

  return (
    <div className="h-full min-h-0">
      <CatalogTableView<Pet>
        title={t('view.pets')}
        unitNoun={t('catalogs.petsNoun')}
        data={pets}
        schema={schema}
        persistKey="catalog.pets"
        getRowId={(p) => p.id}
        getRowLabel={(p) => petSpecialName(p)}
        searchLabel={t('pets.searchAria')}
        searchPlaceholder={t('pets.searchPlaceholder')}
        gameDataStatus={gameDataStatus}
        onAddToStorage={onAddToStorage}
        addDisabled={blocked}
        addDisabledReason={t('catalogs.storageMaxed')}
        notice={notice}
        onEquip={(id) => setEquipId(id)}
        equipLabel={t('catalogs.equip')}
        virtualized={virtualized}
      />

      {equipPet && (
        <EquipOnDwellersDialog
          open
          onClose={() => setEquipId(null)}
          slot="Pet"
          itemName={petSpecialName(equipPet)}
          dwellers={dwellerRows}
          onConfirm={onConfirmEquip}
          virtualized={virtualized}
        />
      )}
    </div>
  );
}
