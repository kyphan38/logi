import type { YearRow } from '@/lib/week-view';
import { monthName } from '@/lib/year-summary';

/** Every day of the year, one row a month. Stronger = more hours. */
export default function YearGrid({ rows, max }: { rows: YearRow[]; max: number }) {
  return (
    <div className="flex flex-col gap-2">
      {rows.map((r) => (
        <div key={r.month} className="grid grid-cols-[34px_1fr] items-center gap-2">
          <span className="text-[13px] text-ink-soft">{monthName(r.month)}</span>
          <div className="grid grid-cols-[repeat(31,minmax(0,1fr))] gap-0.5">
            {r.days.map((d) => (
              <span
                key={d.date}
                title={d.total === null ? undefined : `${d.date}: ${d.total.toFixed(1)}h`}
                className="h-[22px] rounded-[2px] bg-ink"
                // The floor keeps an empty day visible as a cell.
                style={{ opacity: d.total === null ? 0 : 0.08 + 0.87 * (max > 0 ? d.total / max : 0) }}
              />
            ))}
          </div>
        </div>
      ))}
      <div className="flex justify-between pt-2 text-[13px] tabular-nums text-ink-soft">
        <span>Faint: 0h</span>
        <span>Strong: {Math.round(max)}h</span>
      </div>
    </div>
  );
}
