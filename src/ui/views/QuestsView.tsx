import { useEffect, useMemo, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useSaveStore } from '../../state/saveStore.ts';
import type { SaveData } from '../../domain/model/saveSchema.ts';
import { useUIStore } from '../../state/uiStore.ts';
import { pushToast } from '../../state/toastStore.ts';
import { useGameData } from '../hooks/useGameData.ts';
import { useQuestCatalog } from '../hooks/useQuestCatalog.ts';
import { useSectionNavigate } from '../routing/useSectionNavigate.ts';
import { ResizableSplit } from '../components/ResizableSplit.tsx';
import { QuestDetailPanel } from '../components/quests/QuestDetailPanel.tsx';
import { UnifiedTable } from '../components/table/UnifiedTable.tsx';
import { questTableSchema, type QuestTableRow } from '../components/table/schemas/questSchema.tsx';
import { buildQuestMapLayout } from '../../domain/quests/questGraphLayout.ts';
import { ObjectivesPanel } from '../components/quests/ObjectivesPanel.tsx';
import { QuestFilterBar } from '../components/quests/QuestFilterBar.tsx';
import { computeResourceCaps } from '../../domain/selectors/vaultSelectors.ts';
import {
  grantLineChip,
  questRegionLabel,
  questRewardChips,
  questTypeLabel,
} from '../../domain/quests/questDisplay.ts';
import { pluralKey } from '../components/season/seasonText.ts';
import { useLocale, useT } from '../../i18n/index.ts';
import {
  chainIdSet,
  EMPTY_QUEST_FILTER,
  filterQuestCatalog,
  isFilterActive,
  questFacetOptions,
  questSaveContext,
  questStatuses,
  regionOf,
  type QuestFilter,
} from '../../domain/quests/questFilter.ts';
import {
  completeQuest,
  completedDependents,
  completedQuestSet,
  isQuestComplete,
  isQuestTip,
  uncompleteQuest,
} from '../../domain/quests/questCompletion.ts';
import { Trans } from '../components/Trans.tsx';

// Quests tab: quest table (left) + detail panel. Selection lives in the URL `:detail` param
// (a quest-name), so it is deep-linkable. The multi-MB quest catalog is lazy-loaded.

type Translator = ReturnType<typeof useT>;

/** A short "2500 Caps, 1 LaserRifle, …" summary of granted rewards for the completion toast. */
function grantSummary(lines: ReturnType<typeof completeQuest>['granted'], t: Translator): string {
  const chips = lines.map((line) => grantLineChip(line, t));
  if (chips.length === 0) return t('quests.view.noRewards');
  const shown = chips.slice(0, 4).map((c) => (c.qty > 1 ? `${c.qty}× ${c.label}` : c.label));
  const extra = chips.length - shown.length;
  return shown.join(', ') + (extra > 0 ? t('quests.view.moreRewards', { count: extra }) : '');
}

export function QuestsView() {
  const t = useT();
  const { locale } = useLocale();
  const save = useSaveStore((s) => s.save);
  const applyEdit = useSaveStore((s) => s.applyEdit);
  const { data: gameData, status: gameDataStatus } = useGameData();
  const { data: catalog, status: catalogStatus, error: catalogError } = useQuestCatalog();
  const goTo = useSectionNavigate();
  const panelWidth = useUIStore((s) => s.detailPanelWidth);
  const setPanelWidth = useUIStore((s) => s.setDetailPanelWidth);

  const { detail } = useParams();

  // URL `:detail` is the source of truth; a session-only shadow restores selection when the
  // sidebar enters at bare `/quests` (one replace redirect, no back pollution). After that the
  // shadow follows the URL, so an explicit panel close sticks.
  const setStoredDetail = useUIStore((s) => s.setQuestDetail);
  // Decided once at mount: null when the tab opened WITH a selection (deep link / back-nav).
  const [restoreTo] = useState<string | null>(() =>
    detail == null ? useUIStore.getState().questDetail : null,
  );
  // Flipped by the panel's close button: an explicit close must stick, not restore right back.
  const [dismissed, setDismissed] = useState(false);
  const restoring = restoreTo != null && !dismissed && detail == null;
  useEffect(() => {
    // Skip the pre-redirect render: recording its transient `null` would wipe the very
    // selection the redirect is about to restore.
    if (restoring) return;
    setStoredDetail(detail ?? null);
  }, [detail, restoring, setStoredDetail]);

  // Two sub-tabs: the quest table and the daily-objectives editor.
  // Held in the uiStore (session-only) so leaving the section and coming back reopens the same
  // sub-tab; objectives have no per-item selection, so they need no URL detail param.
  const tab = useUIStore((s) => s.questsTab);
  const setTab = useUIStore((s) => s.setQuestsTab);

  const completed = useMemo(() => (save ? completedQuestSet(save) : new Set<string>()), [save]);

  // Filtering. The filter lives in the uiStore (session-only) so it survives switching sections.
  const filter = useUIStore((s) => s.questFilter);
  const setFilter = useUIStore((s) => s.setQuestFilter);
  const onFilterChange = (next: QuestFilter): void => {
    setFilter(next);
  };

  // Quest-log state comes from the save's pickers. With no save loaded this resolves to empty
  // ledgers, which leaves the catalog-only facets (type, environment, rewards, …) fully usable.
  const saveContext = useMemo(
    () => (catalog ? questSaveContext(save ?? ({} as SaveData), catalog.quests) : null),
    [save, catalog],
  );

  // Lane titles for the Questline facet (build-quests emits questlines already title-sorted).
  const questlineTitles = useMemo(() => catalog?.questlines.map((q) => q.title) ?? [], [catalog]);

  // The unfiltered layout: static per catalog, and the baseline for the "X of Y shown" readout.
  const fullLayout = useMemo(
    () => (catalog ? buildQuestMapLayout(catalog.questlines, catalog.quests) : null),
    [catalog],
  );

  const filtered = useMemo(
    () =>
      catalog && saveContext
        ? filterQuestCatalog(catalog.questlines, catalog.quests, filter, saveContext)
        : null,
    [catalog, saveContext, filter],
  );

  // Excel-style cascading lists: each facet only offers values that still yield a match, given
  // the OTHER facets. Recomputed per filter change (one catalog pass per facet).
  const facetOptions = useMemo(
    () =>
      catalog && saveContext
        ? questFacetOptions(catalog.questlines, catalog.quests, filter, saveContext)
        : null,
    [catalog, saveContext, filter],
  );

  // Re-pack: the filtered subset goes back through the same pure layout, so a filter collapses
  // 45 lanes to the handful that matched instead of leaving holes where quests used to be.
  const layout = useMemo(
    () =>
      filtered && isFilterActive(filter)
        ? buildQuestMapLayout(filtered.questlines, filtered.quests)
        : fullLayout,
    [filtered, filter, fullLayout],
  );

  // Header tallies count MATCHES only, not chains dragged in by expansion; nodes, not quest names,
  // are the unit. The full/shown split is reported in the filter bar's "X of Y shown" readout.
  const tally = useMemo(() => {
    if (!layout) return { quests: 0, chains: 0 };
    if (!filtered || !isFilterActive(filter)) {
      return { quests: layout.nodes.length, chains: layout.lanes.length };
    }
    const { matched } = filtered;
    const hit = (names: readonly string[]): boolean => names.some((n) => matched.has(n));
    return {
      quests: layout.nodes.filter((n) => hit(n.questNames)).length,
      chains: layout.lanes.filter((l) => hit(l.questNames)).length,
    };
  }, [layout, filtered, filter]);

  // Поиск - такой же фильтр, как остальные: он сужает таблицу.
  const query = filter.search;

  const selectedQuest = useMemo(
    () => (detail != null ? (catalog?.questByName.get(detail) ?? null) : null),
    [detail, catalog],
  );

  const tableRows = useMemo<QuestTableRow[]>(() => {
    if (!catalog || !layout) return [];
    const filtering = isFilterActive(filter);
    const rows: QuestTableRow[] = [];
    for (const node of layout.nodes) {
      const questName = node.questNames[0];
      const quest = questName ? catalog.questByName.get(questName) : undefined;
      if (!questName || !quest) continue;
      let min = Infinity;
      let max = -Infinity;
      for (const name of node.questNames) {
        const variant = catalog.questByName.get(name);
        if (!variant) continue;
        if (variant.m_questDifficultyMin != null) min = Math.min(min, variant.m_questDifficultyMin);
        if (variant.m_questDifficultyMax != null) max = Math.max(max, variant.m_questDifficultyMax);
      }
      let difficulty = '–';
      if (min !== Infinity || max !== -Infinity) {
        const lo = min === Infinity ? max : min;
        const hi = max === -Infinity ? min : max;
        difficulty = lo === hi ? String(lo) : `${lo}–${hi}`;
      }
      rows.push({
        id: node.id,
        questName,
        questNames: node.questNames,
        title: node.title,
        questline: node.questlineTitle ?? '–',
        region: questRegionLabel(node.region, t),
        type: questTypeLabel(quest.m_questType, t),
        difficulty,
        completed: node.questNames.some((name) => completed.has(name)),
        context: filtering && !node.questNames.some((name) => filtered?.matched.has(name) ?? false),
      });
    }
    return rows;
  }, [catalog, layout, filter, filtered, completed, t]);

  const tableSchema = useMemo(() => questTableSchema(t), [t]);
  const selectedRowId = useMemo(
    () =>
      detail != null
        ? (tableRows.find((row) => row.questNames.includes(detail))?.id ?? null)
        : null,
    [detail, tableRows],
  );

  const rewardChips = useMemo(
    () => (selectedQuest && gameData ? questRewardChips(selectedQuest, gameData, t) : []),
    [selectedQuest, gameData, t],
  );

  // The detail panel answers every filter facet, so the two facets it cannot read off the Quest
  // alone are resolved here with the filter's OWN helpers: status needs the save context, region
  // needs the chain node-id set. Re-deriving either in the panel would risk it disagreeing with
  // the facet that selected the quest in the first place.
  const chainIds = useMemo(() => (catalog ? chainIdSet(catalog.questlines) : null), [catalog]);

  const selectedStatuses = useMemo(
    () => (selectedQuest && saveContext ? questStatuses(selectedQuest, saveContext) : []),
    [selectedQuest, saveContext],
  );

  const selectedRegion = useMemo(
    () => (selectedQuest && chainIds ? regionOf(selectedQuest, chainIds) : null),
    [selectedQuest, chainIds],
  );

  const onComplete = (): void => {
    if (!save || !selectedQuest || !catalog) return;
    if (!gameData) {
      pushToast(t('quests.view.gameDataLoadingToast'), 'info');
      return;
    }
    // Clamp resource rewards to the save's legal caps (Section 5.4.3): grants never push a
    // resource past its computed max, and never lower an already-over-cap value.
    const caps = computeResourceCaps(save, gameData.roomCapacity);
    const result = completeQuest(save, selectedQuest.m_questName, gameData, catalog.questByName, {
      caps,
    });
    if (result.completedNames.length === 0) return;
    applyEdit(() => result.save, t('quests.history.complete', { quest: selectedQuest.title }));
    const also = result.completedNames.length - 1;
    pushToast(
      t('quests.view.completeToast', {
        quest: selectedQuest.title,
        prerequisites:
          also > 0
            ? t(
                pluralKey(locale, also, {
                  one: 'quests.view.prerequisites.one',
                  few: 'quests.view.prerequisites.few',
                  many: 'quests.view.prerequisites.many',
                  other: 'quests.view.prerequisites.other',
                }),
                { count: also },
              )
            : '',
        rewards: grantSummary(result.granted, t),
      }),
    );
  };

  const onUncomplete = (): void => {
    if (!save || !selectedQuest || !catalog) return;
    applyEdit(
      (s) => uncompleteQuest(s, selectedQuest.m_questName, catalog.questByName),
      t('quests.history.uncomplete', { quest: selectedQuest.title }),
    );
    pushToast(t('quests.view.incompleteToast', { quest: selectedQuest.title }));
  };

  // Variant-aware, like the map's node colouring: a step whose other difficulty cut is in the
  // ledger IS completed, so the panel must never offer to complete (and re-grant) it again.
  const isCompleted =
    save && selectedQuest && catalog
      ? isQuestComplete(save, selectedQuest.m_questName, catalog.questByName)
      : false;
  const isTip =
    save && selectedQuest
      ? isQuestTip(save, selectedQuest.m_questName, catalog!.questByName)
      : false;
  const blockedBy =
    save && selectedQuest
      ? completedDependents(save, selectedQuest.m_questName, catalog!.questByName)
      : [];
  const knownDependencies = useMemo(() => {
    if (!selectedQuest || !catalog) return new Set<string>();
    return new Set(
      (selectedQuest.m_questDependancies ?? []).filter((d) => catalog.questByName.has(d)),
    );
  }, [selectedQuest, catalog]);

  const leftPane = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col p-4">
      <div className="flex items-baseline gap-3">
        <h2 className="text-lg font-semibold">
          <Trans k="view.quests" />
        </h2>
        {catalog && layout && (
          <span className="text-sm text-neutral-400">
            {t('quests.view.tally', {
              quests: tally.quests,
              chains: tally.chains,
              completed: completed.size,
            })}
          </span>
        )}
        {(catalogStatus === 'loading' || gameDataStatus === 'loading') && (
          <span className="text-xs text-neutral-400">{t('quests.view.loading')}</span>
        )}
        {catalogStatus === 'error' && (
          <span className="text-xs text-amber-500">
            {catalogError ?? t('quests.view.catalogUnavailable')}
          </span>
        )}
      </div>

      <div className="mt-3 flex shrink-0 items-center gap-1">
        <input
          type="search"
          value={query}
          onChange={(e) => setFilter({ ...filter, search: e.target.value })}
          disabled={!layout}
          placeholder={t('quests.view.searchPlaceholder')}
          aria-label={t('quests.view.searchAria')}
          className="min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-xs text-neutral-200 focus:border-amber-500/60 focus:outline-none disabled:opacity-40"
        />
      </div>

      {catalog && saveContext && fullLayout && facetOptions && (
        <div className="mt-2">
          <QuestFilterBar
            filter={filter}
            onChange={onFilterChange}
            options={facetOptions}
            questlineTitles={questlineTitles}
            rotationExpired={saveContext.rotationExpired}
            shown={layout?.nodes.length ?? 0}
            total={fullLayout.nodes.length}
            matched={tally.quests}
          />
        </div>
      )}

      <div className="mt-3 flex min-h-0 min-w-0 flex-1 flex-col">
        {catalog && layout ? (
          layout.nodes.length === 0 ? (
            <p className="text-sm text-neutral-500">
              {t('quests.view.noMatches')}{' '}
              <button
                type="button"
                onClick={() => onFilterChange(EMPTY_QUEST_FILTER)}
                className="text-amber-400 underline hover:text-amber-300"
              >
                {t('quests.view.clearFilters')}
              </button>
              .
            </p>
          ) : (
            <UnifiedTable<QuestTableRow>
              className="min-h-0 flex-1"
              schema={tableSchema}
              persistKey="quests.table"
              data={tableRows}
              getRowId={(row) => row.id}
              initialSorting={[{ id: 'name', desc: false }]}
              onRowClick={(row) => goTo('quests', row.questName)}
              {...(selectedRowId ? { activeRowId: selectedRowId } : {})}
              emptyState={t('quests.view.noMatches')}
            />
          )
        ) : catalogStatus === 'error' ? (
          <p className="text-sm text-amber-500">{t('quests.view.catalogLoadFailed')}</p>
        ) : (
          <p className="text-sm text-neutral-500">{t('quests.view.loadingCatalog')}</p>
        )}
      </div>
    </div>
  );

  // Re-enter on the remembered selection (all hooks above have run; one throwaway render).
  if (restoring) {
    return <Navigate to={`/quests/${restoreTo}`} replace />;
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        role="tablist"
        aria-label={t('quests.view.tabsAria')}
        className="flex gap-1 border-b border-neutral-800 px-4 pt-3"
      >
        {(['quests', 'objectives'] as const).map((tabId) => (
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
            {tabId === 'quests' ? t('quests.view.tabQuests') : t('quests.view.tabObjectives')}
          </button>
        ))}
      </div>

      {tab === 'objectives' ? (
        <div className="min-h-0 flex-1">
          <ObjectivesPanel />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          <ResizableSplit
            ariaLabel={t('quests.view.resizePanel')}
            width={panelWidth}
            onWidthChange={setPanelWidth}
            left={leftPane}
            right={
              selectedQuest ? (
                <QuestDetailPanel
                  quest={selectedQuest}
                  questlineTitle={selectedQuest.questlineTitle ?? null}
                  completed={isCompleted}
                  statuses={selectedStatuses}
                  region={selectedRegion}
                  isTip={isTip}
                  blockedBy={blockedBy}
                  rewardChips={rewardChips}
                  canEdit={!!save}
                  onComplete={onComplete}
                  onUncomplete={onUncomplete}
                  onSelectDependency={(name) => goTo('quests', name)}
                  knownDependencies={knownDependencies}
                  onClose={() => {
                    setDismissed(true);
                    goTo('quests', null);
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
