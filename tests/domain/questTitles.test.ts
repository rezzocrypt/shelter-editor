// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { localizeQuestCatalog, parseQuestCatalog } from '../../src/domain/gamedata/questCatalog.ts';

function load(name: string): unknown {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), 'public/gamedata', `${name}.json`), 'utf8'),
  );
}

const rawQuests = load('quests');
const rawTitles = load('quest-titles') as {
  ru: { quests: Record<string, string>; questlines: Record<string, string> };
};
const catalog = parseQuestCatalog(rawQuests, { resolvedText: {}, objectives: [] }, rawTitles);

describe('quest title translations', () => {
  it('переводит все названия квестов и сюжетных линий', () => {
    const questTitles = new Set(catalog.quests.map((q) => q.title));
    const questlineTitles = new Set(catalog.questlines.map((q) => q.title));
    const missingQuests = [...questTitles].filter((t) => !rawTitles.ru.quests[t]);
    const missingLines = [...questlineTitles].filter((t) => !rawTitles.ru.questlines[t]);
    expect(missingQuests).toEqual([]);
    expect(missingLines).toEqual([]);
  });

  it('подставляет переводы в квесты, линии и шаги', () => {
    const ru = localizeQuestCatalog(catalog, 'ru');
    for (let i = 0; i < catalog.quests.length; i++) {
      const original = catalog.quests[i]!;
      const localized = ru.quests[i]!;
      expect(localized.title).toBe(rawTitles.ru.quests[original.title] ?? original.title);
      expect(ru.questByName.get(localized.m_questName)?.title).toBe(localized.title);
    }
    for (let i = 0; i < catalog.questlines.length; i++) {
      const original = catalog.questlines[i]!;
      const localized = ru.questlines[i]!;
      expect(localized.title).toBe(rawTitles.ru.questlines[original.title] ?? original.title);
      for (let j = 0; j < original.nodes.length; j++) {
        const node = original.nodes[j]!;
        expect(localized.nodes[j]!.title).toBe(rawTitles.ru.quests[node.title] ?? node.title);
      }
    }
    const cry = ru.quests.find((q) => q.title === 'Крик о помощи');
    expect(cry).toBeDefined();
    expect(ru.questByName.get(cry!.m_questName)?.title).toBe('Крик о помощи');
  });
});
