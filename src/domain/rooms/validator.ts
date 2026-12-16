import {
  ELEVATOR_TYPE,
  ENTRANCE_TYPE,
  FAKE_WASTELAND_TYPE,
  MAX_MERGE_LEVEL,
  allReachEntrance,
  findOverlap,
  occupancy,
  reachesEntrance,
  roomCellWidth,
  type CellBox,
  type Layout,
  type RoomNode,
} from './layout.ts';
import { translateWith, type MessageKey, type TranslationParams } from '../../i18n/index.ts';

// Vault-layout validator: invalid layouts corrupt saves irreversibly. Rules mirror decompiled
// Assembly-CSharp (ConstructionGrid, GenerateBuildZones, Room, BaseConstructionMgr.CanReachEntrance):
// in bounds, no overlap/rock/ultracite, reaches the Entrance; no global column alignment.

export type ValidationResult = { ok: true } | { ok: false; reason: string };

/** Translation function shape used by the i18n-aware layout helpers. */
export type Translator = (key: MessageKey, params?: TranslationParams) => string;

/**
 * English default: every reason keeps its original wording unless a caller (the UI) passes
 * its own translator, so tests and non-React callers see byte-identical English.
 */
const ENGLISH: Translator = (key, params) => translateWith('en', key, params);

const OK: ValidationResult = { ok: true };
const fail = (t: Translator, key: MessageKey, params?: TranslationParams): ValidationResult => ({
  ok: false,
  reason: t(key, params),
});

/** Sentinel id for a hypothetical room not yet in the save (won't collide with real ids). */
const CANDIDATE_ID = -1;

/** A proposed room placement (build or move target). */
export interface PlacementSpec {
  type: string;
  row: number;
  col: number;
  mergeLevel: number;
}

/** Reduce a placement spec to the geometry box the graph reasons about. */
function candidateBox(spec: PlacementSpec): CellBox {
  const isElevator = spec.type === ELEVATOR_TYPE;
  const width = roomCellWidth(spec.type, isElevator ? 1 : spec.mergeLevel);
  return {
    deserializeID: CANDIDATE_ID,
    type: spec.type,
    isElevator,
    row: spec.row,
    col: spec.col,
    colEnd: spec.col + width,
  };
}

/** Geometry checks shared by build + move (no connectivity). */
function checkPlacement(
  layout: Layout,
  box: CellBox,
  others: readonly CellBox[],
  t: Translator,
): ValidationResult {
  if (box.row < 0 || box.row >= layout.rows) {
    return fail(t, 'rooms.validate.floorOutside', { floor: box.row, max: layout.rows - 1 });
  }
  if (box.col < 0 || box.colEnd > layout.cols) {
    return fail(t, 'rooms.validate.pastEdge', { max: layout.cols - 1 });
  }
  if (findOverlap([...others, box])) {
    return fail(t, 'rooms.validate.occupied');
  }
  // A room cannot occupy a rock/ultracite cell (ConstructionGrid.CanGetSpace); the game lets
  // UltraciteMining cover deposits, the editor conservatively blocks all types.
  for (let c = box.col; c < box.colEnd; c++) {
    if (layout.rocks.has(`${box.row},${c}`)) {
      return fail(t, 'rooms.validate.containsRock');
    }
    if (layout.ultracite.has(`${box.row},${c}`)) {
      return fail(t, 'rooms.validate.containsUltracite');
    }
  }
  return OK;
}

/** Whether a brand-new room of `spec` can be built. */
export function canBuildRoom(
  layout: Layout,
  spec: PlacementSpec,
  t: Translator = ENGLISH,
): ValidationResult {
  const merge = spec.type === ELEVATOR_TYPE ? 1 : spec.mergeLevel;
  if (merge < 1 || merge > MAX_MERGE_LEVEL) {
    return fail(t, 'rooms.validate.mergeLevelRange', { max: MAX_MERGE_LEVEL });
  }
  const box = candidateBox(spec);
  const placement = checkPlacement(layout, box, layout.nodes, t);
  if (!placement.ok) return placement;

  // The new room must reach the Entrance through the resulting layout (no floaters).
  const all = [...layout.nodes, box];
  if (box.type !== ENTRANCE_TYPE && !reachesEntrance(all, box)) {
    return fail(t, 'rooms.validate.mustConnect');
  }
  return OK;
}

/** Whether `id` can be removed without stranding any remaining room from the entrance. */
export function canRemoveRoom(
  layout: Layout,
  id: number,
  t: Translator = ENGLISH,
): ValidationResult {
  const node = layout.byId.get(id);
  if (!node) return fail(t, 'rooms.validate.roomNotFound');
  if (node.type === ENTRANCE_TYPE) return fail(t, 'rooms.validate.entranceCannotRemove');
  if (node.type === FAKE_WASTELAND_TYPE) return fail(t, 'rooms.validate.wastelandCannotRemove');

  const remaining = layout.nodes.filter((n) => n.deserializeID !== id);
  const cells = occupancy(remaining);
  const stranded = remaining.find((n) => !reachesEntrance(remaining, n, cells));
  if (stranded) {
    return fail(t, 'rooms.validate.wouldCutOffRemove');
  }
  return OK;
}

/** Whether `id` can be moved to (`row`,`col`) keeping the whole layout valid. */
export function canMoveRoom(
  layout: Layout,
  id: number,
  row: number,
  col: number,
  t: Translator = ENGLISH,
): ValidationResult {
  const node = layout.byId.get(id);
  if (!node) return fail(t, 'rooms.validate.roomNotFound');
  if (node.type === FAKE_WASTELAND_TYPE) return fail(t, 'rooms.validate.wastelandCannotMove');

  const others = layout.nodes.filter((n) => n.deserializeID !== id);
  const box = candidateBox({ type: node.type, row, col, mergeLevel: node.mergeLevel });
  const placement = checkPlacement(layout, box, others, t);
  if (!placement.ok) return placement;

  // The moved room AND every other room must still reach the entrance afterwards. One
  // flood-fill from the Entrance (O(n)) rather than a per-room sweep (O(n²)) - this runs once
  // per candidate cell across the whole grid, so the quadratic version froze drag start.
  const all = [...others, box];
  if (!allReachEntrance(all)) {
    return fail(t, 'rooms.validate.wouldCutOffMove');
  }
  return OK;
}

/** Rooms that would lose their path to the Entrance if `id` were removed; returns their
 * deserializeIDs (empty means the block is geometric, not load-bearing). */
export function strandedIfRemoved(layout: Layout, id: number): number[] {
  const node = layout.byId.get(id);
  if (!node) return [];
  const remaining = layout.nodes.filter((n) => n.deserializeID !== id);
  const cells = occupancy(remaining);
  return remaining
    .filter(
      (n) =>
        n.type !== ENTRANCE_TYPE &&
        n.type !== FAKE_WASTELAND_TYPE &&
        !reachesEntrance(remaining, n, cells),
    )
    .map((n) => n.deserializeID);
}

/**
 * Whether `id` can merge with a same-type neighbour (BaseConstructionMgr.CanMergeRoom):
 * a left/right room of the same type + same level, total merge ≤ 3. Returns the absorbable
 * neighbour id on success.
 */
export function canMergeRoom(
  layout: Layout,
  id: number,
  t: Translator = ENGLISH,
): ValidationResult & { neighbourId?: number } {
  const node = layout.byId.get(id);
  if (!node) return fail(t, 'rooms.validate.roomNotFound');
  if (node.isElevator) return fail(t, 'rooms.validate.elevatorsCannotMerge');
  if (node.mergeLevel >= MAX_MERGE_LEVEL) return fail(t, 'rooms.validate.alreadyMaxWidth');

  const cells = occupancy(layout.nodes);
  const left = cells.get(`${node.row},${node.col - 1}`);
  const right = cells.get(`${node.row},${node.colEnd}`);
  for (const nb of [left, right]) {
    if (
      nb &&
      nb.deserializeID !== node.deserializeID &&
      nb.type === node.type &&
      nb.level === node.level &&
      node.mergeLevel + nb.mergeLevel <= MAX_MERGE_LEVEL
    ) {
      return { ok: true, neighbourId: nb.deserializeID };
    }
  }
  return fail(t, 'rooms.validate.noMergeNeighbour');
}

/** Whether a room level is within the type's legal range (1..maxLevel from room metadata). */
export function canSetRoomLevel(
  maxLevel: number,
  level: number,
  t: Translator = ENGLISH,
): ValidationResult {
  if (level < 1 || level > maxLevel) {
    return fail(t, 'rooms.validate.levelRange', { max: maxLevel });
  }
  return OK;
}

/**
 * Full-layout integrity check: no overlaps, every room reaches the entrance, all in bounds.
 * Used as a safety net (and to assert real saves are self-consistent in tests).
 */
export function validateLayout(layout: Layout, t: Translator = ENGLISH): ValidationResult {
  const overlap = findOverlap(layout.nodes);
  if (overlap) {
    return fail(t, 'rooms.validate.overlap', {
      floor: overlap.a.row,
      a: overlap.a.deserializeID,
      b: overlap.b.deserializeID,
    });
  }
  const cells = occupancy(layout.nodes);
  for (const n of layout.nodes) {
    if (n.row < 0 || n.row >= layout.rows || n.col < 0 || n.colEnd > layout.cols) {
      return fail(t, 'rooms.validate.outOfBounds', { id: n.deserializeID });
    }
    if (n.type !== ENTRANCE_TYPE && !reachesEntrance(layout.nodes, n, cells)) {
      return fail(t, 'rooms.validate.cannotReachEntrance', { id: n.deserializeID, type: n.type });
    }
  }
  return OK;
}

export type { RoomNode };
