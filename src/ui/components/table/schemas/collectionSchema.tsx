import {
  COLLECTION_CATEGORY_LABELS,
  type CollectionRow,
} from '../../../../domain/items/collectionCatalog.ts';
import type { CollectionStatus } from '../../../../domain/ops/collectionOps.ts';
import { iconColumn, inSelectedSet, nameCell } from '../columnKit.tsx';
import type { TableSchema } from '../tableSchema.ts';
import { translateWith, type MessageKey } from '../../../../i18n/index.ts';
import type { Translator } from './dwellerSchema.tsx';
import { collectionCategoryLabel, rarityLabel } from '../../../lib/enumLabels.ts';

// Survival Guide catalog schema: icon, name, asset id, category, rarity, status. The asset id
// disambiguates duplicate item names; select and per-row actions come from SurvivalGuideView.

/** A catalog row enriched with the current save's guide state. */
export interface CollectionViewRow extends CollectionRow {
  /** 'missing' (not collected), 'new' (collected, NEW badge), 'seen' (collected). */
  status: CollectionStatus;
}

function statusLabel(status: CollectionStatus, tr: Translator): string {
  if (status === 'missing') return tr('guide.statusMissing');
  if (status === 'new') return tr('guide.statusCollectedNew');
  return tr('guide.statusCollected');
}

function statusCell(status: CollectionStatus, tr: Translator) {
  if (status === 'missing') {
    return <span className="text-neutral-500">{tr('guide.statusMissing')}</span>;
  }
  return (
    <span className="flex items-center gap-1.5 text-emerald-300">
      {tr('guide.statusCollected')}
      {status === 'new' && (
        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-300">
          {tr('guide.statusNew')}
        </span>
      )}
    </span>
  );
}

export function collectionSchema(t?: Translator): TableSchema<CollectionViewRow> {
  const tr: Translator = t ?? ((key: MessageKey) => translateWith('en', key));
  return {
    name: 'collection',
    hideable: [
      { id: 'name', label: tr('itemColumns.name') },
      { id: 'id', label: tr('itemColumns.assetId') },
      { id: 'category', label: tr('itemColumns.category') },
      { id: 'rarity', label: tr('itemColumns.rarity') },
      { id: 'status', label: tr('itemColumns.status') },
    ],
    columns: [
      iconColumn<CollectionViewRow>(
        (r) => r.icon,
        <span
          aria-hidden="true"
          className="inline-block h-[22px] w-[22px] shrink-0 rounded-sm bg-neutral-800"
        />,
      ),
      {
        id: 'name',
        accessorFn: (r) => r.name,
        header: tr('itemColumns.name'),
        cell: ({ getValue }) => nameCell(getValue<string>()),
        size: 240,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('itemColumns.name') },
      },
      {
        id: 'id',
        accessorFn: (r) => r.id,
        header: tr('itemColumns.assetId'),
        cell: ({ getValue }) => {
          const id = getValue<string>();
          return (
            <span title={id} className="font-mono text-xs text-neutral-400">
              {id}
            </span>
          );
        },
        size: 220,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('itemColumns.assetId') },
      },
      {
        id: 'category',
        accessorFn: (r) => collectionCategoryLabel(COLLECTION_CATEGORY_LABELS[r.category], tr),
        header: tr('itemColumns.category'),
        size: 110,
        filterFn: inSelectedSet<CollectionViewRow>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.category') },
      },
      {
        id: 'rarity',
        accessorFn: (r) => (r.rarity ? rarityLabel(r.rarity, tr) : '–'),
        header: tr('itemColumns.rarity'),
        size: 110,
        filterFn: inSelectedSet<CollectionViewRow>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.rarity') },
      },
      {
        id: 'status',
        accessorFn: (r) => statusLabel(r.status, tr),
        header: tr('itemColumns.status'),
        cell: ({ row }) => statusCell(row.original.status, tr),
        size: 150,
        filterFn: inSelectedSet<CollectionViewRow>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.status') },
      },
    ],
  };
}
