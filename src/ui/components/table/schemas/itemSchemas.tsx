import type { ColumnDef } from '../tableFeatures.ts';
import type { RowData } from '@tanstack/react-table';

import type {
  GameEnums,
  Junk,
  Outfit,
  Special,
  Weapon,
} from '../../../../domain/gamedata/schemas.ts';
import {
  SPECIAL_KEYS,
  formatAvgDamage,
  outfitSpecialTotal,
  weaponAvgDamage,
} from '../../../../domain/gamedata/itemStats.ts';
import { iconColumn, inSelectedSet, nameCell } from '../columnKit.tsx';
import type { TableSchema } from '../tableSchema.ts';
import { translateWith, type MessageKey } from '../../../../i18n/index.ts';
import type { Translator } from './dwellerSchema.tsx';
import { outfitCategoryLabel, rarityLabel, weaponTypeLabel } from '../../../lib/enumLabels.ts';

// Source-of-truth schemas for the game-data ITEM tables - weapons, outfits, junk.
// One full column set per type; every location (catalog views, equip picker, add
// dialog, character sheet, loadout panel) renders the same schema and picks a preset. The
// leading select/badge and trailing actions columns are supplied per location, not here.

/** A compact, sortable per-stat cell: the bonus when positive, a muted dot otherwise. */
function statCell(value: number) {
  return value > 0 ? (
    <span className="text-neutral-100">{value}</span>
  ) : (
    <span className="text-neutral-600">·</span>
  );
}

/** Wiring for the optional "Craftable" column: `craftableIds` have recipes (recipe id == item id),
 *  `knownIds` are collected (null with no save), `onOpen` jumps to that recipe in Recipes. */
export interface CraftableColumnOptions {
  craftableIds: ReadonlySet<string>;
  knownIds: ReadonlySet<string> | null;
  onOpen: (id: string) => void;
}

/** The three craft-status labels, doubling as the select-filter options and sort keys. */
function craftStatus(id: string, c: CraftableColumnOptions, tr: Translator): string {
  if (!c.craftableIds.has(id)) return tr('itemColumns.notCraftable');
  if (c.knownIds?.has(id)) return tr('itemColumns.inCollection');
  return tr('itemColumns.craftableYes');
}

/** Tri-state "Craftable" column: muted dot if non-craftable, else a link opening the recipe
 *  (emerald in collection, amber craftable, neutral with no save). */
function craftableColumn<T extends RowData & { id: string }>(
  c: CraftableColumnOptions,
  tr: Translator,
): ColumnDef<T> {
  return {
    id: 'craftable',
    accessorFn: (row) => craftStatus((row as { id: string }).id, c, tr),
    header: tr('itemColumns.craftable'),
    size: 130,
    cell: ({ row }) => {
      const id = (row.original as { id: string }).id;
      if (!c.craftableIds.has(id)) return <span className="text-neutral-600">·</span>;
      const owned = !!c.knownIds?.has(id);
      const tone = owned
        ? 'text-emerald-300 hover:text-emerald-200'
        : c.knownIds
          ? 'text-amber-300 hover:text-amber-200'
          : 'text-sky-300 hover:text-sky-200';
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            c.onOpen(id);
          }}
          title={owned ? tr('itemColumns.craftOwnedTitle') : tr('itemColumns.craftYesTitle')}
          className={`underline decoration-dotted underline-offset-2 ${tone}`}
        >
          {owned ? tr('itemColumns.inCollectionCheck') : tr('itemColumns.craftableYes')}
        </button>
      );
    },
    filterFn: inSelectedSet<T>(),
    meta: { filterVariant: 'select', headerLabel: tr('itemColumns.craftable') },
  };
}

/** Invert an enum (name → value) into value → name for label display. */
function enumLabels(enums: GameEnums | undefined, name: string): Map<number, string> {
  const map = new Map<number, string>();
  const e = enums?.[name];
  if (e) for (const [k, v] of Object.entries(e)) if (!map.has(v)) map.set(v, k);
  return map;
}

export function weaponSchema(
  enums?: GameEnums,
  craft?: CraftableColumnOptions,
  t?: Translator,
): TableSchema<Weapon> {
  const tr: Translator = t ?? ((key: MessageKey) => translateWith('en', key));
  const types = enumLabels(enums, 'EWeaponType');
  return {
    name: 'weapon',
    hideable: [
      { id: 'name', label: tr('itemColumns.name') },
      { id: 'damage', label: tr('itemColumns.damage') },
      { id: 'avgDamage', label: tr('itemColumns.avgDmg') },
      { id: 'type', label: tr('itemColumns.type') },
      { id: 'rarity', label: tr('itemColumns.rarity') },
      ...(craft ? [{ id: 'craftable', label: tr('itemColumns.craftable') }] : []),
    ],
    columns: [
      iconColumn<Weapon>((w) => ({ type: 'weapons', id: w.id })),
      {
        id: 'name',
        accessorFn: (w) => w.name,
        header: tr('itemColumns.name'),
        cell: ({ getValue }) => nameCell(getValue<string>()),
        size: 200,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('itemColumns.name') },
      },
      {
        id: 'damage',
        accessorFn: (w) => w.damageMax,
        header: tr('itemColumns.damage'),
        cell: ({ row }) => `${row.original.damageMin}–${row.original.damageMax}`,
        size: 96,
      },
      {
        id: 'avgDamage',
        accessorFn: (w) => weaponAvgDamage(w),
        header: tr('itemColumns.avgDmg'),
        cell: ({ getValue }) => formatAvgDamage(getValue<number>()),
        size: 90,
        filterFn: 'inNumberRange',
        meta: { filterVariant: 'range', headerLabel: tr('itemColumns.avgDmg') },
      },
      {
        id: 'type',
        accessorFn: (w) => weaponTypeLabel(types.get(w.type) ?? String(w.type), tr),
        header: tr('itemColumns.type'),
        size: 120,
        filterFn: inSelectedSet<Weapon>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.type') },
      },
      {
        id: 'rarity',
        accessorFn: (w) => rarityLabel(w.rarity, tr),
        header: tr('itemColumns.rarity'),
        size: 110,
        filterFn: inSelectedSet<Weapon>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.rarity') },
      },
      ...(craft ? [craftableColumn<Weapon>(craft, tr)] : []),
    ],
  };
}

export function junkSchema(t?: Translator): TableSchema<Junk> {
  const tr: Translator = t ?? ((key: MessageKey) => translateWith('en', key));
  return {
    name: 'junk',
    hideable: [
      { id: 'name', label: tr('itemColumns.name') },
      { id: 'value', label: tr('itemColumns.value') },
      { id: 'rarity', label: tr('itemColumns.rarity') },
    ],
    columns: [
      iconColumn<Junk>((j) => ({ type: 'junk', id: j.id })),
      {
        id: 'name',
        accessorFn: (j) => j.name,
        header: tr('itemColumns.name'),
        cell: ({ getValue }) => nameCell(getValue<string>()),
        size: 240,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('itemColumns.name') },
      },
      {
        id: 'value',
        accessorFn: (j) => j.value,
        header: tr('itemColumns.value'),
        size: 90,
        filterFn: 'inNumberRange',
        meta: { filterVariant: 'range', headerLabel: tr('itemColumns.value') },
      },
      {
        id: 'rarity',
        accessorFn: (j) => rarityLabel(j.rarity, tr),
        header: tr('itemColumns.rarity'),
        size: 110,
        filterFn: inSelectedSet<Junk>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.rarity') },
      },
    ],
  };
}

/** The 7 per-stat SPECIAL columns for outfit tables (each sortable + range-filterable). */
function outfitStatColumns(): ColumnDef<Outfit>[] {
  return SPECIAL_KEYS.map((k) => ({
    id: `special_${k}`,
    accessorFn: (o: Outfit) => o.special[k as keyof Special],
    header: k,
    cell: ({ getValue }) => statCell(getValue<number>()),
    size: 64,
    filterFn: 'inNumberRange',
    meta: { filterVariant: 'range', headerLabel: k },
  }));
}

export function outfitSchema(
  enums?: GameEnums,
  craft?: CraftableColumnOptions,
  t?: Translator,
): TableSchema<Outfit> {
  const tr: Translator = t ?? ((key: MessageKey) => translateWith('en', key));
  const categories = enumLabels(enums, 'EOutfitCategory');
  return {
    name: 'outfit',
    hideable: [
      { id: 'name', label: tr('itemColumns.name') },
      { id: 'special', label: tr('itemColumns.specialTotal') },
      ...SPECIAL_KEYS.map((k) => ({ id: `special_${k}`, label: k })),
      { id: 'type', label: tr('itemColumns.type') },
      { id: 'rarity', label: tr('itemColumns.rarity') },
      ...(craft ? [{ id: 'craftable', label: tr('itemColumns.craftable') }] : []),
    ],
    columns: [
      iconColumn<Outfit>((o) => ({ type: 'outfits', id: o.id })),
      {
        id: 'name',
        accessorFn: (o) => o.name,
        header: tr('itemColumns.name'),
        cell: ({ getValue }) => nameCell(getValue<string>()),
        size: 200,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('itemColumns.name') },
      },
      {
        // Σ = sum of all SPECIAL bonuses, so users can sort by total outfit power;
        // per-stat columns below give "best +Agility outfit" sorting.
        id: 'special',
        accessorFn: (o) => outfitSpecialTotal(o.special),
        header: 'Σ',
        size: 64,
        filterFn: 'inNumberRange',
        meta: { filterVariant: 'range', headerLabel: tr('itemColumns.specialTotal') },
      },
      ...outfitStatColumns(),
      {
        id: 'type',
        accessorFn: (o) =>
          outfitCategoryLabel(categories.get(o.category) ?? String(o.category), tr),
        header: tr('itemColumns.type'),
        size: 120,
        filterFn: inSelectedSet<Outfit>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.type') },
      },
      {
        id: 'rarity',
        accessorFn: (o) => rarityLabel(o.rarity, tr),
        header: tr('itemColumns.rarity'),
        size: 110,
        filterFn: inSelectedSet<Outfit>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.rarity') },
      },
      ...(craft ? [craftableColumn<Outfit>(craft, tr)] : []),
    ],
  };
}
