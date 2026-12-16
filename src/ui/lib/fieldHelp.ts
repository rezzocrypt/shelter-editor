import { currentLocale, translateWith, type MessageKey } from '../../i18n/index.ts';
import type { enChrome } from '../../i18n/messages/parts/en.chrome.ts';

// Field help copy lives in i18n (`help.field.*`); each `fieldHelp.<key>` read resolves
// through the active translator, so tooltips follow locale changes on the next render.

export type FieldHelpKey = keyof typeof enChrome.help.field;

const HELP_PREFIX = 'help.field.';

export const fieldHelp: Readonly<Record<FieldHelpKey, string>> = new Proxy(
  {} as Record<FieldHelpKey, string>,
  {
    get(_target, property: string | symbol): string | undefined {
      if (typeof property !== 'string') return undefined;
      return translateWith(currentLocale(), `${HELP_PREFIX}${property}` as MessageKey);
    },
  },
);
