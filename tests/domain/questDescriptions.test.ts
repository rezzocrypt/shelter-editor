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
const rawTitles = load('quest-titles');
const rawDescriptions = load('quest-descriptions') as {
  ru: { short: Record<string, string>; long: Record<string, string> };
};
const catalog = parseQuestCatalog(
  rawQuests,
  { resolvedText: {}, objectives: [] },
  rawTitles,
  rawDescriptions,
);

describe('quest description translations', () => {
  it('переводит все описания квестов', () => {
    const shortTexts = new Set(
      catalog.quests.flatMap((q) => (q.shortDescription ? [q.shortDescription] : [])),
    );
    const longTexts = new Set(
      catalog.quests.flatMap((q) => (q.longDescription ? [q.longDescription] : [])),
    );
    expect([...shortTexts].filter((s) => !rawDescriptions.ru.short[s])).toEqual([]);
    expect([...longTexts].filter((s) => !rawDescriptions.ru.long[s])).toEqual([]);
  });

  it('подставляет переводы в короткие и длинные описания', () => {
    const ru = localizeQuestCatalog(catalog, 'ru');
    for (let i = 0; i < catalog.quests.length; i++) {
      const original = catalog.quests[i]!;
      const localized = ru.quests[i]!;
      if (original.shortDescription) {
        expect(localized.shortDescription).toBe(
          rawDescriptions.ru.short[original.shortDescription] ?? original.shortDescription,
        );
      }
      if (original.longDescription) {
        expect(localized.longDescription).toBe(
          rawDescriptions.ru.long[original.longDescription] ?? original.longDescription,
        );
      }
    }
    const cry = ru.quests.find((q) => q.title === 'Крик о помощи');
    expect(cry?.shortDescription).toBeDefined();
    expect(cry?.longDescription).toBeDefined();
  });
});
