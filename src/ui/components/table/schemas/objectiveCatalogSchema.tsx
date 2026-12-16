import type { ObjectiveDef } from '../../../../domain/gamedata/schemas.ts';
import {
  formatObjectiveDescription,
  objectiveGoal,
  objectiveModeLabel,
  objectiveRewardTypeLabel,
} from '../../../../domain/quests/objectiveDisplay.ts';
import { translateWith, type MessageKey } from '../../../../i18n/index.ts';
import { inSelectedSet, nameCell } from '../columnKit.tsx';
import type { TableSchema } from '../tableSchema.ts';

// Source-of-truth schema for the daily-OBJECTIVE catalog (the 530 definitions from
// objectives.json). Rendered by the objective replace picker; any future objective browser
// reuses this schema and picks a preset. Objectives have no item sprite, so there is no
// pinned icon column - every column is hideable.

/** Translation function; defaults to English for tests and non-UI callers. */
export type Translator = (key: MessageKey, params?: Record<string, string | number>) => string;

export function objectiveCatalogSchema(t?: Translator): TableSchema<ObjectiveDef> {
  const tr: Translator = t ?? ((key) => translateWith('en', key));

  return {
    name: 'objectiveCatalog',
    hideable: [
      { id: 'objective', label: tr('quests.catalog.objective') },
      { id: 'tier', label: tr('quests.catalog.tier') },
      { id: 'goal', label: tr('quests.catalog.goal') },
      { id: 'reward', label: tr('quests.catalog.reward') },
      { id: 'rewardAmount', label: tr('quests.catalog.rewardAmount') },
      { id: 'perLevel', label: tr('quests.catalog.rewardPerLevel') },
      { id: 'mode', label: tr('quests.catalog.mode') },
      { id: 'id', label: tr('quests.catalog.objectiveId') },
    ],
    columns: [
      {
        id: 'objective',
        accessorFn: (o) => formatObjectiveDescription(o),
        header: tr('quests.catalog.objective'),
        cell: ({ getValue }) => nameCell(getValue<string>()),
        size: 280,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('quests.catalog.objective') },
      },
      {
        id: 'tier',
        accessorFn: (o) => o.m_level ?? 0,
        header: tr('quests.catalog.tier'),
        cell: ({ getValue }) => {
          const tier = getValue<number>();
          return tier > 0 ? tier : '-';
        },
        size: 80,
        filterFn: inSelectedSet<ObjectiveDef>(),
        meta: { filterVariant: 'select', headerLabel: tr('quests.catalog.tier') },
      },
      {
        // Base (level-0) goal amount, e.g. the 200 in "Collect 200 Food". A few purely
        // descriptive objectives have none; they sort as 0 and render "-".
        id: 'goal',
        accessorFn: (o) => objectiveGoal(o) ?? 0,
        header: tr('quests.catalog.goal'),
        cell: ({ row }) => objectiveGoal(row.original) ?? '-',
        size: 90,
        filterFn: 'inNumberRange',
        meta: { filterVariant: 'range', headerLabel: tr('quests.catalog.goal') },
      },
      {
        id: 'reward',
        accessorFn: (o) =>
          objectiveRewardTypeLabel(o.m_baseRewardType ?? 0, tr) ??
          tr('quests.objectives.rewardOther'),
        header: tr('quests.catalog.reward'),
        size: 130,
        filterFn: inSelectedSet<ObjectiveDef>(),
        meta: { filterVariant: 'select', headerLabel: tr('quests.catalog.reward') },
      },
      {
        id: 'rewardAmount',
        accessorFn: (o) => o.m_baseRewardAmount ?? 0,
        header: tr('quests.catalog.amount'),
        size: 90,
        filterFn: 'inNumberRange',
        meta: { filterVariant: 'range', headerLabel: tr('quests.catalog.rewardAmount') },
      },
      {
        // Extra reward per slot incLevel (`m_rewardIncrement`).
        id: 'perLevel',
        accessorFn: (o) => o.m_rewardIncrement ?? 0,
        header: tr('quests.catalog.perLevelHeader'),
        size: 90,
        filterFn: 'inNumberRange',
        meta: { filterVariant: 'range', headerLabel: tr('quests.catalog.rewardPerLevel') },
      },
      {
        id: 'mode',
        accessorFn: (o) => objectiveModeLabel(o, tr),
        header: tr('quests.catalog.mode'),
        size: 100,
        filterFn: inSelectedSet<ObjectiveDef>(),
        meta: { filterVariant: 'select', headerLabel: tr('quests.catalog.mode') },
      },
      {
        id: 'id',
        accessorFn: (o) => o.m_objectiveID,
        header: tr('quests.catalog.id'),
        cell: ({ getValue }) => nameCell(getValue<string>()),
        size: 150,
        filterFn: 'includesString',
        meta: { filterVariant: 'text', headerLabel: tr('quests.catalog.objectiveId') },
      },
    ],
  };
}

/** Hideable columns shown by default in the replace picker (increment + raw id stay a toggle away). */
export const OBJECTIVE_PICKER_PRESET = [
  'objective',
  'tier',
  'goal',
  'reward',
  'rewardAmount',
  'mode',
] as const;
