import type { Room, SaveData } from '../model/saveSchema.ts';

// Vault-layout model mirroring decompiled Assembly-CSharp (Vault, ConstructionGrid, Room,
// BaseConstructionMgr), validated against tests/fixtures/vault1-layout.json. Connectivity is
// horizontal any-type plus elevator-only vertical; the 26 × 25 grid is fixed.

/** Cells per un-merged room (`GridCellCountInSmallRoom`). */
export const CELLS_PER_ROOM = 3;
/** Maximum vault depth in floors (`Vault.m_MaxRooms` / VaultLogic.prefab m_NumberOfRows). */
const MAX_FLOORS = 25;
/** Fixed grid width in cells (VaultLogic.prefab m_CellsPerRow). */
const GRID_COLS = 26;
/** Maximum horizontal merge (a room spans at most 3 small rooms). */
export const MAX_MERGE_LEVEL = 3;

export const ELEVATOR_TYPE = 'Elevator';
export const ENTRANCE_TYPE = 'Entrance';
/** Non-buildable scenery tile auto-placed at vault top-left, left of the Entrance (real Vault1.sav:
 *  row 0, col 0). Not a real room: the editor must treat it as fully locked. */
export const FAKE_WASTELAND_TYPE = 'FakeWasteland';

/**
 * Human floor number for a 0-based grid row. Every user-facing floor reference (labels,
 * aria text, toasts) shows floors starting at 1 - the top/surface row is "floor 1" - so
 * non-programmers aren't confronted with a "floor 0". Save data stays 0-based.
 */
export function displayFloor(row: number): number {
  return row + 1;
}

/** Footprint width in cells: an Elevator is 1 cell; any other room is `3 × mergeLevel`. */
export function roomCellWidth(type: string, mergeLevel: number): number {
  if (type === ELEVATOR_TYPE) return 1;
  return CELLS_PER_ROOM * Math.max(1, mergeLevel);
}

/**
 * The minimal geometry the connectivity/overlap graph reasons about. A real placed room
 * (`RoomNode`) and a hypothetical candidate placement both satisfy this, so the validator
 * can test proposed edits without constructing a full save room object.
 */
export interface CellBox {
  deserializeID: number;
  type: string;
  isElevator: boolean;
  row: number;
  /** Leftmost cell column. */
  col: number;
  /** Exclusive right cell column (`col + width`). */
  colEnd: number;
}

/** A placed room reduced to the geometry the layout reasons about. */
export interface RoomNode extends CellBox {
  /** The live save room object (so ops can mutate by reference identity). */
  room: Room;
  /** Footprint width in cells. */
  width: number;
  mergeLevel: number;
  level: number;
}

export interface Layout {
  nodes: RoomNode[];
  byId: Map<number, RoomNode>;
  /** "row,col" of every unexcavated rock cell. */
  rocks: ReadonlySet<string>;
  /** "row,col" of every ultracite-deposit cell (season vaults; blocks builds like rock). */
  ultracite: ReadonlySet<string>;
  /** Grid width (exclusive col bound), always GRID_COLS. */
  cols: number;
  /** Grid depth (exclusive row bound), always MAX_FLOORS. */
  rows: number;
}

const cellKey = (row: number, col: number): string => `${row},${col}`;

/** True when a room object carries the numeric geometry the layout needs. */
function hasGeometry(room: Room): room is Room & { row: number; col: number } {
  return typeof room.row === 'number' && typeof room.col === 'number';
}

/** Project one save room into a geometry node (callers guarantee it has row/col). */
export function toNode(room: Room & { row: number; col: number }): RoomNode {
  const mergeLevel = typeof room.mergeLevel === 'number' ? room.mergeLevel : 1;
  const level = typeof room.level === 'number' ? room.level : 1;
  const width = roomCellWidth(room.type, mergeLevel);
  return {
    room,
    deserializeID: room.deserializeID,
    type: room.type,
    isElevator: room.type === ELEVATOR_TYPE,
    row: room.row,
    col: room.col,
    width,
    colEnd: room.col + width,
    mergeLevel,
    level,
  };
}

/** Build the layout model from the working save's vault. Pure - no mutation. */
export function buildLayout(save: SaveData): Layout {
  const rooms = save.vault?.rooms ?? [];
  const nodes: RoomNode[] = [];
  for (const room of rooms) {
    if (hasGeometry(room)) nodes.push(toNode(room));
  }

  const cellSetOf = (list: readonly unknown[] | undefined): Set<string> => {
    const out = new Set<string>();
    for (const cell of list ?? []) {
      const r = (cell as { r?: number }).r;
      const c = (cell as { c?: number }).c;
      if (typeof r === 'number' && typeof c === 'number') out.add(cellKey(r, c));
    }
    return out;
  };

  return {
    nodes,
    byId: new Map(nodes.map((n) => [n.deserializeID, n])),
    rocks: cellSetOf(save.vault?.rocks),
    ultracite: cellSetOf(save.vault?.ultracite),
    // Fixed grid (VaultLogic.prefab: 26 × 25). Do not derive dimensions from vault contents:
    // excavation or a young vault would collapse the bounds and block edge builds. The validator
    // still gates buildability, so unreachable cells simply yield no targets.
    cols: GRID_COLS,
    rows: MAX_FLOORS,
  };
}

/** Map every occupied cell → the node occupying it (last write wins on overlap). */
export function occupancy<T extends CellBox>(nodes: readonly T[]): Map<string, T> {
  const cells = new Map<string, T>();
  for (const n of nodes) {
    for (let c = n.col; c < n.colEnd; c++) cells.set(cellKey(n.row, c), n);
  }
  return cells;
}

/** The neighbours of `node` per the game's rules (horizontal any-type; vertical elevator-only). */
function neighbours<T extends CellBox>(node: T, cells: Map<string, T>): T[] {
  const out: T[] = [];
  const left = cells.get(cellKey(node.row, node.col - 1));
  if (left && left !== node) out.push(left);
  const right = cells.get(cellKey(node.row, node.colEnd));
  if (right && right !== node) out.push(right);
  if (node.isElevator) {
    for (let c = node.col; c < node.colEnd; c++) {
      const up = cells.get(cellKey(node.row - 1, c));
      if (up?.isElevator) out.push(up);
      const down = cells.get(cellKey(node.row + 1, c));
      if (down?.isElevator) out.push(down);
    }
  }
  return out;
}

/**
 * Whether `start` can reach an Entrance room through the neighbour graph
 * (BaseConstructionMgr.CanReachEntrance). `cells` may be prebuilt to amortise repeated calls.
 */
export function reachesEntrance<T extends CellBox>(
  nodes: readonly T[],
  start: T,
  cells: Map<string, T> = occupancy(nodes),
): boolean {
  const seen = new Set<number>();
  const stack = [start];
  while (stack.length) {
    const node = stack.pop()!;
    if (seen.has(node.deserializeID)) continue;
    seen.add(node.deserializeID);
    if (node.type === ENTRANCE_TYPE) return true;
    for (const nb of neighbours(node, cells)) stack.push(nb);
  }
  return false;
}

/** Every non-Entrance node connects to an Entrance, computed by one flood-fill from the
 *  Entrance(s) (links are symmetric, so O(n)); hot path for `validMoveTargets` grid sweeps. */
export function allReachEntrance<T extends CellBox>(
  nodes: readonly T[],
  cells: Map<string, T> = occupancy(nodes),
): boolean {
  const seen = new Set<number>();
  const stack = nodes.filter((n) => n.type === ENTRANCE_TYPE);
  while (stack.length) {
    const node = stack.pop()!;
    if (seen.has(node.deserializeID)) continue;
    seen.add(node.deserializeID);
    for (const nb of neighbours(node, cells)) stack.push(nb);
  }
  return nodes.every((n) => n.type === ENTRANCE_TYPE || seen.has(n.deserializeID));
}

/** A pair of overlapping nodes, if any two share a cell. */
export function findOverlap<T extends CellBox>(nodes: readonly T[]): { a: T; b: T } | null {
  const cells = new Map<string, T>();
  for (const n of nodes) {
    for (let c = n.col; c < n.colEnd; c++) {
      const key = cellKey(n.row, c);
      const prev = cells.get(key);
      if (prev) return { a: prev, b: n };
      cells.set(key, n);
    }
  }
  return null;
}
