import type { Section } from '../../state/uiStore.ts';
import type { MessageKey } from '../../i18n/index.ts';

// Canonical section registry. Single source of truth for BOTH the sidebar nav order/labels
// and the hash-router section routes (see router.tsx). The `id` values double as the URL
// path segments - e.g. the Dwellers section lives at `#/dwellers`. Display labels are
// translation keys resolved by the Sidebar, so the nav follows the active language.
export type { Section };

export const SECTION_NAV: ReadonlyArray<{ id: Section; labelKey: MessageKey }> = [
  { id: 'vault', labelKey: 'nav.vault' },
  { id: 'dwellers', labelKey: 'nav.dwellers' },
  { id: 'rooms', labelKey: 'nav.rooms' },
  { id: 'weapons', labelKey: 'nav.weapons' },
  { id: 'outfits', labelKey: 'nav.outfits' },
  { id: 'recipes', labelKey: 'nav.recipes' },
  { id: 'survival-guide', labelKey: 'nav.survivalGuide' },
  { id: 'pets', labelKey: 'nav.pets' },
  { id: 'handies', labelKey: 'nav.handies' },
  { id: 'junk', labelKey: 'nav.junk' },
  { id: 'storage', labelKey: 'nav.storage' },
  { id: 'quests', labelKey: 'nav.quests' },
];

/** Section shown when no valid section is in the URL (and the default last-section). */
const DEFAULT_SECTION: Section = 'dwellers';

const SECTION_IDS = new Set<string>(SECTION_NAV.map((s) => s.id));

/** Type guard: is the (untrusted) URL path segment a known section? */
export function isSection(value: string | undefined): value is Section {
  return value !== undefined && SECTION_IDS.has(value);
}

// Last-visited section persistence. The hash URL already preserves the section across a
// reload; this covers the bare-root visit (no hash - e.g. a bookmark to the app root) so
// the editor still reopens on the section the user left, matching the old localStorage
// behaviour now that the router (not the store) owns the active section.
const LAST_SECTION_KEY = 'fsse:last-section';

// Pre-router builds persisted the active section inside the uiStore payload (`fsse:ui`).
// Read it once for continuity so existing users still reopen on their last section after the
// upgrade; the uiStore migrate() then strips the field from that payload.
const LEGACY_UI_KEY = 'fsse:ui';

function readLegacyActiveSection(): Section | null {
  try {
    const raw = localStorage.getItem(LEGACY_UI_KEY);
    if (!raw) return null;
    const section = (JSON.parse(raw) as { state?: { activeSection?: unknown } })?.state
      ?.activeSection;
    return typeof section === 'string' && isSection(section) ? section : null;
  } catch {
    return null;
  }
}

export function getLastSection(): Section {
  try {
    const stored = localStorage.getItem(LAST_SECTION_KEY);
    if (isSection(stored ?? undefined)) return stored as Section;
    const legacy = readLegacyActiveSection();
    if (legacy) {
      rememberSection(legacy);
      return legacy;
    }
  } catch {
    // Fall through to the default below.
  }
  return DEFAULT_SECTION;
}

export function rememberSection(section: Section): void {
  try {
    localStorage.setItem(LAST_SECTION_KEY, section);
  } catch {
    // Ignore storage being unavailable/full - last-section restore is a convenience only.
  }
}
