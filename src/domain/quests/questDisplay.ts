import type { GameData } from '../gamedata/gameData.ts';
import type { Quest, QuestDate, QuestRequirement } from '../gamedata/schemas.ts';
import type { ItemIconType } from '../gamedata/visualSchemas.ts';
import type { MessageKey } from '../../i18n/index.ts';
import { isSeasonOpen } from './questFilter.ts';
import type { QuestMapRegion } from './questGraphLayout.ts';
import { planQuestLoot, type GrantLine } from './questLoot.ts';

// Pure display helpers for the Quest tab (enum labels, requirements, reward chips). Label helpers take
// an optional translator (`useT()`'s `t`) and fall back to the English tables below, which remain the
// single source of English wording for non-UI callers and tests.

/** Translation function (the `useT()` hook's `t`); omitted means English. */
export type Translator = (key: MessageKey, params?: Record<string, string | number>) => string;

/** `t(key)` when a translator was supplied, else the English fallback. */
const localize = (t: Translator | undefined, key: MessageKey, fallback: string): string =>
  t ? t(key) : fallback;

/** `t(key, params)` when a translator was supplied, else the English fallback. */
const localizeWith = (
  t: Translator | undefined,
  key: MessageKey,
  params: Record<string, string | number>,
  fallback: string,
): string => (t ? t(key, params) : fallback);

/** EQuestType (m_questType) -> label. */
const QUEST_TYPE_LABEL: Record<number, string> = {
  0: 'Questline',
  1: 'Standard',
  2: 'Clue',
  3: 'Daily',
  4: 'Weekly',
  5: 'Event',
  6: 'Surprise',
};

/** EQuestType → message key (localized labels live in `quests.type.*`). */
const QUEST_TYPE_KEY: Record<number, MessageKey> = {
  0: 'quests.type.questline',
  1: 'quests.type.standard',
  2: 'quests.type.clue',
  3: 'quests.type.daily',
  4: 'quests.type.weekly',
  5: 'quests.type.event',
  6: 'quests.type.surprise',
};

/** EQuestScheme (m_questScheme) -> label; DefaultToType(0) has no badge. */
const QUEST_SCHEME_LABEL: Record<number, string> = {
  1: 'Thanksgiving',
  2: 'Halloween',
  3: 'Christmas',
  4: 'TV Show',
  5: 'Season',
};

/** EQuestScheme → message key (localized labels live in `quests.scheme.*`). */
const QUEST_SCHEME_KEY: Record<number, MessageKey> = {
  1: 'quests.scheme.thanksgiving',
  2: 'quests.scheme.halloween',
  3: 'quests.scheme.christmas',
  4: 'quests.scheme.tvShow',
  5: 'quests.scheme.season',
};

/** EQuestEnvironment (m_questEnvironment) -> label. First(0)/Count(17) never appear on a quest. */
const QUEST_ENVIRONMENT_LABEL: Record<number, string> = {
  0: 'First',
  1: 'Historic',
  2: 'Industrial',
  3: 'Vault',
  4: 'Red Rocket',
  5: 'Abandoned House',
  6: 'Marketplace',
  7: 'Cave',
  8: 'RobCo',
  9: 'Pier',
  10: 'Mausoleum',
  11: 'Filly',
  12: 'Observatory',
  13: 'Brotherhood of Steel',
  14: 'Novac',
  15: 'New Vegas Strip',
  16: 'CIT',
};

/** EQuestEnvironment → message key (localized labels live in `quests.environment.*`). */
const QUEST_ENVIRONMENT_KEY: Record<number, MessageKey> = {
  0: 'quests.environment.first',
  1: 'quests.environment.historic',
  2: 'quests.environment.industrial',
  3: 'quests.environment.vault',
  4: 'quests.environment.redRocket',
  5: 'quests.environment.abandonedHouse',
  6: 'quests.environment.marketplace',
  7: 'quests.environment.cave',
  8: 'quests.environment.robco',
  9: 'quests.environment.pier',
  10: 'quests.environment.mausoleum',
  11: 'quests.environment.filly',
  12: 'quests.environment.observatory',
  13: 'quests.environment.brotherhood',
  14: 'quests.environment.novac',
  15: 'quests.environment.newVegasStrip',
  16: 'quests.environment.cit',
};

/** QuestMapRegion -> label; the map's own section names, so the panel names a quest's home the
 * same way the map's heading and the Region facet do. */
const QUEST_REGION_LABEL: Record<QuestMapRegion, string> = {
  chain: 'Story chains',
  standalone: 'Standalone',
  repeatable: 'Repeatable / daily',
};

/** QuestMapRegion → message key (localized labels live in `quests.region.*`). */
const QUEST_REGION_KEY: Record<QuestMapRegion, MessageKey> = {
  chain: 'quests.region.chain',
  standalone: 'quests.region.standalone',
  repeatable: 'quests.region.repeatable',
};

/**
 * Season Pass season id this quest belongs to ("NewVegasA"), from the sole m_validity=2 entry in
 * m_validityForExVaultBySeasonList (see questSeasonValiditySchema); raw id, label it in the UI.
 */
export function questSeasonId(quest: Quest): string | null {
  const owned = (quest.m_validityForExVaultBySeasonList ?? []).find((v) => v.m_validity === 2);
  return owned?.m_seasonID ?? null;
}

export const questTypeLabel = (type: number, t?: Translator): string => {
  const key = QUEST_TYPE_KEY[type];
  const label = QUEST_TYPE_LABEL[type];
  return key && label
    ? localize(t, key, label)
    : localizeWith(t, 'quests.type.unknown', { type }, `Type ${type}`);
};

export const questSchemeLabel = (scheme: number | undefined, t?: Translator): string | null => {
  if (scheme === undefined) return null;
  const key = QUEST_SCHEME_KEY[scheme];
  const label = QUEST_SCHEME_LABEL[scheme];
  return key && label ? localize(t, key, label) : null;
};

export const questEnvironmentLabel = (env: number, t?: Translator): string => {
  const key = QUEST_ENVIRONMENT_KEY[env];
  const label = QUEST_ENVIRONMENT_LABEL[env];
  return key && label
    ? localize(t, key, label)
    : localizeWith(t, 'quests.environment.unknown', { env }, `Environment ${env}`);
};

export const questRegionLabel = (region: QuestMapRegion, t?: Translator): string =>
  localize(t, QUEST_REGION_KEY[region], QUEST_REGION_LABEL[region]);

/**
 * Scheme label where a value is always required; undefined and 0 both read "Default", unknown ids
 * fall back to their number.
 */
export const questSchemeName = (scheme: number | undefined, t?: Translator): string => {
  if (scheme === undefined || scheme === 0) return localize(t, 'quests.scheme.default', 'Default');
  const key = QUEST_SCHEME_KEY[scheme];
  const label = QUEST_SCHEME_LABEL[scheme];
  return key && label
    ? localize(t, key, label)
    : localizeWith(t, 'quests.scheme.unknown', { scheme }, `Scheme ${scheme}`);
};

// --- availability window ----------------------------------------------------------------

const MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** "Oct 12" - the whole day is the unit, because isSeasonOpen compares whole days. */
const monthDayText = (d: QuestDate): string =>
  `${MONTH_ABBR[d.m_month - 1] ?? `Month ${d.m_month}`} ${d.m_day}`;

/**
 * A quest's availability window. `always` covers quests with m_isTimeLimited cleared and the
 * 1970..2100 sentinel; seasonal windows show month/day only because the game ignores authored
 * years (see isSeasonOpen).
 */
export type QuestSeason =
  | { kind: 'always' }
  | {
      kind: 'seasonal';
      /** "Oct 12 – Nov 1" - the window as it recurs each year, which is what `open` tests. */
      recurring: string;
      /** Is the window open today? */
      open: boolean;
      /** True when the window runs through the new year ("Dec 14 – Jan 2"), which reads backwards. */
      wraps: boolean;
    };

/** Resolve a quest's window; `now` is injectable in tests. Guards mirror isSeasonOpen exactly,
 *  so the panel never disagrees with the quest log's season check. */
export function questSeason(quest: Quest, now: Date = new Date()): QuestSeason {
  const start = quest.m_startDate;
  const end = quest.m_endDate;
  if (quest.m_isTimeLimited !== 1 || !start || !end) return { kind: 'always' };
  return {
    kind: 'seasonal',
    recurring: `${monthDayText(start)} – ${monthDayText(end)}`,
    open: isSeasonOpen(quest, now),
    wraps: start.m_month * 100 + start.m_day > end.m_month * 100 + end.m_day,
  };
}

/** EQuestRequirementType (m_questRequirementType) -> a "≥ N" stat/level label, or null for id-based. */
const REQUIREMENT_STAT: Record<number, string> = {
  3: 'Team size',
  4: 'Dweller level',
  5: 'Strength',
  6: 'Perception',
  7: 'Endurance',
  8: 'Charisma',
  9: 'Intelligence',
  10: 'Agility',
  11: 'Luck',
  12: 'Weapon min damage',
};

/** EQuestRequirementType → message key (localized stat labels live in `quests.requirementStat.*`). */
const REQUIREMENT_STAT_KEY: Record<number, MessageKey> = {
  3: 'quests.requirementStat.teamSize',
  4: 'quests.requirementStat.dwellerLevel',
  5: 'quests.requirementStat.strength',
  6: 'quests.requirementStat.perception',
  7: 'quests.requirementStat.endurance',
  8: 'quests.requirementStat.charisma',
  9: 'quests.requirementStat.intelligence',
  10: 'quests.requirementStat.agility',
  11: 'quests.requirementStat.luck',
  12: 'quests.requirementStat.weaponMinDamage',
};

/** Humanize one entry requirement (e.g. "Dweller level ≥ 20", "Requires weapon: LaserRifle"). */
export function formatRequirement(req: QuestRequirement, t?: Translator): string {
  const type = req.m_questRequirementType;
  const qty = req.m_questRequirementQuantity ?? 0;
  const id = req.m_questRequirementID ?? '';
  if (type === 1) {
    return id
      ? localizeWith(t, 'quests.requirement.weaponId', { id }, `Requires weapon: ${id}`)
      : localize(t, 'quests.requirement.weapon', 'Requires a weapon');
  }
  if (type === 2) {
    return id
      ? localizeWith(t, 'quests.requirement.outfitId', { id }, `Requires outfit: ${id}`)
      : localize(t, 'quests.requirement.outfit', 'Requires an outfit');
  }
  const statKey = REQUIREMENT_STAT_KEY[type];
  const stat = REQUIREMENT_STAT[type];
  if (statKey && stat) {
    const statLabel = localize(t, statKey, stat);
    return localizeWith(
      t,
      'quests.requirement.stat',
      { stat: statLabel, qty },
      `${statLabel} ≥ ${qty}`,
    );
  }
  return id
    ? localizeWith(t, 'quests.requirement.idQuantity', { id, qty }, `${id} ≥ ${qty}`)
    : localizeWith(t, 'quests.requirement.unknown', { type }, `Requirement ${type}`);
}

/** Friendly labels for the currency/consumable grant lines (which have no item sprite). */
const RESOURCE_LABEL: Record<string, string> = {
  Nuka: 'Caps',
  NukaColaQuantum: 'Quantum',
  StimPack: 'Stimpak',
  RadAway: 'RadAway',
  PokerChip: 'Poker Chip',
};
const CONSUMABLE_LABEL: Record<number, string> = {
  0: 'Lunchbox',
  1: 'Mr. Handy',
  2: 'Pet Carrier',
};

/** Resource grant key → message key (localized labels live in `quests.chip.*`). */
const RESOURCE_KEY: Record<string, MessageKey> = {
  Nuka: 'quests.rewardChip.caps',
  NukaColaQuantum: 'quests.rewardChip.quantum',
  StimPack: 'quests.rewardChip.stimpak',
  RadAway: 'quests.rewardChip.radaway',
  PokerChip: 'quests.rewardChip.pokerChip',
};

/** Consumable grant code → message key; unknown codes fall back to the grant's own label. */
const CONSUMABLE_KEY: Record<number, MessageKey> = {
  0: 'quests.rewardChip.lunchbox',
  1: 'quests.rewardChip.mrHandy',
  2: 'quests.rewardChip.petCarrier',
};

/** The item-catalog icon a grant line maps to (null for currency / mystery lines). */
const ITEM_ICON_TYPE: Record<string, ItemIconType> = {
  Weapon: 'weapons',
  Outfit: 'outfits',
  Junk: 'junk',
};

/** A renderable reward line: a label + amount, an optional item sprite, and a display tone. */
export interface RewardChip {
  label: string;
  qty: number;
  /** ItemIcon reference when the reward has catalog art (items + pets); null for currency/mystery. */
  icon: { type: ItemIconType; id: string } | null;
  /** `special` = a named character or vault-helper robot (no item art exists for either). */
  tone: 'currency' | 'item' | 'pet' | 'special' | 'mystery';
  /** True for an item/pet drawn from a Random* loot type (surfaces "rolled" in the UI). */
  rolled: boolean;
}

/** Map one resolved grant line to its reward chip (`t` localizes the currency/consumable names). */
export function grantLineChip(line: GrantLine, t?: Translator): RewardChip {
  switch (line.kind) {
    case 'resource': {
      const key = RESOURCE_KEY[line.key];
      const fallback = RESOURCE_LABEL[line.key] ?? line.key;
      return {
        label: key ? localize(t, key, fallback) : fallback,
        qty: line.qty,
        icon: null,
        tone: 'currency',
        rolled: false,
      };
    }
    case 'consumable': {
      const key = CONSUMABLE_KEY[line.code];
      return {
        label: key ? localize(t, key, CONSUMABLE_LABEL[line.code] ?? line.label) : line.label,
        qty: line.qty,
        icon: null,
        tone: 'currency',
        rolled: false,
      };
    }
    case 'item':
      return {
        label: line.label,
        qty: line.qty,
        icon: { type: ITEM_ICON_TYPE[line.itemType], id: line.id },
        tone: 'item',
        rolled: line.rolled,
      };
    case 'pet':
      return {
        label: line.label,
        qty: 1,
        icon: { type: 'pets', id: line.pet.petId },
        tone: 'pet',
        rolled: line.rolled,
      };
    case 'recipe':
      return {
        label: line.label,
        qty: line.ids.length,
        icon: null,
        tone: 'item',
        rolled: line.rolled,
      };
    case 'clue':
      // The chip names the reward, not the clue: `questName` is a raw quest id, and the game
      // treats which clue you get as the surprise.
      return {
        label: localize(t, 'quests.rewardChip.clue', 'Quest Clue'),
        qty: 1,
        icon: null,
        tone: 'item',
        rolled: line.rolled,
      };
    case 'dweller':
      return { label: line.label, qty: 1, icon: null, tone: 'special', rolled: line.rolled };
    case 'mrHandy':
      return { label: line.label, qty: 1, icon: null, tone: 'special', rolled: false };
    case 'recipePart':
      return { label: line.label, qty: line.qty, icon: null, tone: 'item', rolled: line.rolled };
    case 'random':
    case 'unsupported':
      return { label: line.label, qty: line.qty, icon: null, tone: 'mystery', rolled: false };
  }
}

/**
 * The deterministic reward preview for a quest (Random* loot shown as "?" descriptors, not rolled)
 * as renderable chips. Used by the detail panel's Rewards row and the node summary.
 */
export function questRewardChips(quest: Quest, gameData: GameData, t?: Translator): RewardChip[] {
  return planQuestLoot(quest, gameData).map((line) => grantLineChip(line, t));
}
