import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { InfoTooltip } from '../InfoTooltip.tsx';
import { useT, type MessageKey } from '../../../i18n/index.ts';

// ARGB color editor: save stores colors as uint32 0xAARRGGBB; offers curated swatches plus an exact
// custom RGB/alpha/hex picker. Swatches are approximate (game palette not extracted); edits apply via onCommit.

interface ColorFieldProps {
  label: string;
  value: number; // uint32 ARGB (0xAARRGGBB)
  onCommit: (value: number) => void;
  /** Optional live-preview callback during native-picker drag (before commit); lets a parent recolor a preview
   *  without touching the store. The committed value still flows through `onCommit` on blur. */
  onPreview?: (value: number) => void;
  /** Optional in-game help shown as an info tooltip beside the label. */
  help?: ReactNode;
  className?: string;
}

interface Argb {
  a: number;
  r: number;
  g: number;
  b: number;
}

const toArgb = (n: number): Argb => ({
  a: (n >>> 24) & 0xff,
  r: (n >>> 16) & 0xff,
  g: (n >>> 8) & 0xff,
  b: n & 0xff,
});

const fromArgb = ({ a, r, g, b }: Argb): number => ((a << 24) | (r << 16) | (g << 8) | b) >>> 0;

const hex2 = (n: number): string => n.toString(16).padStart(2, '0');
const toHex8 = (n: number): string => n.toString(16).padStart(8, '0').toUpperCase();
const toRgbCss = ({ r, g, b }: Argb): string => `#${hex2(r)}${hex2(g)}${hex2(b)}`;
const toRgbaCss = ({ a, r, g, b }: Argb): string => `rgba(${r},${g},${b},${(a / 255).toFixed(3)})`;

/** Parse "#AARRGGBB" / "AARRGGBB" / "#RRGGBB" (alpha defaults to FF) → uint32, or null. */
function parseHex(input: string): number | null {
  const hex = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(hex)) return (0xff000000 | parseInt(hex, 16)) >>> 0;
  if (/^[0-9a-fA-F]{8}$/.test(hex)) return parseInt(hex, 16) >>> 0;
  return null;
}

// Curated quick-pick palette (RGB; alpha is preserved from the current value).
const SWATCHES: ReadonlyArray<{ nameKey: MessageKey; rgb: number }> = [
  { nameKey: 'forms.swatch.white', rgb: 0xffffff },
  { nameKey: 'forms.swatch.lightGray', rgb: 0xc8c8c8 },
  { nameKey: 'forms.swatch.gray', rgb: 0x808080 },
  { nameKey: 'forms.swatch.black', rgb: 0x000000 },
  { nameKey: 'forms.swatch.fairSkin', rgb: 0xf2c9a0 },
  { nameKey: 'forms.swatch.tanSkin', rgb: 0xc68642 },
  { nameKey: 'forms.swatch.brown', rgb: 0x6b4423 },
  { nameKey: 'forms.swatch.blonde', rgb: 0xe6c66e },
  { nameKey: 'forms.swatch.red', rgb: 0xc0392b },
  { nameKey: 'forms.swatch.green', rgb: 0x27ae60 },
  { nameKey: 'forms.swatch.blue', rgb: 0x2e6fb5 },
  { nameKey: 'forms.swatch.amber', rgb: 0xf0a020 },
];

export function ColorField({
  label,
  value,
  onCommit,
  onPreview,
  help,
  className,
}: ColorFieldProps) {
  const t = useT();
  const argb = toArgb(value);
  const [hexText, setHexText] = useState(toHex8(value));
  const [lastValue, setLastValue] = useState(value);
  // The native color picker fires onChange on every pointer move while open. We
  // buffer those locally (cheap, ColorField-only render) and commit to the global
  // store once on blur - otherwise each micro-movement clones the whole save, runs
  // a health check, and pushes an undo step, which makes the picker crawl.
  const [rgbDraft, setRgbDraft] = useState<string | null>(null);

  // Re-sync the hex buffer when `value` changes outside this field (adjust state
  // during render, not in an effect).
  if (value !== lastValue) {
    setLastValue(value);
    setHexText(toHex8(value));
    setRgbDraft(null);
  }

  // While dragging, preview the draft RGB (keeping current alpha); otherwise the
  // committed value.
  const previewArgb: Argb =
    rgbDraft !== null
      ? {
          a: argb.a,
          r: parseInt(rgbDraft.slice(1, 3), 16),
          g: parseInt(rgbDraft.slice(3, 5), 16),
          b: parseInt(rgbDraft.slice(5, 7), 16),
        }
      : argb;

  const commitArgb = (next: Argb): void => {
    const n = fromArgb(next);
    if (n !== value) onCommit(n);
  };

  const commitHex = (raw: string): void => {
    const parsed = parseHex(raw);
    if (parsed === null) {
      setHexText(toHex8(value)); // revert invalid
      return;
    }
    setHexText(toHex8(parsed));
    if (parsed !== value) onCommit(parsed);
  };

  // Buffer the picker's live value and, if a parent wants live feedback, hand it the
  // would-be ARGB (current alpha + dragged RGB) without committing to the store.
  const onRgbDrag = (css: string): void => {
    setRgbDraft(css);
    if (onPreview) {
      const r = parseInt(css.slice(1, 3), 16);
      const g = parseInt(css.slice(3, 5), 16);
      const b = parseInt(css.slice(5, 7), 16);
      onPreview(fromArgb({ ...argb, r, g, b }));
    }
  };

  // Commit the buffered draft (on blur / picker close), then clear it.
  const commitRgbDraft = (): void => {
    if (rgbDraft === null) return;
    const r = parseInt(rgbDraft.slice(1, 3), 16);
    const g = parseInt(rgbDraft.slice(3, 5), 16);
    const b = parseInt(rgbDraft.slice(5, 7), 16);
    setRgbDraft(null);
    commitArgb({ ...argb, r, g, b });
  };

  const onHexKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter') e.currentTarget.blur();
  };

  return (
    <div className={`flex flex-col gap-1 ${className ?? ''}`}>
      <span className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-neutral-400">
        {label}
        {help && (
          <InfoTooltip text={help} label={t('forms.about', { label: label.toLowerCase() })} />
        )}
      </span>
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="h-7 w-7 shrink-0 rounded border border-neutral-600"
          style={{ backgroundColor: toRgbaCss(previewArgb) }}
        />
        <input
          type="color"
          aria-label={t('forms.color.rgbLabel', { label })}
          value={toRgbCss(previewArgb)}
          onChange={(e) => onRgbDrag(e.target.value)}
          onBlur={commitRgbDraft}
          className="h-7 w-8 shrink-0 cursor-pointer rounded border border-neutral-700 bg-neutral-900"
        />
        <input
          type="text"
          aria-label={t('forms.color.hexLabel', { label })}
          value={hexText}
          spellCheck={false}
          onChange={(e) => setHexText(e.target.value)}
          onBlur={(e) => commitHex(e.target.value)}
          onKeyDown={onHexKeyDown}
          className="w-24 rounded border border-neutral-700 bg-neutral-950 px-2 py-1 font-mono text-xs uppercase tracking-tight text-neutral-100"
        />
        <label className="flex items-center gap-1 text-[11px] text-neutral-400">
          α
          <input
            type="number"
            aria-label={t('forms.color.alphaLabel', { label })}
            min={0}
            max={255}
            value={argb.a}
            onChange={(e) => {
              const a = Math.min(255, Math.max(0, Math.trunc(Number(e.target.value) || 0)));
              commitArgb({ ...argb, a });
            }}
            className="w-14 rounded border border-neutral-700 bg-neutral-950 px-1 py-1 text-center text-xs tabular-nums text-neutral-100"
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-1">
        {SWATCHES.map((s) => (
          <button
            key={s.nameKey}
            type="button"
            title={t(s.nameKey)}
            aria-label={t('forms.color.swatchAria', { label, name: t(s.nameKey) })}
            onClick={() =>
              commitArgb({
                a: argb.a, // keep current alpha; the swatch only sets RGB
                r: (s.rgb >>> 16) & 0xff,
                g: (s.rgb >>> 8) & 0xff,
                b: s.rgb & 0xff,
              })
            }
            className="h-5 w-5 rounded border border-neutral-600"
            style={{ backgroundColor: `#${s.rgb.toString(16).padStart(6, '0')}` }}
          />
        ))}
      </div>
    </div>
  );
}
