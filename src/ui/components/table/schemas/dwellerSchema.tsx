import type { ColumnDef, Row } from '../tableFeatures.ts';

import type { DwellerRow, SpecialValues } from '../../../../domain/selectors/dwellerSelectors.ts';
import type { Special } from '../../../../domain/gamedata/schemas.ts';
import { weaponAvgDamage } from '../../../../domain/gamedata/itemStats.ts';
import { StatBadge } from '../../dwellers/StatBadge.tsx';
import { DwellerThumbnailCell, HealthCell } from '../../dwellers/dwellerCells.tsx';
import { ItemIcon } from '../../ItemIcon.tsx';
import { inSelectedSet } from '../columnKit.tsx';
import type { TableSchema } from '../tableSchema.ts';
import { translateWith, type MessageKey } from '../../../../i18n/index.ts';

// Source-of-truth DWELLER roster schema: every dweller table renders it and picks a preset;
// selection/picker columns are supplied per location. `onRevive` is roster-only.

export type Translator = (key: MessageKey, params?: Record<string, string | number>) => string;

export interface DwellerSchemaHandlers {
  onRevive?: (serializeId: number) => void;
  /** Translation function; defaults to English for tests and non-UI callers. */
  t?: Translator;
}

const SPECIAL_KEYS = ['S', 'P', 'E', 'C', 'I', 'A', 'L'] as const;

/** Roster weapon avg damage for sorting; missing/unknown sorts lowest. */
function rowWeaponAvg(row: Row<DwellerRow>): number {
  const w = row.original.weapon;
  if (!w || w.damageMin == null || w.damageMax == null) return -1;
  return weaponAvgDamage({ damageMin: w.damageMin, damageMax: w.damageMax });
}

function summarizeOutfitSpecial(special: Special | null): string {
  if (!special) return '';
  return SPECIAL_KEYS.filter((k) => special[k] > 0)
    .map((k) => `+${special[k]} ${k}`)
    .join(' ');
}

export function dwellerSchema({
  onRevive,
  t,
}: DwellerSchemaHandlers = {}): TableSchema<DwellerRow> {
  const tr: Translator = t ?? ((key) => translateWith('en', key));
  const yes = tr('dwellerCommon.yes');
  const no = tr('dwellerCommon.no');

  /** Hideable/reorderable columns (everything except picker-supplied select/current). */
  const hideable: ReadonlyArray<{ id: string; label: string }> = [
    { id: 'thumbnail', label: tr('dwellerSheet.colThumbnail') },
    { id: 'name', label: tr('dwellerColumns.name') },
    { id: 'weapon', label: tr('dwellerColumns.weapon') },
    { id: 'outfit', label: tr('dwellerColumns.outfit') },
    { id: 'pet', label: tr('dwellerColumns.pet') },
    { id: 'level', label: tr('dwellerColumns.level') },
    { id: 's', label: tr('dwellerSheet.colStrength') },
    { id: 'p', label: tr('dwellerSheet.colPerception') },
    { id: 'e', label: tr('dwellerSheet.colEndurance') },
    { id: 'c', label: tr('dwellerSheet.colCharisma') },
    { id: 'i', label: tr('dwellerSheet.colIntelligence') },
    { id: 'a', label: tr('dwellerSheet.colAgility') },
    { id: 'l', label: tr('dwellerSheet.colLuck') },
    { id: 'happiness', label: tr('dwellerColumns.happiness') },
    { id: 'health', label: tr('dwellerColumns.health') },
    { id: 'rarity', label: tr('dwellerColumns.rarity') },
    { id: 'gender', label: tr('dwellerColumns.gender') },
    { id: 'pregnant', label: tr('dwellerColumns.pregnant') },
    { id: 'babyReady', label: tr('dwellerColumns.babyReady') },
    { id: 'assignment', label: tr('dwellerColumns.assignment') },
  ];

  /** Rarity enum values (save/game data) → their localized display label. */
  const rarityLabel = (rarity: string | null | undefined): string => {
    switch (rarity) {
      case 'Common':
        return tr('dwellerSheet.rarityCommon');
      case 'Normal':
        return tr('dwellerSheet.rarityNormal');
      case 'Rare':
        return tr('dwellerSheet.rarityRare');
      case 'Legendary':
        return tr('dwellerSheet.rarityLegendary');
      default:
        return rarity ?? '';
    }
  };

  /** Gender code (1 = female, 2 = male) → its localized display label. */
  const genderLabel = (gender: number | null | undefined): string => {
    if (gender === 1) return tr('dwellerCommon.female');
    if (gender === 2) return tr('dwellerCommon.male');
    return gender != null ? String(gender) : '–';
  };

  const statColumn = (
    id: (typeof SPECIAL_KEYS)[number],
    header: string,
  ): ColumnDef<DwellerRow> => ({
    id: id.toLowerCase(),
    accessorFn: (d) => d.special[id as keyof SpecialValues],
    header,
    cell: ({ getValue }) => <StatBadge value={getValue<number>()} />,
    size: 64,
    filterFn: 'inNumberRange',
    meta: { filterVariant: 'range' },
  });

  // Yes/No flag column: the accessor yields the literal "Yes"/"No" so the select filter
  // facets cleanly (like Gender), while the cell shows "Yes" or a muted dash.
  const boolColumn = (
    id: string,
    get: (d: DwellerRow) => boolean,
    header: string,
    size: number,
  ): ColumnDef<DwellerRow> => ({
    id,
    accessorFn: (d) => (get(d) ? yes : no),
    header,
    cell: ({ getValue }) =>
      getValue<string>() === yes ? (
        <span className="text-amber-300">{yes}</span>
      ) : (
        <span className="text-neutral-400">–</span>
      ),
    size,
    filterFn: inSelectedSet<DwellerRow>(),
    meta: { filterVariant: 'select', headerLabel: header },
  });

  return {
    name: 'dweller',
    hideable,
    columns: [
      {
        id: 'thumbnail',
        header: '',
        cell: ({ row }) => <DwellerThumbnailCell serializeId={row.original.serializeId} />,
        size: 56,
        enableSorting: false,
        enableColumnFilter: false,
      },
      {
        id: 'name',
        accessorFn: (d) => (d.lastName ? `${d.name} ${d.lastName}` : d.name),
        header: tr('dwellerColumns.name'),
        // Full name on hover (finding 4): the column truncates in compact/narrow layouts.
        cell: ({ getValue }) => {
          const name = getValue<string>();
          return <span title={name}>{name}</span>;
        },
        size: 160,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('dwellerColumns.name') },
      },
      {
        id: 'weapon',
        accessorFn: (d) => d.weapon?.name ?? '',
        header: tr('dwellerColumns.weapon'),
        // Display + text-filter by name, but SORT by avg damage so the column ranks weapons
        // by strength (shared weaponAvgDamage).
        sortFn: (a, b) => rowWeaponAvg(a) - rowWeaponAvg(b),
        cell: ({ row }) => {
          const w = row.original.weapon;
          if (!w) return <span className="text-neutral-400">–</span>;
          const dmg =
            w.damageMin != null && w.damageMax != null ? ` (${w.damageMin}–${w.damageMax})` : '';
          return (
            <span className="flex min-w-0 items-center gap-1.5">
              <ItemIcon type="weapons" id={w.id} />
              <span className="truncate" title={`${w.name}${dmg}`}>
                {w.name}
                <span className="text-neutral-400">{dmg}</span>
              </span>
            </span>
          );
        },
        size: 168,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('dwellerColumns.weapon') },
      },
      {
        id: 'outfit',
        accessorFn: (d) => d.outfit?.name ?? '',
        header: tr('dwellerColumns.outfit'),
        cell: ({ row }) => {
          const o = row.original.outfit;
          if (!o) return <span className="text-neutral-400">–</span>;
          const bonus = summarizeOutfitSpecial(o.special);
          return (
            <span className="flex min-w-0 items-center gap-1.5">
              <ItemIcon type="outfits" id={o.id} />
              <span className="truncate" title={bonus ? `${o.name} ${bonus}` : o.name}>
                {o.name}
                {bonus && <span className="text-neutral-400"> {bonus}</span>}
              </span>
            </span>
          );
        },
        size: 176,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('dwellerColumns.outfit') },
      },
      {
        id: 'pet',
        accessorFn: (d) => d.pet?.breed ?? '',
        header: tr('dwellerColumns.pet'),
        cell: ({ row }) => {
          const p = row.original.pet;
          if (!p) return <span className="text-neutral-400">–</span>;
          return (
            <span className="flex min-w-0 items-center gap-1.5">
              <ItemIcon type="pets" id={p.id} />
              <span
                className="truncate"
                title={
                  p.bonus ? `${p.uniqueName ?? p.breed} · ${p.bonus}` : (p.uniqueName ?? p.breed)
                }
              >
                {p.uniqueName ?? p.breed}
                {p.bonus && <span className="text-neutral-400"> · {p.bonus}</span>}
              </span>
            </span>
          );
        },
        size: 150,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('dwellerColumns.pet') },
      },
      {
        id: 'level',
        accessorFn: (d) => d.level,
        header: tr('dwellerColumns.level'),
        cell: ({ getValue }) => getValue<number | null>() ?? '–',
        size: 108,
        filterFn: 'inNumberRange',
        meta: { filterVariant: 'range', headerLabel: tr('dwellerColumns.level') },
      },
      statColumn('S', 'S'),
      statColumn('P', 'P'),
      statColumn('E', 'E'),
      statColumn('C', 'C'),
      statColumn('I', 'I'),
      statColumn('A', 'A'),
      statColumn('L', 'L'),
      {
        id: 'happiness',
        accessorFn: (d) => d.happiness,
        header: tr('dwellerColumns.happy'),
        cell: ({ getValue }) => getValue<number | null>() ?? '–',
        size: 104,
        filterFn: 'inNumberRange',
        meta: { filterVariant: 'range', headerLabel: tr('dwellerColumns.happiness') },
      },
      {
        id: 'health',
        accessorFn: (d) => d.health,
        header: tr('dwellerColumns.health'),
        cell: ({ row }) =>
          onRevive ? (
            <HealthCell row={row} onRevive={onRevive} />
          ) : (
            <span className="tabular-nums">
              {row.original.health ?? '–'}
              {row.original.maxHealth != null ? ` / ${row.original.maxHealth}` : ''}
            </span>
          ),
        size: 132,
        filterFn: 'inNumberRange',
        meta: { filterVariant: 'range', headerLabel: tr('dwellerColumns.health') },
      },
      {
        id: 'rarity',
        accessorFn: (d) => rarityLabel(d.rarity),
        header: tr('dwellerColumns.rarity'),
        cell: ({ getValue }) => getValue<string>() || '–',
        size: 112,
        filterFn: inSelectedSet<DwellerRow>(),
        meta: { filterVariant: 'select', headerLabel: tr('dwellerColumns.rarity') },
      },
      {
        id: 'gender',
        accessorFn: (d) => genderLabel(d.gender),
        header: tr('dwellerColumns.gender'),
        size: 90,
        filterFn: inSelectedSet<DwellerRow>(),
        meta: { filterVariant: 'select', headerLabel: tr('dwellerColumns.gender') },
      },
      boolColumn('pregnant', (d) => d.pregnant, tr('dwellerColumns.pregnant'), 124),
      boolColumn('babyReady', (d) => d.babyReady, tr('dwellerColumns.babyReady'), 142),
      {
        id: 'assignment',
        accessorFn: (d) => d.location.label,
        header: tr('dwellerColumns.assignment'),
        size: 148,
        filterFn: inSelectedSet<DwellerRow>(),
        meta: { filterVariant: 'select', headerLabel: tr('dwellerColumns.assignment') },
      },
    ],
  };
}
