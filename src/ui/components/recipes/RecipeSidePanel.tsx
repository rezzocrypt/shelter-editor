import type { ReactNode } from 'react';
import type { Outfit, Weapon } from '../../../domain/gamedata/schemas.ts';
import {
  SPECIAL_KEYS,
  formatAvgDamage,
  outfitSpecialTotal,
  weaponAvgDamage,
} from '../../../domain/gamedata/itemStats.ts';
import type { RecipeViewRow } from '../table/schemas/recipeSchema.tsx';
import { ItemIcon } from '../ItemIcon.tsx';
import { useT, type MessageKey } from '../../../i18n/index.ts';
import { rarityLabel } from '../../lib/enumLabels.ts';

// Selected-recipe detail panel showing the joined item's stats; Type is the recipe kind, and weapon/outfit
// recipes link to their catalog tab. Mobile overlay comes from the parent ResizableSplit.

interface RecipeSidePanelProps {
  row: RecipeViewRow;
  /** The joined catalog item for a Weapon/Outfit recipe (null for theme recipes). */
  weapon?: Weapon | null;
  outfit?: Outfit | null;
  /** Add (when missing) or remove (when known) this recipe from the collection. */
  onToggleCollection: () => void;
  /** Whether a save is loaded - collection edits require one. */
  canEdit: boolean;
  onClose: () => void;
  /** Jump to the item's catalog tab. Present only for weapon/outfit recipes. */
  onViewInTab?: () => void;
}

/** Humanize an enum-style id (e.g. "LivingQuarters" → "Living Quarters"). */
const humanize = (s: string): string => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2');

const BOX = 'rounded-md border border-neutral-800 bg-neutral-900/40 px-3 py-2';

const KIND_LABEL_KEY: Record<RecipeViewRow['kind'], MessageKey> = {
  Weapon: 'recipes.kindWeapon',
  Outfit: 'recipes.kindOutfit',
  Theme: 'recipes.kindTheme',
};

/** Section wrapper matching the CharacterSheet convention (amber uppercase header). */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4">
      <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-400/80">
        {title}
      </h4>
      {children}
    </section>
  );
}

/** A label · value definition row. */
function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5 text-sm">
      <span className="text-neutral-400">{label}</span>
      <span className="font-medium text-neutral-100">{value}</span>
    </div>
  );
}

type Translator = ReturnType<typeof useT>;

function WeaponStats({ weapon, t }: { weapon: Weapon; t: Translator }) {
  return (
    <div className={BOX}>
      <StatRow label={t('recipes.damage')} value={`${weapon.damageMin}–${weapon.damageMax}`} />
      <StatRow label={t('recipes.average')} value={formatAvgDamage(weaponAvgDamage(weapon))} />
    </div>
  );
}

function OutfitStats({ outfit, t }: { outfit: Outfit; t: Translator }) {
  const total = outfitSpecialTotal(outfit.special);
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-7 gap-1">
        {SPECIAL_KEYS.map((k) => {
          const v = outfit.special[k];
          const on = v > 0;
          return (
            <div
              key={k}
              className={`flex flex-col items-center rounded-md border py-1.5 ${
                on
                  ? 'border-emerald-700/50 bg-emerald-900/20'
                  : 'border-neutral-800 bg-neutral-900/40'
              }`}
            >
              <span className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400">
                {k}
              </span>
              <span
                className={`text-sm font-semibold tabular-nums ${
                  on ? 'text-emerald-300' : 'text-neutral-600'
                }`}
              >
                {on ? `+${v}` : '0'}
              </span>
            </div>
          );
        })}
      </div>
      <div className={BOX}>
        <StatRow label={t('recipes.totalSpecial')} value={total > 0 ? `+${total}` : '0'} />
      </div>
    </div>
  );
}

/** Collection status line, mirroring the Recipes table's status wording. */
function statusText(row: RecipeViewRow, t: Translator): { text: string; owned: boolean } {
  if (row.kind === 'Theme') {
    if (row.applied) return { text: t('recipes.statusApplied'), owned: true };
    if (row.built) return { text: t('recipes.statusBuilt'), owned: true };
    if (row.known) return { text: t('recipes.statusInCollection'), owned: true };
    return { text: t('recipes.statusNotInCollection'), owned: false };
  }
  return row.known
    ? { text: t('recipes.statusInCollection'), owned: true }
    : { text: t('recipes.statusNotInCollection'), owned: false };
}

export function RecipeSidePanel({
  row,
  weapon,
  outfit,
  onToggleCollection,
  canEdit,
  onClose,
  onViewInTab,
}: RecipeSidePanelProps) {
  const t = useT();
  const status = statusText(row, t);
  const iconRef =
    row.kind === 'Weapon'
      ? ({ type: 'weapons', id: row.id } as const)
      : row.kind === 'Outfit'
        ? ({ type: 'outfits', id: row.id } as const)
        : null;

  return (
    <aside className="flex h-full w-full flex-col overflow-y-auto border-l border-neutral-800 bg-neutral-900/40 p-4">
      {/* Identity */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          {iconRef ? (
            <ItemIcon type={iconRef.type} id={iconRef.id} size={36} />
          ) : (
            <span
              aria-hidden="true"
              className="inline-block h-9 w-9 shrink-0 rounded-sm bg-neutral-800"
            />
          )}
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-neutral-100" title={row.name}>
              {row.name}
            </h3>
            <p className="text-xs text-neutral-400">
              {t('recipes.kindLabel', { kind: t(KIND_LABEL_KEY[row.kind]) })}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('recipes.closePanel')}
          className="shrink-0 rounded px-2 py-1 text-neutral-400 hover:text-neutral-100"
        >
          ✕
        </button>
      </div>

      {/* Collection status + the add/remove toggle, so the recipe is editable straight from
          the panel without hunting for its row in the table. */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <span
          className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
            status.owned ? 'bg-emerald-900/50 text-emerald-300' : 'bg-neutral-800 text-neutral-400'
          }`}
        >
          {status.text}
        </span>
        <button
          type="button"
          disabled={!canEdit}
          title={canEdit ? undefined : t('recipes.loadSaveToEdit')}
          onClick={onToggleCollection}
          className={`shrink-0 rounded border px-3 py-1 text-xs disabled:opacity-40 ${
            row.known
              ? 'border-red-800 text-red-300 hover:bg-red-900/40'
              : 'border-emerald-700 text-emerald-300 hover:bg-emerald-900/40'
          }`}
        >
          {row.known ? t('recipes.removeFromCollection') : t('recipes.addToCollection')}
        </button>
      </div>

      {/* Stats: class-specific rows, then a shared Type + Rarity meta box on every kind. */}
      <Section title={t('recipes.stats')}>
        <div className="flex flex-col gap-2">
          {weapon && <WeaponStats weapon={weapon} t={t} />}
          {outfit && <OutfitStats outfit={outfit} t={t} />}
          {row.kind === 'Theme' && row.roomType && (
            <div className={BOX}>
              <StatRow label={t('recipes.room')} value={humanize(row.roomType)} />
            </div>
          )}
          <div className={BOX}>
            <StatRow label={t('recipes.type')} value={t(KIND_LABEL_KEY[row.kind])} />
            <StatRow
              label={t('recipes.rarity')}
              value={row.rarity ? rarityLabel(row.rarity, t) : t('recipes.rarityNone')}
            />
          </div>
        </div>
      </Section>

      {onViewInTab && (
        <button
          type="button"
          onClick={onViewInTab}
          className="mt-4 w-full rounded border border-sky-700 px-3 py-2 text-sm text-sky-300 hover:bg-sky-900/40"
        >
          {t('recipes.viewInTab', {
            tab: row.kind === 'Weapon' ? t('view.weapons') : t('view.outfits'),
          })}
        </button>
      )}
    </aside>
  );
}
