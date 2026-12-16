import { themeLabel, themeRecipeInfo, type Translator } from '../rooms/themes.ts';
import type { RecipeCatalogEntry } from '../gamedata/schemas.ts';

// Browsable recipe catalog mirroring the weapon/outfit catalogs: projects the static
// `gameData.unlockables.recipes` list into rows via item/theme lookups; per-save state stays in the view.

export type RecipeKind = 'Weapon' | 'Outfit' | 'Theme';

export interface RecipeRow {
  /** Recipe id == the entry written to `survivalW.recipes`. */
  id: string;
  /** Display name (joined weapon/outfit name, or "<Room>: <Theme>" for themes). */
  name: string;
  kind: RecipeKind;
  /** Weapon/outfit recipes: the joined item's rarity (theme recipes have none). */
  rarity?: string;
  /** Theme recipes only: the ERoomType the theme applies to. */
  roomType?: string;
  /** Theme recipes only: the ESpecialTheme enum value written to themeByRoomType. */
  themeValue?: string;
}

/**
 * The slice of game data the catalog needs - the recipe id list and the name lookups.
 * Structurally satisfied by `GameData` (the view passes it whole); narrowed so it stays
 * decoupled from the full catalog type.
 */
export interface RecipeCatalogSource {
  unlockables?: { recipes: readonly string[] };
  /** Editable recipe catalog (public/catalogs/recipes.json), when loaded. */
  recipes?: readonly RecipeCatalogEntry[];
  weaponById: ReadonlyMap<string, { name: string; rarity?: string }>;
  outfitById: ReadonlyMap<string, { name: string; rarity?: string }>;
  roomMetadataByType?: ReadonlyMap<string, { name: string }>;
}

/** Humanize an enum-style id for display (e.g. "LivingQuarters" → "Living Quarters"). */
const humanize = (s: string): string => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2');

/**
 * Project the static recipe catalog into display rows via theme/item lookups (unknown ids such
 * as ESpecialTheme "None" are dropped); returns [] until game data has loaded.
 */
export function buildRecipeRows(
  gameData: RecipeCatalogSource | undefined,
  t?: Translator,
): RecipeRow[] {
  if (!gameData) return [];
  const rows: RecipeRow[] = [];
  if (gameData.recipes !== undefined) {
    for (const entry of gameData.recipes) {
      if (entry.kind === 'Theme') {
        const roomName = entry.roomType
          ? gameData.roomMetadataByType?.get(entry.roomType)?.name
          : undefined;
        const theme = entry.themeValue ? themeLabel(entry.themeValue, t) : '';
        const name =
          roomName && theme
            ? `${roomName}: ${theme}`
            : entry.name ||
              (entry.roomType && entry.themeValue
                ? `${humanize(entry.roomType)}: ${theme}`
                : entry.id);
        rows.push({
          id: entry.id,
          kind: 'Theme',
          name,
          ...(entry.roomType ? { roomType: entry.roomType } : {}),
          ...(entry.themeValue ? { themeValue: entry.themeValue } : {}),
        });
        continue;
      }
      const item =
        entry.kind === 'Weapon'
          ? gameData.weaponById.get(entry.id)
          : gameData.outfitById.get(entry.id);
      const rarity = item?.rarity ?? entry.rarity;
      rows.push({
        id: entry.id,
        kind: entry.kind,
        name: item?.name ?? entry.name ?? entry.id,
        ...(rarity ? { rarity } : {}),
      });
    }
    return rows;
  }
  for (const id of gameData.unlockables?.recipes ?? []) {
    const theme = themeRecipeInfo(id);
    if (theme) {
      rows.push({
        id,
        kind: 'Theme',
        roomType: theme.roomType,
        themeValue: theme.theme,
        name: `${humanize(theme.roomType)}: ${themeLabel(theme.theme, t)}`,
      });
      continue;
    }
    const weapon = gameData.weaponById.get(id);
    if (weapon) {
      rows.push({
        id,
        kind: 'Weapon',
        name: weapon.name,
        ...(weapon.rarity ? { rarity: weapon.rarity } : {}),
      });
      continue;
    }
    const outfit = gameData.outfitById.get(id);
    if (outfit) {
      rows.push({
        id,
        kind: 'Outfit',
        name: outfit.name,
        ...(outfit.rarity ? { rarity: outfit.rarity } : {}),
      });
      continue;
    }
    // Unmatched id (e.g. ESpecialTheme.None) - not a craftable item; skip.
  }
  return rows;
}
