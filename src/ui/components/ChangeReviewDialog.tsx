import { useEffect, useRef, useState } from 'react';
import * as Dialog from './ModalDialog.tsx';
import { MODAL_LARGE } from '../lib/modalClasses.ts';
import type { ChangeSummary } from '../../domain/diff/changeSummary.ts';
import type {
  HealthIssue,
  HealthIssueCode,
  HealthReport,
} from '../../domain/health/healthCheck.ts';
import {
  PLATFORM_TARGETS,
  platformTarget,
  type PlatformId,
} from '../../domain/codec/platformTargets.ts';
import { useT, type MessageKey, type TranslationParams } from '../../i18n/index.ts';

type TFn = (key: MessageKey, params?: TranslationParams) => string;

// Platform labels and caveats live in the domain catalog; the Russian copy lives in the
// dictionary. Translate at the UI boundary, falling back to the domain string if a key
// ever goes missing.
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

const HEALTH_ISSUE_KEYS: Readonly<Record<HealthIssueCode, MessageKey>> = {
  saveRootNotObject: 'help.health.saveRootNotObject',
  missingDwellers: 'help.health.missingDwellers',
  duplicateIds: 'help.health.duplicateIds',
  missingVault: 'help.health.missingVault',
  nonFiniteResource: 'help.health.nonFiniteResource',
};

// Raw save-list names from the diff → dictionary keys (unknown names stay as-is).
const GUIDE_KEYS: Readonly<Record<string, MessageKey>> = {
  weapons: 'help.guide.weapons',
  outfits: 'help.guide.outfits',
  dwellers: 'help.guide.dwellers',
  pets: 'help.guide.pets',
  breeds: 'help.guide.breeds',
  junk: 'help.guide.junk',
};

const SECTION_KEYS: Readonly<Record<string, MessageKey>> = {
  dwellers: 'help.section.dwellers',
  vault: 'help.section.vault',
  specialTheme: 'help.section.specialTheme',
  MysteriousStranger: 'help.section.MysteriousStranger',
  unlockableMgr: 'help.section.unlockableMgr',
  survivalW: 'help.section.survivalW',
  dwellerSpawner: 'help.section.dwellerSpawner',
  ShopWindow: 'help.section.ShopWindow',
  timeMgr: 'help.section.timeMgr',
  taskMgr: 'help.section.taskMgr',
  DeathclawManager: 'help.section.DeathclawManager',
  BottleAndCappyMgrSerializeKey: 'help.section.BottleAndCappyMgrSerializeKey',
  dayToDayRewardMgr: 'help.section.dayToDayRewardMgr',
  completedQuestDataManager: 'help.section.completedQuestDataManager',
  questDataManager: 'help.section.questDataManager',
  objectiveMgr: 'help.section.objectiveMgr',
  deviceName: 'help.section.deviceName',
  appVersion: 'help.section.appVersion',
};

/** Translate a raw list/section name through `keys`, falling back to the raw name. */
function lookupLabel(t: TFn, keys: Readonly<Record<string, MessageKey>>, raw: string): string {
  const key = keys[raw];
  if (!key) return raw;
  const value = t(key);
  return value === key ? raw : value;
}

function trOr(t: TFn, key: MessageKey | undefined, fallback: string): string {
  if (!key) return fallback;
  const value = t(key);
  return value === key ? fallback : value;
}

// Pre-export change-review dialog and multi-file chooser: change summary, health report,
// and an independent checkbox per output file. The actual backup + export is owned by the caller.

interface ChangeReviewDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  summary: ChangeSummary | null;
  health: HealthReport | null;
  exporting: boolean;
  error: string | null;
  /** The working `.sav` file name, e.g. "Vault1.sav" - used in placement/revert copy. */
  fileName: string;

  // --- File chooser (each output is an independent, defaulted-on-but-optional file) ---
  includeSav: boolean;
  onIncludeSavChange: (value: boolean) => void;
  /** True when season data was edited - gates whether the `spd.dat`/`nvf.dat` row is offered. */
  seasonEdited: boolean;
  includeSeason: boolean;
  onIncludeSeasonChange: (value: boolean) => void;
  /** True for the bundled sandbox save - there is no user original, so backup is hidden. */
  isSandbox: boolean;
  /** True when an untouched original `.sav` exists to back up. */
  hasOriginal: boolean;
  includeBackup: boolean;
  onIncludeBackupChange: (value: boolean) => void;

  // --- Platform target ---
  /** Cross-platform target - informational; the exported bytes are identical. */
  platform: PlatformId;
  onPlatformChange: (id: PlatformId) => void;
  /** True when the browser supports "save in place" - the `.sav` opens a native save dialog. */
  saveInPlaceSupported: boolean;
}

// The change summary is collapsed to a few headline lines by default - the full per-dweller
// field-by-field detail is information overload in an export confirm. A "Show all changes"
// toggle reveals the granular history (added/removed names + every edited field) on demand.
function SummaryBody({ summary }: { summary: ChangeSummary | null }) {
  const [expanded, setExpanded] = useState(false);
  const t = useT();

  if (!summary || !summary.hasChanges) {
    return <p className="text-sm text-neutral-400">{t('dialogs.review.noChanges')}</p>;
  }

  const {
    dwellersAdded,
    dwellersRemoved,
    dwellersModified,
    roomsAdded,
    roomsRemoved,
    roomsModified,
    resourcesChanged,
    itemsChanged,
    boxesChanged,
    recipesAdded,
    recipesRemoved,
    guideChanged,
    inventoryDelta,
    otherChanges,
    otherChangesTruncated,
    otherSectionsChanged,
  } = summary;

  // "weapons +122 −1 · 3 seen" per changed Survival Guide list.
  const guideLine = (g: (typeof guideChanged)[number]): string =>
    [
      lookupLabel(t, GUIDE_KEYS, g.list),
      g.added > 0 ? `+${g.added}` : null,
      g.removed > 0 ? `−${g.removed}` : null,
      g.stateFlipped > 0 ? t('dialogs.review.countNewSeen', { count: g.stateFlipped }) : null,
    ]
      .filter((s): s is string => s !== null)
      .join(' ');

  // Condensed headline: dweller/room counts, resources, storage delta, other sections.
  const dwellerCounts = [
    dwellersAdded.length > 0
      ? t('dialogs.review.countAdded', { count: dwellersAdded.length })
      : null,
    dwellersRemoved.length > 0
      ? t('dialogs.review.countRemoved', { count: dwellersRemoved.length })
      : null,
    dwellersModified.length > 0
      ? t('dialogs.review.countEdited', { count: dwellersModified.length })
      : null,
  ].filter((s): s is string => s !== null);
  const roomCounts = [
    roomsAdded.length > 0 ? t('dialogs.review.countBuilt', { count: roomsAdded.length }) : null,
    roomsRemoved.length > 0
      ? t('dialogs.review.countRemoved', { count: roomsRemoved.length })
      : null,
    roomsModified.length > 0
      ? t('dialogs.review.countEdited', { count: roomsModified.length })
      : null,
  ].filter((s): s is string => s !== null);

  // Only the names + field changes are worth expanding for; counts already cover the headline.
  const hasDetail =
    dwellersAdded.length > 0 ||
    dwellersRemoved.length > 0 ||
    dwellersModified.length > 0 ||
    roomsAdded.length > 0 ||
    roomsRemoved.length > 0 ||
    roomsModified.length > 0 ||
    resourcesChanged.length > 0 ||
    itemsChanged.length > 0 ||
    boxesChanged.length > 0 ||
    recipesAdded.length > 0 ||
    recipesRemoved.length > 0 ||
    guideChanged.length > 0 ||
    otherChanges.length > 0;

  const CAP = 25;
  const capped = (ids: string[]): string =>
    ids.length <= CAP
      ? ids.join(', ')
      : `${ids.slice(0, CAP).join(', ')} ${t('dialogs.review.andMore', {
          count: ids.length - CAP,
        })}`;

  return (
    <div className="text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          {dwellerCounts.length > 0 && (
            <p className="text-neutral-300">
              {t('dialogs.review.dwellersLine', { counts: dwellerCounts.join(', ') })}
            </p>
          )}
          {roomCounts.length > 0 && (
            <p className="text-neutral-300">
              {t('dialogs.review.roomsLine', { counts: roomCounts.join(', ') })}
            </p>
          )}
          {resourcesChanged.length > 0 && (
            <p className="text-neutral-300">
              {t('dialogs.review.resourcesLine', {
                list: resourcesChanged.map((f) => `${f.label} ${f.before} → ${f.after}`).join(', '),
              })}
            </p>
          )}
          {(itemsChanged.length > 0 || boxesChanged.length > 0) && (
            <p className="text-neutral-300">
              {t('dialogs.review.itemsLine', {
                list: [...itemsChanged, ...boxesChanged]
                  .slice(0, 6)
                  .map((f) => `${f.label} ${f.before} → ${f.after}`)
                  .join(', '),
              })}
              {itemsChanged.length + boxesChanged.length > 6 &&
                ` ${t('dialogs.review.andMore', {
                  count: itemsChanged.length + boxesChanged.length - 6,
                })}`}
            </p>
          )}
          {recipesAdded.length > 0 && (
            <p className="text-neutral-300">
              {t('dialogs.review.recipesUnlockedLine', { count: recipesAdded.length })}
            </p>
          )}
          {recipesRemoved.length > 0 && (
            <p className="text-neutral-300">
              {t('dialogs.review.recipesRemovedLine', { count: recipesRemoved.length })}
            </p>
          )}
          {guideChanged.length > 0 && (
            <p className="text-neutral-300">
              {t('dialogs.review.guideLine', {
                list: guideChanged.map(guideLine).join(', '),
              })}
            </p>
          )}
          {inventoryDelta && (
            <p className="text-neutral-300">
              {t('dialogs.review.storageItems', {
                before: inventoryDelta.before,
                after: inventoryDelta.after,
              })}
            </p>
          )}
          {otherChanges.length > 0 && (
            <p className="text-neutral-400">
              {t(
                otherChanges.length === 1 && otherChangesTruncated === 0
                  ? 'dialogs.review.otherDataOne'
                  : 'dialogs.review.otherDataMany',
                {
                  sections: otherSectionsChanged
                    .map((section) => lookupLabel(t, SECTION_KEYS, section))
                    .join(', '),
                  count: `${otherChanges.length}${otherChangesTruncated > 0 ? '+' : ''}`,
                },
              )}
            </p>
          )}
        </div>
        {hasDetail && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
            className="shrink-0 rounded px-1.5 py-0.5 text-xs text-amber-300 hover:bg-neutral-800"
          >
            {expanded ? t('dialogs.review.hide') : t('dialogs.review.showAll')}
          </button>
        )}
      </div>

      {hasDetail && expanded && (
        <div className="mt-2 flex flex-col gap-2 border-t border-neutral-800 pt-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            {t('dialogs.review.changesHeading')}
          </p>
          {dwellersAdded.length > 0 && (
            <div>
              <p className="font-medium text-emerald-300">
                {t('dialogs.review.dwellersAdded', { count: dwellersAdded.length })}
              </p>
              <p className="text-xs text-neutral-400">
                {dwellersAdded.map((d) => d.name).join(', ')}
              </p>
            </div>
          )}
          {dwellersRemoved.length > 0 && (
            <div>
              <p className="font-medium text-red-300">
                {t('dialogs.review.dwellersRemoved', { count: dwellersRemoved.length })}
              </p>
              <p className="text-xs text-neutral-400">
                {dwellersRemoved.map((d) => d.name).join(', ')}
              </p>
            </div>
          )}
          {dwellersModified.length > 0 && (
            <div>
              <p className="font-medium text-amber-300">
                {t('dialogs.review.dwellersEdited', { count: dwellersModified.length })}
              </p>
              <ul className="mt-1 flex flex-col gap-1.5">
                {dwellersModified.map((d) => (
                  <li key={d.serializeId} className="rounded bg-neutral-950/60 px-2 py-1">
                    <span className="text-neutral-200">{d.name}</span>
                    <span className="text-neutral-400"> - </span>
                    <span className="text-xs text-neutral-400">
                      {d.fields.map((f) => `${f.label}: ${f.before} → ${f.after}`).join('; ')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {roomsAdded.length > 0 && (
            <div>
              <p className="font-medium text-emerald-300">
                {t('dialogs.review.roomsBuilt', { count: roomsAdded.length })}
              </p>
              <p className="text-xs text-neutral-400">{roomsAdded.join(', ')}</p>
            </div>
          )}
          {roomsRemoved.length > 0 && (
            <div>
              <p className="font-medium text-red-300">
                {t('dialogs.review.roomsRemoved', { count: roomsRemoved.length })}
              </p>
              <p className="text-xs text-neutral-400">{roomsRemoved.join(', ')}</p>
            </div>
          )}
          {roomsModified.length > 0 && (
            <div>
              <p className="font-medium text-amber-300">
                {t('dialogs.review.roomsEdited', { count: roomsModified.length })}
              </p>
              <ul className="mt-1 flex flex-col gap-1.5">
                {roomsModified.map((r) => (
                  <li key={r.label} className="rounded bg-neutral-950/60 px-2 py-1">
                    <span className="text-neutral-200">{r.label}</span>
                    <span className="text-neutral-400"> - </span>
                    <span className="text-xs text-neutral-400">
                      {r.fields.map((f) => `${f.label}: ${f.before} → ${f.after}`).join('; ')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {(itemsChanged.length > 0 || boxesChanged.length > 0) && (
            <div>
              <p className="font-medium text-amber-300">{t('dialogs.review.itemCountsChanged')}</p>
              <p className="text-xs text-neutral-400">
                {[...itemsChanged, ...boxesChanged]
                  .map((f) => `${f.label}: ${f.before} → ${f.after}`)
                  .join(', ')}
              </p>
            </div>
          )}
          {recipesAdded.length > 0 && (
            <div>
              <p className="font-medium text-emerald-300">
                {t('dialogs.review.recipesUnlocked', { count: recipesAdded.length })}
              </p>
              <p className="text-xs text-neutral-400">{capped(recipesAdded)}</p>
            </div>
          )}
          {recipesRemoved.length > 0 && (
            <div>
              <p className="font-medium text-red-300">
                {t('dialogs.review.recipesRemoved', { count: recipesRemoved.length })}
              </p>
              <p className="text-xs text-neutral-400">{capped(recipesRemoved)}</p>
            </div>
          )}
          {guideChanged.length > 0 && (
            <div>
              <p className="font-medium text-amber-300">{t('dialogs.review.guideChanged')}</p>
              <p className="text-xs text-neutral-400">{guideChanged.map(guideLine).join(', ')}</p>
            </div>
          )}
          {otherChanges.length > 0 && (
            <div>
              <p className="font-medium text-amber-300">{t('dialogs.review.otherFieldsChanged')}</p>
              <ul className="mt-1 flex flex-col gap-0.5 text-xs text-neutral-400">
                {otherChanges.map((c) => (
                  <li key={c.path}>
                    <span className="font-mono text-neutral-300">{c.path}</span>: {c.before} →{' '}
                    {c.after}
                  </li>
                ))}
                {otherChangesTruncated > 0 && (
                  <li className="text-neutral-500">
                    {t('dialogs.review.andMorePlain', { count: otherChangesTruncated })}
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const FILE_ROW = 'flex gap-2 rounded bg-neutral-950/40 px-3 py-2';
const FILE_CHECKBOX = 'mt-0.5 accent-amber-500';

export function ChangeReviewDialog({
  open,
  onClose,
  onConfirm,
  summary,
  health,
  exporting,
  error,
  fileName,
  includeSav,
  onIncludeSavChange,
  seasonEdited,
  includeSeason,
  onIncludeSeasonChange,
  isSandbox,
  hasOriginal,
  includeBackup,
  onIncludeBackupChange,
  platform,
  onPlatformChange,
  saveInPlaceSupported,
}: ChangeReviewDialogProps) {
  const t = useT();
  const issues = health?.issues ?? [];
  const target = platformTarget(platform);
  const base = fileName.replace(/\.sav$/i, '');
  // A sandbox baseline has no user original to protect, so the backup is neither shown nor counted.
  const canBackup = hasOriginal && !isSandbox;

  // "Select everything" master toggle. It spans only the files actually on offer (the season
  // pair appears only after a season edit; the backup only when there's an original to copy),
  // and shows the indeterminate (mixed) state when some - but not all - are ticked.
  const availableCount = 1 + (seasonEdited ? 1 : 0) + (canBackup ? 1 : 0);
  const selectedCount =
    (includeSav ? 1 : 0) +
    (seasonEdited && includeSeason ? 1 : 0) +
    (canBackup && includeBackup ? 1 : 0);
  const allSelected = selectedCount === availableCount;
  const nothingSelected = selectedCount === 0;

  const selectAllRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = selectedCount > 0 && !allSelected;
    }
  }, [selectedCount, allSelected]);

  const setAll = (value: boolean): void => {
    onIncludeSavChange(value);
    if (seasonEdited) onIncludeSeasonChange(value);
    if (canBackup) onIncludeBackupChange(value);
  };

  // Health issues are built once by the store, so translate them here via their stable
  // code (the English `message` stays as the fallback).
  const issueText = (issue: HealthIssue): string => {
    if (!issue.code) return issue.message;
    const key = HEALTH_ISSUE_KEYS[issue.code];
    const text = t(key, issue.params);
    return text === key ? issue.message : text;
  };

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content className={`${MODAL_LARGE} p-5`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-base font-semibold">
                {t('dialogs.review.title')}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs text-neutral-400">
                {t('dialogs.review.description')}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={t('dialogs.close')}
              className="rounded px-2 py-1 text-neutral-400 hover:text-neutral-100"
            >
              ✕
            </Dialog.Close>
          </div>

          <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
            <SummaryBody summary={summary} />

            {issues.length > 0 && (
              <div className="mt-4 border-t border-neutral-800 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                  {t('dialogs.review.saveHealth')}
                </p>
                <ul className="mt-1 flex flex-col gap-1 text-sm">
                  {issues.map((issue, i) => (
                    <li
                      key={i}
                      className={issue.severity === 'error' ? 'text-red-300' : 'text-amber-300'}
                    >
                      {issue.severity === 'error' ? '⛔ ' : '⚠ '}
                      {issueText(issue)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-4 border-t border-neutral-800 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                {t('dialogs.review.whatToSave')}
              </p>

              {availableCount > 1 && (
                <label className="mt-2 flex items-center gap-2 px-3 text-sm">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) => setAll(e.target.checked)}
                    className="accent-amber-500"
                  />
                  <span className="text-neutral-200">{t('dialogs.review.saveEverything')}</span>
                  <span className="text-xs text-neutral-500">
                    {t('dialogs.review.recommended')}
                  </span>
                </label>
              )}

              <div className="mt-2 flex flex-col gap-2">
                <label className={FILE_ROW}>
                  <input
                    type="checkbox"
                    checked={includeSav}
                    onChange={(e) => onIncludeSavChange(e.target.checked)}
                    className={FILE_CHECKBOX}
                  />
                  <span className="text-sm">
                    <span className="text-neutral-200">{t('dialogs.review.vaultSave')}</span>{' '}
                    <code className="text-neutral-400">{fileName}</code>
                    <span className="mt-0.5 block text-xs text-neutral-400">
                      {t('dialogs.review.vaultSaveDesc')}
                      {saveInPlaceSupported && ` ${t('dialogs.review.vaultSaveInPlace')}`}
                    </span>
                  </span>
                </label>

                {seasonEdited && (
                  <label className={FILE_ROW}>
                    <input
                      type="checkbox"
                      checked={includeSeason}
                      onChange={(e) => onIncludeSeasonChange(e.target.checked)}
                      className={FILE_CHECKBOX}
                    />
                    <span className="text-sm">
                      <span className="text-neutral-200">{t('dialogs.review.seasonProgress')}</span>{' '}
                      <code className="text-neutral-400">spd.dat</code>
                      <span className="text-neutral-500"> + </span>
                      <code className="text-neutral-400">nvf.dat</code>
                      <span className="mt-0.5 block text-xs text-neutral-400">
                        {t('dialogs.review.seasonDesc')}
                      </span>
                    </span>
                  </label>
                )}

                {canBackup && (
                  <label className={FILE_ROW}>
                    <input
                      type="checkbox"
                      checked={includeBackup}
                      onChange={(e) => onIncludeBackupChange(e.target.checked)}
                      className={FILE_CHECKBOX}
                    />
                    <span className="text-sm">
                      <span className="text-neutral-200">{t('dialogs.review.backup')}</span>{' '}
                      <code className="text-neutral-400">{base}.backup-…sav</code>
                      <span className="mt-0.5 block text-xs text-neutral-400">
                        {t('dialogs.review.backupDesc')}
                      </span>
                    </span>
                  </label>
                )}

                {isSandbox && (
                  <p className="px-3 text-xs text-neutral-500">{t('dialogs.review.sandboxNote')}</p>
                )}
              </div>

              {canBackup && includeBackup && (
                <div className="mt-2 rounded border border-neutral-800 bg-neutral-950/60 px-3 py-2 text-xs text-neutral-400">
                  <p className="font-medium text-neutral-300">{t('dialogs.review.revertTitle')}</p>
                  <p className="mt-0.5">
                    {t('dialogs.review.revertIntro')}{' '}
                    <code className="text-neutral-300">{fileName}</code>
                    {t('dialogs.review.revertAfterFile')}{' '}
                    <code className="text-neutral-300">.backup-&lt;date&gt;</code>
                    {t('dialogs.review.revertPartOfName')}{' '}
                    <code className="text-neutral-300">{fileName}</code>
                    {t('dialogs.review.revertTail')}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 border-t border-neutral-800 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                {t('dialogs.review.whereTitle')}
              </p>
              <p className="mt-1 text-xs text-neutral-400">{t('dialogs.review.whereIntro')}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PLATFORM_TARGETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={platform === p.id}
                    onClick={() => onPlatformChange(p.id)}
                    className={`rounded border px-2.5 py-1 text-xs ${
                      platform === p.id
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                        : 'border-neutral-700 text-neutral-300 hover:bg-neutral-800'
                    }`}
                  >
                    {trOr(t, PLATFORM_LABEL_KEYS[p.id], p.label)}
                  </button>
                ))}
              </div>
              <div className="mt-2 rounded bg-neutral-950/60 px-3 py-2 text-xs">
                <code className="break-all text-neutral-300">{target.basePath}</code>
                <span className="mt-1 block text-neutral-500">
                  {t('dialogs.review.folderHolds')}{' '}
                  <code className="text-neutral-400">{fileName}</code>,{' '}
                  <code className="text-neutral-400">spd.dat</code>
                  {t('dialogs.review.folderAnd')}
                  <code className="text-neutral-400">nvf.dat</code>.
                </span>
                {!target.verified && (
                  <span className="mt-1 block text-amber-400">
                    {t('dialogs.review.communityReported')}{' '}
                    {target.note && trOr(t, PLATFORM_NOTE_KEYS[target.id], target.note)}
                  </span>
                )}
              </div>
              {(target.id === 'pc' || target.id === 'steamdeck') && (
                <p className="mt-2 text-xs text-amber-400">{t('dialogs.review.steamWarning')}</p>
              )}
            </div>
          </div>

          {saveInPlaceSupported && includeSav && (
            <p className="mt-3 text-xs text-neutral-400">
              {t('dialogs.review.inPlaceBefore')} <code className="text-neutral-300">.sav</code>
              {t('dialogs.review.inPlaceMiddle')}{' '}
              <code className="text-neutral-300">Vault&lt;N&gt;.sav</code>
              {t('dialogs.review.inPlaceAfter')}
              {(seasonEdited || canBackup) && ` ${t('dialogs.review.inPlaceOtherFiles')}`}
            </p>
          )}

          {error && (
            <p className="mt-3 text-sm text-red-400" role="alert">
              {error}
            </p>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded px-3 py-1.5 text-sm text-neutral-400 hover:text-neutral-100"
            >
              {t('dialogs.cancel')}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={exporting || nothingSelected}
              className="rounded bg-amber-500 px-4 py-1.5 text-sm font-medium text-[#171717] transition-colors hover:bg-amber-400 disabled:opacity-50"
            >
              {exporting ? t('dialogs.exporting') : t('dialogs.export')}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
