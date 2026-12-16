import type { ObjectiveDef } from '../gamedata/schemas.ts';
import type { MessageKey } from '../../i18n/index.ts';
import type { Translator } from './questDisplay.ts';

// Pure display helpers for daily objectives: goal, description, reward, escalation scaling, progress counters.
// Escalation (ObjectiveMgr.cs / Objective.cs): slot.incLevel seeds objective.incrementLevel, scaling the
// goal (+m_requirementIncreasePerLevel, capped by m_requirementMaxValue) and reward (+m_rewardIncrement); translator optional, English fallback.

/**
 * EReward (from enums.json), indexed by `m_baseRewardType`: the English fallback table.
 * Localized labels come from {@link objectiveRewardTypeLabel} (keys `quests.objectives.reward.*`).
 */
export const REWARD_LABEL: Record<number, string> = {
  0: 'Caps',
  1: 'Lunchbox',
  2: 'Mr. Handy',
  3: 'Pet Carrier',
  4: 'Nuka-Cola Quantum',
};

/** EReward → message key (localized labels live in `quests.objectives.reward.*`). */
const REWARD_KEY: Record<number, MessageKey> = {
  0: 'quests.objectives.reward.caps',
  1: 'quests.objectives.reward.lunchbox',
  2: 'quests.objectives.reward.mrHandy',
  3: 'quests.objectives.reward.petCarrier',
  4: 'quests.objectives.reward.quantum',
};

/**
 * Localized label for an EReward type, or null for an unknown/absent type (callers pick their own
 * fallback: the reward readout says "Reward", the catalog table says "Other").
 */
export function objectiveRewardTypeLabel(type: number, t?: Translator): string | null {
  const key = REWARD_KEY[type];
  const label = REWARD_LABEL[type];
  if (!key || !label) return null;
  return t ? t(key) : label;
}

// Requirement keys that are NOT the goal amount (bookkeeping / per-level scaling), excluded when
// scanning for the objective's base goal below.
const NON_GOAL_KEYS = new Set([
  'm_requirementIncreasePerLevel',
  'm_requirementMaxValue',
  'm_permanentTrigger',
]);

/** Objective's base goal: largest non-zero `m_baseGoalResources` entry, else a numeric `m_base*`
 *  or `m_num*` key on its single requirement; null when purely descriptive. */
export function objectiveGoal(def: ObjectiveDef): number | null {
  const req = def.requirements?.[0];
  if (!req) return null;
  const resources = req.m_baseGoalResources;
  if (resources) {
    const values = Object.values(resources).filter((n) => n > 0);
    if (values.length > 0) return Math.max(...values);
  }
  const record = req as Record<string, unknown>;
  for (const [key, value] of Object.entries(record)) {
    if (NON_GOAL_KEYS.has(key)) continue;
    if (key.startsWith('m_base') && typeof value === 'number' && value > 0) return value;
  }
  // Non-m_base goal keys: m_numberItemsToCollect, m_numRequiredDays.
  for (const [key, value] of Object.entries(record)) {
    if (key.startsWith('m_num') && typeof value === 'number' && value > 0) return value;
  }
  return null;
}

/** A goal-candidate key (excluded when checking a text number against non-goal parameters). */
const isGoalKey = (key: string): boolean => key.startsWith('m_base') || key.startsWith('m_num');

/** Swap the first standalone integer in a template for the true goal; most templates hardcode it
 * instead of `{0}`. A value > 1 matching a non-goal requirement parameter is left alone. */
function replaceLiteralGoal(template: string, goal: number, def: ObjectiveDef): string {
  const match = /\d+/.exec(template);
  if (!match) return template;
  const literal = Number(match[0]);
  if (literal !== 1) {
    const req = (def.requirements?.[0] ?? {}) as Record<string, unknown>;
    const collides = Object.entries(req).some(
      ([key, value]) => !isGoalKey(key) && value === literal,
    );
    if (collides) return template;
  }
  return (
    template.slice(0, match.index) + String(goal) + template.slice(match.index + match[0].length)
  );
}

/** The per-escalation-level scaling knobs, for scaled values and explanatory copy. */
export function objectiveScaling(def: ObjectiveDef): {
  goalPerLevel: number;
  goalCap: number | null;
  rewardPerLevel: number;
} {
  const req = def.requirements?.[0];
  const cap = req?.m_requirementMaxValue;
  return {
    goalPerLevel: req?.m_requirementIncreasePerLevel ?? 0,
    goalCap: cap != null && cap > 0 ? cap : null,
    rewardPerLevel: def.m_rewardIncrement ?? 0,
  };
}

/** The goal amount at escalation `level`: base + per-level increase, capped at the catalog max. */
export function scaledObjectiveGoal(def: ObjectiveDef, level: number): number | null {
  const base = objectiveGoal(def);
  if (base == null) return null;
  const { goalPerLevel, goalCap } = objectiveScaling(def);
  const scaled = base + goalPerLevel * Math.max(0, level);
  return goalCap != null ? Math.min(scaled, goalCap) : scaled;
}

/**
 * Description with the scaled true goal (see {@link replaceLiteralGoal}); leftover `{N}` runtime
 * placeholders are stripped. Falls back to the objective id.
 */
export function formatObjectiveDescription(def: ObjectiveDef, level = 0): string {
  const template = def.description ?? def.m_objectiveID;
  const goal = scaledObjectiveGoal(def, level);
  let withGoal = template;
  if (goal != null) {
    if (template.includes('{0}')) withGoal = template.replaceAll('{0}', String(goal));
    // Only rewrite real descriptions - the id fallback ("Food1") is not prose.
    else if (def.description != null) withGoal = replaceLiteralGoal(template, goal, def);
  }
  return withGoal.replace(/\s*\{\d+\}/g, '').trim();
}

/** "50 Caps", "1 Lunchbox", ... - the reward at escalation `level` (0 = the catalog base). */
export function objectiveRewardLabel(def: ObjectiveDef, level = 0, t?: Translator): string {
  const amount =
    (def.m_baseRewardAmount ?? 0) + objectiveScaling(def).rewardPerLevel * Math.max(0, level);
  const label =
    objectiveRewardTypeLabel(def.m_baseRewardType ?? 0, t) ??
    (t ? t('quests.objectives.rewardFallback') : 'Reward');
  return `${amount} ${label}`;
}

/** The objective's difficulty tier (`m_level`, 1..5), or null when unknown. */
export function objectiveLevel(def: ObjectiveDef): number | null {
  return def.m_level ?? null;
}

/** One humanized per-save progress counter from a requirement row, e.g. "Rush count: 3". */
export interface RequirementProgressEntry {
  /** The raw save-row key (`rushCount`), for writing the counter back. */
  key: string;
  label: string;
  value: string;
  /** The counter's numeric value when it is editable; null for boolean flags. */
  numeric: number | null;
}

// Save requirement-row keys that are identity/status, not progress counters.
const NON_PROGRESS_KEYS = new Set(['requirementID', 'satisfied']);

// "numSpinsMade" → "Spins made", "currentBabies" → "Babies", "rushCount" → "Rush count".
function humanizeProgressKey(key: string): string {
  const stripped = key.replace(/^(current|num|last)(?=[A-Z])/, '');
  const words = stripped.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
}

// Save-side progress keys we can name in every locale. The set is open (each objective type
// writes its own counters and the save schema keeps those rows loose), so anything else keeps the
// humanized raw key - an honest English fallback rather than an invented translation.
const PROGRESS_KEY: Record<string, MessageKey> = {
  rushCount: 'quests.objectives.progress.rushCount',
  numSpinsMade: 'quests.objectives.progress.numSpinsMade',
  currentBabies: 'quests.objectives.progress.currentBabies',
  currentEmergency: 'quests.objectives.progress.currentEmergency',
  currentNumberItems: 'quests.objectives.progress.currentNumberItems',
};

/** A progress counter's label: the localized name when known, else the humanized raw key. */
function progressLabel(key: string, t?: Translator): string {
  const messageKey = PROGRESS_KEY[key];
  const fallback = humanizeProgressKey(key);
  return messageKey && t ? t(messageKey) : fallback;
}

/** A boolean flag counter's value ("yes"/"no", localized). */
function progressFlagValue(value: boolean, t?: Translator): string {
  if (value) return t ? t('quests.objectives.progressYes') : 'yes';
  return t ? t('quests.objectives.progressNo') : 'no';
}

/**
 * The humanized progress counters of one SAVE requirement row (`objective.requirements[i]`).
 * The counter keys vary by objective type (`rushCount`, `currentBabies`, `numSpinsMade`, ...);
 * scalar values become labeled entries, non-scalars (id lists like `lastWeapons`) are skipped.
 */
export function requirementProgressEntries(
  row: Record<string, unknown>,
  t?: Translator,
): RequirementProgressEntry[] {
  const out: RequirementProgressEntry[] = [];
  for (const [key, value] of Object.entries(row)) {
    if (NON_PROGRESS_KEYS.has(key)) continue;
    if (typeof value === 'number')
      out.push({ key, label: progressLabel(key, t), value: String(value), numeric: value });
    else if (typeof value === 'boolean')
      out.push({
        key,
        label: progressLabel(key, t),
        value: progressFlagValue(value, t),
        numeric: null,
      });
  }
  return out;
}

/**
 * Which game mode(s) the objective appears in ("Normal" / "Survival" / "Both"). Every catalog
 * entry sets at least one flag; "Both" keeps the filter list to three clean values.
 */
export function objectiveModeLabel(def: ObjectiveDef, t?: Translator): string {
  const normal = def.m_isNormalMode === 1;
  const survival = def.m_isSurvivalMode === 1;
  if (normal && survival) {
    return t ? t('quests.objectives.mode.both') : 'Both';
  }
  if (survival) {
    return t ? t('quests.objectives.mode.survival') : 'Survival';
  }
  return t ? t('quests.objectives.mode.normal') : 'Normal';
}
