import type { Handy } from '../../../../domain/gamedata/schemas.ts';
import { iconColumn, inSelectedSet, nameCell } from '../columnKit.tsx';
import type { TableSchema } from '../tableSchema.ts';
import { translateWith, type MessageKey } from '../../../../i18n/index.ts';
import type { Translator } from './dwellerSchema.tsx';

// Source-of-truth schema for the game-data Mr. Handy CATALOG (the "Catalog" tab of
// the Mr. Handies screen) - the four vault-helper variants the game ships, distinct
// from owned robot INSTANCES (handyInstanceSchema). Mirrors petCatalogSchema.

const pct = (v: number): string => `${Math.round(v * 10000) / 100}%`;

export function handyCatalogSchema(t?: Translator): TableSchema<Handy> {
  const tr: Translator = t ?? ((key: MessageKey) => translateWith('en', key));
  return {
    name: 'handyCatalog',
    hideable: [
      { id: 'name', label: tr('itemColumns.name') },
      { id: 'variantId', label: tr('itemColumns.variantId') },
      { id: 'source', label: tr('itemColumns.howToGet') },
      { id: 'boxOdds', label: tr('itemColumns.boxOdds') },
    ],
    columns: [
      iconColumn<Handy>((h) => ({ type: 'handies', id: h.id })),
      {
        id: 'name',
        accessorFn: (h) => h.name,
        header: tr('itemColumns.name'),
        cell: ({ getValue }) => nameCell(getValue<string>()),
        size: 150,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('itemColumns.name') },
      },
      {
        id: 'variantId',
        accessorFn: (h) => h.variantId,
        header: tr('itemColumns.variantId'),
        cell: ({ getValue }) => (
          <span className="font-mono text-xs text-neutral-400">{getValue<string>()}</span>
        ),
        size: 110,
        filterFn: inSelectedSet<Handy>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.variantId') },
      },
      {
        id: 'source',
        accessorFn: (h) => h.source,
        header: tr('itemColumns.howToGet'),
        cell: ({ getValue }) => nameCell(getValue<string>()),
        size: 260,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('itemColumns.howToGet') },
      },
      {
        // The in-game "Mr. Handy box" pull chance; Victor/Curie are season-pass only (0%).
        id: 'boxOdds',
        accessorFn: (h) => h.mrHandyBoxOdds,
        header: tr('itemColumns.boxOdds'),
        cell: ({ row }) =>
          row.original.mrHandyBoxOdds > 0 ? pct(row.original.mrHandyBoxOdds) : '–',
        size: 100,
        filterFn: 'inNumberRange',
        meta: { filterVariant: 'range', headerLabel: tr('itemColumns.boxOdds') },
      },
    ],
  };
}
