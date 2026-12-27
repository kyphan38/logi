'use client';

import { useMemo, useState } from 'react';

import Card from '@/components/Card';
import Choices from '@/components/Choices';
import { LoadRows } from '@/components/LoadState';
import YearGrid from '@/components/analytics/YearGrid';
import { useTick } from '@/hooks/useTick';
import { useFirstDate, useYearData } from '@/hooks/useYearData';
import { logicalDate } from '@/lib/balance';
import { FIGURE } from '@/lib/ui';
import { CATEGORY_ORDER, yearGrid } from '@/lib/week-view';
import { monthName, yearChoices, yearSummary } from '@/lib/year-summary';
import { CATEGORY_LABEL } from '@/types/logi';

const h1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const ROW = 'flex min-h-11 items-center justify-between gap-3 border-t border-line text-[15px] tabular-nums';

/** History > Year: this year or an earlier one, day by day, then the totals. */
export default function YearPage() {
  const now = useTick(60_000, true);
  const today = logicalDate(now);
  const first = useFirstDate();
  const years = useMemo(() => yearChoices(first ?? null, now), [first, now]);
  const [year, setYear] = useState(() => today.slice(0, 4));
  const { data, loading, error } = useYearData(year, now);
  const s = useMemo(() => (data ? yearSummary(year, data.activities, data.dayLogs, now) : null), [data, year, now]);
  const grid = useMemo(() => (data ? yearGrid(year, data.activities, today, now) : null), [data, year, today, now]);

  return (
    <div className="flex flex-col gap-[18px]">
      {years.length > 1 ? (
        <Choices items={years.map((y) => ({ value: y, label: y }))} value={year} onChange={setYear} label="Year" />
      ) : null}
      <p className="flex items-baseline gap-2.5">
        <span className={FIGURE}>{year}</span>
        <span className="text-[15px] text-ink-soft">Tracked hours a day</span>
      </p>

      {error ? (
        <p className="text-[15px] text-ink-soft">{error}</p>
      ) : loading || !s || !grid ? (
        <LoadRows rows={8} />
      ) : (
        <>
          <YearGrid rows={grid.rows} max={grid.max} />
          <Card title="Totals">
            <div>
              {CATEGORY_ORDER.map((c) => (
                <p key={c} className={ROW}>
                  <span>{CATEGORY_LABEL[c]}</span>
                  <span className="text-ink-soft">
                    <span className="text-ink">{Math.round(s.totals[c])}h</span> · {h1(s.weekly[c])}h a week
                  </span>
                </p>
              ))}
              <p className={ROW}>
                <span>Usual bedtime</span>
                <span className="text-ink-soft">
                  {s.bedtime ? (
                    <>
                      <span className="text-ink">{s.bedtime}</span> · {s.nights} nights
                    </>
                  ) : (
                    '-'
                  )}
                </span>
              </p>
            </div>
          </Card>
          <Card title="By month">
            <div>
              {s.months
                .filter((m) => m.started)
                .map((m) => (
                  <p key={m.month} className={ROW}>
                    <span>{monthName(m.month)}</span>
                    <span className="text-ink-soft">
                      {m.month === s.best ? 'best · ' : m.month === s.worst ? 'lowest · ' : ''}
                      <span className="text-ink">{Math.round(m.total)}h</span>
                    </span>
                  </p>
                ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
