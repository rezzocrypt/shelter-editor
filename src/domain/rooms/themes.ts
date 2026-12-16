// Themes from decompiled Assembly-CSharp v2.4.1: themeByRoomType maps ERoomType → ESpecialTheme
// name per room type; each pair's irregular recipe m_codeId (GameParameters.ThemesList) is added
// to survivalW.recipes. Seasonal themes are omitted (they require crafted event items).

import { translateWith, type MessageKey, type TranslationParams } from '../../i18n/index.ts';

export interface RoomTheme {
  /** ESpecialTheme enum name written verbatim to themeByRoomType (e.g. "Institute"). */
  value: string;
  /** Human-readable label for the picker. */
  label: string;
}

/** Translation function shape used by the i18n-aware theme helpers. */
export type Translator = (key: MessageKey, params?: TranslationParams) => string;

/**
 * English default: labels keep their catalog wording unless a caller (the UI) passes its own
 * translator, so tests and non-React callers see byte-identical English.
 */
const ENGLISH: Translator = (key, params) => translateWith('en', key, params);

/** The game's ESpecialTheme.None - "no theme" (always the first option). */
export const NO_THEME = 'None';

/** ESpecialTheme enum name → its display-label message key. */
const THEME_LABEL_KEY: Record<string, MessageKey> = {
  None: 'rooms.theme.none',
  BrotherOfSteel: 'rooms.theme.brotherOfSteel',
  Institute: 'rooms.theme.institute',
  Minutemen: 'rooms.theme.minutemen',
  Railroad: 'rooms.theme.railroad',
  AnniversaryParty: 'rooms.theme.anniversary',
  Vault33: 'rooms.theme.vault33',
  Ultracite: 'rooms.theme.ultracite',
  SunsetSarsaparilla: 'rooms.theme.sunsetSarsaparilla',
  Enclave: 'rooms.theme.enclave',
  NewVegas: 'rooms.theme.newVegas',
  NewVegasNight: 'rooms.theme.newVegasNight',
  Lucky38Penthouse: 'rooms.theme.lucky38Penthouse',
  Concord: 'rooms.theme.concord',
};

// ERoomType name → ordered { ESpecialTheme enum name: recipe codeId } valid for it (from
// SpecialThemeRooms + ThemesList). "FakeWasteland" is the vault exterior; "NukaCola" is the
// Nuka-Cola Bottler. Insertion order is the picker order.
const THEMES_BY_ROOM: Record<string, Record<string, string>> = {
  Cafeteria: {
    BrotherOfSteel: 'CafeteriaBrotherOfSteel',
    Institute: 'CafeteriaInstitute',
    Minutemen: 'CafeteriaMinutemen',
    Railroad: 'CafeteriaRailroad',
    AnniversaryParty: 'CafeteriaAnniversary',
    Vault33: 'CafeteriaVault33',
    Enclave: 'CafeteriaEnclave',
  },
  LivingQuarters: {
    BrotherOfSteel: 'LivingQuartersBrotherOfStell',
    Institute: 'LivingQuartersInstitute',
    Minutemen: 'LivingQuartersMinutemen',
    Railroad: 'LivingQuartersRailroad',
    AnniversaryParty: 'LivingQuartersAnniversary',
    Vault33: 'LivingQuartersVault33',
    Enclave: 'LivingQuartersEnclave',
    Lucky38Penthouse: 'LivingQuartersLucky38Penthouse',
  },
  FakeWasteland: {
    Concord: 'ConcordExterior',
    Enclave: 'EnclaveExterior',
    Ultracite: 'ExteriorUltracite',
    NewVegas: 'NewVegasExterior',
    NewVegasNight: 'NewVegasNightExterior',
  },
  WeaponFactory: { Ultracite: 'WeaponFactory_Ultracite' },
  NukaCola: { SunsetSarsaparilla: 'SunsetSarsaparilla' },
};

/** Whether a room type supports themes at all (controls whether the picker is shown). */
export function roomTypeHasThemes(roomType: string): boolean {
  return roomType in THEMES_BY_ROOM;
}

/** Theme options for a room type (always led by None), or [] if the type has no themes. */
export function themeOptionsFor(roomType: string, t: Translator = ENGLISH): RoomTheme[] {
  const themes = THEMES_BY_ROOM[roomType];
  if (!themes) return [];
  return [NO_THEME, ...Object.keys(themes)].map((value) => ({
    value,
    label: themeLabel(value, t),
  }));
}

/** Whether `theme` is a legal value for `roomType` (None allowed for any themed type). */
export function isThemeValidFor(roomType: string, theme: string): boolean {
  if (theme === NO_THEME) return roomTypeHasThemes(roomType);
  return theme in (THEMES_BY_ROOM[roomType] ?? {});
}

/**
 * The Theme Workshop RECIPE id (theme item `m_codeId`) for a (roomType, theme) pair, or
 * null if the pair has no recipe (None, or an unthemed type). Adding this to
 * `survivalW.recipes` makes the in-game workshop recognise an editor-applied theme.
 */
export function themeRecipeIdFor(roomType: string, theme: string): string | null {
  return THEMES_BY_ROOM[roomType]?.[theme] ?? null;
}

/** Display label for a stored theme enum name, falling back to the raw value. */
export const themeLabel = (value: string, t: Translator = ENGLISH): string => {
  const key = THEME_LABEL_KEY[value];
  return key === undefined ? value : t(key);
};

// Reverse of THEMES_BY_ROOM: theme RECIPE codeId → the (roomType, ESpecialTheme value) it
// themes. The codeIds are irregular, so this exact inverse lets the Recipes catalog
// classify an id as a theme and apply it back to the correct room type.
const THEME_RECIPE_INFO: Record<string, { roomType: string; theme: string }> = (() => {
  const map: Record<string, { roomType: string; theme: string }> = {};
  for (const [roomType, themes] of Object.entries(THEMES_BY_ROOM)) {
    for (const [theme, codeId] of Object.entries(themes)) {
      map[codeId] = { roomType, theme };
    }
  }
  return map;
})();

/**
 * Reverse-map a theme RECIPE codeId to the (roomType, ESpecialTheme value) it themes, or
 * null if `codeId` is not a known theme recipe. The inverse of {@link themeRecipeIdFor}.
 */
export function themeRecipeInfo(codeId: string): { roomType: string; theme: string } | null {
  return THEME_RECIPE_INFO[codeId] ?? null;
}
