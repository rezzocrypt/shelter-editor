import { useT } from '../../i18n/index.ts';
import { THEME_OPTIONS, useThemeStore, type ThemePreference } from '../../state/themeStore.ts';

// Переключатель темы: системная, светлая, тёмная.
const BTN =
  'inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60';

function ThemeIcon({ id }: { id: ThemePreference }) {
  if (id === 'light') {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42" />
      </svg>
    );
  }
  if (id === 'dark') {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4"
      >
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
    >
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </svg>
  );
}

export function ThemeToggle() {
  const t = useT();
  const preference = useThemeStore((state) => state.preference);
  const setTheme = useThemeStore((state) => state.setTheme);

  return (
    <div
      role="group"
      aria-label={t('theme.label')}
      className="flex items-center gap-0.5 rounded-lg border border-neutral-100/10 bg-neutral-100/[0.03] p-0.5"
    >
      {THEME_OPTIONS.map((option) => {
        const active = preference === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => setTheme(option.id)}
            aria-pressed={active}
            aria-label={t(option.labelKey)}
            title={t(option.labelKey)}
            className={`${BTN} ${
              active
                ? 'bg-amber-500/15 text-amber-300'
                : 'text-neutral-400 hover:bg-neutral-100/[0.07] hover:text-neutral-200'
            }`}
          >
            <ThemeIcon id={option.id} />
          </button>
        );
      })}
    </div>
  );
}
