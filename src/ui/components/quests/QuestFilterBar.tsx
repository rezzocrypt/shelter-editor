import { useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { Popover } from '../Popover.tsx';
import { useT, type MessageKey } from '../../../i18n/index.ts';
import {
  questEnvironmentLabel,
  questRegionLabel,
  questSchemeName,
  questTypeLabel,
} from '../../../domain/quests/questDisplay.ts';
import {
  EMPTY_QUEST_FILTER,
  isFilterActive,
  type QuestFacetOptions,
  type QuestFilter,
  type QuestFlag,
  type QuestStatus,
  type RewardBucket,
} from '../../../domain/quests/questFilter.ts';
import type { QuestMapRegion } from '../../../domain/quests/questGraphLayout.ts';

// Quests-tab filter bar: one dropdown per facet, purely presentational (QuestsView owns the
// QuestFilter). Facet options are catalog enums; questlines arrive as a prop.

const DIFFICULTY_MIN = 0;
const DIFFICULTY_MAX = 60;

/** A facet option before translation: the label/hint keys resolve against the active locale. */
interface OptionSpec<T> {
  value: T;
  labelKey: MessageKey;
  hintKey?: MessageKey;
}

const STATUS_OPTIONS: OptionSpec<QuestStatus>[] = [
  {
    value: 'inLog',
    labelKey: 'quests.filter.statusInLog',
    hintKey: 'quests.filter.statusInLogHint',
  },
  {
    value: 'completed',
    labelKey: 'quests.filter.statusCompleted',
    hintKey: 'quests.filter.statusCompletedHint',
  },
  {
    value: 'incomplete',
    labelKey: 'quests.filter.statusIncomplete',
    hintKey: 'quests.filter.statusIncompleteHint',
  },
  {
    value: 'skipped',
    labelKey: 'quests.filter.statusSkipped',
    hintKey: 'quests.filter.statusSkippedHint',
  },
  {
    value: 'deployed',
    labelKey: 'quests.filter.statusDeployed',
    hintKey: 'quests.filter.statusDeployedHint',
  },
];

const QUEST_TYPES = [0, 1, 2, 3, 4, 5, 6];
const QUEST_SCHEMES = [0, 1, 2, 3, 4, 5];
const QUEST_ENVIRONMENTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const REGIONS: QuestMapRegion[] = ['chain', 'standalone', 'repeatable'];
const FLAG_OPTIONS: OptionSpec<QuestFlag>[] = [
  {
    value: 'repeatable',
    labelKey: 'quests.filter.flagRepeatable',
    hintKey: 'quests.filter.flagRepeatableHint',
  },
  {
    value: 'timeLimited',
    labelKey: 'quests.filter.flagTimeLimited',
    hintKey: 'quests.filter.flagTimeLimitedHint',
  },
  {
    value: 'hidden',
    labelKey: 'quests.filter.flagHidden',
    hintKey: 'quests.filter.flagHiddenHint',
  },
];
const REWARD_OPTIONS: OptionSpec<RewardBucket>[] = [
  { value: 'weapon', labelKey: 'quests.filter.rewardWeapons' },
  { value: 'outfit', labelKey: 'quests.filter.rewardOutfits' },
  { value: 'pet', labelKey: 'quests.filter.rewardPets' },
  { value: 'dweller', labelKey: 'quests.filter.rewardDwellers' },
  { value: 'junk', labelKey: 'quests.filter.rewardJunk' },
  { value: 'recipe', labelKey: 'quests.filter.rewardRecipes' },
  { value: 'recipeParts', labelKey: 'quests.filter.rewardRecipeParts' },
  { value: 'caps', labelKey: 'quests.filter.rewardCaps' },
  { value: 'quantum', labelKey: 'quests.filter.rewardQuantum' },
  { value: 'consumable', labelKey: 'quests.filter.rewardConsumable' },
  { value: 'lunchbox', labelKey: 'quests.filter.rewardLunchboxes' },
  { value: 'mrHandy', labelKey: 'quests.filter.rewardMrHandy' },
  { value: 'clue', labelKey: 'quests.filter.rewardClues' },
  { value: 'pokerChip', labelKey: 'quests.filter.rewardPokerChips' },
];

function toggleValue<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

type Translator = ReturnType<typeof useT>;

/** Resolve a facet's label/hint keys for the active locale. */
function translateOptions<T>(
  specs: readonly OptionSpec<T>[],
  t: Translator,
): { value: T; label: string; hint?: string }[] {
  return specs.map((spec) =>
    spec.hintKey
      ? { value: spec.value, label: t(spec.labelKey), hint: t(spec.hintKey) }
      : { value: spec.value, label: t(spec.labelKey) },
  );
}

function FunnelIcon(): ReactElement {
  return (
    <svg viewBox="0 0 16 16" className="h-3 w-3" fill="currentColor" aria-hidden="true">
      <path d="M1.5 2.5h13a.5.5 0 0 1 .4.8L10 9.2V13a.5.5 0 0 1-.28.45l-2.5 1.2A.5.5 0 0 1 6.5 14V9.2L1.1 3.3a.5.5 0 0 1 .4-.8Z" />
    </svg>
  );
}

/** A facet dropdown: funnel + label + selected-count badge, panel supplied by `children`. */
function FacetPopover({
  label,
  count,
  children,
  width = 'w-56',
}: {
  label: string;
  count: number;
  children: ReactNode;
  width?: string;
}): ReactElement {
  const t = useT();

  return (
    <Popover
      align="start"
      className={width}
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-label={t('quests.filter.byLabel', { label })}
          aria-pressed={count > 0}
          className={`flex items-center gap-1.5 rounded border px-2 py-1 text-xs transition-colors ${
            count > 0
              ? 'border-amber-500 bg-amber-500/15 text-amber-300'
              : 'border-neutral-700 text-neutral-300 hover:bg-neutral-800'
          }`}
        >
          <FunnelIcon />
          {label}
          {count > 0 && (
            <span className="rounded-full bg-amber-500/25 px-1.5 tabular-nums text-[10px]">
              {count}
            </span>
          )}
        </button>
      )}
    >
      {children}
    </Popover>
  );
}

/** Facet checkbox list: ticked values stay listed even if they fall out of `available` (showing 0), so they can be cleared. */
function CheckList<T extends string | number>({
  options,
  selected,
  onToggle,
  available,
  searchable = false,
}: {
  options: { value: T; label: string; hint?: string }[];
  selected: readonly T[];
  onToggle: (value: T) => void;
  available: ReadonlyMap<T, number>;
  searchable?: boolean;
}): ReactElement {
  const t = useT();
  const [query, setQuery] = useState('');
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const offered = options.filter((o) => available.has(o.value) || selected.includes(o.value));
    return needle === '' ? offered : offered.filter((o) => o.label.toLowerCase().includes(needle));
  }, [options, query, available, selected]);

  return (
    <div className="flex flex-col gap-1.5">
      {searchable && (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('quests.filter.searchPlaceholder')}
          aria-label={t('quests.filter.searchAria')}
          className="rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-xs text-neutral-100 focus:border-amber-500/60 focus:outline-none"
        />
      )}
      {shown.length === 0 ? (
        <p className="px-1 py-2 text-xs text-neutral-400">{t('quests.filter.noMatches')}</p>
      ) : (
        <ul className="max-h-64 overflow-auto">
          {shown.map((o) => (
            <li key={String(o.value)}>
              <label
                title={o.hint}
                className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-xs text-neutral-200 hover:bg-neutral-800"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(o.value)}
                  onChange={() => onToggle(o.value)}
                />
                <span className="truncate">{o.label}</span>
                <span className="ml-auto shrink-0 tabular-nums text-[10px] text-neutral-500">
                  {available.get(o.value) ?? 0}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export interface QuestFilterBarProps {
  filter: QuestFilter;
  onChange: (next: QuestFilter) => void;
  /** Per-facet values that still yield matches; drives the Excel-style cascading lists. */
  options: QuestFacetOptions;
  /** Lane titles from the loaded catalog. */
  questlineTitles: readonly string[];
  /** True when the save's daily/weekly rotation has lapsed (the log filter will look thin). */
  rotationExpired: boolean;
  /** Nodes drawn vs nodes in the unfiltered map, for the "showing X of Y" readout. */
  shown: number;
  total: number;
  /** Nodes that matched outright; `shown` minus this is the chain context dragged in around them. */
  matched: number;
}

export function QuestFilterBar({
  filter,
  onChange,
  options,
  questlineTitles,
  rotationExpired,
  shown,
  total,
  matched,
}: QuestFilterBarProps): ReactElement {
  const t = useT();
  const statusOptions = translateOptions(STATUS_OPTIONS, t);
  const flagOptions = translateOptions(FLAG_OPTIONS, t);
  const rewardOptions = translateOptions(REWARD_OPTIONS, t);

  const set = <K extends keyof QuestFilter>(key: K, value: QuestFilter[K]): void =>
    onChange({ ...filter, [key]: value });

  const active = isFilterActive(filter);
  const difficulty = filter.difficulty;

  const setDifficultyBound = (bound: 'min' | 'max', raw: string): void => {
    const base = difficulty ?? { min: DIFFICULTY_MIN, max: DIFFICULTY_MAX };
    const next = {
      ...base,
      [bound]: raw === '' ? (bound === 'min' ? DIFFICULTY_MIN : DIFFICULTY_MAX) : Number(raw),
    };
    const isWholeRange = next.min <= DIFFICULTY_MIN && next.max >= DIFFICULTY_MAX;
    set('difficulty', isWholeRange ? null : next);
  };

  return (
    <div className="flex shrink-0 flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <FacetPopover label={t('quests.filter.status')} count={filter.status.length}>
          <CheckList
            options={statusOptions}
            selected={filter.status}
            available={options.status}
            onToggle={(v) => set('status', toggleValue(filter.status, v))}
          />
        </FacetPopover>

        <FacetPopover label={t('quests.filter.type')} count={filter.types.length}>
          <CheckList
            options={QUEST_TYPES.map((type) => ({ value: type, label: questTypeLabel(type, t) }))}
            selected={filter.types}
            available={options.types}
            onToggle={(v) => set('types', toggleValue(filter.types, v))}
          />
        </FacetPopover>

        <FacetPopover label={t('quests.filter.region')} count={filter.regions.length}>
          <CheckList
            options={REGIONS.map((r) => ({ value: r, label: questRegionLabel(r, t) }))}
            selected={filter.regions}
            available={options.regions}
            onToggle={(v) => set('regions', toggleValue(filter.regions, v))}
          />
        </FacetPopover>

        <FacetPopover
          label={t('quests.filter.questline')}
          count={filter.questlines.length}
          width="w-64"
        >
          <CheckList
            searchable
            options={questlineTitles.map((title) => ({ value: title, label: title }))}
            selected={filter.questlines}
            available={options.questlines}
            onToggle={(v) => set('questlines', toggleValue(filter.questlines, v))}
          />
        </FacetPopover>

        <FacetPopover label={t('quests.filter.scheme')} count={filter.schemes.length}>
          <CheckList
            options={QUEST_SCHEMES.map((s) => ({ value: s, label: questSchemeName(s, t) }))}
            selected={filter.schemes}
            available={options.schemes}
            onToggle={(v) => set('schemes', toggleValue(filter.schemes, v))}
          />
        </FacetPopover>

        <FacetPopover label={t('quests.filter.environment')} count={filter.environments.length}>
          <CheckList
            searchable
            options={QUEST_ENVIRONMENTS.map((e) => ({
              value: e,
              label: questEnvironmentLabel(e, t),
            }))}
            selected={filter.environments}
            available={options.environments}
            onToggle={(v) => set('environments', toggleValue(filter.environments, v))}
          />
        </FacetPopover>

        <FacetPopover label={t('quests.filter.rewards')} count={filter.rewards.length}>
          <CheckList
            options={rewardOptions}
            selected={filter.rewards}
            available={options.rewards}
            onToggle={(v) => set('rewards', toggleValue(filter.rewards, v))}
          />
        </FacetPopover>

        <FacetPopover label={t('quests.filter.flags')} count={filter.flags.length}>
          <CheckList
            options={flagOptions}
            selected={filter.flags}
            available={options.flags}
            onToggle={(v) => set('flags', toggleValue(filter.flags, v))}
          />
        </FacetPopover>

        <FacetPopover label={t('quests.filter.difficulty')} count={difficulty ? 1 : 0} width="w-52">
          <div className="flex flex-col gap-2">
            <p className="text-[11px] text-neutral-400">{t('quests.filter.difficultyHint')}</p>
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={DIFFICULTY_MIN}
                max={DIFFICULTY_MAX}
                value={difficulty?.min ?? ''}
                onChange={(e) => setDifficultyBound('min', e.target.value)}
                placeholder={t('quests.filter.minPlaceholder', { min: DIFFICULTY_MIN })}
                aria-label={t('quests.filter.minAria')}
                className="w-16 rounded border border-neutral-700 bg-neutral-950 px-1 py-1 text-xs text-neutral-100"
              />
              <span className="text-neutral-400">–</span>
              <input
                type="number"
                min={DIFFICULTY_MIN}
                max={DIFFICULTY_MAX}
                value={difficulty?.max ?? ''}
                onChange={(e) => setDifficultyBound('max', e.target.value)}
                placeholder={t('quests.filter.maxPlaceholder', { max: DIFFICULTY_MAX })}
                aria-label={t('quests.filter.maxAria')}
                className="w-16 rounded border border-neutral-700 bg-neutral-950 px-1 py-1 text-xs text-neutral-100"
              />
            </div>
          </div>
        </FacetPopover>

        <button
          type="button"
          onClick={() => onChange(EMPTY_QUEST_FILTER)}
          disabled={!active}
          className="rounded border border-neutral-700 px-2 py-1 text-xs text-neutral-300 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {t('quests.filter.clear')}
        </button>

        {active && (
          <span className="tabular-nums text-[11px] text-neutral-400">
            {t('quests.filter.readout', { shown, total, matched })}
          </span>
        )}
      </div>

      {active && <p className="text-[11px] text-neutral-500">{t('quests.filter.explain')}</p>}

      {rotationExpired && filter.status.includes('inLog') && (
        <p className="text-[11px] text-amber-500/90">{t('quests.filter.rotationExpired')}</p>
      )}
    </div>
  );
}
