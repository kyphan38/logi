'use client';

import { useState } from 'react';

import { trendCompare } from '@/lib/trend';
import { CATEGORY_COLOR, CATEGORY_LABEL, type Category } from '@/types/logi';

export interface TrendRow {
  week: string;
  label: string;
  /** null = nothing logged that week: no bar, not a 0 bar. */
  hours: number | null;
  target: number;
  partial: boolean;
}

const h = (n: number) => `${Math.round(n * 10) / 10}h`;
const name = (r: TrendRow) => (r.partial ? 'This week' : r.label);

/** One category, one bar a week. Tap a bar to read that week. */
export default function TrendBars({ category, rows }: { category: Category; rows: TrendRow[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.hours ?? 0));
  // Only finished weeks are compared: this week is low because it is not over.
  const cmp = trendCompare(rows);
  const row = rows.find((r) => r.week === picked);

  return (
    <section aria-label={CATEGORY_LABEL[category]} className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 text-[15px]">
        <h2>{CATEGORY_LABEL[category]}</h2>
        <span aria-live="polite" className="tabular-nums text-ink-soft">
          {row ? (
            <>
              {name(row)} <span className="text-ink">{row.hours === null ? 'no data' : h(row.hours)}</span>
              {row.hours !== null && row.target > 0 ? ` of ${h(row.target)}` : ''}
            </>
          ) : cmp ? (
            <>
              {h(cmp.from.hours ?? 0)} to <span className="text-ink">{h(cmp.to.hours ?? 0)}</span>
            </>
          ) : null}
        </span>
      </div>
      <div
        className="grid h-[74px] border-b border-line-strong"
        style={{
          gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))`,
          columnGap: rows.length > 13 ? 2 : 6,
        }}
      >
        {rows.map((r) => (
          <button
            key={r.week}
            type="button"
            aria-pressed={picked === r.week}
            aria-label={`${name(r)}: ${r.hours === null ? 'no data' : h(r.hours)}`}
            onClick={() => setPicked((p) => (p === r.week ? null : r.week))}
            className="flex h-full items-end"
          >
            <span
              className="w-full rounded-t-[3px] transition-opacity"
              style={{
                height: `${((r.hours ?? 0) / max) * 100}%`,
                backgroundColor: CATEGORY_COLOR[category],
                opacity: (picked ? picked === r.week : r.partial) ? 1 : 0.5,
              }}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
