import { useMemo, useState, type ReactNode } from 'react';
import type { RowSelectionState } from '@tanstack/react-table';
import type { ColumnDef } from '../components/table/tableFeatures.ts';

import { useSaveStore } from '../../state/saveStore.ts';
import { useGameData } from '../hooks/useGameData.ts';
import { pushToast } from '../../state/toastStore.ts';
import { UnifiedTable } from '../components/table/UnifiedTable.tsx';
import { actionsColumn, selectColumn, type RowAction } from '../components/table/columnKit.tsx';
import { buildCollectionRows } from '../../domain/items/collectionCatalog.ts';
import {
  collectionSchema,
  type CollectionViewRow,
} from '../components/table/schemas/collectionSchema.tsx';
import {
  addCollectionEntries,
  collectionCodes,
  removeCollectionEntries,
  setCollectionEntriesNew,
  COLLECTION_KEYS,
  type CollectionKey,
} from '../../domain/ops/collectionOps.ts';
import type { SaveData } from '../../domain/model/saveSchema.ts';
import { Trans } from '../components/Trans.tsx';
import { useT } from '../../i18n/index.ts';

// Survival Guide catalog editor over `survivalW` collections, structured like RecipesView;
// collecting writes "N" entries (in-game NEW badge); "Mark seen" clears it. jsdom tests pass
// `virtualized={false}`.
export function SurvivalGuideView({ virtualized = true }: { virtualized?: boolean } = {}) {
  const t = useT();
  const save = useSaveStore((s) => s.save);
  const applyEdit = useSaveStore((s) => s.applyEdit);
  const { data: gameData, status: gameDataStatus } = useGameData();

  const [globalFilter, setGlobalFilter] = useState('');
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const rows = useMemo<CollectionViewRow[]>(() => {
    const catalog = buildCollectionRows(gameData ?? undefined);
    const codesByKey = new Map<CollectionKey, ReadonlyMap<string, boolean>>(
      COLLECTION_KEYS.map((key) => [key, save ? collectionCodes(save, key) : new Map()]),
    );
    return catalog.map((r) => {
      const isNew = codesByKey.get(r.category)?.get(r.code);
      return { ...r, status: isNew === undefined ? 'missing' : isNew ? 'new' : 'seen' };
    });
  }, [gameData, save]);

  const rowByKey = useMemo(() => new Map(rows.map((r) => [r.key, r])), [rows]);
  const selectedRows = useMemo(
    () =>
      Object.keys(rowSelection)
        .filter((key) => rowSelection[key])
        .map((key) => rowByKey.get(key))
        .filter((r): r is CollectionViewRow => r !== undefined),
    [rowSelection, rowByKey],
  );
  const clearSelection = (): void => setRowSelection({});

  /** Apply one per-category op across a mixed-category row set as a SINGLE undo step. */
  const forEachCategory = (
    target: readonly CollectionViewRow[],
    op: (s: SaveData, key: CollectionKey, codes: string[]) => SaveData,
  ): ((s: SaveData) => SaveData) => {
    const byCategory = new Map<CollectionKey, string[]>();
    for (const r of target) {
      const codes = byCategory.get(r.category) ?? [];
      codes.push(r.code);
      byCategory.set(r.category, codes);
    }
    return (s) => [...byCategory.entries()].reduce((acc, [key, codes]) => op(acc, key, codes), s);
  };

  const plural = (n: number): string => (n === 1 ? 'entry' : 'entries');

  /** The translated singular/plural noun used by the guide toasts. */
  const guideUnit = (n: number): string =>
    n === 1 ? t('guide.unitEntry') : t('guide.unitEntries');

  const onCollect = (target: readonly CollectionViewRow[]): void => {
    if (target.length === 0) return;
    applyEdit(
      forEachCategory(target, (s, key, codes) => addCollectionEntries(s, key, codes)),
      `Collect ${target.length} guide ${plural(target.length)}`,
    );
    pushToast(t('guide.collectedMsg', { count: target.length, unit: guideUnit(target.length) }));
    clearSelection();
  };

  const onRemove = (target: readonly CollectionViewRow[]): void => {
    if (target.length === 0) return;
    applyEdit(
      forEachCategory(target, removeCollectionEntries),
      `Remove ${target.length} guide ${plural(target.length)}`,
    );
    pushToast(t('guide.removedMsg', { count: target.length, unit: guideUnit(target.length) }));
    clearSelection();
  };

  const onSetNew = (target: readonly CollectionViewRow[], isNew: boolean): void => {
    if (target.length === 0) return;
    const label = isNew ? 'new' : 'seen';
    applyEdit(
      forEachCategory(target, (s, key, codes) => setCollectionEntriesNew(s, key, codes, isNew)),
      `Mark ${target.length} guide ${plural(target.length)} ${label}`,
    );
    pushToast(
      t(isNew ? 'guide.markedNewMsg' : 'guide.markedSeenMsg', {
        count: target.length,
        unit: guideUnit(target.length),
      }),
    );
    clearSelection();
  };

  // Header bulk actions (no selection needed), each ONE applyEdit = one undo step.
  const missingRows = useMemo(() => rows.filter((r) => r.status === 'missing'), [rows]);
  const newRows = useMemo(() => rows.filter((r) => r.status === 'new'), [rows]);
  const collectedCount = rows.length - missingRows.length;

  const schema = useMemo(() => collectionSchema(t), [t]);
  const leading = useMemo(() => [selectColumn<CollectionViewRow>((r) => r.name)], []);

  const trailing = useMemo<ColumnDef<CollectionViewRow>[]>(() => {
    const actions: RowAction<CollectionViewRow>[] = [
      {
        text: t('guide.collect'),
        tone: 'emerald',
        ariaLabel: (r) => t('guide.collectName', { name: r.name }),
        hidden: (r) => r.status !== 'missing',
        disabled: () => !save,
        onClick: (r) => onCollect([r]),
      },
      {
        text: t('guide.markSeen'),
        tone: 'sky',
        ariaLabel: (r) => t('guide.markSeenName', { name: r.name }),
        hidden: (r) => r.status !== 'new',
        disabled: () => !save,
        onClick: (r) => onSetNew([r], false),
      },
      {
        text: t('guide.markNew'),
        tone: 'sky',
        ariaLabel: (r) => t('guide.markNewName', { name: r.name }),
        hidden: (r) => r.status !== 'seen',
        disabled: () => !save,
        onClick: (r) => onSetNew([r], true),
      },
      {
        text: t('guide.remove'),
        tone: 'red',
        ariaLabel: (r) => t('guide.removeName', { name: r.name }),
        hidden: (r) => r.status === 'missing',
        disabled: () => !save,
        onClick: (r) => onRemove([r]),
      },
    ];
    return [actionsColumn(actions, { size: 190 })];
    // The action callbacks close over the current `save`; rebuild when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save, t]);

  const renderToolbar = (): ReactNode => (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <input
        type="search"
        value={globalFilter}
        onChange={(e) => setGlobalFilter(e.target.value)}
        placeholder={t('guide.searchPlaceholder')}
        aria-label={t('guide.searchAria')}
        className="w-64 rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm text-neutral-100 placeholder-neutral-500"
      />
      {selectedRows.length > 0 && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onCollect(selectedRows.filter((r) => r.status === 'missing'))}
            className="rounded border border-emerald-700 px-3 py-1 text-xs text-emerald-300 hover:bg-emerald-900/40"
          >
            {t('guide.collect')} ({selectedRows.filter((r) => r.status === 'missing').length})
          </button>
          <button
            type="button"
            onClick={() =>
              onSetNew(
                selectedRows.filter((r) => r.status === 'new'),
                false,
              )
            }
            className="rounded border border-sky-700 px-3 py-1 text-xs text-sky-300 hover:bg-sky-900/40"
          >
            {t('guide.markSeen')} ({selectedRows.filter((r) => r.status === 'new').length})
          </button>
          <button
            type="button"
            onClick={() => onRemove(selectedRows.filter((r) => r.status !== 'missing'))}
            className="rounded border border-red-800 px-3 py-1 text-xs text-red-300 hover:bg-red-900/40"
          >
            {t('guide.remove')} ({selectedRows.filter((r) => r.status !== 'missing').length})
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
          disabled={!save || missingRows.length === 0}
          onClick={() => onCollect(missingRows)}
          title={
            missingRows.length === 0
              ? t('guide.allCollectedTitle')
              : t('guide.collectAllTitle', { count: missingRows.length })
          }
          className="rounded border border-emerald-700 px-3 py-1 text-xs text-emerald-300 hover:bg-emerald-900/40 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          {t('guide.collectAll')}
          {missingRows.length > 0 ? ` (${missingRows.length})` : ''}
        </button>
        <button
          type="button"
          disabled={!save || newRows.length === 0}
          onClick={() => onSetNew(newRows, false)}
          title={
            newRows.length === 0
              ? t('guide.noNewTitle')
              : t('guide.markAllSeenTitle', { count: newRows.length })
          }
          className="rounded border border-sky-700 px-3 py-1 text-xs text-sky-300 hover:bg-sky-900/40 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          {t('guide.markAllSeen')}
          {newRows.length > 0 ? ` (${newRows.length})` : ''}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col p-4">
      <div className="flex items-baseline gap-3">
        <h2 className="text-lg font-semibold">
          <Trans k="view.survivalGuide" />
        </h2>
        <span className="text-sm text-neutral-400">
          {t('guide.collectedCount', { collected: collectedCount, total: rows.length })}
        </span>
        {gameDataStatus === 'loading' && (
          <span className="text-xs text-neutral-400">{t('catalogs.loadingGameData')}</span>
        )}
        {gameDataStatus === 'error' && (
          <span className="text-xs text-amber-500">{t('catalogs.gameDataUnavailable')}</span>
        )}
      </div>

      <UnifiedTable<CollectionViewRow>
        className="mt-3 min-h-0 flex-1"
        virtualized={virtualized}
        schema={schema}
        persistKey="survival-guide"
        leading={leading}
        trailing={trailing}
        data={rows}
        getRowId={(r) => r.key}
        toolbar={renderToolbar}
        initialSorting={[{ id: 'name', desc: false }]}
        enableGlobalFilter
        globalFilter={globalFilter}
        onGlobalFilterChange={setGlobalFilter}
        enableRowSelection
        rowSelection={rowSelection}
        onRowSelectionChange={setRowSelection}
        emptyState={t('guide.empty')}
      />
    </div>
  );
}
