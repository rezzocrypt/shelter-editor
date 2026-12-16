import { VaultCard } from './VaultCard.tsx';
import { NumberField } from '../forms/NumberField.tsx';
import { fieldHelp } from '../../lib/fieldHelp.ts';
import { formatDuration } from '../../../domain/tasks/taskLookup.ts';
import { useT } from '../../../i18n/index.ts';

// Misc card: Mysterious Stranger show/hide + appearance timers. (Casino
// is a normal room, added via the Rooms Map's generic build-room flow; no button here.)

export function MiscCard({
  strangerShown,
  onToggleStranger,
  timeToAppear,
  remainingTime,
  onSetTimers,
}: {
  strangerShown: boolean;
  onToggleStranger: (show: boolean) => void;
  /** Seconds between appearances (MysteriousStranger.timeToAppear). */
  timeToAppear: number;
  /** Live countdown to the next appearance (remainingTimeToAppear). */
  remainingTime: number;
  onSetTimers: (timers: { timeToAppear?: number; remainingTimeToAppear?: number }) => void;
}) {
  const t = useT();
  return (
    <VaultCard
      title={t('vault.misc.title')}
      help={fieldHelp.mysteriousStranger}
      description={t('vault.misc.description')}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm text-neutral-300">
          {t('vault.misc.stranger')}
          <span className="ml-2 text-xs text-neutral-400">
            {strangerShown ? t('vault.misc.appearing') : t('vault.misc.hidden')}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onToggleStranger(!strangerShown)}
          className="rounded border border-neutral-700 px-3 py-1.5 text-sm text-neutral-200 hover:bg-neutral-800"
        >
          {strangerShown ? t('vault.misc.hide') : t('vault.misc.show')}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div className="flex flex-col">
          <NumberField
            label={t('vault.misc.interval')}
            value={Math.round(timeToAppear)}
            min={0}
            max={100000}
            onCommit={(v) => onSetTimers({ timeToAppear: v })}
            className="w-40"
          />
          <span className="mt-0.5 text-[11px] text-neutral-500">
            = {formatDuration(timeToAppear, t)}
          </span>
        </div>
        <div className="flex flex-col">
          <NumberField
            label={t('vault.misc.nextIn')}
            value={Math.round(remainingTime)}
            min={0}
            max={100000}
            onCommit={(v) => onSetTimers({ remainingTimeToAppear: v })}
            className="w-48"
          />
          <span className="mt-0.5 text-[11px] text-neutral-500">
            = {formatDuration(remainingTime, t)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onSetTimers({ remainingTimeToAppear: 1 })}
          title={t('vault.misc.appearNowTitle')}
          className="mb-4 rounded border border-neutral-700 px-3 py-1.5 text-sm text-neutral-200 hover:bg-neutral-800"
        >
          {t('vault.misc.appearNow')}
        </button>
      </div>
      <p className="mt-1.5 text-[11px] text-neutral-400">{t('vault.misc.note')}</p>
    </VaultCard>
  );
}
