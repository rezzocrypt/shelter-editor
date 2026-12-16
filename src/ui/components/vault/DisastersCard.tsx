import { VaultCard } from './VaultCard.tsx';
import { Toggle } from '../forms/Toggle.tsx';
import { InfoTooltip } from '../InfoTooltip.tsx';
import { fieldHelp } from '../../lib/fieldHelp.ts';
import { formatDuration } from '../../../domain/tasks/taskLookup.ts';
import type { DeathclawState } from '../../../domain/ops/timerOps.ts';
import { useT, type MessageKey, type TranslationParams } from '../../../i18n/index.ts';

// Disaster toggles: deathclaw attacks + Bottle & Cappy visits. Presentational -
// state and callbacks come from VaultView (deathclawState / setDeathclawEnabled /
// isBottleAndCappyEnabled / setBottleAndCappyEnabled in timerOps).

type TFn = (key: MessageKey, params?: TranslationParams) => string;

function deathclawStatusLine(
  t: TFn,
  state: DeathclawState,
  remainingSeconds: number | null,
): string {
  switch (state) {
    case 'enabled':
      return t('vault.disasters.statusEnabled');
    case 'cooldown':
      return remainingSeconds !== null
        ? t('vault.disasters.statusCooldownLeft', {
            duration: formatDuration(remainingSeconds, t),
          })
        : t('vault.disasters.statusCooldown');
    case 'disabled':
      return t('vault.disasters.statusBlocked');
  }
}

export function DisastersCard({
  deathclaw,
  deathclawRemaining,
  canToggleDeathclaw,
  onSetDeathclaw,
  bottleAndCappy,
  onSetBottleAndCappy,
}: {
  deathclaw: DeathclawState;
  deathclawRemaining: number | null;
  /** False when the save has no task list to write the blocker into (rare/corrupt). */
  canToggleDeathclaw: boolean;
  onSetDeathclaw: (enabled: boolean) => void;
  bottleAndCappy: boolean;
  onSetBottleAndCappy: (enabled: boolean) => void;
}) {
  const t = useT();
  return (
    <VaultCard
      title={t('vault.disasters.title')}
      description={t('vault.disasters.description')}
      help={t('vault.disasters.help')}
    >
      <div className="flex flex-col gap-3">
        <div>
          <div className="flex items-center gap-1.5">
            <div className="grow">
              <Toggle
                label={t('vault.disasters.deathclaw')}
                on={deathclaw === 'enabled' || deathclaw === 'cooldown'}
                onChange={onSetDeathclaw}
                disabled={!canToggleDeathclaw}
              />
            </div>
            <InfoTooltip text={fieldHelp.deathclawToggle} />
          </div>
          <p className="mt-1 text-[11px] text-neutral-500">
            {deathclawStatusLine(t, deathclaw, deathclawRemaining)}
            {deathclaw !== 'disabled' && ` ${t('vault.disasters.offNote')}`}
          </p>
        </div>

        <div className="border-t border-neutral-800 pt-3">
          <div className="flex items-center gap-1.5">
            <div className="grow">
              <Toggle
                label={t('vault.disasters.bottleAndCappy')}
                on={bottleAndCappy}
                onChange={onSetBottleAndCappy}
              />
            </div>
            <InfoTooltip text={fieldHelp.bottleAndCappy} />
          </div>
          <p className="mt-1 text-[11px] text-neutral-500">
            {bottleAndCappy
              ? t('vault.disasters.visitsAllowed')
              : t('vault.disasters.visitsPrevented')}
          </p>
        </div>
      </div>
    </VaultCard>
  );
}
