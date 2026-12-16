import type { RecipeRow } from '../../../../domain/items/recipeCatalog.ts';
import { iconColumn, inSelectedSet } from '../columnKit.tsx';
import type { TableSchema } from '../tableSchema.ts';
import { translateWith, type MessageKey } from '../../../../i18n/index.ts';
import type { Translator } from './dwellerSchema.tsx';
import { rarityLabel } from '../../../lib/enumLabels.ts';

// Source-of-truth schema for the RECIPES catalog: icon · name · type
// (Weapon/Outfit/Theme) · collection status. Weapon/outfit recipes reuse the item sprite;
// theme recipes have no item sprite and show a neutral chip. The select column and the
// per-row Build/Apply actions are supplied by RecipesView (they need store callbacks).

/** A catalog row enriched with the current save's per-recipe state. */
export interface RecipeViewRow extends RecipeRow {
  /** Present in `survivalW.recipes`. */
  known: boolean;
  /** Themes only: a fully-crafted themeList entry exists. */
  built: boolean;
  /** Themes only: applied to its room type in `themeByRoomType`. */
  applied: boolean;
}

/** The recipe kind's display label (also the sort/filter key of the Type column). */
function kindLabel(kind: RecipeRow['kind'], tr: Translator): string {
  if (kind === 'Weapon') return tr('recipes.kindWeapon');
  if (kind === 'Outfit') return tr('recipes.kindOutfit');
  return tr('recipes.kindTheme');
}

/** Coarse, filterable status label (also the sort key) for the status column. */
function recipeStatusLabel(row: RecipeViewRow, tr: Translator): string {
  if (row.kind !== 'Theme') {
    return row.known ? tr('recipes.statusInCollection') : tr('recipes.statusMissing');
  }
  if (row.applied) return tr('recipes.chipApplied');
  if (row.built) return tr('recipes.chipBuilt');
  if (row.known) return tr('recipes.chipKnown');
  return tr('recipes.statusMissing');
}

/** A small on/off state pill (green when set, muted when not). */
const stateChip = (on: boolean, label: string) => (
  <span
    key={label}
    className={`rounded px-1.5 py-0.5 text-[11px] ${
      on ? 'bg-emerald-900/50 text-emerald-300' : 'bg-neutral-800 text-neutral-500'
    }`}
  >
    {label}
  </span>
);

function statusCell(row: RecipeViewRow, tr: Translator) {
  if (row.kind === 'Theme') {
    return (
      <span className="flex flex-wrap items-center gap-1">
        {stateChip(row.known, tr('recipes.chipKnown'))}
        {stateChip(row.built, tr('recipes.chipBuilt'))}
        {stateChip(row.applied, tr('recipes.chipApplied'))}
      </span>
    );
  }
  return row.known ? (
    <span className="text-emerald-300">{tr('recipes.statusInCollection')}</span>
  ) : (
    <span className="text-neutral-500">{tr('recipes.statusMissing')}</span>
  );
}

export function recipeSchema(t?: Translator): TableSchema<RecipeViewRow> {
  const tr: Translator = t ?? ((key: MessageKey) => translateWith('en', key));
  return {
    name: 'recipe',
    hideable: [
      { id: 'name', label: tr('itemColumns.name') },
      { id: 'kind', label: tr('itemColumns.type') },
      { id: 'rarity', label: tr('itemColumns.rarity') },
      { id: 'status', label: tr('itemColumns.status') },
    ],
    columns: [
      iconColumn<RecipeViewRow>(
        (r) =>
          r.kind === 'Weapon'
            ? { type: 'weapons', id: r.id }
            : r.kind === 'Outfit'
              ? { type: 'outfits', id: r.id }
              : null,
        <span
          aria-hidden="true"
          className="inline-block h-[22px] w-[22px] shrink-0 rounded-sm bg-neutral-800"
        />,
      ),
      {
        id: 'name',
        accessorFn: (r) => r.name,
        header: tr('itemColumns.name'),
        cell: ({ getValue }) => {
          const name = getValue<string>();
          return <span title={name}>{name}</span>;
        },
        size: 240,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('itemColumns.name') },
      },
      {
        id: 'kind',
        accessorFn: (r) => kindLabel(r.kind, tr),
        header: tr('itemColumns.type'),
        size: 110,
        filterFn: inSelectedSet<RecipeViewRow>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.type') },
      },
      {
        // Weapon/outfit recipes carry the item's rarity; theme recipes have none (muted dot).
        id: 'rarity',
        accessorFn: (r) => (r.rarity ? rarityLabel(r.rarity, tr) : ''),
        header: tr('itemColumns.rarity'),
        cell: ({ getValue }) => {
          const rarity = getValue<string>();
          return rarity ? rarity : <span className="text-neutral-600">·</span>;
        },
        size: 110,
        filterFn: inSelectedSet<RecipeViewRow>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.rarity') },
      },
      {
        id: 'status',
        accessorFn: (r) => recipeStatusLabel(r, tr),
        header: tr('itemColumns.status'),
        cell: ({ row }) => statusCell(row.original, tr),
        size: 200,
        filterFn: inSelectedSet<RecipeViewRow>(),
        meta: { filterVariant: 'select', headerLabel: tr('itemColumns.status') },
      },
    ],
  };
}
