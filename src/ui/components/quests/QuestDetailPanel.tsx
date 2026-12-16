import type { ReactNode } from 'react';
import type { Quest } from '../../../domain/gamedata/schemas.ts';
import { isReactivatingEventQuest } from '../../../domain/quests/questCompletion.ts';
import {
  formatRequirement,
  questEnvironmentLabel,
  questRegionLabel,
  questSchemeLabel,
  questSchemeName,
  questSeason,
  questSeasonId,
  questTypeLabel,
  type RewardChip,
} from '../../../domain/quests/questDisplay.ts';
import type { QuestStatus } from '../../../domain/quests/questFilter.ts';
import type { QuestMapRegion } from '../../../domain/quests/questGraphLayout.ts';
import { useT, type MessageKey } from '../../../i18n/index.ts';
import { seasonLabel } from '../season/seasonText.ts';
import { RewardChips } from './RewardChips.tsx';

// Selected-quest detail panel (RecipeSidePanel conventions): read-only fields with completion as the only
// edit. Every filter facet is shown, using the filter's own helpers so it matches why a quest appeared.

const BOX = 'rounded-md border border-neutral-800 bg-neutral-900/40 px-3 py-2';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4">
      <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-400/80">
        {title}
      </h4>
      {children}
    </section>
  );
}

function StatRow({ label, value, title }: { label: string; value: string; title?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5 text-sm">
      <span className="text-neutral-400">{label}</span>
      <span title={title} className="text-right font-medium text-neutral-100">
        {value}
      </span>
    </div>
  );
}

function Badge({
  children,
  tone,
  title,
}: {
  children: ReactNode;
  tone: string;
  // `| undefined` is required by exactOptionalPropertyTypes: callers pass a conditional title.
  title?: string | undefined;
}) {
  return (
    <span title={title} className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${tone}`}>
      {children}
    </span>
  );
}

/** Quest-log statuses with their own badge, using the Status facet wording. completed/incomplete are absent:
 *  they are the headline state with a dedicated badge, so listing them here would duplicate it. */
const LOG_STATUS_BADGES: {
  value: QuestStatus;
  labelKey: MessageKey;
  tone: string;
  hintKey: MessageKey;
}[] = [
  {
    value: 'inLog',
    labelKey: 'quests.detail.logInLog',
    tone: 'bg-sky-900/40 text-sky-200',
    hintKey: 'quests.detail.logInLogHint',
  },
  {
    value: 'deployed',
    labelKey: 'quests.detail.logDeployed',
    tone: 'bg-blue-900/50 text-blue-200',
    hintKey: 'quests.detail.logDeployedHint',
  },
  {
    value: 'skipped',
    labelKey: 'quests.detail.logSkipped',
    tone: 'bg-neutral-800 text-neutral-400',
    hintKey: 'quests.detail.logSkippedHint',
  },
];

export interface QuestDetailPanelProps {
  quest: Quest;
  questlineTitle: string | null;
  completed: boolean;
  /** Save-derived statuses from the filter's questStatuses - the Status facet's own answer. */
  statuses: readonly QuestStatus[];
  /** Which map region draws this quest; null until the catalog resolves it. */
  region: QuestMapRegion | null;
  /** True when the quest may be un-completed (completed with no completed dependents). */
  isTip: boolean;
  /** Completed quests that block un-completing this one (shown when !isTip). */
  blockedBy: string[];
  rewardChips: RewardChip[];
  /** Whether a save is loaded - completion edits require one. */
  canEdit: boolean;
  onComplete: () => void;
  onUncomplete: () => void;
  /** Navigate to a dependency quest (present only for deps that exist in the catalog). */
  onSelectDependency: (questName: string) => void;
  /** Dependency names that resolve to a catalog quest (clickable). */
  knownDependencies: Set<string>;
  onClose: () => void;
}

export function QuestDetailPanel({
  quest,
  questlineTitle,
  completed,
  statuses,
  region,
  isTip,
  blockedBy,
  rewardChips,
  canEdit,
  onComplete,
  onUncomplete,
  onSelectDependency,
  knownDependencies,
  onClose,
}: QuestDetailPanelProps) {
  const t = useT();
  const scheme = questSchemeLabel(quest.m_questScheme, t);
  const requirements = (quest.m_questRequirements ?? []).filter(
    (r) => r.m_questRequirementType !== 0,
  );
  const deps = quest.m_questDependancies ?? [];
  const diffMin = quest.m_questDifficultyMin;
  const diffMax = quest.m_questDifficultyMax;
  const environment = quest.m_questEnvironment;
  const logBadges = LOG_STATUS_BADGES.filter((b) => statuses.includes(b.value));
  const season = questSeason(quest);
  // "Scheme: Season" on its own prompts the obvious question, so name the season wherever it is
  // known rather than making the reader go and look it up.
  const seasonId = questSeasonId(quest);
  const seasonName = seasonId ? seasonLabel(seasonId) : null;

  return (
    <aside className="flex h-full w-full flex-col overflow-y-auto border-l border-neutral-800 bg-neutral-900/40 p-4">
      {/* Identity: title + questline + type/scheme/state badges (no env art per Section 8.1). */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {questlineTitle && (
            <p className="truncate text-xs text-amber-400/80" title={questlineTitle}>
              {questlineTitle}
            </p>
          )}
          <h3 className="text-base font-semibold text-neutral-100" title={quest.title}>
            {quest.title}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('quests.detail.closeAria')}
          className="shrink-0 rounded px-2 py-1 text-neutral-400 hover:text-neutral-100"
        >
          ✕
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Badge tone="bg-neutral-800 text-neutral-300">{questTypeLabel(quest.m_questType, t)}</Badge>
        {scheme && (
          <Badge
            tone="bg-purple-900/40 text-purple-200"
            title={
              seasonName ? t('quests.detail.seasonContentTitle', { season: seasonName }) : undefined
            }
          >
            {seasonName ? t('quests.detail.schemeSeason', { scheme, season: seasonName }) : scheme}
          </Badge>
        )}
        {season.kind === 'seasonal' && (
          <Badge
            tone={season.open ? 'bg-red-900/40 text-red-200' : 'bg-neutral-800 text-neutral-400'}
            title={t('quests.detail.seasonalTitle', {
              window: season.recurring,
              open: season.open ? t('quests.detail.openToday') : t('quests.detail.closedToday'),
            })}
          >
            {season.open ? t('quests.detail.limitedIn') : t('quests.detail.limitedOut')}
          </Badge>
        )}
        {quest.m_isVisible === 0 && (
          <Badge tone="bg-neutral-800 text-neutral-400" title={t('quests.detail.hiddenTitle')}>
            {t('quests.detail.hidden')}
          </Badge>
        )}
        <Badge
          tone={completed ? 'bg-emerald-900/50 text-emerald-300' : 'bg-amber-900/40 text-amber-200'}
        >
          {completed ? t('quests.detail.completed') : t('quests.detail.notCompleted')}
        </Badge>
        {logBadges.map((b) => (
          <Badge key={b.value} tone={b.tone} title={t(b.hintKey)}>
            {t(b.labelKey)}
          </Badge>
        ))}
      </div>

      {/* Completion action. Mark complete grants the rewards below; mark incomplete is tip-only. */}
      <div className="mt-3">
        {completed ? (
          <button
            type="button"
            disabled={!canEdit || !isTip}
            onClick={onUncomplete}
            title={
              !canEdit
                ? t('quests.detail.loadSaveToEdit')
                : isTip
                  ? undefined
                  : t('quests.detail.uncompleteBlocked', { quests: blockedBy.join(', ') })
            }
            className="w-full rounded border border-red-800 px-3 py-1.5 text-sm text-red-300 hover:bg-red-900/40 disabled:opacity-40 disabled:hover:bg-transparent"
          >
            {t('quests.detail.markIncomplete')}
          </button>
        ) : (
          <button
            type="button"
            disabled={!canEdit}
            onClick={onComplete}
            title={canEdit ? undefined : t('quests.detail.loadSaveToEdit')}
            className="w-full rounded border border-emerald-700 px-3 py-1.5 text-sm text-emerald-300 hover:bg-emerald-900/40 disabled:opacity-40 disabled:hover:bg-transparent"
          >
            {t('quests.detail.markComplete')}
          </button>
        )}
        {!completed && deps.length > 0 && (
          <p className="mt-1 text-[11px] text-neutral-500">{t('quests.detail.alsoCompletes')}</p>
        )}
        {!completed && isReactivatingEventQuest(quest) && (
          <p className="mt-1 text-[11px] text-neutral-500">{t('quests.detail.eventQuestNote')}</p>
        )}
      </div>

      {(quest.shortDescription || quest.longDescription) && (
        <Section title={t('quests.detail.story')}>
          <div className={`${BOX} space-y-2 text-sm text-neutral-300`}>
            {quest.shortDescription && (
              <p className="italic text-neutral-400">{quest.shortDescription}</p>
            )}
            {quest.longDescription && <p>{quest.longDescription}</p>}
          </div>
        </Section>
      )}

      <Section title={t('quests.detail.rewards')}>
        <RewardChips chips={rewardChips} />
      </Section>

      {requirements.length > 0 && (
        <Section title={t('quests.detail.requirements')}>
          <ul className={`${BOX} space-y-1 text-sm text-neutral-200`}>
            {requirements.map((r, i) => (
              <li key={i}>{formatRequirement(r, t)}</li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={t('quests.detail.details')}>
        <div className={BOX}>
          {(diffMin !== undefined || diffMax !== undefined) && (
            <StatRow
              label={t('quests.detail.difficulty')}
              value={
                diffMin === diffMax ? `${diffMin ?? '?'}` : `${diffMin ?? '?'}–${diffMax ?? '?'}`
              }
            />
          )}
          <StatRow label={t('quests.detail.type')} value={questTypeLabel(quest.m_questType, t)} />
          {region && (
            <StatRow label={t('quests.detail.region')} value={questRegionLabel(region, t)} />
          )}
          <StatRow
            label={t('quests.detail.scheme')}
            value={questSchemeName(quest.m_questScheme, t)}
          />
          {seasonName && (
            <StatRow
              label={t('quests.detail.season')}
              value={seasonName}
              title={t('quests.detail.seasonIdTitle', { id: seasonId ?? '' })}
            />
          )}
          {environment !== undefined && (
            <StatRow
              label={t('quests.detail.environment')}
              value={questEnvironmentLabel(environment, t)}
            />
          )}
          <StatRow
            label={t('quests.detail.repeatable')}
            value={quest.m_isRepeatable === 1 ? t('quests.detail.yes') : t('quests.detail.no')}
          />
          {/* Answers the Flags facet's "Time limited" outright, so there is no Yes/No row for it:
              a window IS the flag, spelled out. */}
          {season.kind === 'always' ? (
            <StatRow
              label={t('quests.detail.window')}
              value={t('quests.detail.alwaysAvailable')}
              title={t('quests.detail.alwaysTitle')}
            />
          ) : (
            <>
              {/* Month/day, no year: the catalog's authored years (2016-2018, and one 2999) are
                  metadata the game ignores, so printing them would contradict this recurrence. */}
              <StatRow
                label={t('quests.detail.window')}
                value={season.recurring}
                title={`${t('quests.detail.recursTitle')}${
                  season.wraps ? t('quests.detail.wrapsSuffix') : ''
                }`}
              />
              <StatRow
                label={t('quests.detail.inSeasonToday')}
                value={season.open ? t('quests.detail.yes') : t('quests.detail.no')}
              />
            </>
          )}
          <StatRow
            label={t('quests.detail.hiddenRow')}
            value={quest.m_isVisible === 0 ? t('quests.detail.yes') : t('quests.detail.no')}
          />
          <StatRow label={t('quests.detail.questId')} value={quest.m_questName} />
        </div>
      </Section>

      {deps.length > 0 && (
        <Section title={t('quests.detail.prerequisites')}>
          <div className="flex flex-wrap gap-1.5">
            {deps.map((dep) =>
              knownDependencies.has(dep) ? (
                <button
                  key={dep}
                  type="button"
                  onClick={() => onSelectDependency(dep)}
                  className="rounded border border-sky-800 bg-sky-950/30 px-2 py-0.5 text-xs text-sky-300 hover:bg-sky-900/40"
                >
                  {dep} →
                </button>
              ) : (
                <span
                  key={dep}
                  className="rounded border border-neutral-800 bg-neutral-900/40 px-2 py-0.5 text-xs text-neutral-400"
                >
                  {dep}
                </span>
              ),
            )}
          </div>
        </Section>
      )}
    </aside>
  );
}
