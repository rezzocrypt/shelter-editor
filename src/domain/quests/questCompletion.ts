import type { GameData } from '../gamedata/gameData.ts';
import type { Quest } from '../gamedata/schemas.ts';
import type { SaveData } from '../model/saveSchema.ts';
import {
  buildLootPools,
  planQuestLoot,
  grantResolvedLoot,
  mulberry32,
  type GrantLine,
} from './questLoot.ts';

// Pure quest completion ledger ops on completedQuests; one completion = one undo step. Complete is
// downward-closed (also completes unmet m_questDependancies and grants loot); un-complete is tip-only
// and never claws back loot. Comparisons use variant keys, so a _Diff cut counts as the same step.

/** ReadonlyMap<m_questName, Quest> - the QuestCatalog.questByName index. */
export type QuestIndex = ReadonlyMap<string, Quest>;

/** EQuestType.QuestlineQuest - the only type whose `_Diff` cuts are interchangeable variants. */
const QUESTLINE_QUEST_TYPE = 0;

/**
 * GetQuestlineQuestVariants identity: a QuestlineQuest `_Diff` cut keys by the name through `_Diff`;
 * all other quest types (incl. daily/weekly `_Diff` names) key by exact name.
 */
export function questVariantKeyOf(quest: Pick<Quest, 'm_questName' | 'm_questType'>): string {
  const name = quest.m_questName;
  if (quest.m_questType !== QUESTLINE_QUEST_TYPE) return name;
  const at = name.lastIndexOf('_Diff');
  return at < 0 ? name : name.slice(0, at + '_Diff'.length);
}

/** {@link questVariantKeyOf} by name; a name with no catalog record keys as itself. */
export function questVariantKey(name: string, questByName: QuestIndex): string {
  const quest = questByName.get(name);
  return quest ? questVariantKeyOf(quest) : name;
}

/** The variant keys of every ledger entry - what completion checks compare against. */
function completedKeySet(save: SaveData, questByName: QuestIndex): Set<string> {
  const out = new Set<string>();
  for (const n of save.completedQuestDataManager?.completedQuests ?? []) {
    out.add(questVariantKey(n, questByName));
  }
  return out;
}

/** The completion ledger's `completedQuests` as a Set (empty if absent). Raw names, no variants. */
export function completedQuestSet(save: SaveData): Set<string> {
  return new Set(save.completedQuestDataManager?.completedQuests ?? []);
}

/** Is `questName` - or, for a QuestlineQuest, any of its difficulty variants - in the ledger? */
export function isQuestComplete(
  save: SaveData,
  questName: string,
  questByName: QuestIndex,
): boolean {
  return completedKeySet(save, questByName).has(questVariantKey(questName, questByName));
}

/**
 * Downward-closed closure of quest names `completeQuest` will add, prereqs-first and deduped by
 * variant key; absent catalog names still count as leaves, and cycles are guarded.
 */
export function questCompletionClosure(
  save: SaveData,
  questName: string,
  questByName: QuestIndex,
): string[] {
  const done = completedKeySet(save, questByName);
  const result: string[] = [];
  const added = new Set<string>();
  const visiting = new Set<string>();

  const walk = (name: string): void => {
    const key = questVariantKey(name, questByName);
    if (added.has(key) || done.has(key) || visiting.has(key)) return;
    visiting.add(key);
    for (const dep of questByName.get(name)?.m_questDependancies ?? []) walk(dep);
    visiting.delete(key);
    added.add(key);
    result.push(name);
  };

  walk(questName);
  return result;
}

/**
 * Is `questName` a TIP - completed, with no OTHER completed quest depending on it (or on any of
 * its difficulty variants)? Only tips may be un-completed (5.7). A not-completed quest is not a
 * tip. Variants of the step itself never count as dependents.
 */
export function isQuestTip(save: SaveData, questName: string, questByName: QuestIndex): boolean {
  if (!isQuestComplete(save, questName, questByName)) return false;
  const key = questVariantKey(questName, questByName);
  for (const other of save.completedQuestDataManager?.completedQuests ?? []) {
    if (questVariantKey(other, questByName) === key) continue;
    const deps = questByName.get(other)?.m_questDependancies ?? [];
    if (deps.some((d) => questVariantKey(d, questByName) === key)) return false;
  }
  return true;
}

/** Completed quests that depend on `questName` or a variant of it (what blocks un-completing it). */
export function completedDependents(
  save: SaveData,
  questName: string,
  questByName: QuestIndex,
): string[] {
  const key = questVariantKey(questName, questByName);
  return (save.completedQuestDataManager?.completedQuests ?? []).filter((n) => {
    if (questVariantKey(n, questByName) === key) return false;
    const deps = questByName.get(n)?.m_questDependancies ?? [];
    return deps.some((d) => questVariantKey(d, questByName) === key);
  });
}

/** EQuestType.QuestClue - the quest type whose NAMES are the clue ids the loot engine draws. */
const CLUE_QUEST_TYPE = 2;

/**
 * Every clue quest-name in the catalog: the source QuestDataManager rebuilds AvailableClue from
 * on load ("all QuestClue quests not in foundClues"). Clues are quests, not items - a clue reward
 * awards the NAME of a Clue-type quest.
 */
function clueQuestNames(questByName: QuestIndex): string[] {
  const out: string[] = [];
  for (const [name, quest] of questByName) {
    if (quest.m_questType === CLUE_QUEST_TYPE) out.push(name);
  }
  return out;
}

/** EQuestType.EventQuest - the holiday/event lines with real (year >= 2000) date windows. */
const EVENT_QUEST_TYPE = 5;

/** .NET ticks (100 ns units) between 0001-01-01 and the Unix epoch. */
const TICKS_AT_UNIX_EPOCH = 62_135_596_800_000 * 10_000;

/** Permanent 3000-01-01 .NET-ticks stamp for dated event quests. Forward-dated because
 * ReactivateEventQuestIfExpired un-completes them after ~180 days (or immediately without a stamp);
 * fits a C# long and a JS double. */
export const PERMANENT_EVENT_STAMP_TICKS = TICKS_AT_UNIX_EPOCH + Date.UTC(3000, 0, 1) * 10_000;

/**
 * Does the game's event-quest reactivation apply to this quest? Only dated EventQuests: the
 * sentinel-dated (year < 2000) ones are exempt in ReactivateEventQuestIfExpired itself.
 */
export function isReactivatingEventQuest(quest: Quest): boolean {
  return quest.m_questType === EVENT_QUEST_TYPE && (quest.m_startDate?.m_year ?? 0) >= 2000;
}

/** A small deterministic string hash -> seed for the loot roll (reproducible + testable rolls). */
function seedFrom(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface CompleteQuestResult {
  /** The save with the closure marked complete + all loot granted (one structurally-shared edit). */
  save: SaveData;
  /** Quest names newly added to the ledger (target + auto-completed prereqs), prereqs-first. */
  completedNames: string[];
  /** The concrete, rolled reward lines granted across every newly-completed quest. */
  granted: GrantLine[];
}

export interface CompleteQuestOptions {
  /** Legal-max resource caps (resource key -> max) so resource grants never exceed them. */
  caps?: Record<string, number>;
  /** Override the loot-roll RNG (tests). Defaults to a per-quest-name seeded PRNG. */
  rng?: () => number;
}

/**
 * Complete `questName` and its downward-closed prereq closure (5.6), granting each quest's loot (5.4.5)
 * in ONE undo step; idempotent, and the returned rolled `granted` lines are baked into the save.
 */
export function completeQuest(
  save: SaveData,
  questName: string,
  gameData: GameData,
  questByName: QuestIndex,
  options: CompleteQuestOptions = {},
): CompleteQuestResult {
  const completedNames = questCompletionClosure(save, questName, questByName);
  if (completedNames.length === 0) return { save, completedNames: [], granted: [] };

  const rng = options.rng ?? mulberry32(seedFrom(completedNames.join('|')));

  // ONE pools object for the whole closure. Recipes and clues are drawn without replacement, so
  // sharing the pools is what stops a 10-quest closure handing out the same rare recipe twice -
  // and what makes an exhausted pool stay exhausted for the rest of the grant.
  const pools = buildLootPools(save, gameData, clueQuestNames(questByName));

  const granted: GrantLine[] = [];
  for (const name of completedNames) {
    const quest = questByName.get(name);
    if (quest) granted.push(...planQuestLoot(quest, gameData, rng, pools));
  }

  const mgr = save.completedQuestDataManager ?? {};
  const existing = mgr.completedQuests ?? [];
  const nextMgr = { ...mgr, completedQuests: [...existing, ...completedNames] };

  // Pin dated event quests so the game keeps them (see PERMANENT_EVENT_STAMP_TICKS).
  const eventNames = completedNames.filter((n) => {
    const quest = questByName.get(n);
    return quest !== undefined && isReactivatingEventQuest(quest);
  });
  if (eventNames.length > 0) {
    const times = { ...(mgr.eventQuestCompletedTimes ?? {}) };
    for (const n of eventNames) times[n] = PERMANENT_EVENT_STAMP_TICKS;
    nextMgr.eventQuestCompletedTimes = times;
  }

  const withLedger: SaveData = { ...save, completedQuestDataManager: nextMgr };
  const withLoot = grantResolvedLoot(withLedger, granted, options.caps);
  return { save: withLoot, completedNames, granted };
}

/**
 * Remove `questName` (all difficulty variants for a QuestlineQuest) and its editor-written event stamps;
 * caller must ensure it is a tip, granted loot is NOT clawed back (5.7), and it no-ops if absent.
 */
export function uncompleteQuest(
  save: SaveData,
  questName: string,
  questByName: QuestIndex,
): SaveData {
  const mgr = save.completedQuestDataManager;
  const existing = mgr?.completedQuests;
  if (!existing) return save;
  const key = questVariantKey(questName, questByName);
  const removed = new Set(existing.filter((n) => questVariantKey(n, questByName) === key));
  if (removed.size === 0) return save;

  const nextMgr = { ...mgr, completedQuests: existing.filter((n) => !removed.has(n)) };
  const times = mgr.eventQuestCompletedTimes;
  if (times && [...removed].some((n) => n in times)) {
    nextMgr.eventQuestCompletedTimes = Object.fromEntries(
      Object.entries(times).filter(([n]) => !removed.has(n)),
    );
  }
  return { ...save, completedQuestDataManager: nextMgr };
}
