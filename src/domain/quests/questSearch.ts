import type { Quest } from '../gamedata/schemas.ts';
import type { QuestMapNode } from './questGraphLayout.ts';

// Search is a FILTER FACET (questMatchesQuery, called by questMatchesFilter); the map
// stepper walks its match set in buildQuestMapLayout's node order.

/** One search hit: the node's map id plus the quest-name to select (the node's representative). */
export interface QuestSearchMatch {
  nodeId: string;
  questName: string;
}

/** Drawn nodes matching `query` on title, quest names or questline title (case-insensitive); blank
 * matches nothing. Not wired to the UI: the stepper uses filterQuestCatalog's match set, which
 * excludes chain context, instead. */
export function matchQuestNodes(nodes: readonly QuestMapNode[], query: string): QuestSearchMatch[] {
  const needle = query.trim().toLowerCase();
  if (needle === '') return [];

  const out: QuestSearchMatch[] = [];
  for (const n of nodes) {
    if (n.questNames.length === 0) continue;
    const hit =
      n.title.toLowerCase().includes(needle) ||
      (n.questlineTitle?.toLowerCase().includes(needle) ?? false) ||
      n.questNames.some((q) => q.toLowerCase().includes(needle));
    if (hit) out.push({ nodeId: n.id, questName: n.questNames[0] });
  }
  return out;
}

/** Does one quest match `query` on title, quest id or questline title? The single text-hit
 * definition; blank means no constraint (every quest passes), unlike matchQuestNodes. */
export function questMatchesQuery(quest: Quest, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (needle === '') return true;
  return (
    quest.title.toLowerCase().includes(needle) ||
    quest.m_questName.toLowerCase().includes(needle) ||
    (quest.questlineTitle?.toLowerCase().includes(needle) ?? false)
  );
}
