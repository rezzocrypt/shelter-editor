import { useState } from 'react';
import type { Dweller, SaveData } from '../../../domain/model/saveSchema.ts';
import { useSaveStore } from '../../../state/saveStore.ts';
import { pushToast } from '../../../state/toastStore.ts';
import { useGameData } from '../../hooks/useGameData.ts';
import { outfitEnduranceBonus } from '../../../domain/gamedata/gameData.ts';
import { removeDwellers } from '../../../domain/ops/dwellerOps.ts';
import { fieldHelp } from '../../lib/fieldHelp.ts';
import { ConfirmDialog } from '../ConfirmDialog.tsx';
import { HoverTooltip } from '../InfoTooltip.tsx';
import { useT, type MessageKey } from '../../../i18n/index.ts';
import {
  makeLegendaryAll,
  maxHappinessAll,
  maxHpAll,
  maxSpecialAll,
  reviveAll,
  setBabyReadyAll,
  setLevelAll,
  setMaxHealthAll,
  setPregnantAll,
  setRadiationAll,
} from '../../../domain/ops/bulkOps.ts';

// Contextual bulk action bar for multi-selected dwellers. Each
// action is ONE applyEdit over the selected `serializeId`s, so the whole batch is a
// single undo step. Scope = the current selection; "select all" selects the
// currently filtered rows, which covers the all/filtered scopes.
// Pregnancy ops are female-gated inside bulkOps.

const BTN =
  'rounded border border-neutral-700 px-2 py-1 text-xs text-neutral-200 hover:bg-neutral-800';

/** English needs a singular and a plural form; Russian reuses one count-agnostic wording. */
const byCount = (count: number, one: MessageKey, other: MessageKey): MessageKey =>
  count === 1 ? one : other;

export function BulkActionBar({
  selectedIds,
  onClear,
}: {
  selectedIds: number[];
  onClear: () => void;
}) {
  const t = useT();
  const applyEdit = useSaveStore((s) => s.applyEdit);
  const { data: gameData } = useGameData();
  const [level, setLevel] = useState(50);
  const [confirmRemove, setConfirmRemove] = useState(false);

  // Destructive, so it confirms first. One applyEdit = one undo step; the op scrubs
  // room rosters, training slots, partner/child entries and wasteland teams with the ids.
  const removeSelected = (): void => {
    const count = selectedIds.length;
    applyEdit(
      (s) => removeDwellers(s, selectedIds),
      t(byCount(count, 'bulkBar.removeLabel_one', 'bulkBar.removeLabel_other'), { count }),
    );
    setConfirmRemove(false);
    onClear();
    pushToast(
      t(byCount(count, 'bulkBar.toastRemoved_one', 'bulkBar.toastRemoved_other'), { count }),
      'success',
    );
  };

  const run = (op: (save: SaveData, ids: readonly number[]) => SaveData, label: string) => () =>
    applyEdit((s) => op(s, selectedIds), label);

  // HP scaling on Set Level uses each dweller's base Endurance + equipped-outfit bonus.
  const endBonusFor = gameData
    ? (d: Dweller) => outfitEnduranceBonus(gameData, d.equipedOutfit?.id)
    : undefined;

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-neutral-800 bg-neutral-900/70 px-3 py-2">
      <span className="text-sm font-medium text-amber-400">
        {t('dwellerCommon.selectedCount', { count: selectedIds.length })}
      </span>
      <span className="mx-1 h-4 w-px bg-neutral-700" />

      <button type="button" className={BTN} onClick={run(reviveAll, t('bulkBar.undoRevive'))}>
        {t('bulkBar.revive')}
      </button>
      <button type="button" className={BTN} onClick={run(setMaxHealthAll, t('bulkBar.undoHeal'))}>
        {t('bulkBar.heal')}
      </button>
      <button type="button" className={BTN} onClick={run(maxHpAll, t('bulkBar.undoMaxHp'))}>
        {t('bulkBar.maxHp')}
      </button>
      <button type="button" className={BTN} onClick={run(setRadiationAll, t('bulkBar.undoCure'))}>
        {t('bulkBar.cure')}
      </button>
      <button
        type="button"
        className={BTN}
        onClick={run(maxSpecialAll, t('bulkBar.undoMaxSpecial'))}
      >
        {t('bulkBar.maxSpecial')}
      </button>
      <button
        type="button"
        className={BTN}
        onClick={run(maxHappinessAll, t('bulkBar.undoMaxHappiness'))}
      >
        {t('bulkBar.maxHappiness')}
      </button>
      <button
        type="button"
        className={BTN}
        onClick={run(makeLegendaryAll, t('bulkBar.undoMakeLegendary'))}
      >
        {t('bulkBar.makeLegendary')}
      </button>

      <span className="mx-1 h-4 w-px bg-neutral-700" />
      <label className="flex items-center gap-1 text-xs text-neutral-400">
        {t('bulkBar.level')}
        <input
          type="number"
          min={1}
          max={50}
          value={level}
          onChange={(e) => setLevel(Number(e.target.value))}
          aria-label={t('bulkBar.levelAria')}
          className="w-14 rounded border border-neutral-700 bg-neutral-950 px-1 py-1 text-neutral-100"
        />
      </label>
      <button
        type="button"
        className={BTN}
        onClick={() =>
          applyEdit(
            (s) => setLevelAll(s, selectedIds, level, endBonusFor),
            t('bulkBar.undoSetLevel', { level }),
          )
        }
      >
        {t('bulkBar.setLevel')}
      </button>

      <span className="mx-1 h-4 w-px bg-neutral-700" />
      <button
        type="button"
        className={BTN}
        onClick={() =>
          applyEdit((s) => setPregnantAll(s, selectedIds, true), t('bulkBar.undoPregnant'))
        }
      >
        {t('bulkBar.pregnant')}
      </button>
      <button
        type="button"
        className={BTN}
        onClick={() =>
          applyEdit((s) => setBabyReadyAll(s, selectedIds, true), t('bulkBar.undoBabyReady'))
        }
      >
        {t('bulkBar.babyReady')}
      </button>

      <span className="mx-1 h-4 w-px bg-neutral-700" />
      <HoverTooltip text={fieldHelp.removeDweller}>
        <button
          type="button"
          onClick={() => setConfirmRemove(true)}
          className="rounded border border-red-700 px-2 py-1 text-xs text-red-300 hover:bg-red-900/40"
        >
          {t('bulkBar.remove', { count: selectedIds.length })}
        </button>
      </HoverTooltip>

      <button
        type="button"
        onClick={onClear}
        className="ml-auto rounded px-2 py-1 text-xs text-neutral-400 hover:text-neutral-100"
      >
        {t('bulkBar.clearSelection')}
      </button>

      <ConfirmDialog
        open={confirmRemove}
        title={t('bulkBar.removeConfirmTitle')}
        message={
          <>
            {t(
              byCount(
                selectedIds.length,
                'bulkBar.removeMessage_one',
                'bulkBar.removeMessage_other',
              ),
              { count: selectedIds.length },
            )}
          </>
        }
        confirmLabel={t(
          byCount(selectedIds.length, 'bulkBar.removeLabel_one', 'bulkBar.removeLabel_other'),
          { count: selectedIds.length },
        )}
        destructive
        onConfirm={removeSelected}
        onCancel={() => setConfirmRemove(false)}
      />
    </div>
  );
}
