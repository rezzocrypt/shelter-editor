import { SUPPORTED_LOCALES, useLocale, useT } from '../../i18n/index.ts';

// Компактный переключатель RU/EN в верхней панели; выбор сохраняется и применяется сразу.
const BTN =
  'inline-flex h-7 min-w-8 items-center justify-center rounded-md px-2 text-[11px] font-semibold uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60';

export function LanguageToggle() {
  const { locale, setLocale } = useLocale();
  const t = useT();

  return (
    <div
      role="group"
      aria-label={t('language.label')}
      className="flex items-center gap-0.5 rounded-lg border border-neutral-100/10 bg-neutral-100/[0.03] p-0.5"
    >
      {SUPPORTED_LOCALES.map((option) => {
        const active = locale === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => setLocale(option.id)}
            aria-pressed={active}
            title={t(option.labelKey)}
            className={`${BTN} ${
              active
                ? 'bg-amber-500/15 text-amber-300'
                : 'text-neutral-400 hover:bg-neutral-100/[0.07] hover:text-neutral-200'
            }`}
          >
            {option.id}
          </button>
        );
      })}
    </div>
  );
}
