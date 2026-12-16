import { useMemo, useState } from 'react';
import type { RowSelectionState } from '@tanstack/react-table';
import type { ColumnDef } from '../components/table/tableFeatures.ts';

import { useParams } from 'react-router-dom';
import { useSaveStore } from '../../state/saveStore.ts';
import { useUIStore } from '../../state/uiStore.ts';
import { useSectionNavigate } from '../routing/useSectionNavigate.ts';
import { useGameData } from '../hooks/useGameData.ts';
import {
  selectPetByLocation,
  selectPetRows,
  type PetLocation,
  type PetRow,
} from '../../domain/selectors/petSelectors.ts';
import { selectDwellerRows } from '../../domain/selectors/dwellerSelectors.ts';
import {
  assignPet,
  deletePet,
  deletePets,
  editPet,
  maxPetStats,
  sendPetToStorage,
} from '../../domain/ops/petOps.ts';
import { petBonusRange } from '../../domain/gamedata/gameData.ts';
import { pushToast } from '../../state/toastStore.ts';
import { UnifiedTable } from '../components/table/UnifiedTable.tsx';
import { actionsColumn, selectColumn } from '../components/table/columnKit.tsx';
import { ResizableSplit } from '../components/ResizableSplit.tsx';
import { petInstanceSchema } from '../components/table/schemas/petInstanceSchema.tsx';
import { PetSheet } from '../components/pets/PetSheet.tsx';
import { PetCatalogSection } from '../components/items/PetCatalogSection.tsx';
import { Trans } from '../components/Trans.tsx';
import { useT } from '../../i18n/index.ts';

// Pets master-detail: every owned instance (equipped or in storage) and <PetSheet>.
// Pets have no stable id, so selection is a location (row id = owner / inventory index).
// Ops can change it, so handlers read back the post-op location (new index last).

/** Parse a roster row id (`e:<dwellerId>` / `s:<index>`) back into a pet location. */
function parseRowId(rowId: string): PetLocation | null {
  const n = Number(rowId.slice(2));
  if (!Number.isInteger(n)) return null;
  if (rowId.startsWith('e:')) return { kind: 'equipped', dwellerId: n };
  if (rowId.startsWith('s:')) return { kind: 'stored', index: n };
  return null;
}

/** Inventory index of the most recently appended item (for post-op re-selection). */
function lastInventoryIndex(): number {
  const items = useSaveStore.getState().save?.vault?.inventory?.items ?? [];
  return items.length - 1;
}

export function PetsView({ virtualized = true }: { virtualized?: boolean } = {}) {
  const t = useT();
  const save = useSaveStore((s) => s.save);
  const applyEdit = useSaveStore((s) => s.applyEdit);
  const allowOutOfRange = useUIStore((s) => s.allowOutOfRange);
  const { data: gameData, status: gameDataStatus } = useGameData();

  // Persisted column layout is owned by <UnifiedTable> via the 'pets' key; session filters
  // (search, per-column) stay here.
  const columnFilters = useUIStore((s) => s.petColumnFilters);
  const setColumnFilters = useUIStore((s) => s.setPetColumnFilters);
  const globalFilter = useUIStore((s) => s.petGlobalFilter);
  const setGlobalFilter = useUIStore((s) => s.setPetGlobalFilter);
  // Selected pet instance lives in the URL (#/pets/e:<id> or #/pets/s:<idx>) - deep-linkable.
  const { detail } = useParams();
  const goTo = useSectionNavigate();
  const selectedPetRowId = detail ?? null;
  const setSelectedPetRowId = (rowId: string | null): void => goTo('pets', rowId);
  const panelWidth = useUIStore((s) => s.detailPanelWidth);
  const setPanelWidth = useUIStore((s) => s.setDetailPanelWidth);

  const [tab, setTab] = useState<'owned' | 'catalog'>('owned');
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const rows = useMemo<PetRow[]>(
    () => (save ? selectPetRows(save, gameData ?? undefined) : []),
    [save, gameData],
  );
  const dwellerRows = useMemo(
    () => (save ? selectDwellerRows(save, gameData ?? undefined) : []),
    [save, gameData],
  );
  const schema = useMemo(() => petInstanceSchema(t), [t]);

  const location = selectedPetRowId ? parseRowId(selectedPetRowId) : null;
  const resolved = location && save ? selectPetByLocation(save, location) : null;

  const selectedRowIds = useMemo(
    () => Object.keys(rowSelection).filter((id) => rowSelection[id]),
    [rowSelection],
  );

  // Deleting shifts stored-pet inventory indexes, so every `s:<index>` row id (checkbox
  // selection AND the URL detail selection) can point at the wrong pet afterwards - clear
  // both instead of guessing.
  const afterDelete = (): void => {
    setRowSelection({});
    setSelectedPetRowId(null);
  };

  const onDeleteSelected = (): void => {
    const locations = selectedRowIds.map(parseRowId).filter((l): l is PetLocation => l !== null);
    if (locations.length === 0) return;
    applyEdit(
      (s) => deletePets(s, locations),
      `Delete ${locations.length} pet${locations.length === 1 ? '' : 's'}`,
    );
    pushToast(
      locations.length === 1
        ? t('pets.deletedOne')
        : t('pets.deletedMany', { count: locations.length }),
    );
    afterDelete();
  };

  // Bulk "max all stats": set every owned pet's rolled bonus value to its breed/rarity legal
  // maximum. Needs game data to know each pet's ceiling; disabled until it loads / no pets.
  const maxableCount = useMemo(() => {
    if (!gameData) return 0;
    return rows.filter((r) => petBonusRange(gameData, r.id) != null).length;
  }, [gameData, rows]);

  const onMaxAllStats = (): void => {
    if (!gameData || maxableCount === 0) return;
    const maxFor = (id: string): number | null => petBonusRange(gameData, id)?.max ?? null;
    applyEdit(
      (s) => maxPetStats(s, maxFor),
      `Max ${maxableCount} pet stat${maxableCount === 1 ? '' : 's'}`,
    );
    pushToast(
      maxableCount === 1 ? t('pets.maxedOne') : t('pets.maxedMany', { count: maxableCount }),
    );
  };

  const onDeleteRow = (row: PetRow): void => {
    const label = row.uniqueName || row.breed;
    applyEdit((s) => deletePet(s, row.location), `Delete pet ${label}`);
    pushToast(t('pets.deletedItem', { name: label }));
    afterDelete();
  };

  // Leading select checkboxes + trailing per-row Delete, composed around the pet schema.
  const leading = useMemo(() => [selectColumn<PetRow>((r) => r.uniqueName || r.breed)], []);
  const trailing = useMemo<ColumnDef<PetRow>[]>(
    () => [
      actionsColumn<PetRow>(
        [
          {
            text: t('catalogs.delete'),
            tone: 'red',
            ariaLabel: (r) => t('catalogs.deleteName', { name: r.uniqueName || r.breed }),
            onClick: (r) => onDeleteRow(r),
          },
        ],
        { size: 90 },
      ),
    ],
    // onDeleteRow closes over the current save via applyEdit; the store handles staleness.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        role="tablist"
        aria-label={t('pets.viewAria')}
        className="flex gap-1 border-b border-neutral-800 px-4 pt-3"
      >
        {(['owned', 'catalog'] as const).map((tabId) => (
          <button
            key={tabId}
            type="button"
            role="tab"
            aria-selected={tab === tabId}
            onClick={() => setTab(tabId)}
            className={`rounded-t px-3 py-1.5 text-sm ${
              tab === tabId
                ? 'bg-neutral-800 font-medium text-amber-300'
                : 'text-neutral-400 hover:text-neutral-100'
            }`}
          >
            {tabId === 'owned' ? t('catalogs.owned') : t('catalogs.catalogTab')}
          </button>
        ))}
      </div>

      {tab === 'catalog' ? (
        <div className="min-h-0 flex-1">
          <PetCatalogSection virtualized={virtualized} />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          <ResizableSplit
            ariaLabel={t('pets.resizePanel')}
            width={panelWidth}
            onWidthChange={setPanelWidth}
            left={
              <div className="flex min-w-0 flex-1 flex-col p-4">
                <div className="flex items-baseline gap-3">
                  <h2 className="text-lg font-semibold">
                    <Trans k="view.pets" />
                  </h2>
                  <span className="text-sm text-neutral-400">
                    {t('catalogs.ownedCount', { count: rows.length })}
                  </span>
                  {gameDataStatus === 'loading' && (
                    <span className="text-xs text-neutral-400">
                      {t('catalogs.loadingGameData')}
                    </span>
                  )}
                  {gameDataStatus === 'error' && (
                    <span className="text-xs text-amber-500">
                      {t('catalogs.gameDataUnavailableRaw')}
                    </span>
                  )}
                </div>

                <UnifiedTable<PetRow>
                  className="mt-3 min-h-0 flex-1"
                  virtualized={virtualized}
                  schema={schema}
                  persistKey="pets"
                  leading={leading}
                  trailing={trailing}
                  data={rows}
                  getRowId={(r) => r.rowId}
                  toolbar={() => (
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <input
                        type="search"
                        value={globalFilter}
                        onChange={(e) => setGlobalFilter(e.target.value)}
                        placeholder={t('pets.searchPlaceholder')}
                        aria-label={t('pets.searchAria')}
                        className="w-64 rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm text-neutral-100 placeholder-neutral-500"
                      />
                      <button
                        type="button"
                        onClick={onMaxAllStats}
                        disabled={maxableCount === 0}
                        title={t('pets.maxAllTitle')}
                        className="rounded border border-amber-800 px-3 py-1 text-xs text-amber-300 hover:bg-amber-900/30 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {t('pets.maxAllStats')}
                      </button>
                      {selectedRowIds.length > 0 && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={onDeleteSelected}
                            className="rounded border border-red-800 px-3 py-1 text-xs text-red-300 hover:bg-red-900/40"
                          >
                            {t('catalogs.deleteCount', { count: selectedRowIds.length })}
                          </button>
                          <button
                            type="button"
                            onClick={() => setRowSelection({})}
                            className="rounded px-2 py-1 text-xs text-neutral-400 hover:text-neutral-100"
                          >
                            {t('catalogs.clear')}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                  columnFilters={columnFilters}
                  onColumnFiltersChange={setColumnFilters}
                  enableGlobalFilter
                  globalFilter={globalFilter}
                  onGlobalFilterChange={setGlobalFilter}
                  enableRowSelection
                  rowSelection={rowSelection}
                  onRowSelectionChange={setRowSelection}
                  onRowClick={(r) => setSelectedPetRowId(r.rowId)}
                  {...(selectedPetRowId ? { activeRowId: selectedPetRowId } : {})}
                  emptyState={t('pets.empty')}
                />
              </div>
            }
            right={
              location && resolved ? (
                <PetSheet
                  location={location}
                  item={resolved.item}
                  {...(resolved.ownerName !== undefined ? { ownerName: resolved.ownerName } : {})}
                  gameData={gameData}
                  allowOutOfRange={allowOutOfRange}
                  dwellers={dwellerRows}
                  onClose={() => setSelectedPetRowId(null)}
                  onEdit={(changes) => applyEdit((s) => editPet(s, location, changes), 'Edit pet')}
                  onAssign={(dwellerId) => {
                    applyEdit((s) => assignPet(s, location, dwellerId), 'Assign pet');
                    setSelectedPetRowId(`e:${dwellerId}`);
                  }}
                  onSendToStorage={() => {
                    applyEdit((s) => sendPetToStorage(s, location), 'Send pet to storage');
                    setSelectedPetRowId(`s:${lastInventoryIndex()}`);
                  }}
                  onDelete={() => {
                    applyEdit((s) => deletePet(s, location), 'Delete pet');
                    setSelectedPetRowId(null);
                  }}
                />
              ) : null
            }
          />
        </div>
      )}
    </div>
  );
}
