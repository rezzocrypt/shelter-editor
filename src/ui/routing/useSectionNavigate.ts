import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Section } from './sections.ts';

/** Typed navigation to a section route, with an optional detail selection in the URL.
 *  The URL stays the single source of truth for section and selection. */
export function useSectionNavigate(): (section: Section, detail?: string | number | null) => void {
  const navigate = useNavigate();
  return useCallback(
    (section, detail) => navigate(detail == null ? `/${section}` : `/${section}/${detail}`),
    [navigate],
  );
}
