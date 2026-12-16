import { useCallback } from 'react';
import { create } from 'zustand';
import { en, type Messages } from './messages/en.ts';
import { ru } from './messages/ru.ts';

// Dependency-free i18n: `en` is the key source of truth, `ru` is type-checked against it.
// Locale lives in a Zustand store; missing Russian strings fall back to English. Detection:
// localStorage choice, else browser language (ru → Russian, everything else → English).

export type Locale = 'en' | 'ru';
export type TranslationParams = Record<string, string | number>;

export const LOCALE_STORAGE_KEY = 'fsse:locale';
export const SUPPORTED_LOCALES: ReadonlyArray<{ id: Locale; labelKey: MessageKey }> = [
  { id: 'en', labelKey: 'language.en' },
  { id: 'ru', labelKey: 'language.ru' },
];

const MESSAGES: Record<Locale, Messages> = { en, ru };

// Dotted key paths of the English dictionary: 'nav.dwellers', 'disclaimer.accept', …
type Leaves<T> = T extends string
  ? never
  : {
      [K in keyof T & string]: T[K] extends string ? K : `${K}.${Leaves<T[K]>}`;
    }[keyof T & string];

export type MessageKey = Leaves<Messages>;

function detectLocale(): Locale {
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (stored === 'en' || stored === 'ru') return stored;
  } catch {
    // Storage may be unavailable (private mode) - fall back to the browser language.
  }
  try {
    const languages =
      navigator.languages && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language];
    if (languages.some((language) => language?.toLowerCase().startsWith('ru'))) return 'ru';
  } catch {
    // No navigator (tests/SSR) - English.
  }
  return 'en';
}

interface LocaleState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

export const useLocaleStore = create<LocaleState>((set) => ({
  locale: detectLocale(),
  setLocale: (locale) => {
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Persisting the choice is a convenience; the switch still applies for this session.
    }
    try {
      document.documentElement.lang = locale;
    } catch {
      // Non-DOM environment.
    }
    set({ locale });
  },
}));

function lookup(tree: unknown, path: readonly string[]): unknown {
  let node: unknown = tree;
  for (const part of path) {
    if (node === null || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return node;
}

function interpolate(template: string, params: TranslationParams | undefined): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    params[name] === undefined ? match : String(params[name]),
  );
}

/** Translates `key` for an explicit locale (falls back to English, then to the key). */
export function translateWith(locale: Locale, key: MessageKey, params?: TranslationParams): string {
  const path = String(key).split('.');
  const value = lookup(MESSAGES[locale], path) ?? lookup(MESSAGES.en, path);
  if (typeof value !== 'string') return String(key);
  return interpolate(value, params);
}

/** Non-React translation for stores, domain helpers and tests. */
export function t(key: MessageKey, params?: TranslationParams): string {
  return translateWith(useLocaleStore.getState().locale, key, params);
}

/** Hook: re-renders the component when the user switches language. */
export function useT(): (key: MessageKey, params?: TranslationParams) => string {
  const locale = useLocaleStore((state) => state.locale);
  // Stable per locale, so callers can safely put `t` in effect dependency arrays.
  return useCallback(
    (key: MessageKey, params?: TranslationParams) => translateWith(locale, key, params),
    [locale],
  );
}

export function currentLocale(): Locale {
  return useLocaleStore.getState().locale;
}

/** Locale + setter for components (e.g. the language switch). */
export function useLocale(): { locale: Locale; setLocale: (locale: Locale) => void } {
  const locale = useLocaleStore((state) => state.locale);
  const setLocaleInStore = useLocaleStore((state) => state.setLocale);
  return { locale, setLocale: setLocaleInStore };
}

export function setLocale(locale: Locale): void {
  useLocaleStore.getState().setLocale(locale);
}

const NUMBER_FORMATS: Record<Locale, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en-US'),
  ru: new Intl.NumberFormat('ru-RU'),
};

/** Thousands-separated number in the active UI language: 1500 → "1,500" / "1 500". */
export function formatNumber(value: number, locale: Locale = currentLocale()): string {
  return NUMBER_FORMATS[locale].format(value);
}

export { en, ru };
export type { Messages };
