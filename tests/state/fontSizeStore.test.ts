import { beforeEach, describe, expect, it } from 'vitest';
import {
  FONT_SIZE_STORAGE_KEY,
  applyFontSize,
  useFontSizeStore,
} from '../../src/state/fontSizeStore.ts';

function resetStore(): void {
  localStorage.clear();
  useFontSizeStore.setState({ fontSize: 'md' });
  document.documentElement.style.fontSize = '';
}

describe('fontSizeStore', () => {
  beforeEach(resetStore);

  it('persists and applies the chosen size', () => {
    useFontSizeStore.getState().setFontSize('lg');
    expect(useFontSizeStore.getState().fontSize).toBe('lg');
    expect(localStorage.getItem(FONT_SIZE_STORAGE_KEY)).toBe('lg');
    expect(document.documentElement.style.fontSize).toBe('18px');
  });

  it('applies an explicit size', () => {
    applyFontSize('sm');
    expect(document.documentElement.style.fontSize).toBe('14px');
  });
});
