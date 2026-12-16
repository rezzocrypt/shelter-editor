import type { Locale, MessageKey, TranslationParams } from '../../i18n/index.ts';

type Translate = (key: MessageKey, params?: TranslationParams) => string;

/** Русский текст ошибки чтения файла; для en возвращаем исходную строку. */
export function loadErrorText(raw: string | null, locale: Locale, t: Translate): string | null {
  if (!raw) return null;
  if (locale !== 'ru') return raw;

  const position = /position (\d+)/.exec(raw)?.[1];
  if (raw.includes('parseLossless') || /unexpected|expected/i.test(raw)) {
    return position ? t('sourcePicker.jsonErrorAt', { position }) : t('sourcePicker.jsonError');
  }
  if (/atob|InvalidCharacterError|not correctly encoded/i.test(raw)) {
    return t('sourcePicker.base64Error');
  }
  if (/utf-8|encoded data/i.test(raw)) {
    return t('sourcePicker.utf8Error');
  }
  const http = /^HTTP (\d+)/.exec(raw);
  if (http) return t('sourcePicker.httpError', { status: http[1] });
  return t('sourcePicker.readError');
}
