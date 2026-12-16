// Cross-platform conversion only re-encrypts the same bytes: SerializeHelper.PackSaveData
// writes no platform field (only cosmetic deviceName); .sav/spd.dat/nvf.dat go in `basePath`.
// Only the PC path is verified; mobile/console paths are community guidance.

export type PlatformId = 'pc' | 'steamdeck' | 'msstore' | 'android' | 'ios' | 'switch' | 'xbox';

export interface PlatformTarget {
  id: PlatformId;
  label: string;
  /**
   * The folder where Fallout Shelter keeps its three save files on this platform -
   * `Vault<N>.sav`, `spd.dat`, and `nvf.dat` all coexist here. The single source of truth
   * for file locations across the export dialog and the Season "Где искать файл сохранения?" help.
   */
  basePath: string;
  /** True only for the firsthand-verified platform (PC); others are guidance. */
  verified: boolean;
  /** Extra device-specific caveat, if any. */
  note?: string;
}

/** The fixed names of the two season-pass files (the `.sav` name varies as `Vault<N>.sav`). */
export const SEASON_FILE_NAMES = { spd: 'spd.dat', nvf: 'nvf.dat' } as const;

export const PLATFORM_TARGETS: readonly PlatformTarget[] = [
  {
    id: 'pc',
    // Confirmed (Steam & standalone) against real on-disk files.
    // The `Documents\My Games\…` pattern is used by other Bethesda titles, NOT Fallout Shelter.
    label: 'Windows',
    basePath: '%LOCALAPPDATA%\\FalloutShelter\\',
    verified: true,
  },
  {
    id: 'android',
    label: 'Android',
    basePath: '/Android/data/com.bethsoft.falloutshelter/files/',
    verified: false,
    note: 'App-private storage: needs root or adb.',
  },
  {
    id: 'ios',
    label: 'iOS',
    basePath: 'Documents/',
    verified: false,
    note: 'Sandboxed: needs file sharing or an iTunes/Finder backup.',
  },
  {
    id: 'msstore',
    // The Microsoft Store / Windows 10 UWP build sandboxes its data under a per-package folder
    // (the hash after the underscore varies per install), NOT the plain %LOCALAPPDATA%\FalloutShelter\.
    label: 'Microsoft Store',
    basePath: '%LOCALAPPDATA%\\Packages\\BethesdaSoftworks.FalloutShelter_<hash>\\LocalState\\',
    verified: false,
    note: 'The hash varies per install. SystemAppData\\wgs means an Xbox-cloud save that is not directly loadable.',
  },
  {
    id: 'steamdeck',
    // Steam Deck runs the Windows build through Proton, so the save lives inside the game's
    // Proton prefix (Steam app id 588430) where %LOCALAPPDATA% maps to
    // .../drive_c/users/steamuser/AppData/Local/FalloutShelter/.
    label: 'Steam Deck',
    basePath:
      '~/.local/share/Steam/steamapps/compatdata/588430/pfx/drive_c/users/steamuser/AppData/Local/FalloutShelter/',
    verified: false,
    note: 'On microSD the prefix lives on the card.',
  },
  {
    id: 'switch',
    label: 'Switch',
    basePath: 'Console storage',
    verified: false,
    note: 'Needs the console save transfer or backup flow.',
  },
  {
    id: 'xbox',
    // No on-console file access, but Xbox Play Anywhere shares its cloud save with the Windows 10
    // Microsoft Store build, so the edit route is: sync on that PC build, edit, sync back.
    label: 'Xbox',
    basePath: 'Xbox cloud (Play Anywhere)',
    verified: false,
    note: 'Play Anywhere shares the cloud save with Microsoft Store: edit on the PC build, then sync back.',
  },
];

export function platformTarget(id: PlatformId): PlatformTarget {
  return PLATFORM_TARGETS.find((p) => p.id === id) ?? PLATFORM_TARGETS[0];
}
