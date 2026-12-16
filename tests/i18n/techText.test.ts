import { describe, expect, it } from 'vitest';
import { translateWith } from '../../src/i18n/index.ts';
import { loadErrorText } from '../../src/ui/lib/loadErrorText.ts';

const ru = (
  key: Parameters<typeof translateWith>[1],
  params?: Parameters<typeof translateWith>[2],
) => translateWith('ru', key, params);
const en = (
  key: Parameters<typeof translateWith>[1],
  params?: Parameters<typeof translateWith>[2],
) => translateWith('en', key, params);

describe('loadErrorText', () => {
  it('returns the raw message in English', () => {
    expect(loadErrorText('boom', 'en', en)).toBe('boom');
  });

  it('localizes JSON parse errors with a position', () => {
    expect(loadErrorText('parseLossless: unexpected token at position 7', 'ru', ru)).toBe(
      'В файле некорректный JSON (позиция 7).',
    );
  });

  it('localizes base64, UTF-8 and HTTP failures', () => {
    expect(loadErrorText('Failed to execute atob', 'ru', ru)).toContain('base64');
    expect(loadErrorText('The encoded data was not valid for encoding utf-8', 'ru', ru)).toContain(
      'UTF-8',
    );
    expect(loadErrorText('HTTP 404', 'ru', ru)).toBe('Не удалось скачать файл (HTTP 404).');
  });

  it('uses a generic message for anything else', () => {
    expect(loadErrorText('whatever', 'ru', ru)).toBe('Не удалось прочитать файл.');
    expect(loadErrorText(null, 'ru', ru)).toBeNull();
  });
});
