import { useState } from 'react';
import { VaultCard } from './VaultCard.tsx';
import { NumberField } from '../forms/NumberField.tsx';
import { InfoTooltip } from '../InfoTooltip.tsx';
import { fieldHelp } from '../../lib/fieldHelp.ts';
import { formatDuration } from '../../../domain/tasks/taskLookup.ts';
import type { DailyRewardStatus } from '../../../domain/ops/timerOps.ts';
import { useT, type MessageKey } from '../../../i18n/index.ts';

// Global "hands of time" controls: fast-forward every vault timer at once
// (timerOps.fastForwardVault backdates timeMgr.timeSaveDate), plus the daily
// poker-chip reward timer. Presentational; VaultView applies the edits.
// `clockAheadSeconds` is the persistent feedback: cumulative fast-forward vs the
// imported save, so repeated clicks visibly add up (and undo visibly rolls back).

const PRESETS: ReadonlyArray<{ labelKey: MessageKey; seconds: number }> = [
  { labelKey: 'vault.time.presetHour', seconds: 3_600 },
  { labelKey: 'vault.time.preset8Hours', seconds: 8 * 3_600 },
  { labelKey: 'vault.time.presetDay', seconds: 86_400 },
  { labelKey: 'vault.time.presetWeek', seconds: 7 * 86_400 },
];

const MAX_CUSTOM_HOURS = 87_600; // 10 years, the op's own cap

const BUTTON =
  'rounded border border-neutral-700 px-3 py-1.5 text-sm text-neutral-200 hover:bg-neutral-800 pointer-coarse:px-4';

export function VaultTimeCard({
  canFastForward,
  clockAheadSeconds,
  onFastForward,
  dailyRewards,
  onMakeDailyRewardsClaimable,
}: {
  /** False when the save carries no readable timeSaveDate (nothing to backdate). */
  canFastForward: boolean;
  /** Cumulative fast-forward vs the imported save (0 = untouched; null = unreadable). */
  clockAheadSeconds: number | null;
  onFastForward: (seconds: number, label: string) => void;
  dailyRewards: DailyRewardStatus;
  onMakeDailyRewardsClaimable: () => void;
}) {
  const [customHours, setCustomHours] = useState(12);
  const t = useT();

  return (
    <VaultCard
      title={t('vault.time.title')}
      help={fieldHelp.vaultTime}
      description={t('vault.time.description')}
    >
      <p className="text-sm text-neutral-300">
        {t('vault.time.clockIs')}{' '}
        <span className="text-neutral-100">
          {clockAheadSeconds === null
            ? t('vault.time.clockUnreadable')
            : clockAheadSeconds > 0
              ? t('vault.time.clockAhead', {
                  duration: formatDuration(clockAheadSeconds, t),
                })
              : t('vault.time.clockUnchanged')}
        </span>
      </p>

      <div className="mt-2 flex flex-wrap gap-2">
        {PRESETS.map(({ labelKey, seconds }) => {
          const label = t(labelKey);
          return (
            <button
              key={labelKey}
              type="button"
              disabled={!canFastForward}
              onClick={() =>
                onFastForward(
                  seconds,
                  t('vault.time.fastForwardPreset', { label: label.replace('+', '+ ') }),
                )
              }
              className={`${BUTTON} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <NumberField
          label={t('vault.time.customHours')}
          value={customHours}
          min={1}
          max={MAX_CUSTOM_HOURS}
          onCommit={setCustomHours}
          className="w-32"
        />
        <button
          type="button"
          disabled={!canFastForward}
          onClick={() =>
            onFastForward(
              customHours * 3_600,
              t('vault.time.fastForwardHours', { hours: customHours }),
            )
          }
          className={`${BUTTON} disabled:cursor-not-allowed disabled:opacity-50`}
        >
          {t('vault.time.apply')}
        </button>
      </div>

      <p className="mt-1.5 text-[11px] text-neutral-400">{t('vault.time.note')}</p>

      <div className="mt-3 border-t border-neutral-800 pt-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-sm text-neutral-300">
            {t('vault.time.dailyRewardTimer')}
            <InfoTooltip text={fieldHelp.dailyRewards} />
          </div>
          {dailyRewards.pending > 0 && (
            <button type="button" onClick={onMakeDailyRewardsClaimable} className={BUTTON}>
              {t('vault.time.makeClaimable')}
            </button>
          )}
        </div>
        <p className="mt-1 text-[11px] text-neutral-500">
          {dailyRewards.pending > 0
            ? t('vault.time.nextReward', {
                duration:
                  dailyRewards.soonestSeconds !== null &&
                  Number.isFinite(dailyRewards.soonestSeconds)
                    ? formatDuration(dailyRewards.soonestSeconds, t)
                    : t('vault.time.aLongTime'),
              })
            : dailyRewards.total > 0
              ? t('vault.time.alreadyClaimable')
              : t('vault.time.noTimerRecorded')}
        </p>
      </div>
    </VaultCard>
  );
}
