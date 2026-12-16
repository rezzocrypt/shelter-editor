import type { SaveData, ObjectiveSlot } from '../model/saveSchema.ts';

// Pure, immutable ops for objectiveMgr.slotArray (3 slots, replace only); no-op returns the same save.
// Save shape (ObjectiveMgr.cs): { objective: { objectiveID, requirements[], completed, incrementLevel }, incLevel, lottery[5] };
// requirements come from the catalog on load, `completed: true` sticks, unknown objectiveIDs do not.

/** The 3 active objective slots (`objectiveMgr.slotArray`), or `[]` when absent. */
export function objectiveSlots(save: SaveData): ObjectiveSlot[] {
  return save.objectiveMgr?.slotArray ?? [];
}

/**
 * The slot's CURRENT objective's escalation level: the level it was assigned at, falling back
 * to the slot counter. Goal/reward scaling reads this, so card and panel must agree on it.
 */
export function slotEscalation(slot: ObjectiveSlot): number {
  return slot.objective?.incrementLevel ?? slot.incLevel ?? 0;
}

/** Immutably replace slot `index` via `fn`; same-ref no-op when out of range or unchanged. */
function updateSlot(
  save: SaveData,
  index: number,
  fn: (slot: ObjectiveSlot) => ObjectiveSlot,
): SaveData {
  const slots = save.objectiveMgr?.slotArray;
  if (!slots || index < 0 || index >= slots.length) return save;
  const next = fn(slots[index]);
  if (next === slots[index]) return save;
  const nextSlots = slots.slice();
  nextSlots[index] = next;
  return { ...save, objectiveMgr: { ...save.objectiveMgr, slotArray: nextSlots } };
}

/** Swap slot `index` for catalog objective `objectiveID` (fresh, incomplete requirements),
 *  preserving `lottery`/`incLevel` at the slot's escalation level like the game. No-op if already set. */
export function replaceObjectiveSlot(save: SaveData, index: number, objectiveID: string): SaveData {
  return updateSlot(save, index, (slot) => {
    if (slot.objective?.objectiveID === objectiveID) return slot;
    return {
      ...slot,
      objective: {
        objectiveID,
        requirements: [],
        completed: false,
        incrementLevel: slot.incLevel ?? 0,
      },
    };
  });
}

/** Set numeric counter `key` on requirement `reqIndex`, clamped to [0, `goal`]; goal hit toggles
 *  `satisfied`/`completed`. No goal writes the counter only; no-op when non-numeric. */
export function setObjectiveProgress(
  save: SaveData,
  index: number,
  reqIndex: number,
  key: string,
  value: number,
  goal: number | null,
): SaveData {
  const floored = Math.max(0, Math.trunc(value));
  const next = goal != null ? Math.min(floored, goal) : floored;
  return updateSlot(save, index, (slot) => {
    const objective = slot.objective;
    const row = objective?.requirements?.[reqIndex];
    if (!objective || !row) return slot;
    const current = (row as Record<string, unknown>)[key];
    if (typeof current !== 'number') return slot;
    const met = goal != null && next >= goal;
    const rowInSync = goal == null || (row.satisfied === true) === met;
    const objectiveInSync = goal == null || (objective.completed === true) === met;
    if (current === next && rowInSync && objectiveInSync) return slot;
    const requirements = objective.requirements!.slice();
    requirements[reqIndex] = { ...row, [key]: next, ...(goal != null ? { satisfied: met } : {}) };
    return {
      ...slot,
      objective: { ...objective, requirements, ...(goal != null ? { completed: met } : {}) },
    };
  });
}

type RequirementRow = NonNullable<NonNullable<ObjectiveSlot['objective']>['requirements']>[number];

/** Sync requirement rows to `completed` at `goal`: completing sets counters to the goal;
 *  un-completing clears `satisfied` and caps counters at goal-1 to avoid instant re-satisfy. */
function syncRequirementRows(
  requirements: RequirementRow[] | undefined,
  completed: boolean,
  goal: number,
): { requirements: RequirementRow[] | undefined; changed: boolean } {
  if (!requirements || requirements.length === 0) return { requirements, changed: false };
  let changed = false;
  const next = requirements.map((row) => {
    const patch: Record<string, unknown> = {};
    if ((row.satisfied === true) !== completed) patch.satisfied = completed;
    for (const [key, value] of Object.entries(row as Record<string, unknown>)) {
      if (typeof value !== 'number') continue;
      const target = completed ? goal : Math.min(value, Math.max(goal - 1, 0));
      if (target !== value) patch[key] = target;
    }
    if (Object.keys(patch).length === 0) return row;
    changed = true;
    return { ...row, ...patch };
  });
  return { requirements: changed ? next : requirements, changed };
}

/**
 * Mark the objective in slot `index` complete (ready-to-collect) or not. When `goal` is known
 * the requirement rows are kept consistent with the flag (see {@link syncRequirementRows}).
 */
export function setObjectiveCompleted(
  save: SaveData,
  index: number,
  completed: boolean,
  goal?: number | null,
): SaveData {
  return updateSlot(save, index, (slot) => {
    const objective = slot.objective;
    if (!objective) return slot;
    const synced =
      goal != null
        ? syncRequirementRows(objective.requirements, completed, goal)
        : { requirements: objective.requirements, changed: false };
    if (objective.completed === completed && !synced.changed) return slot;
    return {
      ...slot,
      objective: {
        ...objective,
        completed,
        ...(synced.changed ? { requirements: synced.requirements } : {}),
      },
    };
  });
}

/** Set the 5-boolean reward-tier lottery (`m_availableLevels`) for slot `index`. */
export function setObjectiveLottery(save: SaveData, index: number, lottery: boolean[]): SaveData {
  return updateSlot(save, index, (slot) => {
    const cur = slot.lottery;
    if (cur && cur.length === lottery.length && cur.every((v, i) => v === lottery[i])) return slot;
    return { ...slot, lottery: [...lottery] };
  });
}

/**
 * Set both slot.incLevel and objective.incrementLevel in lockstep so the current objective's
 * goal/reward rescale on load. With `goal` known, requirement rows are re-synced (see {@link syncRequirementRows}).
 */
export function setObjectiveIncLevel(
  save: SaveData,
  index: number,
  incLevel: number,
  goal?: number | null,
): SaveData {
  const level = Math.max(0, Math.trunc(incLevel));
  return updateSlot(save, index, (slot) => {
    const objective = slot.objective;
    const synced =
      objective && goal != null
        ? syncRequirementRows(objective.requirements, objective.completed === true, goal)
        : { requirements: objective?.requirements, changed: false };
    const objectiveInSync = !objective || objective.incrementLevel === level;
    if (slot.incLevel === level && objectiveInSync && !synced.changed) return slot;
    return {
      ...slot,
      incLevel: level,
      ...(objective
        ? {
            objective: {
              ...objective,
              incrementLevel: level,
              ...(synced.changed ? { requirements: synced.requirements } : {}),
            },
          }
        : {}),
    };
  });
}
