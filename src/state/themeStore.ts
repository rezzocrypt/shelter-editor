import { create } from 'zustand';
import type { MessageKey } from '../i18n/index.ts';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'fsse:theme';

export const THEME_OPTIONS: ReadonlyArray<{ id: ThemePreference; labelKey: MessageKey }> = [
  { id: 'system', labelKey: 'theme.system' },
  { id: 'light', labelKey: 'theme.light' },
  { id: 'dark', labelKey: 'theme.dark' },
];

const media =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;

function systemTheme(): ResolvedTheme {
  return media?.matches ? 'dark' : 'light';
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  return preference === 'system' ? systemTheme() : preference;
}

export function applyTheme(preference: ThemePreference): void {
  try {
    document.documentElement.dataset.theme = resolveTheme(preference);
  } catch {
    // Вне DOM.
  }
}

function detectTheme(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'system' || stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Хранилище может быть недоступно.
  }
  return 'system';
}

interface ThemeState {
  preference: ThemePreference;
  setTheme: (preference: ThemePreference) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  preference: detectTheme(),
  setTheme: (preference) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Выбор всё равно применится в текущей сессии.
    }
    applyTheme(preference);
    set({ preference });
  },
}));

media?.addEventListener?.('change', () => {
  if (useThemeStore.getState().preference === 'system') applyTheme('system');
});
