import { useMemo } from 'react';
import {
  hairLabel,
  hairOptions,
  type GameData,
  type HairKind,
} from '../../../domain/gamedata/gameData.ts';
import { useT } from '../../../i18n/index.ts';

// Hair / facial-hair picker (`hair`/`faceMask`): gender-filtered options keep the current
// value; `allowNone` clears the key; without game data it falls back to a text input.

interface HairPickerProps {
  label: string;
  kind: HairKind;
  value: string | null;
  gender?: number | undefined;
  gameData: GameData | null;
  onCommit: (value: string | null) => void;
  allowNone?: boolean;
  className?: string;
}

const NONE = '__none__';

export function HairPicker({
  label,
  kind,
  value,
  gender,
  gameData,
  onCommit,
  allowNone = false,
  className,
}: HairPickerProps) {
  const t = useT();
  const current = value ?? '';

  const options = useMemo(() => {
    if (!gameData) return [];
    const base = hairOptions(gameData, kind, gender);
    // Ensure the current value is selectable even if filtered out of the catalog list.
    if (current && !base.some((o) => o.value === current)) {
      return [{ value: current, label: hairLabel(gameData, current), sortId: -1 }, ...base];
    }
    return base;
  }, [gameData, kind, gender, current]);

  const fieldClass =
    'rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm text-neutral-100';

  if (!gameData) {
    return (
      <label className={`flex flex-col gap-0.5 ${className ?? ''}`}>
        <span className="text-[11px] uppercase tracking-wide text-neutral-400">{label}</span>
        <input
          type="text"
          aria-label={label}
          value={current}
          placeholder={allowNone ? t('hair.nonePlaceholder') : ''}
          spellCheck={false}
          onChange={(e) => {
            const next = e.target.value.trim();
            onCommit(allowNone && next === '' ? null : next);
          }}
          className={fieldClass}
        />
      </label>
    );
  }

  return (
    <label className={`flex flex-col gap-0.5 ${className ?? ''}`}>
      <span className="text-[11px] uppercase tracking-wide text-neutral-400">{label}</span>
      <select
        aria-label={label}
        value={current === '' ? NONE : current}
        onChange={(e) => {
          const v = e.target.value;
          onCommit(v === NONE ? null : v);
        }}
        className={fieldClass}
      >
        {(allowNone || current === '') && <option value={NONE}>{t('dwellerCommon.none')}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
