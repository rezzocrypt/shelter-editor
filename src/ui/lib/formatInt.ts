import { formatNumber } from '../../i18n/index.ts';

/** Formats an integer with the active UI language's thousands separators. */
export function formatInt(value: number): string {
  return formatNumber(value);
}
