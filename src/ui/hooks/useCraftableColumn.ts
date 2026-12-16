import { useMemo } from 'react';
import { useSaveStore } from '../../state/saveStore.ts';
import { useGameData } from './useGameData.ts';
import { useSectionNavigate } from '../routing/useSectionNavigate.ts';
import type { CraftableColumnOptions } from '../components/table/schemas/itemSchemas.tsx';

// Shared "Craftable" column wiring for the Weapons/Outfits catalogs: recipe ids (recipe id ==
// item id), owned recipes, and a jump to the focused Recipes tab; undefined until data loads.
export function useCraftableColumn(): CraftableColumnOptions | undefined {
  const { data: gameData } = useGameData();
  const save = useSaveStore((s) => s.save);
  const goTo = useSectionNavigate();

  const craftableIds = useMemo(() => new Set(gameData?.unlockables?.recipes ?? []), [gameData]);
  // null (not empty) when no save is loaded: the column then shows craftable / not craftable
  // rather than a collection status it can't know.
  const knownIds = useMemo(() => (save ? new Set(save.survivalW?.recipes ?? []) : null), [save]);

  return useMemo(
    () =>
      gameData
        ? { craftableIds, knownIds, onOpen: (id: string) => goTo('recipes', id) }
        : undefined,
    [gameData, craftableIds, knownIds, goTo],
  );
}
