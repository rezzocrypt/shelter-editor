import { useState } from 'react';
import { useSaveStore } from '../../../state/saveStore.ts';
import { pushToast } from '../../../state/toastStore.ts';
import { useQuestCatalog } from '../../hooks/useQuestCatalog.ts';
import {
  objectiveSlots,
  replaceObjectiveSlot,
  setObjectiveCompleted,
  setObjectiveIncLevel,
  setObjectiveLottery,
  setObjectiveProgress,
  slotEscalation,
} from '../../../domain/quests/objectiveOps.ts';
import {
  formatObjectiveDescription,
  scaledObjectiveGoal,
} from '../../../domain/quests/objectiveDisplay.ts';
import { ObjectiveSlotCard } from './ObjectiveSlotCard.tsx';
import { ObjectivePickerDialog } from './ObjectivePickerDialog.tsx';
import { useT } from '../../../i18n/index.ts';

// The Objectives sub-tab of the Quests view: the 3 rotating daily objectives (`objectiveMgr`),
// each an editable slot card. Replace-not-remove (the game assumes exactly 3 slots); lottery /
// incLevel / completed are per-save edits. The objective catalog rides in the same lazy
// useQuestCatalog as the quests, so nothing extra is fetched here.

export function ObjectivesPanel() {
  const t = useT();
  const save = useSaveStore((s) => s.save);
  const applyEdit = useSaveStore((s) => s.applyEdit);
  const { data: catalog, status, error } = useQuestCatalog();
  const [pickerFor, setPickerFor] = useState<number | null>(null);

  const slots = save ? objectiveSlots(save) : [];
  const canEdit = !!save;

  if (!save) {
    return <p className="p-4 text-sm text-neutral-500">{t('quests.objectives.loadSave')}</p>;
  }
  if (status === 'loading') {
    return <p className="p-4 text-sm text-neutral-500">{t('quests.objectives.loadingCatalog')}</p>;
  }
  if (status === 'error' || !catalog) {
    return (
      <p className="p-4 text-sm text-amber-500">{error ?? t('quests.objectives.catalogFailed')}</p>
    );
  }
  if (slots.length === 0) {
    return <p className="p-4 text-sm text-neutral-500">{t('quests.objectives.empty')}</p>;
  }

  const pickerSlot = pickerFor != null ? slots[pickerFor] : undefined;

  // The slot's scaled goal - the same number the card displays. The Completed toggle, the
  // progress editors, and the escalation editor all pass it so counters and the completed flag
  // stay consistent. `level` overrides the slot's current escalation (the escalation editor
  // needs the goal AT the level being set, not the old one).
  const goalFor = (slot: (typeof slots)[number], level?: number): number | null => {
    const def = slot.objective?.objectiveID
      ? catalog.objectiveById.get(slot.objective.objectiveID)
      : undefined;
    return def ? scaledObjectiveGoal(def, level ?? slotEscalation(slot)) : null;
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col p-4">
      <div className="flex items-baseline gap-3">
        <h2 className="text-lg font-semibold">{t('quests.objectives.title')}</h2>
        <span className="text-sm text-neutral-400">
          {t('quests.objectives.activeCount', { count: slots.length })}
        </span>
      </div>
      <p className="mt-1 text-xs text-neutral-500">{t('quests.objectives.intro')}</p>

      <div className="mt-4 grid min-h-0 flex-1 auto-rows-min gap-4 overflow-y-auto lg:grid-cols-2 xl:grid-cols-3">
        {slots.map((slot, index) => (
          <ObjectiveSlotCard
            key={index}
            index={index}
            slot={slot}
            def={
              slot.objective?.objectiveID
                ? catalog.objectiveById.get(slot.objective.objectiveID)
                : undefined
            }
            canEdit={canEdit}
            onReplace={() => setPickerFor(index)}
            onToggleCompleted={(completed) => {
              applyEdit(
                (s) => setObjectiveCompleted(s, index, completed, goalFor(slot)),
                t('quests.objectives.historyEdit'),
              );
              pushToast(
                t('quests.objectives.markedToast', {
                  slot: index + 1,
                  state: completed
                    ? t('quests.objectives.stateComplete')
                    : t('quests.objectives.stateIncomplete'),
                }),
              );
            }}
            onLotteryChange={(lottery) =>
              applyEdit(
                (s) => setObjectiveLottery(s, index, lottery),
                t('quests.objectives.historyLottery'),
              )
            }
            onIncLevelChange={(incLevel) =>
              applyEdit(
                (s) => setObjectiveIncLevel(s, index, incLevel, goalFor(slot, incLevel)),
                t('quests.objectives.historyLevel'),
              )
            }
            onProgressChange={(reqIndex, key, value) =>
              applyEdit(
                (s) => setObjectiveProgress(s, index, reqIndex, key, value, goalFor(slot)),
                t('quests.objectives.historyProgress'),
              )
            }
          />
        ))}
      </div>

      {pickerFor != null && (
        <ObjectivePickerDialog
          objectives={catalog.objectives}
          currentId={pickerSlot?.objective?.objectiveID ?? null}
          onClose={() => setPickerFor(null)}
          onPick={(objectiveID) => {
            const def = catalog.objectiveById.get(objectiveID);
            applyEdit(
              (s) => replaceObjectiveSlot(s, pickerFor, objectiveID),
              t('quests.objectives.historyReplace'),
            );
            pushToast(
              t('quests.objectives.slotSetToast', {
                slot: pickerFor + 1,
                objective: def ? formatObjectiveDescription(def) : objectiveID,
              }),
            );
            setPickerFor(null);
          }}
        />
      )}
    </div>
  );
}
