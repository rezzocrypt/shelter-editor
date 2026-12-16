import { useT, type MessageKey } from '../../i18n/index.ts';

// Описание возможностей на экране без сохранения. Свёрнутый блок на details:
// контент остаётся в DOM для поисковиков и превью ссылок, но не занимает экран.

const FEATURES: ReadonlyArray<{ termKey: MessageKey; detailKey: MessageKey }> = [
  { termKey: 'landing.dwellersTerm', detailKey: 'landing.dwellersDetail' },
  { termKey: 'landing.vaultTerm', detailKey: 'landing.vaultDetail' },
  { termKey: 'landing.roomsTerm', detailKey: 'landing.roomsDetail' },
  { termKey: 'landing.questsTerm', detailKey: 'landing.questsDetail' },
  { termKey: 'landing.catalogsTerm', detailKey: 'landing.catalogsDetail' },
  { termKey: 'landing.healthTerm', detailKey: 'landing.healthDetail' },
];

function InfoIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 text-neutral-500"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="ml-auto h-4 w-4 text-neutral-500 transition-transform group-open:rotate-180"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function LandingIntro() {
  const t = useT();

  return (
    <section className="mx-auto max-w-[948px] px-6 pb-8 pt-1 text-neutral-300">
      <details className="group rounded-xl border border-neutral-800 bg-neutral-900/40">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-3 text-left text-sm font-medium text-neutral-200 transition-colors hover:bg-neutral-100/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 [&::-webkit-details-marker]:hidden">
          <InfoIcon />
          <span>{t('landing.title')}</span>
          <ChevronIcon />
        </summary>

        <div className="border-t border-neutral-800 px-4 pb-4 pt-3">
          <p className="text-sm leading-relaxed">{t('landing.introBefore')}</p>

          <ul className="mt-4 space-y-1.5 text-sm leading-relaxed">
            {FEATURES.map((feature) => (
              <li key={feature.termKey}>
                <strong className="font-medium text-neutral-100">{t(feature.termKey)}:</strong>{' '}
                {t(feature.detailKey)}
              </li>
            ))}
          </ul>
        </div>
      </details>
    </section>
  );
}
