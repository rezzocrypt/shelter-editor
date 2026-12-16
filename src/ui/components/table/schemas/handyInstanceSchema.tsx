import type { MrHandyRow } from '../../../../domain/ops/mrHandyOps.ts';
import { displayFloor } from '../../../../domain/rooms/layout.ts';
import { iconColumn, inSelectedSet } from '../columnKit.tsx';
import type { TableSchema } from '../tableSchema.ts';
import { translateWith, type MessageKey } from '../../../../i18n/index.ts';
import type { Translator } from './dwellerSchema.tsx';

// Source-of-truth schema for the OWNED Mr. Handy roster - robot INSTANCES in
// dwellers.actors[], distinct from the four-variant catalog (handyCatalogSchema).
// Mirrors petInstanceSchema: pinned sprite, then toggleable columns.

/** MrHandyRow enriched with catalog lookups the pure selector can't do. */
export interface HandyTableRow extends MrHandyRow {
  /** Catalog id for the icon ('mrhandy' | 'snipsnip' | 'victor' | 'curie'), or null. */
  catalogId: string | null;
  /** Display name of the variant ("Mr. Handy", "Snip Snip", …), falls back to the raw id. */
  variantName: string;
}

export function handyInstanceSchema(
  fullHealth: number,
  t?: Translator,
): TableSchema<HandyTableRow> {
  const tr: Translator = t ?? ((key: MessageKey) => translateWith('en', key));
  const HIDEABLE_HANDY_COLUMNS: ReadonlyArray<{ id: string; label: string }> = [
    { id: 'name', label: tr('itemColumns.name') },
    { id: 'variant', label: tr('handies.variant') },
    { id: 'health', label: tr('itemColumns.health') },
    { id: 'status', label: tr('itemColumns.status') },
    { id: 'location', label: tr('itemColumns.location') },
  ];
  return {
    name: 'handyInstance',
    hideable: HIDEABLE_HANDY_COLUMNS,
    columns: [
      iconColumn<HandyTableRow>((h) => ({ type: 'handies', id: h.catalogId ?? 'mrhandy' })),
      {
        id: 'name',
        accessorFn: (h) => h.name,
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
        id: 'variant',
        accessorFn: (h) => h.variantName,
        header: tr('handies.variant'),
        size: 130,
        filterFn: inSelectedSet<HandyTableRow>(),
        meta: { filterVariant: 'select', headerLabel: tr('handies.variant') },
      },
      {
        id: 'health',
        accessorFn: (h) => h.health ?? 0,
        header: tr('itemColumns.health'),
        cell: ({ row }) => {
          const h = row.original;
          if (h.dead)
            return <span className="text-red-400">{tr('itemColumns.destroyedLower')}</span>;
          if (h.health === null) return '–';
          const hurt = h.health < fullHealth;
          return (
            <span className={`tabular-nums ${hurt ? 'text-amber-300' : 'text-neutral-300'}`}>
              {Math.round(h.health)} / {fullHealth}
            </span>
          );
        },
        size: 110,
        filterFn: 'inNumberRange',
        meta: { filterVariant: 'range', headerLabel: tr('itemColumns.health') },
      },
      {
        id: 'status',
        accessorFn: (h) =>
          h.dead
            ? tr('itemColumns.statusDestroyed')
            : h.inWasteland
              ? tr('itemColumns.statusInWasteland')
              : h.floor === null
                ? tr('itemColumns.statusAtDoor')
                : tr('itemColumns.statusPlaced'),
        header: tr('itemColumns.status'),
        size: 110,
        filterFn: inSelectedSet<HandyTableRow>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.status') },
      },
      {
        id: 'location',
        accessorFn: (h) =>
          h.inWasteland
            ? tr('itemColumns.locationWasteland')
            : h.floor === null
              ? tr('itemColumns.locationAtDoor')
              : tr('itemColumns.locationFloor', { floor: displayFloor(h.floor) }),
        header: tr('itemColumns.location'),
        cell: ({ row }) => {
          const h = row.original;
          // Both unplaced states are NORMAL (collecting out in the wasteland, or waiting
          // at the door until placed), so they render neutrally - no warning glyph.
          if (h.inWasteland) {
            return (
              <span title={tr('itemColumns.wastelandTitle')}>
                {tr('itemColumns.locationWasteland')}
              </span>
            );
          }
          return h.floor === null ? (
            <span title={tr('itemColumns.atDoorTitle')}>{tr('itemColumns.locationAtDoor')}</span>
          ) : (
            <span title={h.roomLabel ?? undefined}>
              {tr('itemColumns.locationFloor', { floor: displayFloor(h.floor) })}
            </span>
          );
        },
        size: 200,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('itemColumns.location') },
      },
    ],
  };
}
