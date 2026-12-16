import type { MessageKey, TranslationParams } from '../../i18n/index.ts';

type Translate = (key: MessageKey, params?: TranslationParams) => string;

/** Enum label maps for catalogs (raw enum id → message key). */
const RARITY: Record<string, MessageKey> = {
  None: 'enums.rarity.none',
  Common: 'enums.rarity.common',
  Normal: 'enums.rarity.normal',
  Rare: 'enums.rarity.rare',
  Legendary: 'enums.rarity.legendary',
};

const WEAPON_TYPE: Record<string, MessageKey> = {
  None: 'enums.weaponType.none',
  Melee: 'enums.weaponType.melee',
  Gun: 'enums.weaponType.gun',
  Flame: 'enums.weaponType.flame',
  Rifle: 'enums.weaponType.rifle',
  FatMan: 'enums.weaponType.fatMan',
  MiniGun: 'enums.weaponType.miniGun',
  GatlingLaser: 'enums.weaponType.gatlingLaser',
  Missile: 'enums.weaponType.missile',
  JunkJet: 'enums.weaponType.junkJet',
  Thrower: 'enums.weaponType.thrower',
  InstitutePistol: 'enums.weaponType.institutePistol',
  InstituteRifle: 'enums.weaponType.instituteRifle',
  BaseballBat: 'enums.weaponType.baseballBat',
  Knife: 'enums.weaponType.knife',
  Pickaxe: 'enums.weaponType.pickaxe',
  PoolCue: 'enums.weaponType.poolCue',
  Sword: 'enums.weaponType.sword',
  Ripper: 'enums.weaponType.ripper',
  PowerFist: 'enums.weaponType.powerFist',
  PulseRifle: 'enums.weaponType.pulseRifle',
};

const OUTFIT_CATEGORY: Record<string, MessageKey> = {
  None: 'enums.outfitCategory.none',
  Casual: 'enums.outfitCategory.casual',
  Premium: 'enums.outfitCategory.premium',
  Default: 'enums.outfitCategory.default',
  CodeControlled: 'enums.outfitCategory.codeControlled',
};

const ROOM_CLASS: Record<string, MessageKey> = {
  None: 'enums.roomClass.none',
  Training: 'enums.roomClass.training',
  Production: 'enums.roomClass.production',
  Crafting: 'enums.roomClass.crafting',
  Utility: 'enums.roomClass.utility',
  Facility: 'enums.roomClass.facility',
  Consumable: 'enums.roomClass.consumable',
  Quest: 'enums.roomClass.quest',
};

const STAT: Record<string, MessageKey> = {
  None: 'enums.stat.none',
  Strength: 'enums.stat.strength',
  Perception: 'enums.stat.perception',
  Endurance: 'enums.stat.endurance',
  Charisma: 'enums.stat.charisma',
  Intelligence: 'enums.stat.intelligence',
  Agility: 'enums.stat.agility',
  Luck: 'enums.stat.luck',
};

const COLLECTION_CATEGORY: Record<string, MessageKey> = {
  Weapon: 'enums.collectionCategory.weapon',
  Outfit: 'enums.collectionCategory.outfit',
  Dweller: 'enums.collectionCategory.dweller',
  Pet: 'enums.collectionCategory.pet',
  'Pet Breed': 'enums.collectionCategory.petBreed',
  Junk: 'enums.collectionCategory.junk',
};

function pick(map: Record<string, MessageKey>, value: string, t: Translate): string {
  const key = map[value];
  return key ? t(key) : value;
}

export const rarityLabel = (value: string, t: Translate): string => pick(RARITY, value, t);
export const weaponTypeLabel = (value: string, t: Translate): string => pick(WEAPON_TYPE, value, t);
export const outfitCategoryLabel = (value: string, t: Translate): string =>
  pick(OUTFIT_CATEGORY, value, t);
export const roomClassLabel = (value: string, t: Translate): string => pick(ROOM_CLASS, value, t);
export const statLabel = (value: string, t: Translate): string => pick(STAT, value, t);
export const collectionCategoryLabel = (value: string, t: Translate): string =>
  pick(COLLECTION_CATEGORY, value, t);
