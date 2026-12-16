import { create } from 'zustand';
import type { MessageKey } from '../i18n/index.ts';

export type FontSize = 'sm' | 'md' | 'lg';

export const FONT_SIZE_STORAGE_KEY = 'fsse:font-size';

const FONT_SIZE_PX: Record<FontSize, string> = {
  sm: '14px',
  md: '16px',
  lg: '18px',
};

export const FONT_SIZE_OPTIONS: ReadonlyArray<{ id: FontSize; labelKey: MessageKey }> = [
  { id: 'sm', labelKey: 'fontSize.small' },
  { id: 'md', labelKey: 'fontSize.medium' },
  { id: 'lg', labelKey: 'fontSize.large' },
];

function detectFontSize(): FontSize {
  try {
    const stored = localStorage.getItem(FONT_SIZE_STORAGE_KEY);
    if (stored === 'sm' || stored === 'md' || stored === 'lg') return stored;
  } catch {
    // Хранилище может быть недоступно.
  }
  return 'md';
}

export function applyFontSize(size: FontSize): void {
  try {
    document.documentElement.style.fontSize = FONT_SIZE_PX[size];
  } catch {
    // Вне DOM.
  }
}

interface FontSizeState {
  fontSize: FontSize;
  setFontSize: (fontSize: FontSize) => void;
}

export const useFontSizeStore = create<FontSizeState>((set) => ({
  fontSize: detectFontSize(),
  setFontSize: (fontSize) => {
    try {
      localStorage.setItem(FONT_SIZE_STORAGE_KEY, fontSize);
    } catch {
      // Выбор всё равно применится в текущей сессии.
    }
    applyFontSize(fontSize);
    set({ fontSize });
  },
}));
