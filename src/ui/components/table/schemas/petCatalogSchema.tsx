import type { Pet } from '../../../../domain/gamedata/schemas.ts';
import { iconColumn, inSelectedSet, nameCell, prettyBonus } from '../columnKit.tsx';
import type { TableSchema } from '../tableSchema.ts';
import { translateWith, type MessageKey } from '../../../../i18n/index.ts';
import type { Translator } from './dwellerSchema.tsx';

// Shared game-data pet catalog schema (breed×rarity; distinct from petInstanceSchema):
// two-line special name, humanized ability, rolled bonus range; all locations use a preset.

export function petCatalogSchema(t?: Translator): TableSchema<Pet> {
  const tr: Translator = t ?? ((key: MessageKey) => translateWith('en', key));
  return {
    name: 'petCatalog',
    hideable: [
      { id: 'name', label: tr('itemColumns.name') },
      { id: 'breed', label: tr('itemColumns.breed') },
      { id: 'type', label: tr('itemColumns.type') },
      { id: 'rarity', label: tr('itemColumns.rarity') },
      { id: 'ability', label: tr('itemColumns.ability') },
      { id: 'bonus', label: tr('itemColumns.bonus') },
    ],
    columns: [
      iconColumn<Pet>((p) => ({ type: 'pets', id: p.id })),
      {
        id: 'name',
        // Search/sort on the special name + breed together so iconic legendaries are findable
        // by either ("Mr. Pebbles" or "Persian"); the cell shows the special name primary.
        accessorFn: (p) =>
          p.baseName && p.baseName !== p.name ? `${p.baseName} ${p.name}` : p.name,
        header: tr('itemColumns.name'),
        cell: ({ row }) => {
          const { name, baseName } = row.original;
          const special = baseName && baseName !== name ? baseName : null;
          return special ? (
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate" title={`${special} (${name})`}>
                {special}
              </span>
              <span className="truncate text-[11px] text-neutral-400" title={name}>
                {name}
              </span>
            </span>
          ) : (
            <span title={name}>{name}</span>
          );
        },
        size: 180,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('itemColumns.name') },
      },
      {
        id: 'breed',
        accessorFn: (p) => p.breed,
        header: tr('itemColumns.breed'),
        size: 140,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('itemColumns.breed') },
      },
      {
        id: 'type',
        accessorFn: (p) => p.type,
        header: tr('itemColumns.type'),
        size: 120,
        filterFn: inSelectedSet<Pet>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.type') },
      },
      {
        id: 'rarity',
        accessorFn: (p) => p.rarity,
        header: tr('itemColumns.rarity'),
        size: 110,
        filterFn: inSelectedSet<Pet>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.rarity') },
      },
      {
        id: 'ability',
        accessorFn: (p) => prettyBonus(p.bonus),
        header: tr('itemColumns.ability'),
        cell: ({ getValue }) => nameCell(getValue<string>()),
        size: 170,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('itemColumns.ability') },
      },
      {
        // The rolled-bonus magnitude range; sort by the strongest possible roll (max).
        id: 'bonus',
        accessorFn: (p) => p.bonusMax,
        header: tr('itemColumns.bonus'),
        cell: ({ row }) =>
          row.original.bonusMin === row.original.bonusMax
            ? `${row.original.bonusMax}`
            : `${row.original.bonusMin}–${row.original.bonusMax}`,
        size: 110,
        filterFn: 'inNumberRange',
        meta: { filterVariant: 'range', headerLabel: tr('itemColumns.bonus') },
      },
    ],
  };
}
