'use client';

import Swatch from '@/components/Swatch';
import PinButton from '@/components/targets/PinButton';
import { h, stepHours } from '@/lib/targets-view';
import { CATEGORY_LABEL, HARD_FLOOR, type Category } from '@/types/logi';

const STEP =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-line-strong text-xl leading-none transition active:scale-[0.95] disabled:opacity-40';

/** One category of the 89h week: name, less, hours, more. */
export default function HourRow({
  category,
  value,
  bounds,
  pinned,
  derived,
  canPin,
  disabled,
  onChange,
  onTogglePin,
}: {
  category: Category;
  value: number;
  bounds: { min: number; max: number };
  pinned: boolean;
  /** The other three are pinned, so this number is the rest: read-only. */
  derived: boolean;
  canPin: boolean;
  disabled: boolean;
  onChange: (v: number) => void;
  onTogglePin: () => void;
}) {
  const label = CATEGORY_LABEL[category];
  const floor = HARD_FLOOR[category] ?? 0;
  const note = pinned ? 'pinned' : derived ? 'the rest' : floor > 0 && value <= floor + 0.05 ? 'lowest' : null;
  const off = disabled || pinned || derived;
  const step = (dir: -1 | 1) => stepHours(value, dir, bounds);

  return (
    <div className="flex min-h-16 items-center gap-2 border-t border-line">
      <Swatch category={category} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{label}</span>
        {note ? <span className="text-xs text-ink-soft">{note}</span> : null}
      </span>
      <PinButton pinned={pinned} canPin={canPin} disabled={disabled || derived} label={label} onClick={onTogglePin} />
      <button
        type="button"
        aria-label={`Less ${label}`}
        disabled={off || step(-1) >= value}
        onClick={() => onChange(step(-1))}
        className={STEP}
      >
        {'\u2212'}
      </button>
      <span aria-live="polite" className="w-[52px] shrink-0 text-center text-lg tabular-nums">
        {h(value)}
      </span>
      <button
        type="button"
        aria-label={`More ${label}`}
        disabled={off || step(1) <= value}
        onClick={() => onChange(step(1))}
        className={STEP}
      >
        +
      </button>
    </div>
  );
}
