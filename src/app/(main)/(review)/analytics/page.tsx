'use client';

import { useMemo, useState } from 'react';

import Card from '@/components/Card';
import { weekSpan } from '@/components/DateStrip';
import ExportSheet from '@/components/ExportSheet';
import Heatmap from '@/components/Heatmap';
import InsightPanel from '@/components/InsightPanel';
import { LoadRows, NoteRow } from '@/components/LoadState';
import LogQualityNote from '@/components/LogQualityNote';
import WeekSleepCard from '@/components/WeekSleepCard';
import WeekColumns from '@/components/analytics/WeekColumns';
import HoursRow from '@/components/history/HoursRow';
import { useAuth } from '@/contexts/AuthContext';
import { fetchAllTime, useExportNudge } from '@/hooks/useBackup';
import { useRangeData } from '@/hooks/useRangeData';
import { useTick } from '@/hooks/useTick';
import { logicalDate } from '@/lib/balance';
import { isThin, logQuality } from '@/lib/log-quality';
import { buildRange, weekOf } from '@/lib/range';
import { actualForRange, deviationsForRange, expectedForRange, overlapForRange } from '@/lib/range-target';
import { FIGURE, ROW_BUTTON } from '@/lib/ui';
import { CATEGORY_ORDER, weekDays } from '@/lib/week-view';
import { CATEGORIES, PRESETS } from '@/types/logi';

const PACE = { over: 'ahead', under: 'behind', ok: '' } as const;
const h = (n: number) => `${Math.round(n * 10) / 10}h`;

/** History > Week: always this week. WeeklyReview covers looking back at one. */
export default function WeekPage() {
  // The logical day turns at 04:00, so minutes are fine enough.
  const now = useTick(60_000, true);
  const range = useMemo(() => buildRange('this_week', now), [now]);
  const { activities, weekTargets, lateWeeks, loading, error, reload } = useRangeData(range);
  const [exporting, setExporting] = useState(false);
  const { uid } = useAuth();
  const { nudge, markDone } = useExportNudge(now);

  const week = weekOf(range.from);
  const goal = weekTargets.get(week) ?? PRESETS.normal.weekly;

  const view = useMemo(() => {
    const actual = actualForRange(activities, range, now);
    const expected = expectedForRange(range, weekTargets, now);
    return {
      actual,
      total: CATEGORIES.reduce((t, c) => t + actual[c], 0),
      pace: new Map(deviationsForRange(actual, expected).map((d) => [d.category, d.flag])),
      days: weekDays(range.from, activities, now),
      quality: logQuality(activities, range, now),
      overlap: overlapForRange(activities, range, now),
    };
  }, [activities, weekTargets, range, now]);
  // With sparse logs "behind" may only mean "forgot to log".
  const thin = isThin(view.quality);

  return (
    <div className="flex flex-col gap-[22px]">
      <div className="flex items-center justify-between gap-3">
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className={FIGURE}>{loading ? '-' : h(view.total)}</span>
          <span className="text-[15px] tabular-nums text-ink-soft">
            of {h(CATEGORIES.reduce((t, c) => t + goal[c], 0))} · {weekSpan(range.from)}
          </span>
        </p>
        <button type="button" onClick={() => setExporting(true)} disabled={loading} className={ROW_BUTTON}>
          Export
        </button>
      </div>

      {/* Firestore free tier has no automatic backup. Remind on the first Sunday of each month. */}
      {nudge.show ? <NoteRow text={nudge.text ?? ''} action="Back up" onAction={() => setExporting(true)} /> : null}
      {error ? <NoteRow text={error} action="Retry" onAction={reload} /> : null}

      {loading ? (
        <LoadRows />
      ) : (
        <>
          <WeekColumns days={view.days} today={logicalDate(now)} />

          <section aria-label="Against targets" className="flex flex-col gap-4">
            {CATEGORY_ORDER.map((c) => (
              <HoursRow
                key={c}
                category={c}
                did={view.actual[c]}
                goal={goal[c]}
                note={thin || view.actual[c] >= goal[c] ? '' : PACE[view.pace.get(c) ?? 'ok']}
              />
            ))}
            {lateWeeks.has(week) ? <p className="text-[13px] text-ink-soft">Targets were changed late this week.</p> : null}
          </section>

          {activities.length === 0 ? (
            <p className="text-[15px] text-ink-soft">Nothing logged this week.</p>
          ) : (
            <div className="flex flex-col gap-7 pt-1.5">
              <LogQualityNote quality={view.quality} overlap={view.overlap} />
              <Card title="By hour" footnote="Darker cell = more of that hour logged.">
                <Heatmap activities={activities} range={range} now={now} />
              </Card>
              <WeekSleepCard range={range} />
              {/* After the charts: they answer "what happened", this only picks
                  what is worth noticing. */}
              <InsightPanel activities={activities} range={range} weekTargets={weekTargets} now={now} />
            </div>
          )}
        </>
      )}

      {exporting ? (
        <ExportSheet
          activities={activities}
          range={range}
          weekTargets={weekTargets}
          now={now}
          onClose={() => setExporting(false)}
          loadAllTime={uid ? () => fetchAllTime(uid) : undefined}
          onExported={markDone}
        />
      ) : null}
    </div>
  );
}
