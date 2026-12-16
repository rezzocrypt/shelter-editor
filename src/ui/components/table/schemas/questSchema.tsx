import { translateWith, type MessageKey } from '../../../../i18n/index.ts';
import type { TableSchema } from '../tableSchema.ts';

// Таблица квестов: строки совпадают с узлами карты (варианты сложности свёрнуты).

export type Translator = (key: MessageKey, params?: Record<string, string | number>) => string;

export interface QuestTableRow {
  id: string;
  questName: string;
  questNames: readonly string[];
  title: string;
  questline: string;
  region: string;
  type: string;
  difficulty: string;
  completed: boolean;
  context: boolean;
}

export function questTableSchema(t?: Translator): TableSchema<QuestTableRow> {
  const tr: Translator = t ?? ((key) => translateWith('en', key));

  return {
    name: 'quests',
    hideable: [
      { id: 'name', label: tr('quests.view.columnQuest') },
      { id: 'questline', label: tr('quests.filter.questline') },
      { id: 'region', label: tr('quests.filter.region') },
      { id: 'type', label: tr('quests.filter.type') },
      { id: 'difficulty', label: tr('quests.filter.difficulty') },
      { id: 'status', label: tr('quests.filter.status') },
    ],
    columns: [
      {
        id: 'name',
        accessorFn: (r) => r.title,
        header: tr('quests.view.columnQuest'),
        cell: ({ row }) => (
          <span
            title={row.original.title}
            className={row.original.context ? 'text-neutral-500' : undefined}
          >
            {row.original.title}
          </span>
        ),
        size: 280,
        meta: { headerLabel: tr('quests.view.columnQuest') },
      },
      {
        id: 'questline',
        accessorFn: (r) => r.questline,
        header: tr('quests.filter.questline'),
        cell: ({ row }) => (
          <span title={row.original.questline} className="text-neutral-300">
            {row.original.questline}
          </span>
        ),
        size: 210,
        meta: { headerLabel: tr('quests.filter.questline') },
      },
      {
        id: 'region',
        accessorFn: (r) => r.region,
        header: tr('quests.filter.region'),
        size: 170,
        meta: { headerLabel: tr('quests.filter.region') },
      },
      {
        id: 'type',
        accessorFn: (r) => r.type,
        header: tr('quests.filter.type'),
        size: 130,
        meta: { headerLabel: tr('quests.filter.type') },
      },
      {
        id: 'difficulty',
        accessorFn: (r) => r.difficulty,
        header: tr('quests.filter.difficulty'),
        size: 110,
        meta: { headerLabel: tr('quests.filter.difficulty') },
      },
      {
        id: 'status',
        accessorFn: (r) =>
          r.completed ? tr('quests.filter.statusCompleted') : tr('quests.filter.statusIncomplete'),
        header: tr('quests.filter.status'),
        cell: ({ row }) =>
          row.original.completed ? (
            <span className="text-emerald-300">{tr('quests.filter.statusCompleted')}</span>
          ) : (
            <span className="text-neutral-500">{tr('quests.filter.statusIncomplete')}</span>
          ),
        size: 130,
        meta: { headerLabel: tr('quests.filter.status') },
      },
    ],
  };
}
