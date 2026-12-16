import type { SaveData } from '../model/saveSchema.ts';

// ERoomType → unlock objective id, transcribed from the decompiled Unlockable MGR catalog
// (ids are irregular). Free starter rooms are absent; Overseer is Quest-only and reachable
// only via "Unlock all rooms". 23 UnlockRoom_* objectives verified.
const UNLOCK_ID_BY_ROOM_TYPE: Record<string, string> = {
  Armory: 'ArmoryUnlock',
  Bar: 'BarUnlock',
  BarberShop: 'BarberShopUnlock',
  Casino: 'GameRoomUnlock',
  Classroom: 'ClassUnlock',
  DecorationFactory: 'DecorationFactoryUnlock',
  DesignFactory: 'DesignFactoryUnlock',
  Dojo: 'DojoUnlock',
  Energy2: 'PowerPlantUnlock',
  Gym: 'GymUnlock',
  Hydroponic: 'HydroponicUnlock',
  MedBay: 'MedbayUnlock',
  NukaCola: 'NukacolaUnlock',
  OutfitFactory: 'OutfitFactoryUnlock',
  Overseer: 'OverseerUnlock',
  Radio: 'RadioStationUnlock',
  ScienceLab: 'SciencelabUnlock',
  Storage: 'StorageUnlock',
  SuperRoom2: 'CardioUnlock',
  UltraciteMining: 'UltraciteMiningUnlock',
  UltraciteWeaponFactory: 'UltraciteWeaponFactoryUnlock',
  Water2: 'WaterroomUnlock',
  WeaponFactory: 'WeaponFactoryUnlock',
};

/** The room-unlock objective id for a room type, or null if the type is a free starter room. */
export function unlockIdForRoomType(roomType: string): string | null {
  return UNLOCK_ID_BY_ROOM_TYPE[roomType] ?? null;
}

/**
 * Whether a room type is unlocked in this save - true for free starter rooms (no objective),
 * otherwise whether its unlock id is present in `unlockableMgr.claimed`.
 */
export function isRoomTypeUnlocked(save: SaveData, roomType: string): boolean {
  const id = UNLOCK_ID_BY_ROOM_TYPE[roomType];
  if (!id) return true;
  return (save.unlockableMgr?.claimed ?? []).includes(id);
}

/** Append the room type's unlock id to `unlockableMgr.claimed`; no-op (same save) for starter
 *  or already-claimed rooms, so building a locked room unlocks it in one applyEdit/undo step. */
export function claimRoomUnlock(save: SaveData, roomType: string): SaveData {
  const id = UNLOCK_ID_BY_ROOM_TYPE[roomType];
  if (!id) return save;
  const claimed = save.unlockableMgr?.claimed ?? [];
  if (claimed.includes(id)) return save;
  return {
    ...save,
    unlockableMgr: { ...save.unlockableMgr, claimed: [...claimed, id] },
  };
}
