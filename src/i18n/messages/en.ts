// English messages: source of truth for keys and fallback text; keep values plain (no `as const`)
// so `typeof en` defines the message shape. Feature areas live in `parts/en.<area>.ts`.
import { enDwellers } from './parts/en.dwellers.ts';
import { enRooms } from './parts/en.rooms.ts';
import { enCatalogs } from './parts/en.catalogs.ts';
import { enSeason } from './parts/en.season.ts';
import { enChrome } from './parts/en.chrome.ts';

export const en = {
  ...enDwellers,
  ...enRooms,
  ...enCatalogs,
  ...enSeason,
  ...enChrome,

  language: {
    label: 'Language',
    en: 'English',
    ru: 'Русский',
  },

  fontSize: {
    label: 'Font size',
    small: 'Small',
    medium: 'Medium',
    large: 'Large',
  },

  theme: {
    label: 'Theme',
    system: 'System',
    light: 'Light',
    dark: 'Dark',
  },

  enums: {
    rarity: {
      none: 'None',
      common: 'Common',
      normal: 'Normal',
      rare: 'Rare',
      legendary: 'Legendary',
    },
    weaponType: {
      none: 'None',
      melee: 'Melee',
      gun: 'Gun',
      flame: 'Flame',
      rifle: 'Rifle',
      fatMan: 'FatMan',
      miniGun: 'MiniGun',
      gatlingLaser: 'GatlingLaser',
      missile: 'Missile',
      junkJet: 'JunkJet',
      thrower: 'Thrower',
      institutePistol: 'InstitutePistol',
      instituteRifle: 'InstituteRifle',
      baseballBat: 'BaseballBat',
      knife: 'Knife',
      pickaxe: 'Pickaxe',
      poolCue: 'PoolCue',
      sword: 'Sword',
      ripper: 'Ripper',
      powerFist: 'PowerFist',
      pulseRifle: 'PulseRifle',
    },
    outfitCategory: {
      none: 'None',
      casual: 'Casual',
      premium: 'Premium',
      default: 'Default',
      codeControlled: 'CodeControlled',
    },
    roomClass: {
      none: 'None',
      training: 'Training',
      production: 'Production',
      crafting: 'Crafting',
      utility: 'Utility',
      facility: 'Facility',
      consumable: 'Consumable',
      quest: 'Quest',
    },
    stat: {
      none: 'None',
      strength: 'Strength',
      perception: 'Perception',
      endurance: 'Endurance',
      charisma: 'Charisma',
      intelligence: 'Intelligence',
      agility: 'Agility',
      luck: 'Luck',
    },
    collectionCategory: {
      weapon: 'Weapon',
      outfit: 'Outfit',
      dweller: 'Dweller',
      pet: 'Pet',
      petBreed: 'Pet Breed',
      junk: 'Junk',
    },
  },

  app: {
    title: 'Fallout Shelter Save Editor',
    skipToContent: 'Skip to content',
    metaDescription:
      'Free Fallout Shelter save editor in your browser: dwellers, rooms, resources and quests. Works with PC (Windows), Android, iOS and Nintendo Switch saves. Open source (MIT), no accounts or ads.',
  },

  nav: {
    vault: 'Vault',
    dwellers: 'Dwellers',
    rooms: 'Rooms',
    weapons: 'Weapons',
    outfits: 'Outfits',
    recipes: 'Recipes',
    survivalGuide: 'Survival Guide',
    pets: 'Pets',
    handies: 'Mr. Handies',
    junk: 'Junk',
    storage: 'Storage',
    quests: 'Quests',
    sectionsAria: 'Sections',
    badgeIssues: '{count} structural issues',
    badgeAdvisor: '{count} advisor recommendations',
  },

  topbar: {
    undo: 'Undo',
    redo: 'Redo',
    history: 'History',
    loadFile: 'Load file',
    export: 'Export',
    unsaved: '● unsaved changes',
    undoTitle: 'Undo: {label} (Ctrl+Z)',
    undoEmpty: 'Nothing to undo',
    redoTitle: 'Redo: {label} (Ctrl+Y)',
    redoEmpty: 'Nothing to redo',
    historyTitle: 'Edit history — jump to any prior point',
    githubTitle: 'Open the project on GitHub',
    vaultSummary: '· Vault {vault} · dwellers: {count}',
    vaultSummaryCap: '· Vault {vault} · dwellers: {count}/{cap}',
  },

  disclaimer: {
    title: 'Before you edit',
    bodyPrivacy:
      'This tool reads and edits Fallout Shelter save files entirely in your browser. Save files are never uploaded; the editor has no server. Page views are counted with Umami analytics.',
    bodyRisk:
      'Editing a save can permanently corrupt it. Modifying saves may also breach the game’s or platform’s terms of service and could cost you your account, achievements, or progress. A timestamped backup of your original file is downloaded before your first export, but keep your own copy too.',
    bodyLegal:
      'This is an unofficial fan project, provided “as is” without warranty of any kind. It is not affiliated with, endorsed by, or sponsored by Bethesda Softworks, ZeniMax Media, Microsoft, or their affiliates. Fallout and Fallout Shelter are trademarks of their respective owners. You use this tool entirely at your own risk.',
    accept: 'I understand and accept the risks',
  },

  sourcePicker: {
    reading: 'Reading…',
    readError: 'Could not read the file.',
    base64Error: 'This does not look like a save file: the content is not valid base64.',
    utf8Error: 'The file is not valid UTF-8 text.',
    jsonError: 'The file does not contain valid JSON.',
    jsonErrorAt: 'The file does not contain valid JSON (position {position}).',
    httpError: 'Could not download the file (HTTP {status}).',
  },

  import: {
    title: 'Open a save',
    description:
      'Edit an existing Fallout Shelter vault, or start from a prebuilt sandbox vault. Either way you get a real, downloadable .sav. It never leaves your machine.',
    uploadTitle: 'Use an existing file',
    uploadDescription:
      'Usually Vault1.sav. The game’s .sav.bkp backup and this editor’s own .backup-*.sav files load too.',
    uploadHint: 'Or drag and drop a .sav onto this card.',
    chooseFile: 'Choose .sav file',
    prebuiltTitle: 'No file? Build one',
    prebuiltDescription:
      'Generates a genuine, fully-editable new-game vault you can edit and download for the real game.',
    startFresh: 'Start fresh / sandbox',
  },

  landing: {
    title: 'What the editor can do',
    introBefore:
      'A free Fallout Shelter save editor that runs entirely in your browser. Open a Vault1.sav (Vault<N>.sav) save file, edit dwellers, rooms, resources, quests and inventory, then download a save that works in the game. Decryption, editing and encryption happen on your device; the file is never uploaded to a server.',
    dwellersTerm: 'Dwellers',
    dwellersDetail:
      'SPECIAL stats, level and XP, happiness, health, weapon, outfit, pet, appearance and reviving dead dwellers.',
    vaultTerm: 'Vault',
    vaultDetail:
      'name, caps, food, water, power, Nuka-Cola, lunchboxes, consumables, game mode and the Mysterious Stranger.',
    roomsTerm: 'Rooms',
    roomsDetail:
      'move, upgrade, apply themes, auto-staff, clear rocks and repair rooms; edit production, crafting, training and rush timers.',
    questsTerm: 'Quests',
    questsDetail:
      'browse quests and objectives, explore the quest table, edit loot, rewards and daily objectives.',
    catalogsTerm: 'Item catalogs',
    catalogsDetail:
      'browse every weapon, outfit, pet, Mr. Handy, junk item and recipe, plus the collection guide.',
    healthTerm: 'Save health check',
    healthDetail:
      'find structural problems and repair them; an automatic backup is downloaded before the first export.',
  },

  wheresMyFile: {
    title: 'Where’s my save file?',
    saveIntro: 'Your Vault<N>.sav lives in Fallout Shelter’s save folder:',
    seasonIntro: 'The season files spd.dat and nvf.dat sit next to Vault<N>.sav:',
    confirmed: 'verified',
    communityReported: 'community',
    steamWarning:
      'Close the game and disable Steam Cloud before replacing files. Switch, Xbox and iOS saves often need special tools.',
  },

  view: {
    vaultOverview: 'Vault overview',
    vaultSettings: 'Vault settings',
    dwellers: 'Dwellers',
    rooms: 'Rooms',
    weapons: 'Weapons',
    outfits: 'Outfits',
    recipes: 'Recipes',
    survivalGuide: 'Survival Guide',
    pets: 'Pets',
    handies: 'Mr. Handies',
    junk: 'Junk',
    storage: 'Storage',
    quests: 'Quests',
    healthCheck: 'Health check',
  },

  table: {
    searchPlaceholder: 'Search…',
    searchAria: 'Search',
    resizeColumn: 'Resize {column} column',
    columns: 'Columns',
    moveUp: 'Move {column} up',
    moveDown: 'Move {column} down',
    filterColumn: 'Filter {column}',
    filteringColumn: 'Filtering {column}',
    filterHeading: 'Filter:',
    clearFilter: 'Clear filter',
    contains: 'Contains…',
    containsColumn: '{column} contains',
    min: 'min',
    max: 'max',
    noValues: 'No values',
    minimumColumn: '{column} minimum',
    maximumColumn: '{column} maximum',
  },
  dwellers: {
    searchPlaceholder: 'Search dwellers…',
    searchAria: 'Search dwellers',
    chipFistOnly: 'Fist only',
    chipVaultSuitOnly: 'Vault suit only',
    chipEmptyPet: 'No pet',
    chipDeadOnly: 'Dead only',
    resetFilters: 'Reset filters',
    addDweller: '+ Add dweller',
    addSpecial: '+ Add special',
    loadingGameData: 'loading game data…',
    gameDataUnavailable: 'game data unavailable — showing raw ids',
    countTitle: 'Dwellers in the save vs the vault’s capacity from living quarters',
    shownOf: '{shown} of {total}',
    empty: 'No dwellers match the current filters.',
    resizePanel: 'Resize dweller detail panel',
    vaultFull: 'Vault full ({population}/{cap}) and door queue full ({waiting}/{doorCap})',
    gameDataLoadingTitle: 'Loading game data…',
    toastBothFull: 'Vault and door queue are both full.',
    toastAtCapacity: 'Vault at capacity — the new dweller waits at the door.',
  },

  dwellerColumns: {
    name: 'Name',
    weapon: 'Weapon',
    outfit: 'Outfit',
    pet: 'Pet',
    level: 'Level',
    happy: 'Happy',
    happiness: 'Happiness',
    health: 'Health',
    rarity: 'Rarity',
    gender: 'Gender',
    assignment: 'Assignment',
    pregnant: 'Pregnant',
    babyReady: 'Baby ready',
  },
};

export type Messages = typeof en;
