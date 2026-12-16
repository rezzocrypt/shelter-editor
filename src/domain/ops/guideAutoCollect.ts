import type { SaveData } from '../model/saveSchema.ts';
import type { GuideCodeIndex } from '../items/collectionCatalog.ts';
import { addCollectionEntries, type CollectionKey } from './collectionOps.ts';

// Auto-collects Survival Guide entries when an edit adds an object (SurvivalWindow.OnNewItem /
// OnNewUniqueDweller), wired into saveStore.applyEdit; one-directional, removals never touch it.
// "Introduced" = per-id count growth across storage + dweller equipment; moves keep counts flat.

/** Multiset of collectible object ids, keyed "«type»:«id»" (types: Weapon/Outfit/Junk/Pet). */
function objectCounts(save: SaveData): Map<string, number> {
  const counts = new Map<string, number>();
  const bump = (type: string | undefined, id: string | undefined): void => {
    if (!type || !id) return;
    const key = `${type}:${id}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  };
  const items = save.vault?.inventory?.items;
  if (Array.isArray(items)) for (const item of items) bump(item.type, item.id);
  for (const d of save.dwellers?.dwellers ?? []) {
    bump(d.equipedWeapon?.type, d.equipedWeapon?.id);
    bump(d.equipedOutfit?.type, d.equipedOutfit?.id);
    bump(d.equippedPet?.type, d.equippedPet?.id);
  }
  return counts;
}

/** The set of unique-character ids (`uniqueData`) present on the roster. */
function uniqueDwellerIds(save: SaveData): Set<string> {
  const ids = new Set<string>();
  for (const d of save.dwellers?.dwellers ?? []) {
    if (typeof d.uniqueData === 'string' && d.uniqueData) ids.add(d.uniqueData);
  }
  return ids;
}

/**
 * Mark every object `next` gained over `prev` as collected (the game's "N" new-acquisition
 * state); objects without a guide entry are ignored, and `next` is returned unchanged if none qualify.
 */
export function autoCollectNewObjects(
  prev: SaveData,
  next: SaveData,
  index: GuideCodeIndex,
): SaveData {
  const adds = new Map<CollectionKey, string[]>();
  const add = (key: CollectionKey, code: string | null | undefined): void => {
    if (!code) return;
    const codes = adds.get(key) ?? [];
    codes.push(code);
    adds.set(key, codes);
  };

  const before = objectCounts(prev);
  for (const [key, count] of objectCounts(next)) {
    if (count <= (before.get(key) ?? 0)) continue;
    const sep = key.indexOf(':');
    const type = key.slice(0, sep);
    const id = key.slice(sep + 1);
    if (type === 'Weapon') add('weapons', index.weapons.get(id));
    else if (type === 'Outfit') add('outfits', index.outfits.get(id));
    else if (type === 'Junk') add('junk', index.junk.get(id));
    else if (type === 'Pet') {
      const pet = index.pets.get(id);
      add('pets', pet?.petCode);
      add('breeds', pet?.breedCode);
    }
  }

  const knownBefore = uniqueDwellerIds(prev);
  for (const id of uniqueDwellerIds(next)) {
    if (!knownBefore.has(id) && index.dwellers.has(id)) add('dwellers', id);
  }

  let out = next;
  for (const [key, codes] of adds) out = addCollectionEntries(out, key, codes);
  return out;
}
