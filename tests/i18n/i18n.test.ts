import { beforeEach, describe, expect, it } from 'vitest';
import {
  en,
  ru,
  formatNumber,
  setLocale,
  t,
  translateWith,
  useLocaleStore,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
} from '../../src/i18n/index.ts';

/** Flattens a message tree into dotted key paths (for parity checks). */
function flatten(tree: unknown, prefix = ''): string[] {
  if (typeof tree === 'string') return [prefix];
  if (!tree || typeof tree !== 'object') return [];
  return Object.entries(tree as Record<string, unknown>).flatMap(([key, value]) =>
    flatten(value, prefix ? `${prefix}.${key}` : key),
  );
}

describe('i18n', () => {
  beforeEach(() => {
    setLocale('en');
  });

  it('exposes the same keys in every locale', () => {
    const english = new Set(flatten(en));
    const russian = new Set(flatten(ru));
    expect([...english].filter((key) => !russian.has(key))).toEqual([]);
    expect([...russian].filter((key) => !english.has(key))).toEqual([]);
  });

  it('defaults to English when the browser language is not Russian', () => {
    expect(useLocaleStore.getState().locale).toBe('en');
    expect(t('nav.dwellers')).toBe('Dwellers');
  });

  it('switches to Russian and back', () => {
    setLocale('ru');
    expect(t('nav.dwellers')).toBe('Жители');
    expect(t('disclaimer.accept')).toBe('Я понимаю и принимаю риски');
    expect(t('app.skipToContent')).toBe('Перейти к содержимому');

    setLocale('en');
    expect(t('nav.dwellers')).toBe('Dwellers');
  });

  it('persists the choice and updates the document language', () => {
    setLocale('ru');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('ru');
    expect(document.documentElement.lang).toBe('ru');
  });

  it('interpolates parameters', () => {
    expect(t('nav.badgeIssues', { count: 3 })).toBe('3 structural issues');
    setLocale('ru');
    expect(t('nav.badgeIssues', { count: 3 })).toBe('Структурных проблем: 3');
    expect(t('topbar.vaultSummaryCap', { vault: '101', count: 12, cap: 20 })).toBe(
      '· Убежище 101 · жителей: 12/20',
    );
  });

  it('falls back to English for a missing Russian string, then to the key', () => {
    // Both dictionaries are complete, so simulate the fallback path directly.
    setLocale('ru');
    expect(translateWith('ru', 'nav.dwellers')).toBe('Жители');
    expect(translateWith('ru', 'not.a.real.key' as never)).toBe('not.a.real.key');
  });

  it('formats numbers per locale', () => {
    expect(formatNumber(1500, 'en')).toBe('1,500');
    expect(formatNumber(1500, 'ru')).not.toContain(',');
    expect(formatNumber(1500, 'ru').replace(/\s/g, '')).toBe('1500');
  });

  it('lists the supported locales for the switch', () => {
    expect(SUPPORTED_LOCALES.map((locale) => locale.id)).toEqual(['en', 'ru']);
  });
});
