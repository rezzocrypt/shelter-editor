import { ELEVATOR_TYPE, type Layout } from './layout.ts';
import { canBuildRoom, canMoveRoom } from './validator.ts';

// Pure helpers for the Build palette: a room type's natural footprint and the set of
// grid cells where it can legally be dropped (every cell the validator approves). Kept out
// of the view so it's node-testable and the grid stays a thin renderer.

/**
 * mergeLevel a freshly-built room occupies: 1 for most rooms and elevators; inherently wider
 * rooms (Overseer = 6 cells, crafting workshops = 9) are built at `width / 3`.
 */
export function baseMergeLevel(type: string, metaWidth: number | undefined): number {
  if (type === ELEVATOR_TYPE) return 1;
  if (!metaWidth || metaWidth < 3) return 1;
  return Math.max(1, Math.round(metaWidth / 3));
}

/** Every legal build origin ("row,col") for `type` at `mergeLevel` over the given layout. */
export function validBuildOrigins(layout: Layout, type: string, mergeLevel: number): Set<string> {
  const out = new Set<string>();
  for (let row = 0; row < layout.rows; row++) {
    for (let col = 0; col < layout.cols; col++) {
      if (canBuildRoom(layout, { type, row, col, mergeLevel }).ok) out.add(`${row},${col}`);
    }
  }
  return out;
}

/**
 * Every legal move origin ("row,col") per the validator's `canMoveRoom` (move analog of
 * `validBuildOrigins`); includes the current origin, and is empty if `id` isn't in the layout.
 */
export function validMoveTargets(layout: Layout, id: number): Set<string> {
  const out = new Set<string>();
  if (!layout.byId.has(id)) return out;
  for (let row = 0; row < layout.rows; row++) {
    for (let col = 0; col < layout.cols; col++) {
      if (canMoveRoom(layout, id, row, col).ok) out.add(`${row},${col}`);
    }
  }
  return out;
}
