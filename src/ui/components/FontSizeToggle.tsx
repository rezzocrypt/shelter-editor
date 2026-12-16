import { useT } from '../../i18n/index.ts';
import { FONT_SIZE_OPTIONS, useFontSizeStore } from '../../state/fontSizeStore.ts';

// Переключатель размера шрифта в верхней панели; выбор сохраняется.
const BTN =
  'inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60';

const ICON_SIZE: Record<string, string> = {
  sm: 'text-[10px]',
  md: 'text-xs',
  lg: 'text-sm',
};

export function FontSizeToggle() {
  const t = useT();
  const fontSize = useFontSizeStore((state) => state.fontSize);
  const setFontSize = useFontSizeStore((state) => state.setFontSize);

  return (
    <div
      role="group"
      aria-label={t('fontSize.label')}
      className="flex items-center gap-0.5 rounded-lg border border-neutral-100/10 bg-neutral-100/[0.03] p-0.5"
    >
      {FONT_SIZE_OPTIONS.map((option) => {
        const active = fontSize === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => setFontSize(option.id)}
            aria-pressed={active}
            aria-label={t(option.labelKey)}
            title={t(option.labelKey)}
            className={`${BTN} ${
              active
                ? 'bg-amber-500/15 text-amber-300'
                : 'text-neutral-400 hover:bg-neutral-100/[0.07] hover:text-neutral-200'
            }`}
          >
            <span
              aria-hidden="true"
              className={`${ICON_SIZE[option.id]} font-semibold leading-none`}
            >
              A
            </span>
          </button>
        );
      })}
    </div>
  );
}
