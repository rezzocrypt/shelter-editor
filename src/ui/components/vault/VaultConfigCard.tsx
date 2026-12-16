import { NumberField } from '../forms/NumberField.tsx';
import type { VaultMode } from '../../../domain/ops/vaultOps.ts';
import { VaultCard } from './VaultCard.tsx';
import { fieldHelp } from '../../lib/fieldHelp.ts';
import { useT, type MessageKey } from '../../../i18n/index.ts';

// Vault config card: name (000–999), mode (Normal/Survival), and
// holiday theme. Edits apply live.

const MODES: ReadonlyArray<{ value: VaultMode; labelKey: MessageKey }> = [
  { value: 'Normal', labelKey: 'vault.config.modeNormal' },
  { value: 'Survival', labelKey: 'vault.config.modeSurvival' },
];

const THEMES: ReadonlyArray<{ value: number; labelKey: MessageKey }> = [
  { value: 0, labelKey: 'vault.config.themeNormal' },
  { value: 1, labelKey: 'vault.config.themeChristmas' },
  { value: 2, labelKey: 'vault.config.themeHalloween' },
  { value: 3, labelKey: 'vault.config.themeThanksgiving' },
];

export function VaultConfigCard({
  name,
  mode,
  theme,
  onName,
  onMode,
  onTheme,
}: {
  name: string;
  mode: string;
  theme: number;
  onName: (value: number) => void;
  onMode: (mode: VaultMode) => void;
  onTheme: (theme: number) => void;
}) {
  const t = useT();
  return (
    <VaultCard
      title={t('vault.config.title')}
      help={fieldHelp.vaultMode}
      description={t('vault.config.description')}
    >
      <div className="flex flex-wrap items-end gap-4">
        <NumberField
          label={t('vault.config.vaultNumber')}
          value={Number(name) || 0}
          min={0}
          max={999}
          onCommit={onName}
          className="w-28"
        />

        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] uppercase tracking-wide text-neutral-400">
            {t('vault.config.mode')}
          </span>
          <div className="flex overflow-hidden rounded border border-neutral-700">
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                aria-pressed={mode === m.value}
                onClick={() => onMode(m.value)}
                className={`px-3 py-1 text-sm ${
                  mode === m.value
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'
                }`}
              >
                {t(m.labelKey)}
              </button>
            ))}
          </div>
        </div>

        <label className="flex flex-col gap-0.5">
          <span className="text-[11px] uppercase tracking-wide text-neutral-400">
            {t('vault.config.theme')}
          </span>
          <select
            value={theme}
            onChange={(e) => onTheme(Number(e.target.value))}
            className="rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm text-neutral-100"
          >
            {THEMES.map((item) => (
              <option key={item.value} value={item.value}>
                {t(item.labelKey)}
              </option>
            ))}
          </select>
        </label>
      </div>
    </VaultCard>
  );
}
