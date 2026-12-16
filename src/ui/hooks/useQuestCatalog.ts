import { useEffect, useMemo, useState } from 'react';
import {
  loadQuestCatalog,
  localizeQuestCatalog,
  type QuestCatalog,
} from '../../domain/gamedata/questCatalog.ts';
import { useLocale } from '../../i18n/index.ts';

// Loads the committed quest + objective catalog (quests.json + objectives.json) once and
// caches it at module scope. Kept separate from the core GameData bundle because quests.json
// is multi-MB and only the lazy-loaded Quest tab needs it.

export type QuestCatalogStatus = 'loading' | 'ready' | 'error';

let cache: QuestCatalog | null = null;
let inflight: Promise<QuestCatalog> | null = null;

export interface UseQuestCatalogResult {
  data: QuestCatalog | null;
  status: QuestCatalogStatus;
  error: string | null;
}

export function useQuestCatalog(): UseQuestCatalogResult {
  const { locale } = useLocale();
  const [base, setBase] = useState<QuestCatalog | null>(cache);
  const [status, setStatus] = useState<QuestCatalogStatus>(cache ? 'ready' : 'loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cache) return;
    let active = true;
    inflight ??= loadQuestCatalog();
    inflight
      .then((loaded) => {
        cache = loaded;
        if (active) {
          setBase(loaded);
          setStatus('ready');
        }
      })
      .catch((e: unknown) => {
        inflight = null; // allow a later retry
        if (active) {
          setError(e instanceof Error ? e.message : 'Failed to load the quest catalog.');
          setStatus('error');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const data = useMemo(() => (base ? localizeQuestCatalog(base, locale) : null), [base, locale]);

  return { data, status, error };
}
