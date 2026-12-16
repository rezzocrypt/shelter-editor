import { z } from 'zod';

// Zod schemas for the committed public/gamedata/*.json. These validate the shipped
// artifact on load and are the single source of truth for the game-data types.

const raritySchema = z.enum(['None', 'Common', 'Normal', 'Rare', 'Legendary']);

const specialSchema = z.object({
  S: z.number(),
  P: z.number(),
  E: z.number(),
  C: z.number(),
  I: z.number(),
  A: z.number(),
  L: z.number(),
});

export const weaponSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Optional per-locale names; `name` is the fallback. */
  names: z.record(z.string(), z.string()).optional(),
  damageMin: z.number(),
  damageMax: z.number(),
  type: z.number(),
  tier: z.number(),
  rarity: raritySchema,
  sprite: z.string(),
  /** Survival Guide code: `survivalW.weapons` stores "N"/"O" + this ('' = pre-codeId fixture). */
  codeId: z.string().default(''),
});

export const outfitSchema = z.object({
  id: z.string(),
  name: z.string(),
  names: z.record(z.string(), z.string()).optional(),
  category: z.number(),
  special: specialSchema,
  hasHelmet: z.boolean(),
  rarity: raritySchema,
  sprite: z.string(),
  /** Gender the outfit is locked to (no mesh for the other gender), or null when unisex. */
  gender: z.enum(['male', 'female']).nullable().default(null),
  /** Survival Guide code: `survivalW.outfits` stores "N"/"O" + this ('' = pre-codeId fixture). */
  codeId: z.string().default(''),
});

export const junkSchema = z.object({
  id: z.string(),
  name: z.string(),
  names: z.record(z.string(), z.string()).optional(),
  rarity: raritySchema,
  /** Sell price (caps), joined from the prefab card list's m_sellPrice; 0 if none. */
  value: z.number(),
  sprite: z.string(),
  /** Survival Guide code (== id for junk): `survivalW.junk` stores "N"/"O" + this. */
  codeId: z.string().default(''),
});

// One pet item = a breed+rarity entry from PetsCustomizationData (131 total). The
// bonus EFFECT is locked per id; the rolled value lives in `[bonusMin, bonusMax]`
//. Extra catalog fields (codeId, sellPrice, odds, …) are
// captured for the Pets master-detail screen even though the equip editor ignores them.
export const petSchema = z.object({
  id: z.string(),
  name: z.string(),
  baseName: z.string(),
  breed: z.string(),
  breedCode: z.number(),
  type: z.string(),
  typeCode: z.number(),
  rarity: raritySchema,
  rarityCode: z.number(),
  bonus: z.string(),
  bonusCode: z.number(),
  bonusMin: z.number(),
  bonusMax: z.number(),
  sprite: z.string(),
  headSprite: z.string(),
  poolName: z.string(),
  codeId: z.number(),
  sellPrice: z.number(),
  petCarrierOdds: z.number(),
  descriptionLocalization: z.string(),
  isHidden: z.boolean(),
  craftOnly: z.boolean(),
  lunchboxOnly: z.boolean(),
  sortIndex: z.number(),
});

// Vault-helper robot catalog (handies.json): the four Mr. Handy variants with their
// exact save encoding (characterType / actorDataId / MrHandyVariantID) and provenance.
export const handySchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Written to the actor's `MrHandyVariantID` (VaultHelperVariant enum name). */
  variantId: z.string(),
  /** Written to the actor's `characterType` (2 = MrHandy/SnipSnip, 5 = Victor, 6 = Curie). */
  characterType: z.number(),
  /** Written to the actor's `actorDataId` (null for the plain Mr. Handy). */
  actorDataId: z.string().nullable(),
  sprite: z.string(),
  source: z.string(),
  starterPack: z.boolean(),
  mrHandyBoxOdds: z.number(),
  lotteryOdds: z.object({ normal: z.number(), rare: z.number(), legendary: z.number() }),
});

export const hairSchema = z.object({
  catalogId: z.string(),
  pieceName: z.string(),
  sortId: z.number(),
  name: z.string(),
  attribute: z.string(),
  gender: z.number(),
  price: z.number(),
});

export const enumsSchema = z.record(z.string(), z.record(z.string(), z.number()));

// Unlock-all catalogs for the vault quick actions.
export const unlockablesSchema = z.object({
  /** Every craftable item id → written to `survivalW.recipes`. */
  recipes: z.array(z.string()),
  /** Every room-unlock objective id → written to `unlockableMgr.claimed`. */
  roomUnlocks: z.array(z.string()),
});

/** Editable recipe reference entry (public/catalogs/recipes.json). */
export const recipeCatalogEntrySchema = z.object({
  id: z.string(),
  kind: z.enum(['Weapon', 'Outfit', 'Theme']),
  name: z.string().default(''),
  names: z.record(z.string(), z.string()).optional(),
  rarity: z.string().optional(),
  roomType: z.string().optional(),
  themeValue: z.string().optional(),
});

// Per-room storage/production capacity catalog.
// Drives the "Max resources" legal caps + the storage-capacity meter. Caps are
// derived: base + Σ each room's contribution at its (mergeLevel, level).
const roomLevelCapacitySchema = z.object({
  maxDwellers: z.number(),
  /** Resource-cap contribution keyed by save resource key (Food/Water/Energy/…). */
  storage: z.record(z.string(), z.number()),
  /** Item-storage (weapon/outfit/junk count) contribution. */
  storageItems: z.number(),
  /** Dweller-cap contribution (living quarters only; absent on every other room). */
  populationIncrease: z.number().optional(),
});

const roomCapacityBaseSchema = z.object({
  resources: z.record(z.string(), z.number()),
  items: z.number(),
  maxPetCount: z.number(),
  /** Mr. Handy full health ("Max Everything"). */
  mrHandyHealth: z.number(),
});

export const roomCapacitySchema = z.object({
  base: roomCapacityBaseSchema,
  /** Per-dweller consumable caps (StimPack/RadAway scale with dweller count). */
  perDweller: z.record(z.string(), z.number()),
  /** roomType → mergeLevel → level → capacity contribution. */
  rooms: z.record(z.string(), z.record(z.string(), z.record(z.string(), roomLevelCapacitySchema))),
});

// Per-room-type metadata catalog. Drives the
// Rooms Map Build palette + the layout validator + the room edit ops. `width` = base footprint in col-units (3 per normal room; 1 for elevators;
// 6/9 for inherently-wide rooms); a non-elevator room occupies `3 × mergeLevel` col-units.
// `primaryStat` = the SPECIAL the room uses (drives location loadouts).
const roomMetadataEntrySchema = z.object({
  /** Localized in-game room name. */
  name: z.string(),
  names: z.record(z.string(), z.string()).optional(),
  /** ERoomClass name (== save `room.class`). */
  class: z.string(),
  /** ESpecialStat name the room trains/uses ("None" for facilities). */
  primaryStat: z.string(),
  /** Base footprint width in col-units (3 = one room, 1 = elevator). */
  width: z.number(),
  height: z.number(),
  maxMergeLevel: z.number(),
  maxLevel: z.number(),
  /** Build cost keyed by save resource key (Nuka/…); only nonzero entries. */
  buildCost: z.record(z.string(), z.number()),
  /** Instant-build (speed-up) cost; only nonzero entries. */
  instantBuildCost: z.record(z.string(), z.number()),
  /** Per-existing-room cost escalation factor (m_additionalPriceFactor). */
  priceFactor: z.number(),
  buildLocId: z.string(),
});

export const roomMetadataSchema = z.object({
  /** roomType (== save `room.type`) → metadata. */
  rooms: z.record(z.string(), roomMetadataEntrySchema),
});

// Per-room production/consumption catalog + global economy constants
//. Drives the Advisor resource-economy
// computation. `produced`/`reserve`/`consumption` are the
// raw RoomLevel GameResources at each (mergeLevel, level); the app applies staffing
// efficiency + happiness + the `globals` constants to derive per-minute flow rates.
const roomLevelProductionSchema = z.object({
  /** Resources this room produces per cycle at efficiency 1, keyed by save resource key. */
  produced: z.record(z.string(), z.number()),
  /** Storage reserve the room fills before idling (per resource). */
  reserve: z.record(z.string(), z.number()),
  /** Resources this room consumes while powered (Energy for most rooms). */
  consumption: z.record(z.string(), z.number()),
});

const roomProductionGlobalsSchema = z.object({
  /** Production task period (s); perSec = produced × eff / 60 / taskCycle. */
  taskCycle: z.number(),
  noRushResourcesMultiplier: z.number(),
  /** Food consumed per alive dweller per `dwellerConsumptionPeriod` seconds. */
  foodConsumptionPerDweller: z.number(),
  /** Water consumed per alive dweller per `dwellerConsumptionPeriod` seconds. */
  waterConsumptionPerDweller: z.number(),
  dwellerConsumptionPeriod: z.number(),
  /** Energy drained = Σ powered rooms' consumption per this period (s). */
  energyConsumptionPeriod: z.number(),
  /** Happiness→production bonus factor by tier (Room.GetWorkingEfficiency). */
  happinessFactorList: z.array(z.number()),
});

export const roomProductionSchema = z.object({
  /** Global economy constants reverse-engineered from the production/consumption code. */
  globals: roomProductionGlobalsSchema,
  /** roomType → mergeLevel → level → production/consumption values. */
  rooms: z.record(
    z.string(),
    z.record(z.string(), z.record(z.string(), roomLevelProductionSchema)),
  ),
});

/** Editable room reference entry: metadata + capacity + production in one place. */
const roomCatalogEntrySchema = roomMetadataEntrySchema.extend({
  capacity: z.record(z.string(), z.record(z.string(), roomLevelCapacitySchema)),
  production: z.record(z.string(), z.record(z.string(), roomLevelProductionSchema)),
});

/** Editable room catalog (public/catalogs/rooms.json). */
export const roomsCatalogSchema = z.object({
  base: roomCapacityBaseSchema,
  perDweller: roomCapacitySchema.shape.perDweller,
  globals: roomProductionGlobalsSchema,
  rooms: z.record(z.string(), roomCatalogEntrySchema),
});

// Unique/special-character catalog: maps `uniqueData` (e.g. "L_Max") to UniqueDwellerData.
// Family viewer uses `ascendancyId`; add-special-dweller replicates Dweller.SetUniqueCustomization.
const uniqueDwellerSchema = z.object({
  /** m_serializedUniqueAscendancyId (negative); -1 = no special ascendancy. */
  ascendancyId: z.number(),
  name: z.string(),
  lastName: z.string(),
  /** Save gender: 1 = female, 2 = male (already inverted from EGender at build time). */
  gender: z.number(),
  /** Hair piece m_Name (== save `hair`), or null for none / random-body characters. */
  hair: z.string().nullable(),
  /** Face-mask piece m_Name (== save `faceMask`), or null for none. */
  faceMask: z.string().nullable(),
  /** Outfit game id (== save equipedOutfit.id); always present. */
  outfitId: z.string(),
  /** Weapon game id (== save equipedWeapon.id); '' → caller uses the vault default. */
  weaponId: z.string(),
  /** uint32 ARGB (0xAARRGGBB) skin/hair colors. */
  skinColor: z.number(),
  hairColor: z.number(),
  /** [S,P,E,C,I,A,L] base values (1..10). */
  stats: z.array(z.number()),
  /**
   * Lottery tier: 'Rare' | 'Legendary' | 'Normal'. Membership of DwellerManager.prefab's curated
   * m_rareDwellers / m_legendaryDwellers arrays, which is the only place the game records it (see
   * build-unique-dwellers.mjs). 'Normal' == in neither array.
   */
  rarity: z.string(),
  /** IsHiddenDweller: excluded from random-rare draws (quest-only characters set this). */
  isHidden: z.boolean(),
  isInfertile: z.boolean(),
  /** Game randomizes appearance at spawn → add-op uses neutral appearance defaults. */
  randomBody: z.boolean(),
  randomName: z.boolean(),
});

export const uniqueDwellersSchema = z.record(z.string(), uniqueDwellerSchema);

// Season Pass reward catalog (season-pass.json) without per-save claim state.
// Reward ids/codes are emitted verbatim - never regenerated.
const catalogRewardSchema = z.object({
  /** Unique reward id (int) - DO NOT regenerate. */
  id: z.number(),
  isPrestige: z.boolean(),
  /** lunchbox|caps|stimpack|outfit|weapon|pet|dweller|theme (or inert "[Type]"). */
  rewardType: z.string(),
  /** Quantity (caps/stimpack/lunchbox) or sub-type index. */
  dataValInt: z.number(),
  /** Concrete item code / sub-type (e.g. "LaserMusket", "regular"). */
  dataValString: z.string(),
  /** UI sprite hint. */
  icon: z.string(),
  /** Level gate for this reward. */
  levelRequired: z.number(),
});

const seasonCatalogEntrySchema = z.object({
  /** Season key (== spd.dat currentSeason / seasonsData key). */
  id: z.string(),
  /** Highest level gate across both tracks (the season's rank cap; 25 in shipped seasons). */
  maxRank: z.number(),
  /** Per-level token costs, indexed by CURRENT level (SeasonPassDataManager): the cost of
   *  level 1→2 is `tokenRequirements[1]`, and so on. [0,3,5,6,6,10,…] in every shipped
   *  season. Empty when unavailable (older catalog builds). */
  tokenRequirements: z.array(z.number()).default([]),
  /** Tokens granted by the in-game base (Premium) pass purchase (0 in every shipped season). */
  basePassTokens: z.number().default(0),
  /** Tokens granted by the in-game Premium Plus purchase (25 in every shipped season -
   *  levels a fresh pass straight to rank 5 against `tokenRequirements`). */
  premiumPassTokens: z.number().default(0),
  /** Scheduled season end date ("YYYY-MM-DD", from SeasonPassDataManager.prefab); the game
   *  compares it against local time + the spd.dat debugTimeOffset. Absent when unknown. */
  endDate: z.string().optional(),
  freeRewards: z.array(catalogRewardSchema),
  premiumRewards: z.array(catalogRewardSchema),
});

export const seasonPassCatalogSchema = z.object({
  /** Inert reward placeholder shared by every season's `ncqReward` (null if absent). */
  ncqReward: catalogRewardSchema.nullable(),
  seasons: z.array(seasonCatalogEntrySchema),
});

export const metaSchema = z.object({
  gameVersion: z.string(),
  unityVersion: z.string(),
  generatedAt: z.string(),
  counts: z.record(z.string(), z.number()),
});

// Quest catalog (quests.json): full catalog via build-quests.mjs; `z.looseObject` keeps
// unknown fields, and it loads lazily in the Quest tab, never in the core bundle.

/** One loot slot in a mandatory room (m_combatLoot / m_roomCompletionLoot / *[] arrays). */
export const questLootSchema = z.looseObject({
  m_lootType: z.number(),
  m_lootID: z.string().optional(),
  m_lootQuantity: z.number().optional(),
  m_fromVaultQuantity: z.number().optional(),
});

/** An entry requirement (m_questRequirements[]) - EQuestRequirementType + id + quantity. */
export const questRequirementSchema = z.looseObject({
  m_questRequirementType: z.number(),
  m_questRequirementID: z.string().optional(),
  m_questRequirementQuantity: z.number().optional(),
});

/** One mandatory room: objectives, room type, and its four loot slots. */
export const questRoomSchema = z.looseObject({
  m_questRoomType: z.number().optional(),
  /** Renamed from m_primaryObjectiveType in game v2.5.0. */
  m_primaryObjective: z.number().optional(),
  m_secondaryObjective: z.number().optional(),
  m_thirdObjective: z.number().optional(),
  m_combatLoot: questLootSchema.optional(),
  m_roomCompletionLoot: questLootSchema.optional(),
  m_pickableLoot: z.array(questLootSchema).optional(),
  m_extraRoomCompletionLoot: z.array(questLootSchema).optional(),
});

/**
 * One end of a quest's seasonal window. Only m_isTimeLimited quests carry a real one; the rest
 * carry a 1970..2100 sentinel. The window recurs annually - see isSeasonOpen in
 * quests/questFilter.ts, which explains why the years are authoring metadata.
 */
export const questDateSchema = z.looseObject({
  m_year: z.number(),
  m_month: z.number(),
  m_day: z.number(),
  m_hour: z.number().optional(),
});

/** Quest standing in a Season Pass season: m_validity 2 names the quest's season, 1 marks
 *  ordinary quests merely playable that season (no EQuestValidity enum exists). */
export const questSeasonValiditySchema = z.looseObject({
  m_seasonID: z.string(),
  m_validity: z.number(),
});

/** One full quest record (m_questName is the id stored in completedQuestDataManager). */
export const questSchema = z.looseObject({
  m_questName: z.string(),
  m_questType: z.number(),
  m_questScheme: z.number().optional(),
  m_questEnvironment: z.number().optional(),
  m_questDifficultyMin: z.number().optional(),
  m_questDifficultyMax: z.number().optional(),
  m_questDependancies: z.array(z.string()).optional(),
  m_questRequirements: z.array(questRequirementSchema).optional(),
  // Unity serializes these flags as 0/1 integers, not booleans.
  m_isRepeatable: z.number().optional(),
  m_isTimeLimited: z.number().optional(),
  m_isVisible: z.number().optional(),
  m_timeToReach: z.number().optional(),
  m_startDate: questDateSchema.optional(),
  m_endDate: questDateSchema.optional(),
  m_validityForExVaultBySeasonList: z.array(questSeasonValiditySchema).optional(),
  m_mandatoryRooms: z.array(questRoomSchema).optional(),
  // Convenience resolved English text added by build-quests.mjs (also in resolvedText).
  title: z.string(),
  questlineTitle: z.string().optional(),
  shortDescription: z.string().optional(),
  longDescription: z.string().optional(),
});

/** One node in the questline graph (a quest, difficulty variants collapsed). */
export const questlineNodeSchema = z.looseObject({
  id: z.string(),
  title: z.string(),
  titleLocID: z.string().optional(),
  shortDescription: z.string().optional(),
  environment: z.number().optional(),
  questNames: z.array(z.string()),
  dependencies: z.array(z.string()),
  difficultyMin: z.number().optional(),
  difficultyMax: z.number().optional(),
});

/** A narrative questline: title + topo-sorted nodes (the horizontal graph lane). */
export const questlineSchema = z.looseObject({
  titleLocID: z.string().optional(),
  title: z.string(),
  nodes: z.array(questlineNodeSchema),
});

export const questsFileSchema = z.object({
  resolvedText: z.record(z.string(), z.string()),
  quests: z.array(questSchema),
  questlines: z.array(questlineSchema),
});

/** Переводы названий квестов и сюжетных линий: исходное английское название -> перевод. */
export const questTitleTranslationsSchema = z.object({
  quests: z.record(z.string(), z.string()).optional(),
  questlines: z.record(z.string(), z.string()).optional(),
});

export const questTitlesFileSchema = z.record(z.string(), questTitleTranslationsSchema);

export type QuestTitleTranslations = z.infer<typeof questTitleTranslationsSchema>;

/** Переводы описаний квестов: исходный английский текст -> перевод. */
export const questDescriptionTranslationsSchema = z.object({
  short: z.record(z.string(), z.string()).optional(),
  long: z.record(z.string(), z.string()).optional(),
});

export const questDescriptionsFileSchema = z.record(z.string(), questDescriptionTranslationsSchema);

export type QuestDescriptionTranslations = z.infer<typeof questDescriptionTranslationsSchema>;

// --- Objective catalog (objectives.json) -----------------------------------------
// The 530 daily-objective definitions, captured whole by build-objectives.mjs with their
// requirement rows + assignment requisites resolved. Same loose-object rationale as quests.

export const objectiveDefRequirementSchema = z.looseObject({
  m_requirementID: z.string().optional(),
  m_requirementIncreasePerLevel: z.number().optional(),
  m_requirementMaxValue: z.number().optional(),
  m_baseGoalResources: z.record(z.string(), z.number()).optional(),
});

export const objectiveDefSchema = z.looseObject({
  m_objectiveID: z.string(),
  m_descriptionLocalizerKey: z.string().optional(),
  m_rewardIncrement: z.number().optional(),
  m_baseRewardType: z.number().optional(),
  m_baseRewardAmount: z.number().optional(),
  m_level: z.number().optional(),
  m_isNormalMode: z.number().optional(),
  m_isSurvivalMode: z.number().optional(),
  requirements: z.array(objectiveDefRequirementSchema),
  assignmentRequisites: z.array(z.looseObject({})),
  description: z.string().optional(),
});

export const objectivesFileSchema = z.object({
  resolvedText: z.record(z.string(), z.string()),
  objectives: z.array(objectiveDefSchema),
});

export type Rarity = z.infer<typeof raritySchema>;
export type Special = z.infer<typeof specialSchema>;
export type Weapon = z.infer<typeof weaponSchema>;
export type Outfit = z.infer<typeof outfitSchema>;
export type Junk = z.infer<typeof junkSchema>;
export type Pet = z.infer<typeof petSchema>;
export type Handy = z.infer<typeof handySchema>;
export type Hair = z.infer<typeof hairSchema>;
export type GameEnums = z.infer<typeof enumsSchema>;
export type GameDataMeta = z.infer<typeof metaSchema>;
export type Unlockables = z.infer<typeof unlockablesSchema>;
export type RecipeCatalogEntry = z.infer<typeof recipeCatalogEntrySchema>;
export type RoomCapacity = z.infer<typeof roomCapacitySchema>;
export type RoomLevelCapacity = z.infer<typeof roomLevelCapacitySchema>;
export type RoomMetadata = z.infer<typeof roomMetadataSchema>;
export type RoomMetadataEntry = z.infer<typeof roomMetadataEntrySchema>;
export type RoomProduction = z.infer<typeof roomProductionSchema>;
export type RoomLevelProduction = z.infer<typeof roomLevelProductionSchema>;
export type RoomsCatalog = z.infer<typeof roomsCatalogSchema>;
export type UniqueDwellers = z.infer<typeof uniqueDwellersSchema>;
export type UniqueDweller = z.infer<typeof uniqueDwellerSchema>;
export type CatalogReward = z.infer<typeof catalogRewardSchema>;
export type SeasonCatalogEntry = z.infer<typeof seasonCatalogEntrySchema>;
export type SeasonPassCatalog = z.infer<typeof seasonPassCatalogSchema>;
export type QuestDate = z.infer<typeof questDateSchema>;
export type QuestSeasonValidity = z.infer<typeof questSeasonValiditySchema>;
export type QuestLoot = z.infer<typeof questLootSchema>;
export type QuestRequirement = z.infer<typeof questRequirementSchema>;
export type QuestRoom = z.infer<typeof questRoomSchema>;
export type Quest = z.infer<typeof questSchema>;
export type QuestlineNode = z.infer<typeof questlineNodeSchema>;
export type Questline = z.infer<typeof questlineSchema>;
export type QuestsFile = z.infer<typeof questsFileSchema>;
export type ObjectiveDefRequirement = z.infer<typeof objectiveDefRequirementSchema>;
export type ObjectiveDef = z.infer<typeof objectiveDefSchema>;
export type ObjectivesFile = z.infer<typeof objectivesFileSchema>;
