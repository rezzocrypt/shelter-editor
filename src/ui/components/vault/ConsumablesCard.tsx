import { NumberField } from '../forms/NumberField.tsx';
import { CONSUMABLE_CODES } from '../../../domain/ops/vaultOps.ts';
import { VaultCard } from './VaultCard.tsx';
import { InfoTooltip } from '../InfoTooltip.tsx';
import { fieldHelp } from '../../lib/fieldHelp.ts';
import { useT, type MessageKey } from '../../../i18n/index.ts';

// Consumables card: lunchbox / Mr. Handy / pet-carrier counts.
// Editing rebuilds vault.LunchBoxesByType + LunchBoxesCount (vaultOps). The Starter Pack
// controls (offer toggle + unopened-pack count) live here too, directly below the counts:
// unopened packs are just another consumable in the same queue (LunchBoxesByType code 3),
// so they belong with the rest rather than in a separate card.

const CONSUMABLES: ReadonlyArray<{ code: number; labelKey: MessageKey }> = [
  { code: CONSUMABLE_CODES.Lunchbox, labelKey: 'vault.consumables.lunchboxes' },
  { code: CONSUMABLE_CODES.MrHandy, labelKey: 'vault.consumables.mrHandy' },
  { code: CONSUMABLE_CODES.PetCarrier, labelKey: 'vault.consumables.petCarriers' },
];

const MAX_CONSUMABLES = 999;

export function ConsumablesCard({
  counts,
  onSet,
  starterPackPurchased,
  onToggleStarterPack,
  starterPacksInVault,
  onSetStarterPacks,
}: {
  counts: Record<number, number>;
  onSet: (code: number, count: number) => void;
  starterPackPurchased: boolean;
  onToggleStarterPack: (purchased: boolean) => void;
  starterPacksInVault: number;
  onSetStarterPacks: (count: number) => void;
}) {
  const t = useT();
  return (
    <VaultCard
      title={t('vault.consumables.title')}
      help={fieldHelp.consumables}
      description={t('vault.consumables.description')}
    >
      <div
        className="grid items-end gap-3"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(110px, 100%), 1fr))' }}
      >
        {CONSUMABLES.map(({ code, labelKey }) => (
          <NumberField
            key={code}
            label={t(labelKey)}
            value={counts[code] ?? 0}
            min={0}
            max={MAX_CONSUMABLES}
            onCommit={(v) => onSet(code, v)}
          />
        ))}
      </div>

      {/* Starter Pack (moved here from its own card). Two distinct actions: hide the paid
          real-money offer, and stock unopened packs in the consumable queue. */}
      <div className="mt-4 border-t border-neutral-800 pt-3">
        <h4 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-200">
          {t('vault.consumables.starterPack.title')}
          <InfoTooltip text={fieldHelp.starterPack} />
        </h4>
        <p className="mt-0.5 text-xs text-neutral-400">
          {t('vault.consumables.starterPack.description')}
        </p>

        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="text-sm text-neutral-300">
            {t('vault.consumables.starterPack.storeOffer')}
            <span className="ml-2 text-xs text-neutral-400">
              {starterPackPurchased
                ? t('vault.consumables.starterPack.stateHidden')
                : t('vault.consumables.starterPack.stateShowing')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onToggleStarterPack(!starterPackPurchased)}
            className="rounded border border-neutral-700 px-3 py-1.5 text-sm text-neutral-200 hover:bg-neutral-800"
          >
            {starterPackPurchased
              ? t('vault.consumables.starterPack.showOffer')
              : t('vault.consumables.starterPack.hideOffer')}
          </button>
        </div>

        <div className="mt-3">
          <NumberField
            label={t('vault.consumables.starterPack.unopened')}
            value={starterPacksInVault}
            min={0}
            max={MAX_CONSUMABLES}
            onCommit={onSetStarterPacks}
            className="w-56"
          />
        </div>

        <p className="mt-2 text-xs text-neutral-500">{t('vault.consumables.starterPack.note')}</p>
      </div>
    </VaultCard>
  );
}
