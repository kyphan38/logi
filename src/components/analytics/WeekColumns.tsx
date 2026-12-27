import { CATEGORY_ORDER, type DayTotal } from '@/lib/week-view';
import { CATEGORY_COLOR, CATEGORY_LABEL } from '@/types/logi';

/** The columns are full at 12 hours, so an easy week does not look like a big one. */
const FULL_H = 12;

const title = (d: DayTotal) =>
  CATEGORY_ORDER.filter((c) => d.hours[c] > 0.05)
    .map((c) => `${CATEGORY_LABEL[c]} ${d.hours[c].toFixed(1)}h`)
    .join(', ') || 'nothing logged';

/** Seven stacked columns, Monday to Sunday. Hours, not % of a day: overlap can pass 24h. */
export default function WeekColumns({ days, today }: { days: (DayTotal & { label: string })[]; today: string }) {
  const max = Math.max(FULL_H, ...days.map((d) => d.total));
  return (
    <div className="grid grid-cols-7 gap-2">
      {days.map((d) => (
        <div key={d.date} title={title(d)} className="flex min-w-0 flex-col gap-1.5 text-center">
          <span className="sr-only">
            {d.label}: {title(d)}
          </span>
          <div aria-hidden="true" className="flex h-[150px] flex-col-reverse gap-0.5 overflow-hidden rounded-sm bg-surface-1">
            {CATEGORY_ORDER.map((c) =>
              d.hours[c] > 0 ? (
                <span
                  key={c}
                  className="shrink-0"
                  style={{ height: `${(d.hours[c] / max) * 100}%`, backgroundColor: CATEGORY_COLOR[c] }}
                />
              ) : null,
            )}
          </div>
          <span className="text-[13px] tabular-nums">{d.date > today ? '\u00a0' : d.total.toFixed(1)}</span>
          <span className="text-xs text-ink-soft">{d.label}</span>
        </div>
      ))}
    </div>
  );
}
