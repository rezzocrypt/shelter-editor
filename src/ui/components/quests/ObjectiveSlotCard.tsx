import type { ObjectiveDef } from '../../../domain/gamedata/schemas.ts';
import type { ObjectiveSlot } from '../../../domain/model/saveSchema.ts';
import { slotEscalation } from '../../../domain/quests/objectiveOps.ts';
import {
  formatObjectiveDescription,
  objectiveGoal,
  objectiveLevel,
  objectiveRewardLabel,
  objectiveScaling,
  requirementProgressEntries,
  scaledObjectiveGoal,
} from '../../../domain/quests/objectiveDisplay.ts';
import { NumberField } from '../forms/NumberField.tsx';
import { formatInt } from '../../lib/formatInt.ts';
import { useT } from '../../../i18n/index.ts';

// Daily-objective slot card: objective is replaceable (never removed), completion and reward-tier state
// are editable; goal/reward scale with escalation, requirement progress is read-only.

const BOX = 'rounded-md border border-neutral-800 bg-neutral-900/40 px-3 py-2';

interface ObjectiveSlotCardProps {
  index: number;
  slot: ObjectiveSlot;
  /** The catalog definition for the slot's objectiveID, if resolved. */
  def: ObjectiveDef | undefined;
  canEdit: boolean;
  onReplace: () => void;
  onToggleCompleted: (completed: boolean) => void;
  onLotteryChange: (lottery: boolean[]) => void;
  onIncLevelChange: (incLevel: number) => void;
  /** Commit one numeric progress counter (requirement row `reqIndex`, save key `key`). */
  onProgressChange: (reqIndex: number, key: string, value: number) => void;
}

export function ObjectiveSlotCard({
  index,
  slot,
  def,
  canEdit,
  onReplace,
  onToggleCompleted,
  onLotteryChange,
  onIncLevelChange,
  onProgressChange,
}: ObjectiveSlotCardProps) {
  const t = useT();
  const objective = slot.objective;
  const objectiveID = objective?.objectiveID ?? '';
  const completed = objective?.completed === true;
  const level = def ? objectiveLevel(def) : null;

  // The CURRENT objective's escalation level. Normally equal to the slot's `incLevel` (the
  // counter that seeds each newly assigned objective); read the objective's own captured level
  // so the displayed goal/reward stay true even if the two have diverged.
  const escalation = slotEscalation(slot);
  const scaling = def ? objectiveScaling(def) : null;
  const baseGoal = def ? objectiveGoal(def) : null;
  const goal = def ? scaledObjectiveGoal(def, escalation) : null;

  const goalTitle =
    scaling && baseGoal != null
      ? t('quests.slot.base', { value: formatInt(baseGoal) }) +
        (scaling.goalPerLevel > 0
          ? t('quests.slot.goalPerLevel', { value: scaling.goalPerLevel })
          : '') +
        (scaling.goalCap != null
          ? t('quests.slot.goalCapped', { value: formatInt(scaling.goalCap) })
          : '')
      : undefined;
  const rewardTitle =
    def && scaling
      ? t('quests.slot.base', { value: objectiveRewardLabel(def, 0, t) }) +
        (scaling.rewardPerLevel > 0
          ? t('quests.slot.rewardPerLevel', { value: scaling.rewardPerLevel })
          : '')
      : undefined;

  const description = def
    ? formatObjectiveDescription(def, escalation)
    : objectiveID || t('quests.slot.emptySlot');
  // The lottery is always 5 booleans in-game; pad/truncate a malformed save so the toggles render.
  const lottery = Array.from({ length: 5 }, (_, i) => slot.lottery?.[i] ?? true);

  const toggleLottery = (i: number): void => {
    const next = lottery.slice();
    next[i] = !next[i];
    onLotteryChange(next);
  };

  return (
    <section className="flex flex-col rounded-lg border border-neutral-800 bg-neutral-900/40 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-amber-400/80">
            {t('quests.slot.slot', { number: index + 1 })}
          </p>
          <h3 className="text-sm font-semibold text-neutral-100" title={objectiveID}>
            {description}
          </h3>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {level != null && (
            <span className="rounded bg-neutral-800 px-2 py-0.5 text-xs text-neutral-300">
              {t('quests.slot.tier', { level })}
            </span>
          )}
          <span
            className={`rounded px-2 py-0.5 text-xs font-medium ${
              completed ? 'bg-emerald-900/50 text-emerald-300' : 'bg-amber-900/40 text-amber-200'
            }`}
          >
            {completed ? t('quests.slot.completed') : t('quests.slot.inProgress')}
          </span>
        </div>
      </div>

      {!def && objectiveID && (
        <p className="mt-2 text-xs text-amber-500">{t('quests.slot.unknownId')}</p>
      )}

      {/* True goal & reward at the slot's current escalation level; formula on hover. */}
      <div className={`${BOX} mt-3 space-y-1 text-sm`}>
        {goal != null && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-neutral-400">{t('quests.slot.goal')}</span>
            <span className="cursor-help font-medium text-neutral-100" title={goalTitle}>
              {formatInt(goal)}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <span className="text-neutral-400">{t('quests.slot.reward')}</span>
          <span className="cursor-help font-medium text-neutral-100" title={rewardTitle}>
            {def ? objectiveRewardLabel(def, escalation, t) : '-'}
          </span>
        </div>
      </div>

      {/* Progress counters (per-save fields vary by objective type). Numeric counters are
          EDITABLE, clamped to the scaled goal; hitting the goal marks the objective completed
          (see setObjectiveProgress). A freshly replaced objective has an empty requirements
          array - the game re-creates the rows on load - so the box stays mounted with a zeroed
          placeholder rather than vanishing. */}
      {objective && (
        <div className={`${BOX} mt-2 text-xs`}>
          <p className="mb-1 text-[11px] uppercase tracking-wide text-neutral-400">
            {t('quests.slot.progress')}
          </p>
          <div className="space-y-2">
            {objective.requirements && objective.requirements.length > 0 ? (
              objective.requirements.map((r, i) => {
                const entries = requirementProgressEntries(r as Record<string, unknown>, t);
                const counters = entries.filter((e) => e.numeric != null);
                const flags = entries.filter((e) => e.numeric == null);
                return (
                  <div key={i} className="flex flex-wrap items-end justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-end gap-2">
                      {counters.map((e) => (
                        <NumberField
                          key={e.key}
                          label={goal != null ? `${e.label} / ${formatInt(goal)}` : e.label}
                          value={e.numeric!}
                          onCommit={(v) => onProgressChange(i, e.key, v)}
                          min={0}
                          max={goal ?? 999999}
                          disabled={!canEdit}
                          className="w-36"
                        />
                      ))}
                      {flags.length > 0 && (
                        <span className="pb-1 text-neutral-400">
                          {flags.map((e) => `${e.label}: ${e.value}`).join(' · ')}
                        </span>
                      )}
                      {entries.length === 0 && (
                        <span className="text-neutral-400">{t('quests.slot.trackedByGame')}</span>
                      )}
                    </div>
                    <span
                      className={`pb-1 ${r.satisfied ? 'text-emerald-400' : 'text-neutral-500'}`}
                    >
                      {r.satisfied ? t('quests.slot.goalMet') : t('quests.slot.inProgress')}
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate text-neutral-400">
                  {t('quests.slot.startsAtZero')}
                </span>
                <span className="text-neutral-500">{t('quests.slot.inProgress')}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit controls ------------------------------------------------------------ */}
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <button
          type="button"
          disabled={!canEdit}
          onClick={onReplace}
          title={canEdit ? undefined : t('quests.slot.loadSaveToEdit')}
          className="rounded border border-sky-800 bg-sky-950/30 px-3 py-1.5 text-sm text-sky-300 hover:bg-sky-900/40 disabled:opacity-40 disabled:hover:bg-sky-950/30"
        >
          {t('quests.slot.replace')}
        </button>
        <label className="flex items-center gap-2 text-sm text-neutral-300">
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={completed}
            onChange={(e) => onToggleCompleted(e.target.checked)}
            className="h-4 w-4 accent-emerald-500 disabled:opacity-40"
          />
          {t('quests.slot.completedCheckbox')}
        </label>
        <NumberField
          label={t('quests.slot.escalation')}
          value={slot.incLevel ?? 0}
          onCommit={onIncLevelChange}
          min={0}
          max={999}
          disabled={!canEdit}
        />
      </div>
      <p className="mt-1.5 text-[11px] text-neutral-500">
        {t('quests.slot.escalationStart')}
        {scaling && (scaling.goalPerLevel > 0 || scaling.rewardPerLevel > 0)
          ? t('quests.slot.escalationHere', {
              parts: [
                scaling.goalPerLevel > 0
                  ? t('quests.slot.goalPart', { value: scaling.goalPerLevel })
                  : null,
                scaling.rewardPerLevel > 0
                  ? t('quests.slot.rewardPart', { value: scaling.rewardPerLevel })
                  : null,
              ]
                .filter(Boolean)
                .join(', '),
            })
          : ''}
        {t('quests.slot.escalationEnd')}
      </p>

      <div className="mt-3">
        <p className="mb-1 text-[11px] uppercase tracking-wide text-neutral-400">
          {t('quests.slot.nextDifficulty')}
        </p>
        <p className="mb-1.5 text-[11px] text-neutral-500">{t('quests.slot.lotteryNote')}</p>
        <div className="flex flex-wrap gap-1.5">
          {lottery.map((on, i) => (
            <label
              key={i}
              className="flex cursor-pointer items-center gap-1 rounded border border-neutral-800 bg-neutral-900/40 px-2 py-1 text-xs text-neutral-300"
            >
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={on}
                onChange={() => toggleLottery(i)}
                className="h-3.5 w-3.5 accent-amber-500 disabled:opacity-40"
              />
              {i + 1}
            </label>
          ))}
        </div>
      </div>
    </section>
  );
}
