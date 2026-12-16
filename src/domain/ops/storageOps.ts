import type { Item, SaveData } from '../model/saveSchema.ts';
import { newPetSlot, type NewPet } from './dwellerOps.ts';

// Storage ops: stackables (Weapon/Outfit/Junk) are grouped by id and count, shrinking
// keeps the first N entries by reference. Pets are instances, removed by array index.
// Pure and structural-sharing; no-op returns the same save.

/** Stored item types that group by id with a fungible count (pets are instanced - excluded). */
export type StackableType = 'Weapon' | 'Outfit' | 'Junk';

// The flags the game writes on a fresh stored-item slot (mirrors dwellerOps' SLOT_FLAGS).
const SLOT_FLAGS = { hasBeenAssigned: false, hasRandonWeaponBeenAssigned: false } as const;

/** A plain stored item (weapon/outfit/junk) - the game's fresh-slot flags, no extraData. */
const plainItem = (id: string, type: StackableType): Item => ({ id, type, ...SLOT_FLAGS });

/** Current `vault.inventory.items` as an array (empty if absent). */
function inventoryItems(save: SaveData): Item[] {
  const items = save.vault?.inventory?.items;
  return Array.isArray(items) ? items : [];
}

/** Return a new save whose `vault.inventory.items` is `items`, sharing other vault keys. */
function withInventoryItems(save: SaveData, items: Item[]): SaveData {
  const vault = save.vault ?? {};
  const inventory = vault.inventory ?? {};
  return { ...save, vault: { ...vault, inventory: { ...inventory, items } } };
}

/** Number of stored items of (type, id). */
export function itemCount(save: SaveData, type: StackableType, id: string): number {
  return inventoryItems(save).filter((i) => i.type === type && i.id === id).length;
}

/** Set a grouped (type, id) count (clamped >= 0): surplus entries drop, new ones append;
 *  `count = 0` removes the group. No-op if unchanged. */
export function setItemCount(
  save: SaveData,
  type: StackableType,
  id: string,
  count: number,
): SaveData {
  const target = Math.max(0, Math.trunc(count));
  const items = inventoryItems(save);
  const current = items.filter((i) => i.type === type && i.id === id).length;
  if (current === target) return save;

  if (target < current) {
    let kept = 0;
    const next = items.filter((i) => {
      if (i.type !== type || i.id !== id) return true;
      if (kept < target) {
        kept += 1;
        return true;
      }
      return false;
    });
    return withInventoryItems(save, next);
  }

  const additions = Array.from({ length: target - current }, () => plainItem(id, type));
  return withInventoryItems(save, items.concat(additions));
}

/**
 * Add `count` plain items of (type, id) to storage (additive - the add-flow / grant
 * write path, including "grant legendary"). No-op if `count <= 0`.
 */
export function grantItems(
  save: SaveData,
  type: StackableType,
  id: string,
  count: number,
): SaveData {
  const n = Math.max(0, Math.trunc(count));
  if (n === 0) return save;
  const additions = Array.from({ length: n }, () => plainItem(id, type));
  return withInventoryItems(save, inventoryItems(save).concat(additions));
}

/**
 * Remove the stored item at `index` (used for pet instances, which are listed and
 * removed individually). No-op (returns the same save) if the index is out of range.
 */
export function removeStoredItemAt(save: SaveData, index: number): SaveData {
  const items = inventoryItems(save);
  if (index < 0 || index >= items.length) return save;
  return withInventoryItems(
    save,
    items.filter((_, i) => i !== index),
  );
}

/**
 * Remove every stored item whose array index is in `indices` (used for multi-select pet
 * removal). Filters them all out in a single pass, so unlike chaining {@link removeStoredItemAt}
 * the shifting of later indices never mis-targets a row. No-op if `indices` is empty.
 */
export function removeStoredItemsAt(save: SaveData, indices: readonly number[]): SaveData {
  if (indices.length === 0) return save;
  const drop = new Set(indices);
  return withInventoryItems(
    save,
    inventoryItems(save).filter((_, i) => !drop.has(i)),
  );
}

/**
 * Grant a newly-created pet instance directly into storage (unequipped). The locked
 * bonus + value-range clamp are applied by the UI call site, same as the
 * equip-from-create flow; storage just receives the finished instance.
 */
export function addPet(save: SaveData, pet: NewPet): SaveData {
  return withInventoryItems(save, inventoryItems(save).concat(newPetSlot(pet)));
}
