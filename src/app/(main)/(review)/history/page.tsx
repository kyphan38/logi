'use client';

import { useEffect, useMemo, useState } from 'react';

import DateStrip from '@/components/DateStrip';
import DayBedtimeSheet from '@/components/DayBedtimeSheet';
import RecordSheet, { restoreActivity, type SheetTarget } from '@/components/RecordSheet';
import DayColumns from '@/components/history/DayColumns';
import DayTargets from '@/components/history/DayTargets';
import { useAuth } from '@/contexts/AuthContext';
import { usePush } from '@/contexts/ToastContext';
import { useDayActivities, useWeekActivities } from '@/hooks/useActivities';
import { useDayBedtime } from '@/hooks/useDayBedtime';
import { useDayPlan } from '@/hooks/useDayPlan';
import { useWeekTarget } from '@/hooks/useTargets';
import { useTick } from '@/hooks/useTick';
import { actualHours, logicalDate, logicalWeek, logicalWeekday } from '@/lib/balance';
import { formatBedtime } from '@/lib/bedtime';
import { hm } from '@/lib/datetime';
import { blockHours, comparePlan, planDayOf } from '@/lib/day-plan';
import { plainClock } from '@/lib/day-strip';
import { daySummary } from '@/lib/day-target';
import { newRecordDefaults } from '@/lib/record-defaults';
import { dayGaps, dayWindow, layoutDay } from '@/lib/timeline';
import { FIGURE, ROW_BUTTON } from '@/lib/ui';
import { CATEGORY_LABEL } from '@/types/logi';

/** Long enough for 8 staggered blocks (8 x 20ms + 240ms) to finish. */
const RISE_WINDOW_MS = 600;
const H_MS = 3_600_000;

export default function HistoryPage() {
  const { uid } = useAuth();
  const push = usePush();
  const nowMinute = useTick(60_000, true);
  const today = logicalDate(nowMinute);

  const [selected, setSelected] = useState(() => logicalDate(Date.now()));
  const [sheet, setSheet] = useState<SheetTarget | null>(null);
  const { activities, totals, overlap, loading } = useDayActivities(selected);
  const bedtime = useDayBedtime(uid ?? null, selected, push);

  const win = useMemo(() => dayWindow(selected), [selected]);
  const selectedWeek = useMemo(() => logicalWeek(win.start), [win]);
  const week = useWeekActivities(selectedWeek);
  // The target of the week being viewed - an old week may differ from this one.
  const { target: weekTarget } = useWeekTarget(selectedWeek);

  const plan = useDayPlan();
  const blocks = useMemo(() => (plan ? plan[planDayOf(logicalWeekday(win.start))] : []), [plan, win]);
  const planned = blocks.reduce((t, b) => t + blockHours(b), 0);
  const { biggest } = useMemo(
    () => comparePlan(blocks, activities, selected, nowMinute),
    [blocks, activities, selected, nowMinute],
  );

  const { trackedH } = useMemo(
    () => dayGaps(layoutDay(activities, win, nowMinute).segments, win, nowMinute),
    [activities, win, nowMinute],
  );

  // Hours logged on days BEFORE the viewed day, in the same logical week: the
  // catch-up suggestion needs them. The viewed day's own hours stay out, or the
  // target would shrink all day while you chase it.
  const doneBefore = useMemo(
    () =>
      week.loading
        ? null
        : actualHours(week.activities.filter((a) => logicalDate(a.startAt) < selected), nowMinute),
    [week.loading, week.activities, selected, nowMinute],
  );
  const summary = useMemo(
    () => daySummary(totals, weekTarget?.weekly ?? null, logicalWeekday(win.start), doneBefore),
    [totals, weekTarget, win, doneBefore],
  );

  // Picking another day lets its blocks rise in once. Realtime updates later in
  // the same day do not replay it.
  const [riseDay, setRiseDay] = useState<string | null>(null);
  function pickDay(d: string) {
    setSelected(d);
    setRiseDay(d);
  }
  useEffect(() => {
    if (!riseDay || loading) return;
    const t = setTimeout(() => setRiseDay(null), RISE_WINDOW_MS);
    return () => clearTimeout(t);
  }, [riseDay, loading]);

  return (
    <div className="flex flex-col gap-[18px]">
      <DateStrip today={today} selected={selected} onSelect={pickDay} />

      <div className="flex items-center justify-between gap-3">
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className={FIGURE}>{hm(trackedH * H_MS)}</span>
          <span className="text-[15px] tabular-nums text-ink-soft">
            {planned > 0 ? `of ${hm(planned * H_MS)} planned` : 'tracked'}
          </span>
        </p>
        <button
          type="button"
          onClick={() => setSheet(newRecordDefaults(selected, today, nowMinute))}
          aria-label="Add record"
          className={ROW_BUTTON}
        >
          Add
        </button>
      </div>

      <div className={loading ? 'opacity-50' : ''}>
        <DayColumns
          key={selected}
          blocks={blocks}
          activities={activities}
          date={selected}
          now={nowMinute}
          rise={riseDay === selected && !loading}
          onSelect={(a) => setSheet({ mode: 'edit', activity: a })}
        />
      </div>

      {biggest && !loading ? (
        <p className="text-sm tabular-nums text-ink-soft">
          Biggest gap: {CATEGORY_LABEL[biggest.block.category]} {plainClock(biggest.block.start)} -{' '}
          {plainClock(biggest.block.end)}, did {hm(biggest.did * H_MS)} of {hm(biggest.planned * H_MS)}
        </p>
      ) : null}

      <div className="flex min-h-14 items-center justify-between gap-3 border-y border-line">
        <span>Bedtime</span>
        <button
          type="button"
          onClick={() => bedtime.setOpen(true)}
          disabled={bedtime.busy}
          className="min-h-11 min-w-11 text-right tabular-nums transition hover:text-ink active:scale-[0.97] disabled:opacity-40"
        >
          {bedtime.log.bedtimeAt === null ? 'Add' : formatBedtime(bedtime.log.bedtimeAt)}
        </button>
      </div>

      <DayTargets lines={summary} />
      {overlap > 0.05 ? (
        <p className="text-sm tabular-nums text-ink-soft">{hm(overlap * H_MS)} counted in two categories</p>
      ) : null}

      {bedtime.open && uid ? (
        <DayBedtimeSheet
          // Changing day while the sheet is open rebuilds it, otherwise the time
          // field keeps the old night's value.
          key={selected}
          date={selected}
          log={bedtime.log}
          busy={bedtime.busy}
          onPick={(at) => void bedtime.save(at)}
          onClear={(date) => void bedtime.clear(date)}
          onClose={() => bedtime.setOpen(false)}
        />
      ) : null}

      {sheet && uid ? (
        <RecordSheet
          key={sheet.mode === 'edit' ? sheet.activity.id : 'new'}
          target={sheet}
          uid={uid}
          now={nowMinute}
          onClose={() => setSheet(null)}
          onToast={(message) => push(message)}
          onDeleted={(a) =>
            push('Record deleted.', {
              label: 'Undo',
              run: () => {
                restoreActivity(uid, a).catch((e) => push((e as Error).message));
              },
            })
          }
        />
      ) : null}
    </div>
  );
}
