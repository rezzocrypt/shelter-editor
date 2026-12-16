import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { SectionToggle } from './SectionToggle.tsx';
import { formatInt } from '../../lib/formatInt.ts';
import { useT, type MessageKey } from '../../../i18n/index.ts';
import { statLabel } from '../../lib/enumLabels.ts';

// Buildable room palette; picking a room (or dragging past DRAG_THRESHOLD) enters build mode
// and hands placement to the grid's snap-ghost. Facts come from room metadata + catalogs.

/** Below this pointer travel (px) a press is a click-select, not a drag. */
const DRAG_THRESHOLD = 5;

export interface BuildableRoom {
  type: string;
  name: string;
  /** Nuka (caps) build cost; 0 when free/unknown. */
  cost: number;
  /** Max dwellers at the base (un-merged, level 1) size; 0 when the room takes no staff. */
  capacity: number;
  /** ESpecialStat name the room trains/uses, or "None" for facilities. */
  primaryStat: string;
  /** Base footprint in room-tiles (1 = a standard room; 2/3 = inherently-wide rooms). */
  size: number;
  /** Core resources produced at the base size (Food/Water/Energy), in display order. */
  produces: string[];
  /** Not yet unlocked in this save - still buildable; building it claims the unlock. */
  locked: boolean;
  /** Room category from metadata ("Production", "Training", "Utility", …) - the Filter/
   *  Sort "type". */
  roomClass: string;
  /** Advisory note (e.g. a season-only room that won't function in this vault). Surfaces as
   *  a ⚠ marker on the tile and the tail of the hover tooltip. Absent = no note. */
  note?: string;
}

type SortKey = 'name' | 'special' | 'price' | 'type' | 'size';

const SORT_OPTIONS: ReadonlyArray<{ value: SortKey; labelKey: MessageKey }> = [
  { value: 'name', labelKey: 'rooms.palette.sortName' },
  { value: 'special', labelKey: 'rooms.palette.sortSpecial' },
  { value: 'price', labelKey: 'rooms.palette.sortPrice' },
  { value: 'type', labelKey: 'rooms.palette.sortType' },
  { value: 'size', labelKey: 'rooms.palette.sortSize' },
];

/** ESpecialStat names exactly as the game data spells them (filter values must match), plus
 *  the message key for the human-readable label shown in the Filter dropdown. */
const SPECIAL_STATS: ReadonlyArray<{ value: string; labelKey: MessageKey }> = [
  { value: 'Strength', labelKey: 'rooms.palette.statStrength' },
  { value: 'Perception', labelKey: 'rooms.palette.statPerception' },
  { value: 'Endurance', labelKey: 'rooms.palette.statEndurance' },
  { value: 'Charisma', labelKey: 'rooms.palette.statCharisma' },
  { value: 'Intelligence', labelKey: 'rooms.palette.statIntelligence' },
  { value: 'Agility', labelKey: 'rooms.palette.statAgility' },
  { value: 'Luck', labelKey: 'rooms.palette.statLuck' },
];

/** Filter select entries: state flags, production, and per-SPECIAL groups. */
function filterOptions(
  t: (key: MessageKey, params?: Record<string, string | number>) => string,
): ReadonlyArray<{ value: string; label: string }> {
  return [
    { value: 'all', label: t('rooms.palette.filterAll') },
    { value: 'unlocked', label: t('rooms.palette.filterUnlocked') },
    { value: 'locked', label: t('rooms.palette.filterLocked') },
    { value: 'produces:Food', label: t('rooms.palette.filterFood') },
    { value: 'produces:Water', label: t('rooms.palette.filterWater') },
    { value: 'produces:Energy', label: t('rooms.palette.filterPower') },
    ...SPECIAL_STATS.map((s) => ({
      value: `stat:${s.value}`,
      label: t('rooms.palette.statOption', {
        stat: t(s.labelKey),
        letter: s.value.charAt(0),
      }),
    })),
  ];
}

const byName = (a: BuildableRoom, b: BuildableRoom): number => a.name.localeCompare(b.name);

function applySortFilter(rooms: BuildableRoom[], sortBy: SortKey, filter: string): BuildableRoom[] {
  let list = rooms;
  if (filter === 'unlocked') list = list.filter((r) => !r.locked);
  else if (filter === 'locked') list = list.filter((r) => r.locked);
  else if (filter.startsWith('produces:')) {
    const res = filter.slice('produces:'.length);
    list = list.filter((r) => r.produces.includes(res));
  } else if (filter.startsWith('stat:')) {
    const stat = filter.slice('stat:'.length);
    list = list.filter((r) => r.primaryStat === stat);
  }
  const sorted = [...list];
  switch (sortBy) {
    case 'price':
      sorted.sort((a, b) => a.cost - b.cost || byName(a, b));
      break;
    case 'special':
      sorted.sort((a, b) => a.primaryStat.localeCompare(b.primaryStat) || byName(a, b));
      break;
    case 'type':
      sorted.sort((a, b) => a.roomClass.localeCompare(b.roomClass) || byName(a, b));
      break;
    case 'size':
      sorted.sort((a, b) => a.size - b.size || byName(a, b));
      break;
    default:
      sorted.sort(byName);
  }
  return sorted;
}

interface BuildPaletteProps {
  rooms: BuildableRoom[];
  activeType: string | null;
  onPick: (type: string | null) => void;
  /** Drag-to-build: a box was dragged past the threshold (build mode begins). */
  onBuildDragStart?: (type: string) => void;
  /** Live cursor position during a build drag (for the grid's snap-ghost). */
  onBuildDragMove?: (clientX: number, clientY: number) => void;
  /** Build drag released - place at this point if it lands on a legal cell. */
  onBuildDragEnd?: (clientX: number, clientY: number) => void;
  /** Collapse the palette to its header line (more vertical room for the grid). */
  collapsed?: boolean;
  /** Wire the header's collapse toggle; omitted = plain static header (tests). */
  onToggleCollapsed?: () => void;
}

interface PendingPress {
  type: string;
  startX: number;
  startY: number;
}

export function BuildPalette({
  rooms,
  activeType,
  onPick,
  onBuildDragStart,
  onBuildDragMove,
  onBuildDragEnd,
  collapsed = false,
  onToggleCollapsed,
}: BuildPaletteProps) {
  const t = useT();
  const pressRef = useRef<PendingPress | null>(null);
  // True for the click that immediately follows a drag, so it doesn't also toggle build mode.
  const draggedRef = useRef(false);
  // Whether the current press has crossed the threshold into an active drag.
  const draggingRef = useRef(false);
  const dragEnabled = onBuildDragStart !== undefined;

  // Sort by / Filter (title line) - session-only view state over the room facts.
  const [sortBy, setSortBy] = useState<SortKey>('name');
  const [filter, setFilter] = useState('all');
  const visibleRooms = useMemo(
    () => applySortFilter(rooms, sortBy, filter),
    [rooms, sortBy, filter],
  );
  const filterEntries = useMemo(() => filterOptions(t), [t]);

  const onBoxPointerDown = (e: ReactPointerEvent, type: string): void => {
    if (!dragEnabled || e.button !== 0) return;
    pressRef.current = { type, startX: e.clientX, startY: e.clientY };
    draggedRef.current = false;
    draggingRef.current = false;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* environments without pointer capture (e.g. jsdom) - drag still tracks via events */
    }
  };

  const onBoxPointerMove = (e: ReactPointerEvent): void => {
    const press = pressRef.current;
    if (!press) return;
    if (!draggingRef.current) {
      if (Math.hypot(e.clientX - press.startX, e.clientY - press.startY) < DRAG_THRESHOLD) return;
      draggingRef.current = true;
      draggedRef.current = true;
      onBuildDragStart?.(press.type);
    }
    onBuildDragMove?.(e.clientX, e.clientY);
  };

  const onBoxPointerUp = (e: ReactPointerEvent): void => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (pressRef.current && draggingRef.current) onBuildDragEnd?.(e.clientX, e.clientY);
    pressRef.current = null;
    draggingRef.current = false;
  };

  const onBoxClick = (type: string): void => {
    if (draggedRef.current) {
      draggedRef.current = false; // swallow the post-drag click
      return;
    }
    onPick(type === activeType ? null : type);
  };

  return (
    <div className="rounded border border-neutral-800 bg-neutral-900/50 p-2">
      {/* Sort by / Filter sit on the LEFT, right after the Build label (user preference).
          Collapsed, the box shrinks to just this header line (+ Cancel if mid-build). */}
      <div className={`flex flex-wrap items-center gap-2 ${collapsed ? '' : 'mb-2'}`}>
        {onToggleCollapsed ? (
          <SectionToggle
            label={t('rooms.palette.build')}
            collapsed={collapsed}
            onToggle={onToggleCollapsed}
          />
        ) : (
          <span className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
            {t('rooms.palette.build')}
          </span>
        )}
        {!collapsed && (
          <>
            <label className="flex items-center gap-1 text-xs text-neutral-400">
              {t('rooms.palette.sortBy')}
              <select
                aria-label={t('rooms.palette.sortByAria')}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="rounded border border-neutral-700 bg-neutral-950 px-1.5 py-0.5 text-xs text-neutral-100"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {t(o.labelKey)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1 text-xs text-neutral-400">
              {t('rooms.palette.filter')}
              <select
                aria-label={t('rooms.palette.filterAria')}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="rounded border border-neutral-700 bg-neutral-950 px-1.5 py-0.5 text-xs text-neutral-100"
              >
                {filterEntries.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {activeType && (
          <button
            type="button"
            onClick={() => onPick(null)}
            className="rounded px-2 py-0.5 text-xs text-neutral-400 hover:text-neutral-100"
          >
            {t('rooms.palette.cancel')}
          </button>
        )}
      </div>
      {collapsed ? null : (
        <div className="flex flex-wrap gap-1.5">
          {visibleRooms.length === 0 && (
            <span className="px-1 py-2 text-xs text-neutral-500">{t('rooms.palette.noMatch')}</span>
          )}
          {visibleRooms.map((room) => {
            const active = room.type === activeType;
            const hasStat = room.primaryStat !== '' && room.primaryStat !== 'None';
            // Compact card (user-specified layout): "Name (S) 🔒" over "cost · 👥 n · w× wide",
            // plus a third "+Food +Water" production line for producer rooms. Everything else
            // (full stat name, locked state) lives in the hover tooltip to keep cards short.
            const statLetter = hasStat ? room.primaryStat.charAt(0) : null;
            const tooltip = [
              room.name,
              hasStat ? statLabel(room.primaryStat, t) : null,
              room.cost > 0 ? t('rooms.palette.caps', { count: formatInt(room.cost) }) : null,
              room.capacity > 0 ? t('rooms.palette.dwellers', { count: room.capacity }) : null,
              t('rooms.palette.sizeWide', { size: room.size }),
              room.produces.length > 0
                ? t('rooms.palette.produces', { resources: room.produces.join(' + ') })
                : null,
              room.locked ? t('rooms.palette.lockedNote') : null,
              room.note ?? null,
            ]
              .filter((s) => s !== null)
              .join(' · ');
            return (
              <button
                key={room.type}
                type="button"
                data-build-tile=""
                aria-pressed={active}
                title={tooltip}
                onClick={() => onBoxClick(room.type)}
                onPointerDown={(e) => onBoxPointerDown(e, room.type)}
                onPointerMove={onBoxPointerMove}
                onPointerUp={onBoxPointerUp}
                onPointerCancel={onBoxPointerUp}
                className={`flex w-36 flex-col gap-0.5 rounded border px-2 py-1 text-left text-xs ${
                  dragEnabled ? 'touch-none cursor-grab active:cursor-grabbing' : ''
                } ${
                  active
                    ? 'border-emerald-500 bg-emerald-900/50 text-emerald-200'
                    : 'border-neutral-700 text-neutral-200 hover:bg-neutral-800'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1 leading-tight">
                  <span className="truncate font-medium">{room.name}</span>
                  {statLetter && <span className="shrink-0 text-current/70">({statLetter})</span>}
                  {room.locked && (
                    <span
                      aria-label={t('rooms.palette.lockedAria')}
                      className="shrink-0 text-[10px]"
                    >
                      🔒
                    </span>
                  )}
                  {room.note && (
                    <span
                      aria-label={t('rooms.palette.seasonNoteAria')}
                      className="shrink-0 text-[10px]"
                    >
                      ⚠️
                    </span>
                  )}
                </span>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 whitespace-nowrap text-[10px] leading-tight text-current/70">
                  <span>
                    {room.cost > 0
                      ? t('rooms.palette.caps', { count: formatInt(room.cost) })
                      : t('rooms.palette.free')}
                  </span>
                  {room.capacity > 0 && <span>👥 {room.capacity}</span>}
                  <span>{t('rooms.palette.sizeWide', { size: room.size })}</span>
                </span>
                {room.produces.length > 0 && (
                  <span className="flex items-center gap-1.5 whitespace-nowrap text-[10px] leading-tight text-emerald-300/90">
                    {room.produces.map((res) => (
                      <span key={res}>+{res === 'Energy' ? 'Power' : res}</span>
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
