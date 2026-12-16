import {
  questsFileSchema,
  objectivesFileSchema,
  questTitlesFileSchema,
  questDescriptionsFileSchema,
  type Quest,
  type Questline,
  type ObjectiveDef,
  type QuestTitleTranslations,
  type QuestDescriptionTranslations,
} from './schemas.ts';
import { assetUrl } from './assetBase.ts';

// Quest + objective catalog access layer, mirroring seasonCatalog.ts. Validates the
// committed quests.json / objectives.json and indexes them. Kept OUT of the core GameData
// bundle (gameData.ts): quests.json alone is multi-MB, and only the lazy-loaded Quest tab
// needs it - so it is fetched on demand by useQuestCatalog, not on every app start.

export interface QuestCatalog {
  /** Shared, de-duplicated locID/loc-key -> English map spanning quests + objectives. */
  resolvedText: Record<string, string>;
  /** Every quest record in file order (the detail-panel source of truth). */
  quests: Quest[];
  /** Narrative questlines (topo-sorted nodes) - the horizontal graph lanes. */
  questlines: Questline[];
  /** The 530 daily-objective definitions in MGR-rotation order. */
  objectives: ObjectiveDef[];
  /** m_questName -> quest record (completedQuestDataManager stores these ids). */
  questByName: ReadonlyMap<string, Quest>;
  /** m_objectiveID -> objective definition. */
  objectiveById: ReadonlyMap<string, ObjectiveDef>;
  /** Локаль -> переводы названий (ключ - исходное английское название). */
  titleTranslations: Record<string, QuestTitleTranslations>;
  /** Локаль -> переводы описаний (ключ - исходный английский текст). */
  descriptionTranslations: Record<string, QuestDescriptionTranslations>;
}

/**
 * Validate raw quests.json + objectives.json and index them. Pure (no I/O), so it is
 * unit-testable in Node. `resolvedText` from both files is merged (the loc keyspaces are
 * disjoint: quest locIDs vs Objective_* keys).
 */
export function parseQuestCatalog(
  rawQuests: unknown,
  rawObjectives: unknown,
  rawTitles?: unknown,
  rawDescriptions?: unknown,
): QuestCatalog {
  const questsFile = questsFileSchema.parse(rawQuests);
  const objectivesFile = objectivesFileSchema.parse(rawObjectives);
  const titleTranslations = rawTitles === undefined ? {} : questTitlesFileSchema.parse(rawTitles);
  const descriptionTranslations =
    rawDescriptions === undefined ? {} : questDescriptionsFileSchema.parse(rawDescriptions);
  return {
    resolvedText: { ...questsFile.resolvedText, ...objectivesFile.resolvedText },
    quests: questsFile.quests,
    questlines: questsFile.questlines,
    objectives: objectivesFile.objectives,
    questByName: new Map(questsFile.quests.map((q) => [q.m_questName, q])),
    objectiveById: new Map(objectivesFile.objectives.map((o) => [o.m_objectiveID, o])),
    titleTranslations,
    descriptionTranslations,
  };
}

/** Копия каталога с переведёнными названиями квестов, сюжетных линий и их шагов. */
export function localizeQuestCatalog(catalog: QuestCatalog, locale: string): QuestCatalog {
  if (locale === 'en') return catalog;
  const titles = catalog.titleTranslations[locale];
  const descriptions = catalog.descriptionTranslations[locale];
  if (!titles && !descriptions) return catalog;
  const translateQuest = (value: string): string => titles?.quests?.[value] ?? value;
  const translateLine = (value: string): string => titles?.questlines?.[value] ?? value;
  const translateShort = (value: string): string => descriptions?.short?.[value] ?? value;
  const translateLong = (value: string): string => descriptions?.long?.[value] ?? value;

  const quests = catalog.quests.map((quest) => {
    const title = translateQuest(quest.title);
    const questlineTitle = quest.questlineTitle
      ? translateLine(quest.questlineTitle)
      : quest.questlineTitle;
    const shortDescription = quest.shortDescription
      ? translateShort(quest.shortDescription)
      : quest.shortDescription;
    const longDescription = quest.longDescription
      ? translateLong(quest.longDescription)
      : quest.longDescription;
    if (
      title === quest.title &&
      questlineTitle === quest.questlineTitle &&
      shortDescription === quest.shortDescription &&
      longDescription === quest.longDescription
    ) {
      return quest;
    }
    return {
      ...quest,
      title,
      ...(questlineTitle !== undefined ? { questlineTitle } : {}),
      ...(shortDescription !== undefined ? { shortDescription } : {}),
      ...(longDescription !== undefined ? { longDescription } : {}),
    };
  });

  const questlines = catalog.questlines.map((line) => {
    const title = translateLine(line.title);
    const nodes = line.nodes.map((node) => {
      const nodeTitle = translateQuest(node.title);
      return nodeTitle === node.title ? node : { ...node, title: nodeTitle };
    });
    return { ...line, title, nodes };
  });

  return {
    ...catalog,
    quests,
    questlines,
    questByName: new Map(quests.map((q) => [q.m_questName, q])),
  };
}

/** Fetch + validate the quest + objective catalog from the served gamedata directory. */
export async function loadQuestCatalog(baseUrl = assetUrl('gamedata')): Promise<QuestCatalog> {
  const [rawQuests, rawObjectives, rawTitles, rawDescriptions] = await Promise.all(
    ['quests', 'objectives', 'quest-titles', 'quest-descriptions'].map(async (name) => {
      const res = await fetch(`${baseUrl}/${name}.json`);
      if (!res.ok) throw new Error(`Failed to load ${name}.json (HTTP ${res.status})`);
      return res.json() as Promise<unknown>;
    }),
  );
  return parseQuestCatalog(rawQuests, rawObjectives, rawTitles, rawDescriptions);
}
