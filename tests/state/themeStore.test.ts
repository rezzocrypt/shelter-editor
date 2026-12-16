import { beforeEach, describe, expect, it } from 'vitest';
import {
  THEME_STORAGE_KEY,
  applyTheme,
  resolveTheme,
  useThemeStore,
} from '../../src/state/themeStore.ts';

function resetStore(): void {
  localStorage.clear();
  useThemeStore.setState({ preference: 'system' });
  document.documentElement.removeAttribute('data-theme');
}

describe('themeStore', () => {
  beforeEach(resetStore);

  it('persists and applies explicit themes', () => {
    useThemeStore.getState().setTheme('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    useThemeStore.getState().setTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('resolves explicit and system themes', () => {
    expect(resolveTheme('light')).toBe('light');
    expect(resolveTheme('dark')).toBe('dark');
    expect(resolveTheme('system')).toMatch(/^(light|dark)$/);
  });

  it('applies the stored system preference', () => {
    applyTheme('system');
    expect(document.documentElement.dataset.theme).toMatch(/^(light|dark)$/);
  });
});
