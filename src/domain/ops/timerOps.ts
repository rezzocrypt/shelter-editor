import type { Child, Partner, Room, SaveData, TaskEntry } from '../model/saveSchema.ts';
import { setPregnancy } from './dwellerOps.ts';
import {
  BLOCKER_DETECT_THRESHOLD_SECONDS,
  DISABLE_BLOCKER_SECONDS,
  findTask,
  isValidTaskId,
  taskMgrTime,
  taskRemainingSeconds,
  toTicks,
  fromTicks,
  TICKS_PER_SECOND,
} from '../tasks/taskLookup.ts';

// Pure timer ops (no-op = same save). The task clock is `taskMgr.time`; `timeSaveDate`
// (.NET ticks) makes on-load catch-up fire due tasks. Not exposed: transient tasks,
// locale-parsed quest dates, self-healing recurrent tasks, rating/tutorial (soft-lock).

// --- shared task-list helpers -----------------------------------------------------

function withTaskMgr(save: SaveData, taskMgr: NonNullable<SaveData['taskMgr']>): SaveData {
  return { ...save, taskMgr };
}

/** Replace the task with `id` in `taskMgr.tasks` via `patch`; same save when absent. */
function patchTask(save: SaveData, id: number | undefined, patch: Partial<TaskEntry>): SaveData {
  if (!isValidTaskId(id)) return save;
  const mgr = save.taskMgr;
  const tasks = mgr?.tasks;
  if (!mgr || !Array.isArray(tasks)) return save;
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return save;
  const current = tasks[index];
  const next = { ...current, ...patch };
  if (Object.entries(patch).every(([k, v]) => current[k as keyof TaskEntry] === v)) return save;
  const nextTasks = [...tasks];
  nextTasks[index] = next;
  return withTaskMgr(save, { ...mgr, tasks: nextTasks });
}

/**
 * Make task `id` fire during the next on-load catch-up: endTime = the current task
 * clock (startTime lowered alongside so the span stays non-negative). No-op for
 * sentinel/unknown ids or when the task is already due.
 */
export function completeTaskNow(save: SaveData, taskId: number | undefined): SaveData {
  if (!isValidTaskId(taskId)) return save;
  const task = findTask(save, taskId);
  if (!task || task.endTime === undefined) return save;
  const now = taskMgrTime(save);
  if (task.endTime <= now) return save;
  const startTime = Math.min(task.startTime ?? now, now);
  return patchTask(save, taskId, { startTime, endTime: now });
}

// --- Global clock (fast-forward the whole vault) -----------------------------------

/** Longest single fast-forward we allow: 10 years. */
export const MAX_FAST_FORWARD_SECONDS = 10 * 365 * 86_400;

/** Move `timeMgr.timeSaveDate` into the past by `seconds` so on-load catch-up advances
 *  all timers; BigInt math because ticks exceed Number.MAX_SAFE_INTEGER. */
export function fastForwardVault(save: SaveData, seconds: number): SaveData {
  const s = Math.min(MAX_FAST_FORWARD_SECONDS, Math.trunc(seconds));
  if (!Number.isFinite(s) || s <= 0) return save;
  const timeMgr = save.timeMgr;
  const ticks = toTicks(timeMgr?.timeSaveDate);
  if (ticks === null) return save;
  const next = ticks - BigInt(s) * TICKS_PER_SECOND;
  return { ...save, timeMgr: { ...timeMgr, timeSaveDate: fromTicks(next) } };
}

/**
 * How far the working save's clock has been fast-forwarded relative to the imported
 * original, in seconds (0 = untouched; the UI's persistent feedback for the
 * fast-forward buttons). Null when either save lacks a readable timeSaveDate.
 */
export function vaultClockAheadSeconds(original: SaveData, current: SaveData): number | null {
  const before = toTicks(original.timeMgr?.timeSaveDate);
  const after = toTicks(current.timeMgr?.timeSaveDate);
  if (before === null || after === null) return null;
  return Number((before - after) / TICKS_PER_SECOND);
}

// --- Deathclaw attacks toggle -------------------------------------------------------

export type DeathclawState = 'enabled' | 'cooldown' | 'disabled';

/** Deathclaw state. `canDeathclawEmergencyOccurs` is a cooldown latch: false + normal ~30 min
 *  cooldown = cooldown; false + far-future blocker = disabled; otherwise enabled. */
export function deathclawState(save: SaveData): {
  state: DeathclawState;
  remainingSeconds: number | null;
} {
  const mgr = save.DeathclawManager;
  if (mgr?.canDeathclawEmergencyOccurs !== false)
    return { state: 'enabled', remainingSeconds: null };
  const remaining = taskRemainingSeconds(save, mgr.deathclawCooldownID);
  if (remaining !== null && remaining > BLOCKER_DETECT_THRESHOLD_SECONDS) {
    return { state: 'disabled', remainingSeconds: remaining };
  }
  return { state: 'cooldown', remainingSeconds: remaining };
}

/** Durably toggle deathclaw attacks. Disable sets the flag false and installs a far-future
 *  blocker task (a false flag with no task makes the game re-enable attacks on load).
 *  Enable sets the flag true, clears `deathclawCooldownID`, and drops the referenced task. */
export function setDeathclawEnabled(save: SaveData, enabled: boolean): SaveData {
  const mgr = save.DeathclawManager ?? {};
  const taskMgr = save.taskMgr;
  const tasks = taskMgr?.tasks;
  const cooldownId = mgr.deathclawCooldownID;

  if (enabled) {
    if (mgr.canDeathclawEmergencyOccurs !== false && (cooldownId ?? -1) === -1) return save;
    let next: SaveData = {
      ...save,
      DeathclawManager: {
        ...mgr,
        canDeathclawEmergencyOccurs: true,
        deathclawCooldownID: -1,
      },
    };
    if (taskMgr && Array.isArray(tasks) && isValidTaskId(cooldownId)) {
      const remaining = tasks.filter((t) => t.id !== cooldownId);
      if (remaining.length !== tasks.length) {
        next = withTaskMgr(next, { ...taskMgr, tasks: remaining });
      }
    }
    return next;
  }

  // Disable. Without a task list we cannot write a durable blocker - stay a no-op
  // (the UI disables the control on such saves rather than corrupting them).
  if (!taskMgr || !Array.isArray(tasks)) return save;
  if (deathclawState(save).state === 'disabled') return save;

  const now = taskMgr.time ?? 0;
  const blockerId = (taskMgr.id ?? 0) + 1;
  const blocker: TaskEntry = {
    startTime: now,
    endTime: now + DISABLE_BLOCKER_SECONDS,
    id: blockerId,
    paused: false,
    rescheduleToOldest: true,
  };
  // Replace any existing (natural) cooldown task so exactly one task backs the id.
  const kept = !isValidTaskId(cooldownId) ? tasks : tasks.filter((t) => t.id !== cooldownId);
  return {
    ...save,
    DeathclawManager: {
      ...mgr,
      canDeathclawEmergencyOccurs: false,
      deathclawCooldownID: blockerId,
    },
    taskMgr: { ...taskMgr, id: blockerId, tasks: [...kept, blocker] },
  };
}

// --- Bottle & Cappy toggle ----------------------------------------------------------

/** True when Bottle & Cappy visits are allowed (`SerializeLocked` is not true). */
export function isBottleAndCappyEnabled(save: SaveData): boolean {
  return save.BottleAndCappyMgrSerializeKey?.SerializeLocked !== true;
}

/**
 * Allow/prevent Bottle & Cappy visits. Locked with NO unlock-task key means the
 * appearance cycle never starts on load; both directions drop `SerializeUnlockTask`
 * (its task is never persisted by the game, so the pointer is stale either way).
 */
export function setBottleAndCappyEnabled(save: SaveData, enabled: boolean): SaveData {
  const current = save.BottleAndCappyMgrSerializeKey ?? {};
  const locked = !enabled;
  if ((current.SerializeLocked ?? false) === locked && current.SerializeUnlockTask === undefined) {
    return save;
  }
  const next = { ...current, SerializeLocked: locked };
  delete next.SerializeUnlockTask; // fresh copy - the input save is never mutated
  return { ...save, BottleAndCappyMgrSerializeKey: next };
}

// --- Dweller timers (pregnancy / child grow-up) --------------------------------------

/** Partnership statuses whose task `t` we surface (RaisingBaby = the pregnancy). */
const PREGNANCY_STATUS = 'RaisingBaby';

export interface DwellerTimers {
  /** Pregnancy (mother only): the RaisingBaby partnership task. */
  pregnancy: { roomId: number; taskId: number; remainingSeconds: number | null } | null;
  /** Child grow-up task (when this dweller IS a child). */
  childGrowUp: { roomId: number; taskId: number; remainingSeconds: number | null } | null;
}

function findPartnerEntry(
  save: SaveData,
  dwellerId: number,
): { room: Room; partner: Partner } | null {
  for (const room of save.vault?.rooms ?? []) {
    for (const partner of room.partners ?? []) {
      if (partner.f === dwellerId && partner.s === PREGNANCY_STATUS) return { room, partner };
    }
  }
  return null;
}

function findChildEntry(save: SaveData, dwellerId: number): { room: Room; child: Child } | null {
  for (const room of save.vault?.rooms ?? []) {
    for (const child of room.children ?? []) {
      if (child.dwellerID === dwellerId) return { room, child };
    }
  }
  return null;
}

/** The timers attached to one dweller (searched across every Living Quarters). */
export function dwellerTimers(save: SaveData, dwellerId: number): DwellerTimers {
  const partnerHit = findPartnerEntry(save, dwellerId);
  const childHit = findChildEntry(save, dwellerId);
  return {
    pregnancy:
      partnerHit && isValidTaskId(partnerHit.partner.t)
        ? {
            roomId: partnerHit.room.deserializeID,
            taskId: partnerHit.partner.t,
            remainingSeconds: taskRemainingSeconds(save, partnerHit.partner.t),
          }
        : null,
    childGrowUp:
      childHit && isValidTaskId(childHit.child.taskID)
        ? {
            roomId: childHit.room.deserializeID,
            taskId: childHit.child.taskID,
            remainingSeconds: taskRemainingSeconds(save, childHit.child.taskID),
          }
        : null,
  };
}

/** Make the pregnancy due: complete the RaisingBaby task and set `babyReady` (the pair the
 *  game produces). Partnership stays untouched; the birth still needs vault space. */
export function deliverBabyNow(save: SaveData, dwellerId: number): SaveData {
  const hit = findPartnerEntry(save, dwellerId);
  let next = hit ? completeTaskNow(save, hit.partner.t) : save;
  const mother = next.dwellers?.dwellers?.find((d) => d.serializeId === dwellerId);
  if (mother && mother.babyReady !== true) {
    next = setPregnancy(next, dwellerId, { babyReady: true });
  }
  return next;
}

/** Undo a delivery: clear `babyReady` and restore the birth task's start/end from the IMPORTED
 *  save (flag-only pregnancies with no original task only clear the flag). */
export function cancelBabyDelivery(
  save: SaveData,
  original: SaveData,
  dwellerId: number,
): SaveData {
  let next = save;
  const mother = save.dwellers?.dwellers?.find((d) => d.serializeId === dwellerId);
  if (mother && mother.babyReady === true) {
    next = setPregnancy(next, dwellerId, { babyReady: false });
  }
  const hit = findPartnerEntry(next, dwellerId);
  const before = hit ? findTask(original, hit.partner.t) : null;
  if (hit && before && before.endTime !== undefined) {
    const patch: Partial<TaskEntry> = { endTime: before.endTime };
    if (before.startTime !== undefined) patch.startTime = before.startTime;
    next = patchTask(next, hit.partner.t, patch);
  }
  return next;
}

/** Natural maximum babies per birth (triplets) - the game never rolls higher. */
export const MAX_PENDING_CHILDREN = 3;

/** Babies the pregnancy delivers (`partners[].pendingChildren`): 0 = OnBabyBirthEvent rolls at
 *  birth (breeding-pet ChildMultiplier); nonzero births exactly that many; null = no entry. */
export function pregnancyPendingChildren(save: SaveData, dwellerId: number): number | null {
  const hit = findPartnerEntry(save, dwellerId);
  return hit ? (hit.partner.pendingChildren ?? 0) : null;
}

/** Force twins/triplets via `pendingChildren` on the RaisingBaby entry (0 = natural roll,
 *  capped at 3). Flag-only pregnancies get a minimal entry in the first Living Quarters;
 *  0 never creates an entry or adds the key. */
export function setPendingChildren(save: SaveData, dwellerId: number, count: number): SaveData {
  if (!Number.isFinite(count)) return save;
  const value = Math.max(0, Math.min(MAX_PENDING_CHILDREN, Math.trunc(count)));
  const hit = findPartnerEntry(save, dwellerId);
  if (hit) {
    if ((hit.partner.pendingChildren ?? 0) === value) return save;
    const rooms = (save.vault?.rooms ?? []).map((room) =>
      room === hit.room
        ? {
            ...room,
            partners: (room.partners ?? []).map((p) =>
              p === hit.partner ? { ...p, pendingChildren: value } : p,
            ),
          }
        : room,
    );
    return { ...save, vault: { ...save.vault, rooms } };
  }
  if (value === 0) return save; // nothing to clear
  const mother = save.dwellers?.dwellers?.find((d) => d.serializeId === dwellerId);
  if (!mother || mother.pregnant !== true) return save;
  const home = save.vault?.rooms?.find((r) => r.type === 'LivingQuarters');
  if (!home) return save; // pregnancies cannot progress without one anyway
  const partnerId = mother.relations?.partner ?? -1;
  const entry: Partner = {
    m: partnerId,
    f: dwellerId,
    s: PREGNANCY_STATUS,
    t: -1,
    fatherId: partnerId,
    templateID: -1,
    pendingChildren: value,
  };
  const rooms = (save.vault?.rooms ?? []).map((r) =>
    r === home ? { ...r, partners: [...(r.partners ?? []), entry] } : r,
  );
  return { ...save, vault: { ...save.vault, rooms } };
}

/**
 * Finish a child's grow-up timer (becomes an adult on next load). Only the task's
 * endTime changes - the child entry itself must NEVER be removed or re-pointed
 * (the game discards children whose task is missing).
 */
export function growUpChildNow(save: SaveData, dwellerId: number): SaveData {
  const hit = findChildEntry(save, dwellerId);
  if (!hit) return save;
  return completeTaskNow(save, hit.child.taskID);
}

// --- Room timers ---------------------------------------------------------------------

export type RoomTimerKind = 'production' | 'crafting' | 'training' | 'radio' | 'rush';

export interface RoomTimer {
  kind: RoomTimerKind;
  taskId: number;
  remainingSeconds: number | null;
  /** Training only: the dweller occupying this slot. */
  slotDwellerId?: number;
}

function roomByDeserializeId(save: SaveData, deserializeID: number): Room | undefined {
  return save.vault?.rooms?.find((r) => r.deserializeID === deserializeID);
}

function workCycleKind(room: Room): RoomTimerKind {
  if (room.class === 'Crafting') return 'crafting';
  if (room.type === 'Radio') return 'radio';
  return 'production';
}

/** The editable timers running in one room (empty for idle rooms). */
export function roomTimers(save: SaveData, deserializeID: number): RoomTimer[] {
  const room = roomByDeserializeId(save, deserializeID);
  if (!room) return [];
  const timers: RoomTimer[] = [];
  const cycleId = room.currentState?.taskId;
  if (isValidTaskId(cycleId) && findTask(save, cycleId)) {
    timers.push({
      kind: workCycleKind(room),
      taskId: cycleId,
      remainingSeconds: taskRemainingSeconds(save, cycleId),
    });
  }
  for (const slot of room.slots ?? []) {
    if (isValidTaskId(slot.taskID) && findTask(save, slot.taskID)) {
      timers.push({
        kind: 'training',
        taskId: slot.taskID,
        remainingSeconds: taskRemainingSeconds(save, slot.taskID),
        ...(slot.dwellerID !== undefined ? { slotDwellerId: slot.dwellerID } : {}),
      });
    }
  }
  const rushRemaining = taskRemainingSeconds(save, room.rushTask);
  if (isValidTaskId(room.rushTask) && rushRemaining !== null && rushRemaining > 0) {
    timers.push({ kind: 'rush', taskId: room.rushTask, remainingSeconds: rushRemaining });
  }
  return timers;
}

/** Staffed production room with no cycle task: its output buffer is full and waits for
 *  collection; the game restarts the cycle after collection, so not every reactor has a timer. */
export function isProductionAwaitingCollect(save: SaveData, deserializeID: number): boolean {
  const room = roomByDeserializeId(save, deserializeID);
  const output = room?.storage?.resources;
  if (!room || !output || (room.dwellers?.length ?? 0) === 0) return false;
  const cycleId = room.currentState?.taskId;
  if (isValidTaskId(cycleId) && findTask(save, cycleId)) {
    return false; // cycle running - the normal timer row covers it
  }
  return Object.values(output).some((v) => typeof v === 'number' && v > 0);
}

/** Crafting sentinel: far above any recipe's required seconds; the game clamps on load. */
const CRAFTING_DONE_SECONDS = 1_000_000_000;

function completeOneRoomTimer(save: SaveData, deserializeID: number, timer: RoomTimer): SaveData {
  let next = completeTaskNow(save, timer.taskId);
  if (timer.kind === 'crafting' || timer.kind === 'radio') {
    const rooms = next.vault?.rooms;
    const index = rooms?.findIndex((r) => r.deserializeID === deserializeID) ?? -1;
    if (rooms && index !== -1) {
      const room = rooms[index];
      const patched =
        timer.kind === 'crafting'
          ? // Elapsed crafting seconds; a huge value means "done" (clamped on load).
            room.CompletedTime === CRAFTING_DONE_SECONDS
            ? room
            : { ...room, CompletedTime: CRAFTING_DONE_SECONDS }
          : // Radio keeps a display countdown beside the task - sync it.
            (room.currentState?.remainingTime ?? 1) <= 1
            ? room
            : { ...room, currentState: { ...room.currentState, remainingTime: 1 } };
      if (patched !== room) {
        const nextRooms = [...rooms];
        nextRooms[index] = patched;
        next = { ...next, vault: { ...next.vault, rooms: nextRooms } };
      }
    }
  }
  return next;
}

/** Complete a room's running timers (all, or only `kinds`): production/radio finish the cycle
 *  on next load, crafting finishes the item, training one level, rush resets the cost. */
export function completeRoomTimersNow(
  save: SaveData,
  deserializeID: number,
  kinds?: readonly RoomTimerKind[],
): SaveData {
  let next = save;
  for (const timer of roomTimers(save, deserializeID)) {
    if (kinds && !kinds.includes(timer.kind)) continue;
    next = completeOneRoomTimer(next, deserializeID, timer);
  }
  return next;
}

/** Complete a single training slot's cycle (by the dweller occupying it). */
export function completeTrainingSlotNow(
  save: SaveData,
  deserializeID: number,
  slotDwellerId: number,
): SaveData {
  const timer = roomTimers(save, deserializeID).find(
    (t) => t.kind === 'training' && t.slotDwellerId === slotDwellerId,
  );
  if (!timer) return save;
  return completeTaskNow(save, timer.taskId);
}

// --- Wasteland exploration teams (raw counters, not tasks) ---------------------------

export interface TeamTimer {
  index: number;
  phase: 'exploring' | 'returning';
  /** Dweller serializeIds on the team. */
  dwellers: number[];
  elapsedSeconds: number;
  /** Returning only: trip length; arrival when elapsed reaches it. */
  returnTripDuration: number | null;
}

/** Statuses whose elapsed-exploring counter is running. */
const EXPLORING_STATUSES = new Set(['Exploring', 'GoingToQuest']);

/** Teams currently travelling (exploring / heading to a quest / returning). */
export function wastelandTeams(save: SaveData): TeamTimer[] {
  const timers: TeamTimer[] = [];
  (save.vault?.wasteland?.teams ?? []).forEach((team, index) => {
    if (team.status !== undefined && EXPLORING_STATUSES.has(team.status)) {
      timers.push({
        index,
        phase: 'exploring',
        dwellers: team.dwellers ?? [],
        elapsedSeconds: team.elapsedTimeAliveExploring ?? 0,
        returnTripDuration: null,
      });
    } else if (team.status === 'ReturningToVault') {
      timers.push({
        index,
        phase: 'returning',
        dwellers: team.dwellers ?? [],
        elapsedSeconds: team.elapsedReturningTime ?? 0,
        returnTripDuration: team.returnTripDuration ?? null,
      });
    }
  });
  return timers;
}

/**
 * Fast-forward one team's travel counter by `seconds`. Exploring / going-to-quest
 * teams accrue exploration time (loot rolls, quest arrival); returning teams move
 * toward home, clamped at `returnTripDuration` (= arrived on next load).
 */
export function fastForwardTeam(save: SaveData, teamIndex: number, seconds: number): SaveData {
  const s = Math.trunc(seconds);
  if (!Number.isFinite(s) || s <= 0) return save;
  const wasteland = save.vault?.wasteland;
  const teams = wasteland?.teams;
  const team = teams?.[teamIndex];
  if (!teams || !team || team.status === undefined) return save;

  let patched: typeof team;
  if (EXPLORING_STATUSES.has(team.status)) {
    patched = {
      ...team,
      elapsedTimeAliveExploring: Math.max(0, (team.elapsedTimeAliveExploring ?? 0) + s),
    };
  } else if (team.status === 'ReturningToVault') {
    const trip = team.returnTripDuration;
    const raw = Math.max(0, (team.elapsedReturningTime ?? 0) + s);
    const clamped = trip !== undefined ? Math.min(trip, raw) : raw;
    if (clamped === (team.elapsedReturningTime ?? 0)) return save;
    patched = { ...team, elapsedReturningTime: clamped };
  } else {
    return save;
  }

  const nextTeams = [...teams];
  nextTeams[teamIndex] = patched;
  return {
    ...save,
    vault: { ...save.vault, wasteland: { ...wasteland, teams: nextTeams } },
  };
}

// --- Daily login rewards --------------------------------------------------------------

export interface DailyRewardStatus {
  /** Reward timers recorded in the save (the shipped game has ONE: the Spin-to-Win
   *  poker chip, season vaults only). */
  total: number;
  /** How many of them are still counting down (next > nowMs). */
  pending: number;
  /** Soonest pending timer, in seconds from nowMs (null when none pending). */
  soonestSeconds: number | null;
}

/** Daily reward timer status (`dayToDayRewardMgr.states[].next`, wall-clock Unix ms); `nowMs` is
 *  passed in to keep this pure. An empty list is normal: the game creates a claimable state on load. */
export function dailyRewardStatus(save: SaveData, nowMs: number): DailyRewardStatus {
  const states = save.dayToDayRewardMgr?.states ?? [];
  let pending = 0;
  let soonestMs: number | null = null;
  for (const state of states) {
    const value = state.next;
    // A LosslessInt next (> 2^53 ms) is astronomically far in the future.
    const ms = typeof value === 'number' ? value : value !== undefined ? Infinity : 0;
    if (ms > nowMs) {
      pending++;
      if (soonestMs === null || ms < soonestMs) soonestMs = ms;
    }
  }
  return {
    total: states.length,
    pending,
    soonestSeconds:
      soonestMs === null ? null : soonestMs === Infinity ? Infinity : (soonestMs - nowMs) / 1_000,
  };
}

/**
 * Make every daily login reward claimable on next load: each `states[].next`
 * (a wall-clock Unix-milliseconds timestamp) is set to 1, i.e. long past. A fixed
 * past value (not Date.now()) keeps the op deterministic.
 */
export function makeDailyRewardsClaimable(save: SaveData): SaveData {
  const mgr = save.dayToDayRewardMgr;
  const states = mgr?.states;
  if (!Array.isArray(states) || states.length === 0) return save;
  let changed = false;
  const next = states.map((state) => {
    const value = state.next;
    const isFuture = typeof value === 'number' ? value > 1 : value !== undefined; // LosslessInt = astronomically far future
    if (!isFuture) return state;
    changed = true;
    return { ...state, next: 1 };
  });
  if (!changed) return save;
  return { ...save, dayToDayRewardMgr: { ...mgr, states: next } };
}
