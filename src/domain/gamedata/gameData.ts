import { z } from 'zod';
import {
  enumsSchema,
  hairSchema,
  junkSchema,
  metaSchema,
  handySchema,
  outfitSchema,
  petSchema,
  recipeCatalogEntrySchema,
  roomCapacitySchema,
  roomMetadataSchema,
  roomProductionSchema,
  roomsCatalogSchema,
  unlockablesSchema,
  uniqueDwellersSchema,
  weaponSchema,
  type GameDataMeta,
  type GameEnums,
  type Hair,
  type Handy,
  type Junk,
  type Outfit,
  type Pet,
  type RecipeCatalogEntry,
  type RoomCapacity,
  type RoomMetadata,
  type RoomMetadataEntry,
  type RoomProduction,
  type RoomsCatalog,
  type Unlockables,
  type UniqueDwellers,
  type Weapon,
} from './schemas.ts';
import { assetUrl } from './assetBase.ts';

// Game-data access layer. Validates the committed JSON and
// builds id→entry lookup maps. Writing an item validates the id exists here,
// guarding the "wrong id → game swaps to default" failure mode.

export interface GameData {
  weapons: Weapon[];
  outfits: Outfit[];
  junk: Junk[];
  pets: Pet[];
  /** Vault-helper robot catalog (Mr. Handy / Snip Snip / Victor / Curie). */
  handies: Handy[];
  hair: Hair[];
  enums: GameEnums;
  meta: GameDataMeta;
  /** Unlock-all catalogs for the vault quick actions. */
  unlockables: Unlockables;
  /** Editable recipe catalog (public/catalogs/recipes.json), when present. */
  recipes?: RecipeCatalogEntry[];
  /** Per-room storage/production capacity catalog (vault caps + storage meter). */
  roomCapacity: RoomCapacity;
  /** Per-room-type metadata catalog (build palette / validator / room ops). */
  roomMetadata: RoomMetadata;
  /** Per-room production/consumption catalog + economy constants (Advisor). */
  roomProduction: RoomProduction;
  /** Unique/special-character catalog keyed by `uniqueData` id (family viewer). */
  uniqueDwellers: UniqueDwellers;
  /** roomType → metadata entry (cost, footprint, merge/level maxima, primary stat). */
  roomMetadataByType: ReadonlyMap<string, RoomMetadataEntry>;
  weaponById: ReadonlyMap<string, Weapon>;
  outfitById: ReadonlyMap<string, Outfit>;
  junkById: ReadonlyMap<string, Junk>;
  petById: ReadonlyMap<string, Pet>;
  /** Handy catalog keyed by the save's `MrHandyVariantID` value. */
  handyByVariant: ReadonlyMap<string, Handy>;
  /** Hair/face catalog by `pieceName` (the value stored in `hair`/`faceMask`); pieceName is NOT
   * unique across genders, so this keeps the last entry - use `hairOptions` for a deduped picker. */
  hairByPiece: ReadonlyMap<string, Hair>;
}

export interface RawGameData {
  weapons: unknown;
  outfits: unknown;
  junk: unknown;
  pets: unknown;
  /** Optional so pre-existing test fixtures stay minimal; the loader always fetches it. */
  handies?: unknown;
  hair: unknown;
  enums: unknown;
  meta: unknown;
  unlockables: unknown;
  roomCapacity: unknown;
  roomMetadata: unknown;
  roomProduction: unknown;
  uniqueDwellers: unknown;
  /** Optional recipe catalog; legacy fixtures derive recipes from `unlockables`. */
  recipes?: unknown;
}

/** Title-case room names (localization mixes ALL-CAPS and Title Case), applied once via
 *  `roomMetadataByType`; preserves intra-word punctuation. */
export function normalizeRoomName(name: string): string {
  return name.replace(/\S+/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}

/** Validate raw JSON and index it. Pure - no I/O, so it's unit-testable in Node. */
export function parseGameData(raw: RawGameData): GameData {
  const weapons = z.array(weaponSchema).parse(raw.weapons);
  const outfits = z.array(outfitSchema).parse(raw.outfits);
  const junk = z.array(junkSchema).parse(raw.junk);
  const pets = z.array(petSchema).parse(raw.pets);
  const handies = z.array(handySchema).parse(raw.handies ?? []);
  const hair = z.array(hairSchema).parse(raw.hair);
  const enums = enumsSchema.parse(raw.enums);
  const meta = metaSchema.parse(raw.meta);
  const unlockables = unlockablesSchema.parse(raw.unlockables);
  const roomCapacity = roomCapacitySchema.parse(raw.roomCapacity);
  const roomMetadata = roomMetadataSchema.parse(raw.roomMetadata);
  const roomProduction = roomProductionSchema.parse(raw.roomProduction);
  const uniqueDwellers = uniqueDwellersSchema.parse(raw.uniqueDwellers);
  const recipes =
    raw.recipes === undefined ? undefined : z.array(recipeCatalogEntrySchema).parse(raw.recipes);
  const effectiveUnlockables =
    recipes === undefined ? unlockables : { ...unlockables, recipes: recipes.map((r) => r.id) };

  return {
    weapons,
    outfits,
    junk,
    pets,
    handies,
    hair,
    enums,
    meta,
    unlockables: effectiveUnlockables,
    ...(recipes === undefined ? {} : { recipes }),
    roomCapacity,
    roomMetadata,
    roomProduction,
    uniqueDwellers,
    roomMetadataByType: new Map(
      Object.entries(roomMetadata.rooms).map(([type, entry]) => [
        type,
        { ...entry, name: normalizeRoomName(entry.name) },
      ]),
    ),
    weaponById: new Map(weapons.map((w) => [w.id, w])),
    outfitById: new Map(outfits.map((o) => [o.id, o])),
    junkById: new Map(junk.map((j) => [j.id, j])),
    petById: new Map(pets.map((p) => [p.id, p])),
    handyByVariant: new Map(handies.map((h) => [h.variantId, h])),
    hairByPiece: new Map(hair.map((h) => [h.pieceName, h])),
  };
}

type Named = { name: string; names?: Readonly<Record<string, string>> | undefined };

/** Copy entries, replacing `name` with the locale translation when one exists. */
function localizeNamed<T extends Named>(items: readonly T[], locale: string): T[] {
  return items.map((item) => {
    const name = item.names?.[locale];
    return name ? { ...item, name } : item;
  });
}

/** Copy the game data with localized weapon/outfit/junk/room/recipe names. */
export function localizeGameData(data: GameData, locale: string): GameData {
  if (locale === 'en') return data;
  const weapons = localizeNamed<Weapon>(data.weapons, locale);
  const outfits = localizeNamed<Outfit>(data.outfits, locale);
  const junk = localizeNamed<Junk>(data.junk, locale);
  const recipes = data.recipes
    ? localizeNamed<RecipeCatalogEntry>(data.recipes, locale)
    : undefined;
  const roomMetadata: RoomMetadata = {
    rooms: Object.fromEntries(
      Object.entries(data.roomMetadata.rooms).map(([type, entry]) => [
        type,
        localizeNamed<RoomMetadataEntry>([entry], locale)[0],
      ]),
    ),
  };
  return {
    ...data,
    weapons,
    outfits,
    junk,
    ...(recipes ? { recipes } : {}),
    roomMetadata,
    roomMetadataByType: new Map(
      Object.entries(roomMetadata.rooms).map(([type, entry]) => [
        type,
        { ...entry, name: normalizeRoomName(entry.name) },
      ]),
    ),
    weaponById: new Map(weapons.map((w) => [w.id, w])),
    outfitById: new Map(outfits.map((o) => [o.id, o])),
    junkById: new Map(junk.map((j) => [j.id, j])),
  };
}

// --- Hair / facial-hair pickers -------------------------------------------------
// save `hair` → "Hair" attribute, `faceMask` → "Face". Catalog gender is inverted from the
// save (1=Male/2=Female vs 1=Female/2=Male); hairOptions translates the save gender.

export type HairKind = 'hair' | 'face';

/** One choice in the hair/face picker; `value` is written verbatim to the save. */
export interface HairOption {
  value: string;
  label: string;
  sortId: number;
}

const CATALOG_ATTRIBUTE: Record<HairKind, string> = { hair: 'Hair', face: 'Face' };

/** Save gender (1=F, 2=M) → catalog gender (1=M, 2=F); undefined = no filter. */
const catalogGenderFor = (saveGender?: number): number | undefined =>
  saveGender === 1 ? 2 : saveGender === 2 ? 1 : undefined;

/**
 * Deduped, gender-filtered options for the hair (`kind: 'hair'`) or facial-hair
 * (`kind: 'face'`) picker, sorted by the catalog's display order. Pass the dweller's
 * SAVE gender to limit the list; omit it to list every piece.
 */
export function hairOptions(data: GameData, kind: HairKind, saveGender?: number): HairOption[] {
  const attribute = CATALOG_ATTRIBUTE[kind];
  const wantedGender = catalogGenderFor(saveGender);
  const seen = new Set<string>();
  const out: HairOption[] = [];
  for (const piece of data.hair) {
    if (piece.attribute !== attribute) continue;
    if (wantedGender !== undefined && piece.gender !== wantedGender) continue;
    if (seen.has(piece.pieceName)) continue;
    seen.add(piece.pieceName);
    out.push({ value: piece.pieceName, label: piece.name, sortId: piece.sortId });
  }
  out.sort((a, b) => a.sortId - b.sortId || a.label.localeCompare(b.label));
  return out;
}

/** Display label for a stored `hair`/`faceMask` value, falling back to the raw code. */
export const hairLabel = (data: GameData, pieceName: string): string =>
  data.hairByPiece.get(pieceName)?.name ?? pieceName;

const GAMEDATA_FILES = [
  'pets',
  'handies',
  'hair',
  'enums',
  'meta',
  'unlockables',
  'unique-dwellers',
] as const;

/** Editable element catalogs (public/catalogs/<name>.json). */
const CATALOG_FILES = ['weapons', 'outfits', 'junk', 'recipes', 'rooms'] as const;

/** Split the editable rooms catalog into the runtime metadata/capacity/production shapes. */
export function splitRoomsCatalog(catalog: RoomsCatalog): {
  roomCapacity: RoomCapacity;
  roomMetadata: RoomMetadata;
  roomProduction: RoomProduction;
} {
  const roomCapacity: RoomCapacity = {
    base: catalog.base,
    perDweller: catalog.perDweller,
    rooms: {},
  };
  const roomMetadata: RoomMetadata = { rooms: {} };
  const roomProduction: RoomProduction = { globals: catalog.globals, rooms: {} };
  for (const [type, entry] of Object.entries(catalog.rooms)) {
    const { capacity, production, ...meta } = entry;
    roomCapacity.rooms[type] = capacity;
    roomMetadata.rooms[type] = meta;
    roomProduction.rooms[type] = production;
  }
  return { roomCapacity, roomMetadata, roomProduction };
}

async function fetchJson(baseUrl: string, name: string): Promise<unknown> {
  const res = await fetch(`${baseUrl}/${name}.json`);
  if (!res.ok) throw new Error(`Failed to load ${name}.json (HTTP ${res.status})`);
  return res.json() as Promise<unknown>;
}

/** Fetch + validate the base game data and the editable element catalogs (browser). */
export async function loadGameData(
  baseUrl = assetUrl('gamedata'),
  catalogUrl = assetUrl('catalogs'),
): Promise<GameData> {
  const [catalogs, base] = await Promise.all([
    Promise.all(CATALOG_FILES.map((name) => fetchJson(catalogUrl, name))),
    Promise.all(GAMEDATA_FILES.map((name) => fetchJson(baseUrl, name))),
  ]);
  const [weapons, outfits, junk, recipes, rooms] = catalogs;
  const [pets, handies, hair, enums, meta, unlockables, uniqueDwellers] = base;
  const roomCatalog = roomsCatalogSchema.parse(rooms);
  return parseGameData({
    weapons,
    outfits,
    junk,
    recipes,
    pets,
    handies,
    hair,
    enums,
    meta,
    unlockables,
    uniqueDwellers,
    ...splitRoomsCatalog(roomCatalog),
  });
}

// --- Id-existence guards ------------------------------------------------
export const isKnownWeaponId = (data: GameData, id: string): boolean => data.weaponById.has(id);
export const isKnownOutfitId = (data: GameData, id: string): boolean => data.outfitById.has(id);
export const isKnownPetId = (data: GameData, id: string): boolean => data.petById.has(id);

/**
 * The Endurance bonus (`special.E`) an outfit grants, or 0 for an unknown/empty id. Feeds
 * dweller HP scaling: the game adds the equipped outfit's Endurance to base Endurance when
 * computing max HP at each level-up (see domain/ops/dwellerHealth.ts).
 */
export const outfitEnduranceBonus = (data: GameData, outfitId: string | undefined): number =>
  (outfitId ? data.outfitById.get(outfitId)?.special.E : 0) ?? 0;

// --- Pet bonus range (value within the breed/rarity's legal range) ----

/** The legal [min, max] bonus-value range for a pet id, and whether it's integer-only. */
export interface PetBonusRange {
  /** EBonusEffect name locked to this pet (e.g. "DamageBoost"). */
  bonus: string;
  min: number;
  max: number;
  /** The game rolls integers when the min is whole (DwellerPetItem.GenerateRandomData). */
  integer: boolean;
}

/** A pet's special in-game name (`baseName`) when distinct from its breed `name`, else `name`; used
 * as the default unique name for a freshly-minted catalog instance. */
export const petSpecialName = (pet: Pet): string =>
  pet.baseName && pet.baseName !== pet.name ? pet.baseName : pet.name;

/** Resolve a pet id's locked bonus + value range, or null if the id is unknown. */
export function petBonusRange(data: GameData, id: string): PetBonusRange | null {
  const pet = data.petById.get(id);
  if (!pet) return null;
  return {
    bonus: pet.bonus,
    min: pet.bonusMin,
    max: pet.bonusMax,
    integer: pet.bonusMin % 1 === 0,
  };
}
