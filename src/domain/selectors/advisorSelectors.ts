import type { GameData } from '../gamedata/gameData.ts';
import type { RoomProduction } from '../gamedata/schemas.ts';
import type { Dweller, Room, SaveData } from '../model/saveSchema.ts';
import { readSpecial, type SpecialValues } from './dwellerSelectors.ts';
import { translateWith, type MessageKey, type TranslationParams } from '../../i18n/index.ts';

/** Translation function shape used by the i18n-aware selectors. */
export type Translator = (key: MessageKey, params?: TranslationParams) => string;

/**
 * English default: recommendations keep their original wording unless a caller (the UI)
 * passes its own translator, so tests and non-React callers see byte-identical English.
 */
const ENGLISH: Translator = (key, params) => translateWith('en', key, params);

// Advisor analytics (pure): per-resource economy, room staffing and advisory recommendations
// with UI deep links, never auto-fix. Production/consumption formulas are reverse-engineered
// from the decompiled game (see computeProduction/computeConsumption).

/** ESpecialStat name (room primaryStat) → SPECIAL key. "None" rooms have no stat. */
const STAT_KEY: Record<string, keyof SpecialValues> = {
  Strength: 'S',
  Perception: 'P',
  Endurance: 'E',
  Charisma: 'C',
  Intelligence: 'I',
  Agility: 'A',
  Luck: 'L',
};

/** Resources whose production drives sustainability (Nuka is a universal byproduct). */
const PRIMARY_PRODUCED = ['Food', 'Water', 'Energy', 'StimPack', 'RadAway'] as const;

/** Status of one resource's economy: 🟢 surplus · 🟡 thin · 🔴 deficit. */
export type EconomyStatus = 'ok' | 'warn' | 'deficit';

export interface ResourceLine {
  /** Save resource key (Food/Water/Energy/…). */
  resource: string;
  /** Current stored amount. */
  stock: number;
  /** Production per minute at current staffing (only working, powered rooms). */
  production: number;
  /** Consumption per minute (dwellers for food/water, powered rooms for energy). */
  consumption: number;
  /** production − consumption. */
  net: number;
  status: EconomyStatus;
}

export interface RoomAnalysis {
  deserializeID: number;
  type: string;
  /** Localized room name. */
  name: string;
  row: number | null;
  col: number | null;
  level: number | null;
  mergeLevel: number | null;
  /** SPECIAL key the room runs on, or null for non-stat rooms. */
  statKey: keyof SpecialValues | null;
  /** Alive dwellers assigned (by savedRoom). */
  assigned: number;
  /** Max dweller slots at the room's (mergeLevel, level). */
  maxDwellers: number;
  /** Working efficiency [0..>1]; 1.0 = fully staffed with stat-maxed dwellers. */
  efficiency: number;
  /** Does the room produce a primary resource? */
  isProducer: boolean;
  powered: boolean;
  broken: boolean;
}

export type RecommendationSeverity = 'high' | 'medium' | 'low';

/** Where a recommendation deep-links. Section is a string the UI maps to its nav. */
export interface DeepLink {
  section: 'rooms' | 'dwellers' | 'vault';
  roomId?: number;
  dwellerId?: number;
}

export interface Recommendation {
  id: string;
  severity: RecommendationSeverity;
  title: string;
  detail: string;
  link: DeepLink;
}

export interface AdvisorReport {
  resources: ResourceLine[];
  rooms: RoomAnalysis[];
  recommendations: Recommendation[];
  /** Average happiness of alive, non-child dwellers (VaultStats.UpdateHappiness). */
  averageHappiness: number;
  /** Production bonus from happiness, e.g. 0.1 = +10%. */
  happinessBonus: number;
  aliveDwellers: number;
  /** Count surfaced on the top-bar alert badge (= recommendations.length). */
  issueCount: number;
}

const roomsOf = (save: SaveData): Room[] => save.vault?.rooms ?? [];
const dwellersOf = (save: SaveData): Dweller[] => save.dwellers?.dwellers ?? [];

const isAlive = (d: Dweller): boolean => (d.health?.healthValue ?? 1) > 0;

/** Effective SPECIAL for a stat = base value + the dweller's outfit SPECIAL bonus. */
function effectiveStat(dweller: Dweller, key: keyof SpecialValues, gameData: GameData): number {
  const base = readSpecial(dweller)[key];
  const outfitId = dweller.equipedOutfit?.id;
  const bonus = outfitId ? (gameData.outfitById.get(outfitId)?.special[key] ?? 0) : 0;
  return base + bonus;
}

/**
 * Happiness → production bonus factor, replicating HappinessProductionParameters.GetIndex
 * (C# integer division, so `Math.trunc`). `list` is the extracted m_factorList.
 */
export function happinessFactor(avgHappiness: number, list: number[]): number {
  if (list.length === 0) return 0;
  const num = Math.floor(avgHappiness) - 1;
  const idx = num === 0 ? 0 : Math.min(list.length - 1, Math.trunc(num / (list.length - 1)) + 1);
  return list[Math.max(0, idx)] ?? 0;
}

/** Average happiness of alive, non-child dwellers (children excluded as in VaultStats). */
export function averageHappiness(save: SaveData): number {
  const values: number[] = [];
  for (const d of dwellersOf(save)) {
    if (!isAlive(d)) continue;
    const h = d.happiness?.happinessValue;
    if (typeof h === 'number') values.push(h);
  }
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Per-(mergeLevel, level) production entry for a room, or null if unknown. */
function levelProduction(catalog: RoomProduction, room: Room) {
  if (room.mergeLevel === undefined || room.level === undefined) return null;
  return catalog.rooms[room.type]?.[String(room.mergeLevel)]?.[String(room.level)] ?? null;
}

/** Alive dwellers assigned via the room's `dwellers` roster (the true assignment); `savedRoom` is
 * only physical position and diverges for exploring/idle dwellers (savedRoom -1). */
function assignedAlive(save: SaveData, room: Room): Dweller[] {
  const roster = new Set(room.dwellers ?? []);
  return dwellersOf(save).filter(
    (d) => typeof d.serializeId === 'number' && roster.has(d.serializeId) && isAlive(d),
  );
}

/**
 * Working efficiency for a room (Room.GetWorkingEfficiency): summed effective stat of
 * assigned dwellers over the room's capacity, scaled by the happiness production bonus.
 */
function roomEfficiency(
  assigned: Dweller[],
  statKey: keyof SpecialValues | null,
  maxDwellers: number,
  gameData: GameData,
  happyBonus: number,
): number {
  if (statKey === null || maxDwellers <= 0) return 0;
  let statSum = 0;
  for (const d of assigned) statSum += effectiveStat(d, statKey, gameData);
  return (statSum / (maxDwellers * 10)) * (1 + happyBonus);
}

/** Analyze every room: staffing, efficiency, producer/powered/broken flags. */
function analyzeRooms(save: SaveData, gameData: GameData, happyBonus: number): RoomAnalysis[] {
  const { roomProduction, roomCapacity, roomMetadataByType } = gameData;
  return roomsOf(save).map((room) => {
    const meta = roomMetadataByType.get(room.type);
    const statKey = meta ? (STAT_KEY[meta.primaryStat] ?? null) : null;
    const cap =
      room.mergeLevel !== undefined && room.level !== undefined
        ? (roomCapacity.rooms[room.type]?.[String(room.mergeLevel)]?.[String(room.level)] ?? null)
        : null;
    const maxDwellers = cap?.maxDwellers ?? 0;
    const alive = assignedAlive(save, room);
    // Slot occupancy counts every roster entry that matches a REAL dweller - a dead dweller
    // still holds its slot in-game (it can be revived in place), it just produces nothing.
    const existingIds = new Set(dwellersOf(save).map((d) => d.serializeId));
    const occupied = (room.dwellers ?? []).filter((id) => existingIds.has(id)).length;
    const prod = levelProduction(roomProduction, room);
    const isProducer = prod ? PRIMARY_PRODUCED.some((r) => (prod.produced[r] ?? 0) > 0) : false;
    return {
      deserializeID: room.deserializeID,
      type: room.type,
      name: meta?.name ?? room.type,
      row: room.row ?? null,
      col: room.col ?? null,
      level: room.level ?? null,
      mergeLevel: room.mergeLevel ?? null,
      statKey,
      assigned: occupied,
      maxDwellers,
      efficiency: roomEfficiency(alive, statKey, maxDwellers, gameData, happyBonus),
      isProducer,
      powered: room.power !== false,
      broken: room.broken === true,
    };
  });
}

/** Per-minute production of each resource across all working, powered rooms. */
function computeProduction(save: SaveData, gameData: GameData, happyBonus: number) {
  const { roomProduction } = gameData;
  const { taskCycle } = roomProduction.globals;
  const totals: Record<string, number> = {};
  for (const room of roomsOf(save)) {
    if (room.power === false || room.broken === true) continue;
    const prod = levelProduction(roomProduction, room);
    if (!prod) continue;
    const meta = gameData.roomMetadataByType.get(room.type);
    const statKey = meta ? (STAT_KEY[meta.primaryStat] ?? null) : null;
    const cap =
      room.mergeLevel !== undefined && room.level !== undefined
        ? (gameData.roomCapacity.rooms[room.type]?.[String(room.mergeLevel)]?.[
            String(room.level)
          ] ?? null)
        : null;
    const maxDwellers = cap?.maxDwellers ?? 0;
    const eff = roomEfficiency(
      assignedAlive(save, room),
      statKey,
      maxDwellers,
      gameData,
      happyBonus,
    );
    if (eff <= 0) continue;
    for (const [resource, amount] of Object.entries(prod.produced)) {
      // perMin = produced × eff / taskCycle (the ÷60 ×60 cancel - see source notes).
      totals[resource] = (totals[resource] ?? 0) + (amount * eff) / taskCycle;
    }
  }
  return totals;
}

/** Per-minute consumption: food/water from alive dwellers, energy from powered rooms. */
function computeConsumption(save: SaveData, gameData: GameData) {
  const g = gameData.roomProduction.globals;
  const alive = dwellersOf(save).filter(isAlive).length;
  const totals: Record<string, number> = {
    Food: (alive * g.foodConsumptionPerDweller * 60) / g.dwellerConsumptionPeriod,
    Water: (alive * g.waterConsumptionPerDweller * 60) / g.dwellerConsumptionPeriod,
    Energy: 0,
  };
  for (const room of roomsOf(save)) {
    if (room.power === false) continue;
    const prod = levelProduction(gameData.roomProduction, room);
    const energy = prod?.consumption.Energy ?? 0;
    if (energy) totals.Energy += (energy * 60) / g.energyConsumptionPeriod;
  }
  return totals;
}

function statusFor(production: number, consumption: number): EconomyStatus {
  if (consumption <= 0) return 'ok';
  const net = production - consumption;
  if (net < 0) return 'deficit';
  if (net < consumption * 0.2) return 'warn';
  return 'ok';
}

/** Tracked resources, in display order. */
const TRACKED = ['Food', 'Water', 'Energy', 'StimPack', 'RadAway', 'Nuka'] as const;

function computeResourceLines(
  save: SaveData,
  gameData: GameData,
  happyBonus: number,
): ResourceLine[] {
  const production = computeProduction(save, gameData, happyBonus);
  const consumption = computeConsumption(save, gameData);
  const stock = save.vault?.storage?.resources ?? {};
  return TRACKED.map((resource) => {
    const prod = production[resource] ?? 0;
    const use = consumption[resource] ?? 0;
    return {
      resource,
      stock: stock[resource] ?? 0,
      production: prod,
      consumption: use,
      net: prod - use,
      status: statusFor(prod, use),
    };
  });
}

const RESOURCE_ROOM_HINT_KEY: Record<string, MessageKey> = {
  Food: 'rooms.advisor.hintFood',
  Water: 'rooms.advisor.hintWater',
  Energy: 'rooms.advisor.hintEnergy',
};

/** Counted copy: the dictionary carries one plural form per English inflection. */
type CountForm = 'one' | 'many';
const countForm = (count: number): CountForm => (count === 1 ? 'one' : 'many');

const UNDERSTAFFED_DETAIL: Record<CountForm, MessageKey> = {
  one: 'rooms.advisor.understaffedDetailOne',
  many: 'rooms.advisor.understaffedDetailMany',
};
const UNDERSTAFFED_DETAIL_STAT: Record<CountForm, MessageKey> = {
  one: 'rooms.advisor.understaffedDetailStatOne',
  many: 'rooms.advisor.understaffedDetailStatMany',
};
const IDLE_TITLE: Record<CountForm, MessageKey> = {
  one: 'rooms.advisor.idleTitleOne',
  many: 'rooms.advisor.idleTitleMany',
};
const IDLE_DETAIL: Record<CountForm, MessageKey> = {
  one: 'rooms.advisor.idleDetailOne',
  many: 'rooms.advisor.idleDetailMany',
};

/** Build the advisory recommendation list (advisory + deep-link, never auto-fix). */
function buildRecommendations(
  save: SaveData,
  resources: ResourceLine[],
  rooms: RoomAnalysis[],
  avgHappiness: number,
  happyBonus: number,
  t: Translator,
): Recommendation[] {
  const recs: Recommendation[] = [];

  // 1. Resources running a deficit (highest priority).
  for (const line of resources) {
    const hintKey = RESOURCE_ROOM_HINT_KEY[line.resource];
    const hint =
      hintKey === undefined
        ? t('rooms.advisor.hintGeneric', { resource: line.resource })
        : t(hintKey);
    if (line.status === 'deficit') {
      recs.push({
        id: `deficit-${line.resource}`,
        severity: 'high',
        title: t('rooms.advisor.deficitTitle', {
          resource: line.resource,
          net: line.net.toFixed(1),
        }),
        detail: t('rooms.advisor.deficitDetail', {
          consumption: line.consumption.toFixed(1),
          production: line.production.toFixed(1),
          hint,
        }),
        link: { section: 'rooms' },
      });
    } else if (line.status === 'warn') {
      recs.push({
        id: `thin-${line.resource}`,
        severity: 'low',
        title: t('rooms.advisor.thinTitle', { resource: line.resource }),
        detail: t('rooms.advisor.thinDetail', { net: line.net.toFixed(1) }),
        link: { section: 'rooms' },
      });
    }
  }

  // 2. Broken producer rooms (produce nothing until repaired).
  for (const r of rooms) {
    if (r.broken && r.isProducer) {
      recs.push({
        id: `broken-${r.deserializeID}`,
        severity: 'medium',
        title: t('rooms.advisor.brokenTitle', { room: r.name }),
        detail: t('rooms.advisor.brokenDetail', {
          room: r.name,
          location: r.row !== null ? t('rooms.advisor.atFloor', { floor: r.row }) : '',
        }),
        link: { section: 'rooms', roomId: r.deserializeID },
      });
    }
  }

  // 3. Understaffed producer rooms (empty slots).
  for (const r of rooms) {
    if (!r.broken && r.isProducer && r.maxDwellers > 0 && r.assigned < r.maxDwellers) {
      const short = r.maxDwellers - r.assigned;
      const form = countForm(short);
      recs.push({
        id: `understaffed-${r.deserializeID}`,
        severity: 'medium',
        title: t('rooms.advisor.understaffedTitle', {
          room: r.name,
          assigned: r.assigned,
          max: r.maxDwellers,
        }),
        detail: t(r.statKey ? UNDERSTAFFED_DETAIL_STAT[form] : UNDERSTAFFED_DETAIL[form], {
          count: short,
          stat: r.statKey ?? '',
        }),
        link: { section: 'rooms', roomId: r.deserializeID },
      });
    }
  }

  // 4. Idle dwellers: alive and on NO room's roster (savedRoom alone is unreliable -
  // explorers and rostered-but-wandering dwellers also carry savedRoom -1).
  const rosteredIds = new Set<number>();
  for (const room of roomsOf(save)) for (const id of room.dwellers ?? []) rosteredIds.add(id);
  const idle = dwellersOf(save).filter(
    (d) => isAlive(d) && typeof d.serializeId === 'number' && !rosteredIds.has(d.serializeId),
  ).length;
  if (idle > 0) {
    const form = countForm(idle);
    recs.push({
      id: 'idle-dwellers',
      severity: 'medium',
      title: t(IDLE_TITLE[form], { count: idle }),
      detail: t(IDLE_DETAIL[form], { count: idle }),
      link: { section: 'dwellers' },
    });
  }

  // 5. Low average happiness (production-bonus driver).
  if (avgHappiness > 0 && avgHappiness < 80) {
    recs.push({
      id: 'low-happiness',
      severity: 'low',
      title: t('rooms.advisor.happyTitle', { percent: avgHappiness.toFixed(0) }),
      detail: t('rooms.advisor.happyDetail', { bonus: (happyBonus * 100).toFixed(0) }),
      link: { section: 'dwellers' },
    });
  }

  return recs;
}

/** Top-level Advisor report: resource economy + room staffing + recommendations. */
export function computeAdvisor(
  save: SaveData,
  gameData: GameData,
  t: Translator = ENGLISH,
): AdvisorReport {
  const avgHappiness = averageHappiness(save);
  const happyBonus = happinessFactor(
    avgHappiness,
    gameData.roomProduction.globals.happinessFactorList,
  );
  const rooms = analyzeRooms(save, gameData, happyBonus);
  const resources = computeResourceLines(save, gameData, happyBonus);
  const recommendations = buildRecommendations(save, resources, rooms, avgHappiness, happyBonus, t);
  return {
    resources,
    rooms,
    recommendations,
    averageHappiness: avgHappiness,
    happinessBonus: happyBonus,
    aliveDwellers: dwellersOf(save).filter(isAlive).length,
    issueCount: recommendations.length,
  };
}
