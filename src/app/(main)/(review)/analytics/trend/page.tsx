'use client';

import { useMemo, useState } from 'react';

import Choices from '@/components/Choices';
import { LoadRows, NoteRow } from '@/components/LoadState';
import TrendSleepCard from '@/components/TrendSleepCard';
import TrendBars, { type TrendRow } from '@/components/analytics/TrendBars';
import { useTick } from '@/hooks/useTick';
import { useTrend } from '@/hooks/useTrend';
import { actualForRange, expectedForRange } from '@/lib/range-target';
import { DEFAULT_SPAN, hasLogged, TREND_SPANS, trendBuckets, trimLeadingEmpty, type TrendSpan } from '@/lib/trend';
import { CATEGORY_ORDER } from '@/lib/week-view';
import type { Category } from '@/types/logi';

/** History > Trend: hours a week per category, then bedtimes. */
export default function TrendPage() {
  const now = useTick(60_000, true);
  const [span, setSpan] = useState<TrendSpan>(DEFAULT_SPAN);
  const buckets = useMemo(() => trendBuckets(span, now), [span, now]);
  const { activities, weekTargets, dayLogs, loading, error, reload } = useTrend(span, now);

  // Weeks before the first log are cut, not drawn as empty weeks.
  const weeks = useMemo(
    () =>
      trimLeadingEmpty(buckets, (b) => hasLogged(activities, b.range)).map((b) => ({
        bucket: b,
        hours: hasLogged(activities, b.range) ? actualForRange(activities, b.range, now) : null,
        target: expectedForRange(b.range, weekTargets, now),
      })),
    [buckets, activities, weekTargets, now],
  );
  const rowsOf = (c: Category): TrendRow[] =>
    weeks.map(({ bucket, hours, target }) => ({
      week: bucket.key,
      label: bucket.label,
      hours: hours ? hours[c] : null,
      target: target[c],
      partial: bucket.partial,
    }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2.5">
        <Choices items={TREND_SPANS} value={span} onChange={setSpan} label="Trend period" />
        <p className="text-[15px] text-ink-soft">Hours a week. The strong bar is this week.</p>
      </div>
      {error ? (
        <NoteRow text={error} action="Retry" onAction={reload} />
      ) : loading ? (
        <LoadRows />
      ) : weeks.length === 0 ? (
        <p className="text-[15px] text-ink-soft">Nothing logged in this period.</p>
      ) : (
        <>
          {CATEGORY_ORDER.map((c) => (
            // A new period clears the picked bar.
            <TrendBars key={`${span}-${c}`} category={c} rows={rowsOf(c)} />
          ))}
          <TrendSleepCard buckets={buckets} dayLogs={dayLogs} />
        </>
      )}
    </div>
  );
}
