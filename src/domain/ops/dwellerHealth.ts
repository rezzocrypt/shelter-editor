// Dweller max HP is fixed at each level-up: 105 + (level - 1) * (2.5 + 0.5 * totalEndurance),
// where totalEndurance is base Endurance + outfit bonus (644 is the in-game max).
// Game-data-free: callers resolve the outfit bonus and pass it in.

/** Max HP of a brand-new level-1 dweller (Endurance is irrelevant at level 1). */
export const BASE_HP = 105;

/** The highest max HP obtainable in-game: level 50 leveled the whole way at END 17. */
export const MAX_DWELLER_HP = 644;

/** HP gained per level for a given (total) Endurance: `2.5 + 0.5 * endurance`. */
const hpPerLevel = (endurance: number): number => 2.5 + 0.5 * endurance;

/** Max HP at `level` for a constant total `endurance` (the save can't reconstruct level-up
 *  history). Levels below 1 use the base; NOT capped at 644 here - callers apply the cap. */
export function maxHpForLevel(level: number, endurance: number): number {
  const levels = Math.max(0, Math.trunc(level) - 1);
  return BASE_HP + levels * hpPerLevel(endurance);
}
