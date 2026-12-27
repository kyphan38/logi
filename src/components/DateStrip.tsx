'use client';

// ---------------------------------------------------------------------------
// logi - Day picker on History > Day
//
// A FIXED 7-column grid: the exact week (Mon to Sun) holding the selected day.
// No `overflow-x` anywhere, so the page never sways sideways. Weeks change with
// two arrow buttons, not swipes.
// ---------------------------------------------------------------------------
import { mondayOf } from '@/lib/range';
import { addDays } from '@/lib/timeline';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function toDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** "21 - 27 Dec", across months "28 Dec - 3 Jan". */
export function weekSpan(monday: string): string {
  const a = toDate(monday);
  const b = toDate(addDays(monday, 6));
  const mon = (d: Date) => d.toLocaleDateString('en-US', { month: 'short' });
  const left = a.getMonth() === b.getMonth() ? `${a.getDate()}` : `${a.getDate()} ${mon(a)}`;
  return `${left} - ${b.getDate()} ${mon(b)}`;
}

export default function DateStrip({
  today,
  selected,
  onSelect,
}: {
  /** Today's logical day. Days after it cannot be tapped. */
  today: string;
  selected: string;
  onSelect: (date: string) => void;
}) {
  const monday = mondayOf(selected);
  // This week is the last one - nothing ahead to see.
  const atCurrentWeek = monday >= mondayOf(today);

  // Going back lands on Monday. Going forward past today stops at today, so a
  // day that has not happened is never selected.
  const goWeek = (n: number) => {
    const next = addDays(monday, n * 7);
    onSelect(next > today ? today : next);
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <Arrow dir="prev" onClick={() => goWeek(-1)} />
        {/* The native date picker sits over the words, so a tap opens it. */}
        <label className="relative flex h-11 items-center px-3 text-sm tabular-nums text-ink-soft">
          {weekSpan(monday)}
          <input
            type="date"
            aria-label="Pick a date"
            value={selected}
            max={today}
            onChange={(e) => e.target.value && onSelect(e.target.value)}
            onClick={(e) => e.currentTarget.showPicker?.()}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
        <Arrow dir="next" disabled={atCurrentWeek} onClick={() => goWeek(1)} />
      </div>

      <div className="grid grid-cols-7 gap-1">
        {DOW.map((name, i) => {
          const d = addDays(monday, i);
          const active = d === selected;
          return (
            <button
              key={d}
              type="button"
              disabled={d > today}
              onClick={() => onSelect(d)}
              aria-current={active ? 'date' : undefined}
              className={[
                'flex h-[54px] min-w-0 flex-col items-center justify-center rounded-md text-xs leading-[1.3] transition active:scale-[0.97] disabled:opacity-40',
                active ? 'bg-ink text-surface-0' : 'text-ink',
              ].join(' ')}
            >
              {name}
              <span className="text-[17px] font-medium tabular-nums">{toDate(d).getDate()}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Arrow({ dir, disabled, onClick }: { dir: 'prev' | 'next'; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === 'prev' ? 'Previous week' : 'Next week'}
      className="flex h-11 w-11 shrink-0 items-center justify-center text-ink-soft transition hover:text-ink active:scale-[0.95] disabled:opacity-25"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
        <path d={dir === 'prev' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
