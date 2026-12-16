import { useT, type MessageKey, type TranslationParams } from '../../i18n/index.ts';

interface TransProps {
  k: MessageKey;
  params?: TranslationParams;
}

/**
 * Renders a translated string and subscribes to the locale store, so plain-JSX text can
 * follow a language switch without turning the surrounding component into an i18n consumer.
 */
export function Trans({ k, params }: TransProps) {
  const t = useT();
  return <>{t(k, params)}</>;
}
