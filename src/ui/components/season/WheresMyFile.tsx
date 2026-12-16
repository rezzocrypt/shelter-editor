import { useId, useState } from 'react';
import { PLATFORM_TARGETS, type PlatformId } from '../../../domain/codec/platformTargets.ts';
import { useT, type MessageKey } from '../../../i18n/index.ts';

// Подписи платформ и примечания берутся из доменного каталога, переводы из словаря.
const PLATFORM_LABEL_KEYS: Readonly<Record<PlatformId, MessageKey>> = {
  pc: 'help.platform.pc.label',
  steamdeck: 'help.platform.steamdeck.label',
  msstore: 'help.platform.msstore.label',
  android: 'help.platform.android.label',
  ios: 'help.platform.ios.label',
  switch: 'help.platform.switch.label',
  xbox: 'help.platform.xbox.label',
};

const PLATFORM_NOTE_KEYS: Readonly<Partial<Record<PlatformId, MessageKey>>> = {
  steamdeck: 'help.platform.steamdeck.note',
  msstore: 'help.platform.msstore.note',
  android: 'help.platform.android.note',
  ios: 'help.platform.ios.note',
  switch: 'help.platform.switch.note',
  xbox: 'help.platform.xbox.note',
};

// Компактная справка «Где искать файл сохранения?»: свёрнутый блок с плитками платформ.
// Пути выводятся из platformTargets.ts, поэтому справка не расходится с диалогом экспорта.

interface WheresMyFileProps {
  /** "save" описывает Vault<N>.sav, "season" описывает два .dat файла. */
  variant?: 'save' | 'season';
}

function FolderIcon() {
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
      <path d="M4 6a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`ml-auto h-4 w-4 text-neutral-500 transition-transform ${open ? 'rotate-180' : ''}`}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function WheresMyFile({ variant = 'season' }: WheresMyFileProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const bodyId = useId();

  const intro = variant === 'save' ? t('wheresMyFile.saveIntro') : t('wheresMyFile.seasonIntro');

  // Доменный фолбэк, если ключа нет в словаре.
  const trOr = (key: MessageKey | undefined, fallback: string): string => {
    if (!key) return fallback;
    const value = t(key);
    return value === key ? fallback : value;
  };

  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/40">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 rounded-xl px-4 py-3 text-left text-sm font-medium text-neutral-200 transition-colors hover:bg-neutral-100/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
      >
        <FolderIcon />
        <span>{t('wheresMyFile.title')}</span>
        <ChevronIcon open={open} />
      </button>

      {open && (
        <div id={bodyId} className="border-t border-neutral-800 px-4 pb-4 pt-3">
          <p className="text-xs text-neutral-400">{intro}</p>

          <ul className="mt-3 grid gap-2 sm:grid-cols-3">
            {PLATFORM_TARGETS.map((p, i) => (
              <li
                key={p.id}
                className={`rounded-lg border border-neutral-800 bg-neutral-950/50 p-3 ${
                  i === 0 ? 'sm:col-span-3' : ''
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-neutral-200">
                    {trOr(PLATFORM_LABEL_KEYS[p.id], p.label)}
                  </span>
                  <span
                    className={`ml-auto shrink-0 rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${
                      p.verified
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {p.verified ? t('wheresMyFile.confirmed') : t('wheresMyFile.communityReported')}
                  </span>
                </div>
                <code className="mt-1.5 block break-all text-[11px] leading-relaxed text-neutral-300">
                  {p.basePath}
                </code>
                {p.note && (
                  <p className="mt-1.5 text-[11px] text-neutral-500">
                    {trOr(PLATFORM_NOTE_KEYS[p.id], p.note)}
                  </p>
                )}
              </li>
            ))}
          </ul>

          <p className="mt-3 text-xs text-amber-400">{t('wheresMyFile.steamWarning')}</p>
        </div>
      )}
    </div>
  );
}
