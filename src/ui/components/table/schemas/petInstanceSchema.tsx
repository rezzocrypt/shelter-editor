import type { PetRow } from '../../../../domain/selectors/petSelectors.ts';
import { iconColumn, inSelectedSet, prettyBonus } from '../columnKit.tsx';
import type { TableSchema } from '../tableSchema.ts';
import { translateWith, type MessageKey } from '../../../../i18n/index.ts';
import type { Translator } from './dwellerSchema.tsx';

// Source-of-truth schema for the OWNED PET roster - pet INSTANCES (equipped
// on dwellers + loose in storage), distinct from the breed×rarity catalog (petCatalogSchema).
// Rendered by the Pets screen and the pet-attach "Owned" tab; the leading sprite is pinned
// and non-hideable, everything else is toggleable via the Columns button.

export function petInstanceSchema(t?: Translator): TableSchema<PetRow> {
  const tr: Translator = t ?? ((key: MessageKey) => translateWith('en', key));
  /** Hideable/reorderable columns (everything except the fixed sprite). */
  const HIDEABLE_PET_COLUMNS: ReadonlyArray<{ id: string; label: string }> = [
    { id: 'name', label: tr('itemColumns.name') },
    { id: 'breed', label: tr('itemColumns.breed') },
    { id: 'type', label: tr('itemColumns.type') },
    { id: 'rarity', label: tr('itemColumns.rarity') },
    { id: 'bonus', label: tr('itemColumns.bonus') },
    { id: 'value', label: tr('itemColumns.value') },
    { id: 'assignedTo', label: tr('itemColumns.assignedTo') },
  ];
  return {
    name: 'petInstance',
    hideable: HIDEABLE_PET_COLUMNS,
    columns: [
      iconColumn<PetRow>((p) => ({ type: 'pets', id: p.id })),
      {
        id: 'name',
        accessorFn: (p) => p.uniqueName || p.breed,
        header: tr('itemColumns.name'),
        cell: ({ getValue }) => {
          const name = getValue<string>();
          return <span title={name}>{name}</span>;
        },
        size: 160,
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
        filterFn: inSelectedSet<PetRow>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.type') },
      },
      {
        id: 'rarity',
        accessorFn: (p) => p.rarity,
        header: tr('itemColumns.rarity'),
        size: 110,
        filterFn: inSelectedSet<PetRow>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.rarity') },
      },
      {
        id: 'bonus',
        accessorFn: (p) => p.bonus,
        header: tr('itemColumns.bonus'),
        cell: ({ row }) => prettyBonus(row.original.bonus),
        size: 180,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('itemColumns.bonus') },
      },
      {
        // Sort/filter on the rolled value; the cell also shows the legal max ("X / Y") so the
        // ceiling is obvious without opening each pet (mirrors the catalog's Bonus range).
        id: 'value',
        accessorFn: (p) => p.bonusValue,
        header: tr('itemColumns.value'),
        cell: ({ row }) => (
          <span className="tabular-nums">
            {row.original.bonusValue}
            {row.original.bonusMax != null && (
              <span className="text-neutral-400"> / {row.original.bonusMax}</span>
            )}
          </span>
        ),
        size: 90,
        filterFn: 'inNumberRange',
        meta: { filterVariant: 'range', headerLabel: tr('itemColumns.value') },
      },
      {
        id: 'assignedTo',
        accessorFn: (p) => p.assignedTo,
        header: tr('itemColumns.assignedTo'),
        size: 170,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('itemColumns.assignedTo') },
      },
    ],
  };
}
