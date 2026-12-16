import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  selectCanRedo,
  selectCanUndo,
  selectRedoLabel,
  selectUndoLabel,
  useSaveStore,
} from '../../state/saveStore.ts';
import { useUIStore } from '../../state/uiStore.ts';
import { useGameData } from '../hooks/useGameData.ts';
import { computePopulationCap } from '../../domain/selectors/vaultSelectors.ts';
import { ExportDialog } from './ExportDialog.tsx';
import { HistoryPanel } from './HistoryPanel.tsx';
import { LanguageToggle } from './LanguageToggle.tsx';
import { FontSizeToggle } from './FontSizeToggle.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';
import { useT } from '../../i18n/index.ts';
import { assetUrl } from '../../domain/gamedata/assetBase.ts';

// Верхняя панель: файл, состояние правок, отмена/повтор и экспорт.
// Экспорт открывает общий ExportDialog, undo/redo также на Ctrl/Cmd+Z и Ctrl/Cmd+Y.

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950';

const BTN = `inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-neutral-300 transition-colors hover:bg-neutral-100/[0.07] hover:text-neutral-50 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent ${FOCUS}`;

const SECONDARY = `inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-100/10 bg-neutral-100/[0.03] px-3 text-xs font-medium text-neutral-200 transition-colors hover:border-neutral-100/20 hover:bg-neutral-100/[0.07] ${FOCUS}`;

const PRIMARY = `inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-b from-amber-400 to-amber-500 px-4 text-xs font-semibold text-[#171717] shadow-lg shadow-amber-500/25 transition-all hover:from-amber-300 hover:to-amber-400 hover:shadow-amber-500/40 active:translate-y-px disabled:opacity-50 ${FOCUS}`;

const GROUP =
  'flex items-center gap-0.5 rounded-lg border border-neutral-100/10 bg-neutral-100/[0.03] p-0.5';

function StrokeIcon({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ?? 'h-4 w-4'}
    >
      {children}
    </svg>
  );
}

function UndoIcon() {
  return (
    <StrokeIcon>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
    </StrokeIcon>
  );
}

function RedoIcon() {
  return (
    <StrokeIcon>
      <path d="m15 14 5-5-5-5" />
      <path d="M20 9H10a6 6 0 0 0 0 12h3" />
    </StrokeIcon>
  );
}

function HistoryIcon() {
  return (
    <StrokeIcon>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </StrokeIcon>
  );
}

function FileIcon() {
  return (
    <StrokeIcon className="h-3.5 w-3.5">
      <path d="M14 3v5h5" />
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    </StrokeIcon>
  );
}

function UploadIcon() {
  return (
    <StrokeIcon>
      <path d="M12 15V3" />
      <path d="m7 8 5-5 5 5" />
      <path d="M5 21h14" />
    </StrokeIcon>
  );
}

function DownloadIcon() {
  return (
    <StrokeIcon>
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 21h14" />
    </StrokeIcon>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="h-4 w-4">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.27-.01-1.18-.02-2.14-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.4-5.25 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

export function TopBar() {
  const t = useT();
  const status = useSaveStore((s) => s.status);
  const fileName = useSaveStore((s) => s.fileName);
  const metadata = useSaveStore((s) => s.health?.metadata ?? null);
  const save = useSaveStore((s) => s.save);
  const { data: gameData } = useGameData();
  const populationCap = useMemo(
    () => (save && gameData ? computePopulationCap(save, gameData.roomCapacity) : null),
    [save, gameData],
  );
  const edited = useSaveStore((s) => s.past.length > 0);
  const canUndo = useSaveStore(selectCanUndo);
  const canRedo = useSaveStore(selectCanRedo);
  const undoLabel = useSaveStore(selectUndoLabel);
  const redoLabel = useSaveStore(selectRedoLabel);
  const undo = useSaveStore((s) => s.undo);
  const redo = useSaveStore((s) => s.redo);
  const clear = useSaveStore((s) => s.clear);
  const openExport = useUIStore((s) => s.openExport);

  const [historyOpen, setHistoryOpen] = useState(false);
  const hasSave = status === 'loaded';

  useEffect(() => {
    if (!hasSave) return;
    const onKeyDown = (e: KeyboardEvent): void => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasSave, undo, redo]);

  return (
    <header className="relative z-20 border-b border-neutral-100/[0.06] bg-neutral-950/80 backdrop-blur-xl">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={assetUrl('favicon.svg')}
            alt=""
            aria-hidden="true"
            className="h-9 w-9 shrink-0"
          />
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold leading-tight tracking-tight text-neutral-50">
              {t('app.title')}
            </h1>
          </div>
        </div>

        {hasSave && (
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-neutral-100/10 bg-neutral-100/[0.03] px-3 py-1.5 text-xs">
            <span className="flex min-w-0 items-center gap-1.5">
              <FileIcon />
              <span className="max-w-44 truncate text-neutral-200">{fileName}</span>
            </span>
            {metadata && (
              <span className="hidden text-neutral-400 lg:inline">
                {populationCap !== null
                  ? t('topbar.vaultSummaryCap', {
                      vault: metadata.vaultName ?? '',
                      count: metadata.dwellerCount ?? 0,
                      cap: populationCap ?? 0,
                    })
                  : t('topbar.vaultSummary', {
                      vault: metadata.vaultName ?? '',
                      count: metadata.dwellerCount ?? 0,
                    })}
              </span>
            )}
            {edited && (
              <span className="flex items-center gap-1 text-amber-300">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                {t('topbar.unsaved')}
              </span>
            )}
          </div>
        )}

        <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
          <LanguageToggle />
          <ThemeToggle />
          <FontSizeToggle />
          <a
            href="https://github.com/rezzocrypt/shelter-editor"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('topbar.githubTitle')}
            title={t('topbar.githubTitle')}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100/[0.07] hover:text-neutral-50 ${FOCUS}`}
          >
            <GitHubIcon />
          </a>

          {hasSave && (
            <>
              <div className={GROUP}>
                <button
                  type="button"
                  className={BTN}
                  onClick={undo}
                  disabled={!canUndo}
                  title={
                    canUndo
                      ? t('topbar.undoTitle', { label: undoLabel ?? '' })
                      : t('topbar.undoEmpty')
                  }
                >
                  <UndoIcon />
                  {t('topbar.undo')}
                </button>
                <button
                  type="button"
                  className={BTN}
                  onClick={redo}
                  disabled={!canRedo}
                  title={
                    canRedo
                      ? t('topbar.redoTitle', { label: redoLabel ?? '' })
                      : t('topbar.redoEmpty')
                  }
                >
                  <RedoIcon />
                  {t('topbar.redo')}
                </button>
                <button
                  type="button"
                  className={BTN}
                  onClick={() => setHistoryOpen(true)}
                  title={t('topbar.historyTitle')}
                >
                  <HistoryIcon />
                  {t('topbar.history')}
                </button>
              </div>
              <button type="button" className={SECONDARY} onClick={clear}>
                <UploadIcon />
                {t('topbar.loadFile')}
              </button>
              <button type="button" onClick={openExport} className={PRIMARY}>
                <DownloadIcon />
                {t('topbar.export')}
              </button>
            </>
          )}
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-amber-500/25 to-transparent" />

      <HistoryPanel open={historyOpen} onClose={() => setHistoryOpen(false)} />
      <ExportDialog />
    </header>
  );
}
