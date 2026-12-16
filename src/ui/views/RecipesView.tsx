import { useMemo, useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import type { RowSelectionState } from '@tanstack/react-table';
import type { ColumnDef } from '../components/table/tableFeatures.ts';

import { useSaveStore } from '../../state/saveStore.ts';
import { useUIStore } from '../../state/uiStore.ts';
import { useGameData } from '../hooks/useGameData.ts';
import { useSectionNavigate } from '../routing/useSectionNavigate.ts';
import { pushToast } from '../../state/toastStore.ts';
import { UnifiedTable } from '../components/table/UnifiedTable.tsx';
import { ResizableSplit } from '../components/ResizableSplit.tsx';
import { RecipeSidePanel } from '../components/recipes/RecipeSidePanel.tsx';
import { selectColumn } from '../components/table/columnKit.tsx';
import { buildRecipeRows } from '../../domain/items/recipeCatalog.ts';
import { recipeSchema, type RecipeViewRow } from '../components/table/schemas/recipeSchema.tsx';
import {
  addRecipes,
  applyThemeRecipe,
  buildTheme,
  isThemeApplied,
  isThemeBuilt,
  recipeKnown,
  removeRecipes,
  unapplyThemeRecipe,
  unbuildTheme,
} from '../../domain/ops/recipeOps.ts';
import { Trans } from '../components/Trans.tsx';
import { useT } from '../../i18n/index.ts';

// Recipes catalog: searchable/filterable recipe table joined to weapon/outfit names + icons;
// selection toggles `survivalW.recipes`, theme rows build/apply. Uses DataTable directly;
// jsdom tests pass `virtualized={false}`.
export function RecipesView({ virtualized = true }: { virtualized?: boolean } = {}) {
  const t = useT();
  const save = useSaveStore((s) => s.save);
  const applyEdit = useSaveStore((s) => s.applyEdit);
  const { data: gameData, status: gameDataStatus } = useGameData();
  const goTo = useSectionNavigate();
  const panelWidth = useUIStore((s) => s.detailPanelWidth);
  const setPanelWidth = useUIStore((s) => s.setDetailPanelWidth);

  // The selected recipe (its detail panel is open) lives in the URL `:detail` param, so the
  // selection is deep-linkable and the Outfits/Weapons "Craftable" jump lands here already
  // open + highlighted. Clicking a row toggles it; the panel's close button clears it.
  const { detail } = useParams();

  const [globalFilter, setGlobalFilter] = useState('');
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const rows = useMemo<RecipeViewRow[]>(() => {
    const catalog = buildRecipeRows(gameData ?? undefined, t);
    return catalog.map((r) => {
      const built = save && r.kind === 'Theme' ? isThemeBuilt(save, r.id) : false;
      const applied = save && r.kind === 'Theme' ? isThemeApplied(save, r.id) : false;
      // Built/applied logically imply the recipe is known (the game stores these as
      // independent fields that can disagree), so fold them into the displayed `known`.
      const known = (save ? recipeKnown(save, r.id) : false) || built || applied;
      return { ...r, known, built, applied };
    });
  }, [gameData, save, t]);

  const selectedIds = useMemo(
    () => Object.keys(rowSelection).filter((id) => rowSelection[id]),
    [rowSelection],
  );
  const clearSelection = (): void => setRowSelection({});

  const onAddToCollection = (ids: string[]): void => {
    if (ids.length === 0) return;
    applyEdit((s) => addRecipes(s, ids), `Add ${ids.length} to recipes`);
    pushToast(t('recipes.addedToCollection', { count: ids.length }));
    clearSelection();
  };

  const onRemoveFromCollection = (ids: string[]): void => {
    if (ids.length === 0) return;
    applyEdit((s) => removeRecipes(s, ids), `Remove ${ids.length} from recipes`);
    pushToast(t('recipes.removedFromCollection', { count: ids.length }));
    clearSelection();
  };

  const onToggleCollection = (row: RecipeViewRow): void => {
    if (row.known) {
      // Remove cascades for theme recipes (also un-applies + un-builds).
      applyEdit((s) => removeRecipes(s, [row.id]), `Remove ${row.name} from recipes`);
      pushToast(t('recipes.removedOne', { name: row.name }));
    } else {
      applyEdit((s) => addRecipes(s, [row.id]), `Add ${row.name} to recipes`);
      pushToast(t('recipes.addedOne', { name: row.name }));
    }
  };

  const onToggleBuild = (row: RecipeViewRow): void => {
    applyEdit(
      (s) => (row.built ? unbuildTheme(s, row.id) : buildTheme(s, row.id)),
      `${row.built ? 'Unbuild' : 'Build'} ${row.name}`,
    );
  };

  const onToggleApply = (row: RecipeViewRow): void => {
    applyEdit(
      (s) => (row.applied ? unapplyThemeRecipe(s, row.id) : applyThemeRecipe(s, row.id)),
      `${row.applied ? 'Unapply' : 'Apply'} ${row.name}`,
    );
  };

  // Header bulk actions (no selection needed): unlock the whole catalog, and build every
  // theme. Each is ONE applyEdit = one undo step, disabled when there is nothing to do.
  const unknownIds = useMemo(() => rows.filter((r) => !r.known).map((r) => r.id), [rows]);
  const unbuiltThemeIds = useMemo(
    () => rows.filter((r) => r.kind === 'Theme' && !r.built).map((r) => r.id),
    [rows],
  );
  const unlockAll = (): void => {
    applyEdit((s) => addRecipes(s, unknownIds), 'Unlock all recipes');
    pushToast(
      unknownIds.length === 1
        ? t('recipes.unlockedOne')
        : t('recipes.unlockedMany', { count: unknownIds.length }),
    );
  };
  const buildAllThemes = (): void => {
    // buildTheme also ensures the recipe is known, so this covers locked themes too.
    applyEdit(
      (s) => unbuiltThemeIds.reduce((acc, id) => buildTheme(acc, id), s),
      'Build all themes',
    );
    pushToast(
      unbuiltThemeIds.length === 1
        ? t('recipes.builtThemesOne')
        : t('recipes.builtThemesMany', { count: unbuiltThemeIds.length }),
    );
  };

  // Master-detail: resolve the selected row + its joined catalog item for the side panel.
  const selectedRow = useMemo(
    () => (detail != null ? (rows.find((r) => r.id === detail) ?? null) : null),
    [detail, rows],
  );
  const selWeapon =
    selectedRow?.kind === 'Weapon' ? (gameData?.weaponById.get(selectedRow.id) ?? null) : null;
  const selOutfit =
    selectedRow?.kind === 'Outfit' ? (gameData?.outfitById.get(selectedRow.id) ?? null) : null;
  // Clicking a row opens its panel; clicking the open row again closes it.
  const onRowClick = (r: RecipeViewRow): void => goTo('recipes', detail === r.id ? null : r.id);
  // Reverse jump: only weapon/outfit recipes have a catalog item to view.
  const onViewInTab =
    selectedRow && selectedRow.kind !== 'Theme'
      ? () => goTo(selectedRow.kind === 'Weapon' ? 'weapons' : 'outfits', selectedRow.id)
      : undefined;

  const schema = useMemo(() => recipeSchema(t), [t]);
  const leading = useMemo(() => [selectColumn<RecipeViewRow>((r) => r.name)], []);

  // A theme-aware Build/Apply actions column (location-specific: conditional buttons +
  // disabled-while-no-save) appended after the schema's data columns.
  const trailing = useMemo<ColumnDef<RecipeViewRow>[]>(() => {
    const actionsColumn: ColumnDef<RecipeViewRow> = {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const r = row.original;
        return (
          <span className="flex gap-1">
            <button
              type="button"
              disabled={!save}
              title={r.known ? t('recipes.removeFromCollection') : t('recipes.addToCollection')}
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollection(r);
              }}
              className={`rounded border px-2 py-0.5 text-xs disabled:opacity-40 ${
                r.known
                  ? 'border-red-800 text-red-300 hover:bg-red-900/40'
                  : 'border-emerald-700 text-emerald-300 hover:bg-emerald-900/40'
              }`}
            >
              {r.known ? t('recipes.remove') : t('recipes.add')}
            </button>
            {r.kind === 'Theme' && (
              <>
                <button
                  type="button"
                  disabled={!save}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleBuild(r);
                  }}
                  className="rounded border border-sky-700 px-2 py-0.5 text-xs text-sky-300 hover:bg-sky-900/40 disabled:opacity-40"
                >
                  {r.built ? t('recipes.unbuild') : t('recipes.build')}
                </button>
                <button
                  type="button"
                  disabled={!save}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleApply(r);
                  }}
                  className="rounded border border-amber-700 px-2 py-0.5 text-xs text-amber-300 hover:bg-amber-900/40 disabled:opacity-40"
                >
                  {r.applied ? t('recipes.unapply') : t('recipes.apply')}
                </button>
              </>
            )}
          </span>
        );
      },
      size: 250,
      enableSorting: false,
      enableColumnFilter: false,
    };
    return [actionsColumn];
    // onToggleBuild/onToggleApply close over the current `save`; rebuild when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save, t]);

  const renderToolbar = (): ReactNode => (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <input
        type="search"
        value={globalFilter}
        onChange={(e) => setGlobalFilter(e.target.value)}
        placeholder={t('recipes.searchPlaceholder')}
        aria-label={t('recipes.searchAria')}
        className="w-64 rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm text-neutral-100 placeholder-neutral-500"
      />
      {selectedIds.length > 0 && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onAddToCollection(selectedIds)}
            className="rounded border border-emerald-700 px-3 py-1 text-xs text-emerald-300 hover:bg-emerald-900/40"
          >
            {t('recipes.addToCollection')} ({selectedIds.length})
          </button>
          <button
            type="button"
            onClick={() => onRemoveFromCollection(selectedIds)}
            className="rounded border border-red-800 px-3 py-1 text-xs text-red-300 hover:bg-red-900/40"
          >
            {t('recipes.removeFromCollection')} ({selectedIds.length})
          </button>
          <button
            type="button"
            onClick={clearSelection}
            className="rounded px-2 py-1 text-xs text-neutral-400 hover:text-neutral-100"
          >
            {t('catalogs.clear')}
          </button>
        </div>
      )}
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={!save || unknownIds.length === 0}
          onClick={unlockAll}
          title={
            unknownIds.length === 0
              ? t('recipes.allUnlockedTitle')
              : t('recipes.unlockAllTitle', { count: unknownIds.length })
          }
          className="rounded border border-emerald-700 px-3 py-1 text-xs text-emerald-300 hover:bg-emerald-900/40 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          {t('recipes.unlockAll')}
          {unknownIds.length > 0 ? ` (${unknownIds.length})` : ''}
        </button>
        <button
          type="button"
          disabled={!save || unbuiltThemeIds.length === 0}
          onClick={buildAllThemes}
          title={
            unbuiltThemeIds.length === 0
              ? t('recipes.allBuiltTitle')
              : t('recipes.buildAllTitle', { count: unbuiltThemeIds.length })
          }
          className="rounded border border-sky-700 px-3 py-1 text-xs text-sky-300 hover:bg-sky-900/40 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          {t('recipes.buildAllThemes')}
          {unbuiltThemeIds.length > 0 ? ` (${unbuiltThemeIds.length})` : ''}
        </button>
      </div>
    </div>
  );

  const leftPane = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col p-4">
      <div className="flex items-baseline gap-3">
        <h2 className="text-lg font-semibold">
          <Trans k="view.recipes" />
        </h2>
        <span className="text-sm text-neutral-400">
          {t('recipes.count', { count: rows.length })}
        </span>
        {gameDataStatus === 'loading' && (
          <span className="text-xs text-neutral-400">{t('catalogs.loadingGameData')}</span>
        )}
        {gameDataStatus === 'error' && (
          <span className="text-xs text-amber-500">{t('catalogs.gameDataUnavailable')}</span>
        )}
      </div>

      <UnifiedTable<RecipeViewRow>
        className="mt-3 min-h-0 flex-1"
        virtualized={virtualized}
        schema={schema}
        persistKey="recipes"
        leading={leading}
        trailing={trailing}
        data={rows}
        getRowId={(r) => r.id}
        toolbar={renderToolbar}
        initialSorting={[{ id: 'name', desc: false }]}
        enableGlobalFilter
        globalFilter={globalFilter}
        onGlobalFilterChange={setGlobalFilter}
        enableRowSelection
        rowSelection={rowSelection}
        onRowSelectionChange={setRowSelection}
        onRowClick={onRowClick}
        {...(detail != null ? { activeRowId: detail } : {})}
        focusRowId={detail ?? null}
        emptyState={t('recipes.empty')}
      />
    </div>
  );

  return (
    <div className="flex h-full min-h-0">
      <ResizableSplit
        ariaLabel={t('recipes.resizePanel')}
        width={panelWidth}
        onWidthChange={setPanelWidth}
        left={leftPane}
        right={
          selectedRow ? (
            <RecipeSidePanel
              row={selectedRow}
              weapon={selWeapon}
              outfit={selOutfit}
              canEdit={!!save}
              onToggleCollection={() => onToggleCollection(selectedRow)}
              onClose={() => goTo('recipes', null)}
              {...(onViewInTab ? { onViewInTab } : {})}
            />
          ) : null
        }
      />
    </div>
  );
}
