import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { useSaveStore } from '../../state/saveStore.ts';
import { useUIStore, type DwellerQuickFilters } from '../../state/uiStore.ts';
import { useSectionNavigate } from '../routing/useSectionNavigate.ts';
import { useGameData } from '../hooks/useGameData.ts';
import {
  selectDwellerById,
  selectDwellerRows,
  type DwellerRow,
} from '../../domain/selectors/dwellerSelectors.ts';
import {
  computePopulationCap,
  dwellerCapacity,
  DOOR_QUEUE_CAP,
  type DwellerCapacity,
} from '../../domain/selectors/vaultSelectors.ts';
import { reviveAll } from '../../domain/ops/bulkOps.ts';
import {
  addSpecialDweller,
  createDwellerAtDoor,
  DEFAULT_OUTFIT_ID,
  DEFAULT_WEAPON_ID,
  markDwellerWaiting,
  setLevel,
  type NewDwellerOpts,
} from '../../domain/ops/dwellerOps.ts';
import { pushToast } from '../../state/toastStore.ts';
import { UnifiedTable } from '../components/table/UnifiedTable.tsx';
import { selectColumn } from '../components/table/columnKit.tsx';
import { dwellerSchema } from '../components/table/schemas/dwellerSchema.tsx';
import { ResizableSplit } from '../components/ResizableSplit.tsx';
import { BulkActionBar } from '../components/dwellers/BulkActionBar.tsx';
import { CharacterSheet } from '../components/dwellers/CharacterSheet.tsx';
import { AddDwellerDialog } from '../components/dwellers/AddDwellerDialog.tsx';
import { AddSpecialDwellerDialog } from '../components/dwellers/AddSpecialDwellerDialog.tsx';
import { useT, type MessageKey } from '../../i18n/index.ts';

// Dwellers roster: save rows enriched with game data drive the table; layout persists in uiStore, filters are
// session-only. Quick chips run before the table; selecting a row opens the editable CharacterSheet.

function passesQuickFilters(row: DwellerRow, q: DwellerQuickFilters): boolean {
  // Fist/jumpsuit are the bare starter defaults - there is no empty slot in-game - so these
  // chips surface dwellers still on the default gear (the ones who need a real weapon/outfit).
  if (q.fistOnly && row.weapon?.id !== DEFAULT_WEAPON_ID) return false;
  if (q.vaultSuitOnly && row.outfit?.id !== DEFAULT_OUTFIT_ID) return false;
  if (q.emptyPet && row.pet) return false;
  if (q.deadOnly && !row.isDead) return false;
  return true;
}

/** English needs a singular and a plural form; Russian reuses one count-agnostic wording. */
const byCount = (count: number, one: MessageKey, other: MessageKey): MessageKey =>
  count === 1 ? one : other;

/** Quick roster filters shown as toolbar chips. */
const QUICK_CHIPS: ReadonlyArray<{ key: keyof DwellerQuickFilters; labelKey: MessageKey }> = [
  { key: 'fistOnly', labelKey: 'dwellers.chipFistOnly' },
  { key: 'vaultSuitOnly', labelKey: 'dwellers.chipVaultSuitOnly' },
  { key: 'emptyPet', labelKey: 'dwellers.chipEmptyPet' },
  { key: 'deadOnly', labelKey: 'dwellers.chipDeadOnly' },
];

export function DwellersView({ virtualized = true }: { virtualized?: boolean } = {}) {
  const t = useT();
  const save = useSaveStore((s) => s.save);
  const applyEdit = useSaveStore((s) => s.applyEdit);
  const { data: gameData, status: gameDataStatus } = useGameData();

  // Persisted column layout (sort/visibility/order/sizing) is owned by <UnifiedTable> via the
  // 'dwellers' key; session filters (search, per-column, quick chips, selection) stay here.
  const columnFilters = useUIStore((s) => s.dwellerColumnFilters);
  const setColumnFilters = useUIStore((s) => s.setDwellerColumnFilters);
  const globalFilter = useUIStore((s) => s.dwellerGlobalFilter);
  const setGlobalFilter = useUIStore((s) => s.setDwellerGlobalFilter);
  const quickFilters = useUIStore((s) => s.dwellerQuickFilters);
  const setQuickFilter = useUIStore((s) => s.setDwellerQuickFilter);
  const resetFilters = useUIStore((s) => s.resetDwellerFilters);
  // Selection lives in the URL (#/dwellers/:id) - deep-linkable + back-forward aware.
  const { detail } = useParams();
  const goTo = useSectionNavigate();
  const selectedDwellerId = detail != null && /^\d+$/.test(detail) ? Number(detail) : null;
  const panelWidth = useUIStore((s) => s.detailPanelWidth);
  const setPanelWidth = useUIStore((s) => s.setDetailPanelWidth);
  // Session-only in the store (not local state) so the bulk selection survives leaving the
  // Dwellers tab and coming back, instead of being dropped when the view unmounts.
  const rowSelection = useUIStore((s) => s.dwellerRowSelection);
  const setRowSelection = useUIStore((s) => s.setDwellerRowSelection);

  const [addOpen, setAddOpen] = useState(false);
  const [addSpecialOpen, setAddSpecialOpen] = useState(false);

  // Vault + door-queue occupancy, enforced by every add flow: new dwellers fill the
  // living-quarters capacity first, overflow into the 10-place door queue, and are
  // blocked when both are full (the game's own legality rules).
  const capacity = useMemo(
    () => (save ? dwellerCapacity(save, gameData?.roomCapacity) : null),
    [save, gameData],
  );
  const addBlocked = capacity !== null && capacity.vaultFree <= 0 && capacity.doorFree <= 0;

  const fullTitle = (c: DwellerCapacity): string =>
    t('dwellers.vaultFull', {
      population: c.population,
      cap: c.populationCap,
      waiting: c.waiting,
      doorCap: DOOR_QUEUE_CAP,
    });

  // Create a dweller, then open it in the sheet. The op appends it, so the new dweller
  // is the last in the (post-edit) list - read it back from the store to get its id.
  const handleCreate = useCallback(
    (opts: NewDwellerOpts) => {
      const current = useSaveStore.getState().save;
      if (!current) return;
      const cap = dwellerCapacity(current, gameData?.roomCapacity);
      if (cap.vaultFree <= 0 && cap.doorFree <= 0) {
        pushToast(t('dwellers.toastBothFull'), 'info');
        return;
      }
      const toDoor = cap.vaultFree <= 0;
      applyEdit(
        (s) => {
          const next = createDwellerAtDoor(s, opts);
          const id = next.dwellers?.id;
          return toDoor && typeof id === 'number' ? markDwellerWaiting(next, id) : next;
        },
        toDoor ? t('addDweller.undoWaiting') : t('addDweller.undo'),
      );
      if (toDoor) pushToast(t('dwellers.toastAtCapacity'), 'info');
      const list = useSaveStore.getState().save?.dwellers?.dwellers ?? [];
      const created = list[list.length - 1];
      if (created) goTo('dwellers', created.serializeId);
    },
    [applyEdit, gameData, goTo, t],
  );

  // Add the selected named special dwellers from the catalog in ONE undo step, then open
  // the last one in the sheet (read-back for its id, like handleCreate). Safety net: the
  // extracted catalog ids are all real game ids, but if one were ever unknown we
  // substitute the default + warn rather than write an id the game would silently swap
  // for a default item.
  const handleAddSpecial = useCallback(
    (uniqueIds: string[]) => {
      if (!gameData) return;
      const fixes: string[] = [];
      // Per-dweller prep OUTSIDE the op: gear substitutions + spawn level. Special/
      // legendary dwellers have no preset level in the game data (it's assigned at spawn
      // time, not baked into UniqueDwellerData), so each rolls a random 30..50 to arrive
      // battle-ready; editable afterward in the sheet.
      const preps = uniqueIds.flatMap((uniqueId) => {
        const entry = gameData.uniqueDwellers[uniqueId];
        if (!entry) return [];
        let safe = entry;
        if (!gameData.outfitById.has(entry.outfitId)) {
          fixes.push(t('addSpecial.fixOutfit', { id: entry.outfitId }));
          safe = { ...safe, outfitId: DEFAULT_OUTFIT_ID };
        }
        if (entry.weaponId && !gameData.weaponById.has(entry.weaponId)) {
          fixes.push(t('addSpecial.fixWeapon', { id: entry.weaponId }));
          safe = { ...safe, weaponId: DEFAULT_WEAPON_ID };
        }
        return [{ uniqueId, safe, level: 30 + Math.floor(Math.random() * 21) }];
      });
      const first = preps[0];
      if (!first) return;
      // Capacity routing: the first `vaultFree` picks join the vault, the rest wait at
      // the door; anything past both caps is dropped (the dialog blocks over-selection,
      // this is the safety net).
      const current = useSaveStore.getState().save;
      if (!current) return;
      const cap = dwellerCapacity(current, gameData.roomCapacity);
      const totalFree = cap.vaultFree + cap.doorFree;
      if (totalFree <= 0) {
        pushToast(t('dwellers.toastBothFull'), 'info');
        return;
      }
      const picks = preps.slice(0, totalFree);
      const toDoorCount = Math.max(0, picks.length - cap.vaultFree);
      applyEdit(
        (s) =>
          picks.reduce((acc, p, i) => {
            let next = addSpecialDweller(acc, p.uniqueId, p.safe);
            const added = next.dwellers?.dwellers ?? [];
            const newDweller = added[added.length - 1];
            if (!newDweller) return next;
            next = setLevel(next, newDweller.serializeId, p.level);
            if (i >= cap.vaultFree) next = markDwellerWaiting(next, newDweller.serializeId);
            return next;
          }, s),
        picks.length === 1
          ? t('addSpecial.undoOne', { name: first.safe.name || first.uniqueId })
          : t(byCount(picks.length, 'addSpecial.undoMany_one', 'addSpecial.undoMany_other'), {
              count: picks.length,
            }),
      );
      if (fixes.length) {
        pushToast(t('addSpecial.unknownReplaced', { items: fixes.join(' & ') }), 'info');
      }
      if (toDoorCount > 0) {
        const allWait = toDoorCount === picks.length;
        pushToast(
          allWait
            ? toDoorCount === 1
              ? t('addSpecial.toastAtDoorNew')
              : t('addSpecial.toastAtDoorAll', { count: toDoorCount })
            : t(
                byCount(
                  toDoorCount,
                  'addSpecial.toastAtDoorSome_one',
                  'addSpecial.toastAtDoorSome_other',
                ),
                { count: toDoorCount },
              ),
          'info',
        );
      }
      if (picks.length < preps.length) {
        pushToast(t('addSpecial.toastSkipped', { count: preps.length - picks.length }), 'info');
      }
      const list = useSaveStore.getState().save?.dwellers?.dwellers ?? [];
      const created = list[list.length - 1];
      if (created) goTo('dwellers', created.serializeId);
    },
    [applyEdit, gameData, goTo, t],
  );

  const onRevive = useCallback(
    (id: number) => applyEdit((s) => reviveAll(s, [id]), t('dwellerSheet.undo.revive')),
    [applyEdit, t],
  );
  const schema = useMemo(() => dwellerSchema({ onRevive, t }), [onRevive, t]);
  const leading = useMemo(() => [selectColumn<DwellerRow>((d) => d.name)], []);

  const rows = useMemo(
    () => (save ? selectDwellerRows(save, gameData ?? undefined) : []),
    [save, gameData],
  );
  const visibleRows = useMemo(
    () => rows.filter((r) => passesQuickFilters(r, quickFilters)),
    [rows, quickFilters],
  );
  // Header count mirrors the game's own dweller list ("X/Y"): dwellers in the save vs the
  // living-quarters-derived capacity. Needs the room-capacity catalog, so it's count-only
  // until game data resolves.
  const populationCap = useMemo(
    () => (save && gameData ? computePopulationCap(save, gameData.roomCapacity) : null),
    [save, gameData],
  );

  const selectedIds = useMemo(
    () =>
      Object.keys(rowSelection)
        .filter((id) => rowSelection[id])
        .map(Number),
    [rowSelection],
  );
  // The sheet edits the RAW dweller (colors/hair/faceMask aren't on the projected row).
  const selectedDweller =
    selectedDwellerId != null && save ? (selectDwellerById(save, selectedDwellerId) ?? null) : null;

  const clearSelection = (): void => setRowSelection({});

  const renderToolbar = (): ReactNode => (
    <div className="mb-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={globalFilter}
          onChange={(e) => setGlobalFilter(e.target.value)}
          placeholder={t('dwellers.searchPlaceholder')}
          aria-label={t('dwellers.searchAria')}
          className="w-64 rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm text-neutral-100 placeholder-neutral-500"
        />
        {QUICK_CHIPS.map(({ key, labelKey }) => {
          const active = quickFilters[key];
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => setQuickFilter(key, !active)}
              className={`rounded-full border px-3 py-1 text-xs ${
                active
                  ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                  : 'border-neutral-700 text-neutral-300 hover:bg-neutral-800'
              }`}
            >
              {t(labelKey)}
            </button>
          );
        })}
        <button
          type="button"
          onClick={resetFilters}
          className="rounded px-2 py-1 text-xs text-neutral-400 hover:text-neutral-100"
        >
          {t('dwellers.resetFilters')}
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            disabled={addBlocked}
            title={addBlocked && capacity !== null ? fullTitle(capacity) : undefined}
            className="rounded border border-emerald-700 px-3 py-1 text-xs text-emerald-300 hover:bg-emerald-900/40 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t('dwellers.addDweller')}
          </button>
          <button
            type="button"
            onClick={() => setAddSpecialOpen(true)}
            disabled={!gameData || addBlocked}
            title={
              !gameData
                ? t('dwellers.gameDataLoadingTitle')
                : addBlocked && capacity !== null
                  ? fullTitle(capacity)
                  : undefined
            }
            className="rounded border border-amber-700 px-3 py-1 text-xs text-amber-300 hover:bg-amber-900/40 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t('dwellers.addSpecial')}
          </button>
        </div>
      </div>
      {selectedIds.length > 0 && (
        <BulkActionBar selectedIds={selectedIds} onClear={clearSelection} />
      )}
    </div>
  );

  const tablePane = (
    <div className="flex min-w-0 flex-1 flex-col p-4">
      <div className="flex items-baseline gap-3">
        <h2 className="text-lg font-semibold">{t('view.dwellers')}</h2>
        <span className="text-sm text-neutral-400" title={t('dwellers.countTitle')}>
          {visibleRows.length === rows.length
            ? `${rows.length}${populationCap !== null ? `/${populationCap}` : ''}`
            : `${t('dwellers.shownOf', { shown: visibleRows.length, total: rows.length })}${populationCap !== null ? `/${populationCap}` : ''}`}
        </span>
        {gameDataStatus === 'loading' && (
          <span className="text-xs text-neutral-400">{t('dwellers.loadingGameData')}</span>
        )}
        {gameDataStatus === 'error' && (
          <span className="text-xs text-amber-500">{t('dwellers.gameDataUnavailable')}</span>
        )}
      </div>

      <UnifiedTable<DwellerRow>
        className="mt-3 min-h-0 flex-1"
        virtualized={virtualized}
        schema={schema}
        persistKey="dwellers"
        leading={leading}
        data={visibleRows}
        getRowId={(r) => String(r.serializeId)}
        toolbar={renderToolbar}
        columnFilters={columnFilters}
        onColumnFiltersChange={setColumnFilters}
        enableGlobalFilter
        globalFilter={globalFilter}
        onGlobalFilterChange={setGlobalFilter}
        enableRowSelection
        rowSelection={rowSelection}
        onRowSelectionChange={setRowSelection}
        onRowClick={(r) => goTo('dwellers', r.serializeId)}
        {...(selectedDwellerId != null ? { activeRowId: String(selectedDwellerId) } : {})}
        emptyState={t('dwellers.empty')}
      />
    </div>
  );

  return (
    <div className="flex h-full min-h-0">
      <ResizableSplit
        ariaLabel={t('dwellers.resizePanel')}
        width={panelWidth}
        onWidthChange={setPanelWidth}
        left={tablePane}
        right={
          selectedDweller ? (
            <CharacterSheet dweller={selectedDweller} onClose={() => goTo('dwellers', null)} />
          ) : null
        }
      />

      {addOpen && (
        <AddDwellerDialog
          open
          onClose={() => setAddOpen(false)}
          onCreate={handleCreate}
          willWait={capacity !== null && capacity.vaultFree <= 0}
        />
      )}

      {addSpecialOpen && gameData && capacity && (
        <AddSpecialDwellerDialog
          open
          onClose={() => setAddSpecialOpen(false)}
          catalog={gameData.uniqueDwellers}
          gameData={gameData}
          onAdd={handleAddSpecial}
          virtualized={virtualized}
          maxAdd={capacity.vaultFree + capacity.doorFree}
          vaultFree={capacity.vaultFree}
        />
      )}
    </div>
  );
}
