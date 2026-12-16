import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useGameData } from '../hooks/useGameData.ts';
import { useCraftableColumn } from '../hooks/useCraftableColumn.ts';
import { weaponSchema } from '../components/table/schemas/itemSchemas.tsx';
import { ItemCatalogSection } from '../components/items/ItemCatalogSection.tsx';
import { useT } from '../../i18n/index.ts';

// Weapons catalog (shared item columns + ItemCatalogSection); the Craftable column links
// to Recipes, and a recipe jump selects the item via the `:detail` URL param.
export function WeaponsView({ virtualized = true }: { virtualized?: boolean } = {}) {
  const t = useT();
  const { data: gameData } = useGameData();
  const { detail } = useParams();
  const craft = useCraftableColumn();
  const schema = useMemo(() => weaponSchema(gameData?.enums, craft, t), [gameData, craft, t]);
  return (
    <ItemCatalogSection
      title={t('view.weapons')}
      unitNoun={t('catalogs.weaponsNoun')}
      storageType="Weapon"
      slot="Weapon"
      data={gameData?.weapons ?? []}
      schema={schema}
      persistKey="catalog.weapons"
      searchLabel={t('catalogs.searchWeaponsAria')}
      searchPlaceholder={t('catalogs.searchWeapons')}
      focusRowId={detail ?? null}
      virtualized={virtualized}
    />
  );
}
