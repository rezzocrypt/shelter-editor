import type { SeasonReward } from '../../../domain/model/seasonSchema.ts';
import type { GameData } from '../../../domain/gamedata/gameData.ts';
import type { ItemIconType } from '../../../domain/gamedata/visualSchemas.ts';
import type { SeasonTrack } from '../../../domain/ops/seasonOps.ts';
import { formatNumber, translateWith, type Locale, type MessageKey } from '../../../i18n/index.ts';

/** Stable key for a board cell (`${track}:${rewardId}`) - for inspected-cell highlight. */
export function cellKey(track: SeasonTrack, rewardId: number): string {
  return `${track}:${rewardId}`;
}

// Presentation helpers shared by the Season board, reward detail, and switcher. Pure string/
// shape mapping - no React. Reward names resolve through game data when available and fall
// back to the raw `dataValString` so the UI never shows a blank (mirrors the roster's
// graceful degradation when game data is absent).

/** "NewVegasA" → "New Vegas A", "UltraciteFever" → "Ultracite Fever". */
export function seasonLabel(id: string): string {
  return id.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Za-z])([0-9])/g, '$1 $2');
}

/**
 * The plural categories the dictionaries carry for a count. English only ever selects `one` /
 * `other`; Russian also selects `few` / `many`, which is why the shape is enforced here rather
 * than by a single `{count} …` template.
 */
export interface PluralKeys {
  one: MessageKey;
  few: MessageKey;
  many: MessageKey;
  other: MessageKey;
}

const PLURAL_RULES: Record<Locale, Intl.PluralRules> = {
  en: new Intl.PluralRules('en-US'),
  ru: new Intl.PluralRules('ru-RU'),
};

/** The dictionary key for `count` in `locale` (`zero`/`two` never occur in en/ru counts). */
export function pluralKey(locale: Locale, count: number, keys: PluralKeys): MessageKey {
  const category = PLURAL_RULES[locale].select(count);
  if (category === 'one') return keys.one;
  if (category === 'few') return keys.few;
  if (category === 'many') return keys.many;
  return keys.other;
}

/** Lunchbox sub-type (the `dataValString`) → its friendly label key. */
const LUNCHBOX_KEY: Record<string, MessageKey> = {
  regular: 'season.lunchbox.regular',
  mrhandy: 'season.lunchbox.mrhandy',
  petcarrier: 'season.lunchbox.petcarrier',
};

/** Reward type → its label key; unknown/inert types render an em dash instead. */
const REWARD_TYPE_KEY: Record<string, MessageKey> = {
  caps: 'season.rewardType.caps',
  stimpack: 'season.rewardType.stimpack',
  lunchbox: 'season.rewardType.lunchbox',
  weapon: 'season.rewardType.weapon',
  outfit: 'season.rewardType.outfit',
  pet: 'season.rewardType.pet',
  dweller: 'season.rewardType.dweller',
  theme: 'season.rewardType.theme',
};

const CAPS_PLURAL: PluralKeys = {
  one: 'season.rewardTitle.caps.one',
  few: 'season.rewardTitle.caps.few',
  many: 'season.rewardTitle.caps.many',
  other: 'season.rewardTitle.caps.other',
};

const STIMPACK_PLURAL: PluralKeys = {
  one: 'season.rewardTitle.stimpack.one',
  few: 'season.rewardTitle.stimpack.few',
  many: 'season.rewardTitle.stimpack.many',
  other: 'season.rewardTitle.stimpack.other',
};

/**
 * Friendly label for a reward type (the inert "[Type]" placeholder → "–"). `locale` defaults to
 * English so the pure-helper tests and non-UI callers keep the pre-i18n output.
 */
export function rewardTypeLabel(rewardType: string, locale: Locale = 'en'): string {
  const key = REWARD_TYPE_KEY[rewardType];
  return key ? translateWith(locale, key) : '–';
}

/** An atlas-icon descriptor; `fallback` is tried when the primary sprite is missing. */
export interface RewardIconRef {
  type: ItemIconType;
  id: string;
  fallback?: { type: ItemIconType; id: string };
}

/** Atlas icon for a reward (null if none): weapons/outfits/pets use item atlases; others use
 *  `icons.season`, with themes preferring `theme:<id>` and falling back to the BP_Theme card. */
export function rewardIcon(reward: SeasonReward): RewardIconRef | null {
  const seasonFallback = reward.icon
    ? { fallback: { type: 'season' as const, id: reward.icon } }
    : {};
  switch (reward.rewardType) {
    case 'weapon':
      return { type: 'weapons', id: reward.dataValString, ...seasonFallback };
    case 'outfit':
      return { type: 'outfits', id: reward.dataValString, ...seasonFallback };
    case 'pet':
      return { type: 'pets', id: reward.dataValString, ...seasonFallback };
    case 'theme':
      return { type: 'season', id: `theme:${reward.dataValString}`, ...seasonFallback };
    default:
      return reward.icon ? { type: 'season', id: reward.icon } : null;
  }
}

/**
 * A human title for a reward (resolves item names through game data when present). Item/character
 * names are game data and stay verbatim; only the surrounding wording follows `locale`, which
 * defaults to English for the pure-helper tests.
 */
export function rewardTitle(
  reward: SeasonReward,
  gameData: GameData | null,
  locale: Locale = 'en',
): string {
  const qty = Math.trunc(reward.dataValInt);
  switch (reward.rewardType) {
    case 'caps':
      return translateWith(locale, pluralKey(locale, qty, CAPS_PLURAL), {
        count: formatNumber(qty, locale),
      });
    case 'stimpack':
      return translateWith(locale, pluralKey(locale, qty, STIMPACK_PLURAL), {
        count: formatNumber(qty, locale),
      });
    case 'lunchbox': {
      const name = translateWith(
        locale,
        LUNCHBOX_KEY[reward.dataValString] ?? 'season.lunchbox.regular',
      );
      return qty > 1
        ? translateWith(locale, 'season.lunchbox.multiplier', { count: qty, name })
        : name;
    }
    case 'weapon':
      return gameData?.weaponById.get(reward.dataValString)?.name ?? reward.dataValString;
    case 'outfit':
      return gameData?.outfitById.get(reward.dataValString)?.name ?? reward.dataValString;
    case 'pet':
      return gameData?.petById.get(reward.dataValString)?.name ?? reward.dataValString;
    case 'dweller':
    case 'theme':
      return reward.dataValString || rewardTypeLabel(reward.rewardType, locale);
    default:
      return reward.dataValString || '–';
  }
}
