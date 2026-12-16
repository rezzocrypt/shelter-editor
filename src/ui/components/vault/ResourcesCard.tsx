import { NumberField } from '../forms/NumberField.tsx';
import { VaultCard } from './VaultCard.tsx';
import { fieldHelp } from '../../lib/fieldHelp.ts';
import { formatInt } from '../../lib/formatInt.ts';
import { useT, type MessageKey } from '../../../i18n/index.ts';

// Resources card: caps (Nuka), food/energy/water, stimpaks/radaway,
// Nuka-Cola Quantum, poker chips. Each value edits live; "Max resources" fills every
// listed resource to its game-legal cap in one undo step. Caps are room/dweller-derived
// (vaultSelectors); the power toggle lets values exceed the cap.

const RESOURCE_FIELDS: ReadonlyArray<{ key: string; labelKey: MessageKey }> = [
  { key: 'Nuka', labelKey: 'vault.resources.caps' },
  { key: 'Food', labelKey: 'vault.resources.food' },
  { key: 'Energy', labelKey: 'vault.resources.energy' },
  { key: 'Water', labelKey: 'vault.resources.water' },
  { key: 'StimPack', labelKey: 'vault.resources.stimpaks' },
  { key: 'RadAway', labelKey: 'vault.resources.radAway' },
  { key: 'NukaColaQuantum', labelKey: 'vault.resources.quantum' },
  { key: 'PokerChip', labelKey: 'vault.resources.pokerChips' },
];

const FALLBACK_MAX = 9_999_999;

export function ResourcesCard({
  resources,
  caps,
  allowOutOfRange,
  onSet,
  onMaxAll,
}: {
  resources: Record<string, number>;
  caps: Record<string, number> | null;
  allowOutOfRange: boolean;
  onSet: (key: string, value: number) => void;
  onMaxAll: () => void;
}) {
  const t = useT();
  const maxTooltip = caps ? t('vault.resources.maxTooltip') : t('vault.resources.maxLoading');

  return (
    <VaultCard
      title={t('vault.resources.title')}
      help={fieldHelp.resources}
      description={t('vault.resources.description')}
      action={
        <button
          type="button"
          onClick={onMaxAll}
          disabled={!caps}
          title={maxTooltip}
          className="rounded border border-amber-700 px-2.5 py-1 text-xs text-amber-300 hover:bg-amber-900/30 disabled:opacity-40"
        >
          {t('vault.resources.maxAll')}
        </button>
      }
    >
      <div
        className="grid items-end gap-3"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(130px, 100%), 1fr))' }}
      >
        {RESOURCE_FIELDS.map(({ key, labelKey }) => {
          const cap = caps?.[key];
          return (
            <div key={key}>
              <NumberField
                label={t(labelKey)}
                value={resources[key] ?? 0}
                min={0}
                max={cap ?? FALLBACK_MAX}
                allowOutOfRange={allowOutOfRange}
                onCommit={(v) => onSet(key, v)}
              />
              {cap !== undefined && (
                <p className="mt-0.5 text-right text-[10px] tabular-nums text-neutral-400">
                  {t('vault.resources.capLabel', { value: formatInt(cap) })}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </VaultCard>
  );
}
