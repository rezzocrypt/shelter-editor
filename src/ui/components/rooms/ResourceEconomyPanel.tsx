import type { EconomyStatus, ResourceLine } from '../../../domain/selectors/advisorSelectors.ts';
import { currentLocale, useT, type MessageKey } from '../../../i18n/index.ts';
import { SectionToggle } from './SectionToggle.tsx';

// Read-only per-resource economy strip at the top of the Rooms map: cards show the net rate
// tinted by status, with the stock/production/usage breakdown in the hover tooltip.

const STATUS_CARD: Record<EconomyStatus, string> = {
  ok: 'border-green-600/40 bg-green-500/5',
  warn: 'border-amber-500/50 bg-amber-500/10',
  deficit: 'border-red-500/50 bg-red-500/10',
};
const STATUS_DOT: Record<EconomyStatus, string> = {
  ok: 'bg-green-500',
  warn: 'bg-amber-400',
  deficit: 'bg-red-500',
};
const STATUS_LABEL_KEY: Record<EconomyStatus, MessageKey> = {
  ok: 'rooms.economy.surplus',
  warn: 'rooms.economy.thin',
  deficit: 'rooms.economy.deficit',
};

const fmt = (n: number): string =>
  n === 0
    ? '0'
    : n.toLocaleString(currentLocale() === 'ru' ? 'ru-RU' : 'en-US', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });
const signed = (n: number): string => `${n >= 0 ? '+' : ''}${fmt(n)}`;

export function ResourceEconomyPanel({
  resources,
  collapsed = false,
  onToggleCollapsed,
}: {
  resources: ResourceLine[];
  /** Collapse the strip to its header line (more vertical room for the grid). */
  collapsed?: boolean;
  /** Wire the header's collapse toggle; omitted = plain static header. */
  onToggleCollapsed?: () => void;
}) {
  const t = useT();
  // Collapsed, surface any deficit/thin resource in the header so shrinking the strip
  // never hides a problem entirely.
  const troubled = resources.filter((r) => r.status !== 'ok');
  const hint =
    collapsed && troubled.length > 0
      ? troubled
          .map((r) => `${r.resource}: ${t(STATUS_LABEL_KEY[r.status]).toLowerCase()}`)
          .join(' · ')
      : undefined;
  return (
    <section>
      {onToggleCollapsed ? (
        <div className="mb-1.5">
          <SectionToggle
            label={t('rooms.economy.title')}
            collapsed={collapsed}
            onToggle={onToggleCollapsed}
            {...(hint ? { hint } : {})}
          />
        </div>
      ) : (
        <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-400">
          {t('rooms.economy.title')}
        </h3>
      )}
      {collapsed ? null : (
        <div className="flex flex-wrap gap-1.5">
          {resources.map((line) => (
            <div
              key={line.resource}
              className={`min-w-[7rem] flex-1 rounded border px-2 py-1.5 ${STATUS_CARD[line.status]}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-xs font-medium text-neutral-200">
                  {line.resource}
                </span>
                <span className="flex items-center gap-1 text-[10px] text-neutral-400">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[line.status]}`}
                    aria-hidden
                  />
                  {t(STATUS_LABEL_KEY[line.status])}
                </span>
              </div>
              <div
                className={`mt-0.5 text-base font-semibold leading-none tabular-nums ${
                  line.net < 0 ? 'text-red-400' : 'text-green-400'
                }`}
              >
                {signed(line.net)}
                <span className="ml-0.5 text-[10px] font-normal text-neutral-500">
                  {t('rooms.economy.netPerMin')}
                </span>
              </div>
              <dl className="mt-1.5 grid grid-cols-3 gap-x-1 text-[10px] leading-tight">
                <Metric label={t('rooms.economy.stock')} value={Math.round(line.stock)} />
                <Metric label={t('rooms.economy.prod')} value={fmt(line.production)} />
                <Metric label={t('rooms.economy.use')} value={fmt(line.consumption)} />
              </dl>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt className="text-neutral-500">{label}</dt>
      <dd className="tabular-nums text-neutral-300">{value}</dd>
    </div>
  );
}
