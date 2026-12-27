'use client';

import Link from 'next/link';
import { useMemo, type ReactNode } from 'react';

import PageTitle from '@/components/PageTitle';
import { useWeekActivities } from '@/hooks/useActivities';
import { useDayPlan } from '@/hooks/useDayPlan';
import { useEvents } from '@/hooks/useEvents';
import { useRoutines } from '@/hooks/useRoutine';
import { useCurrentWeek, useRollover, useWeekTarget } from '@/hooks/useTargets';
import { actualHours, logicalDate, logicalWeekday } from '@/lib/balance';
import { planDayOf } from '@/lib/day-plan';
import { nextBlock, plainClock } from '@/lib/day-strip';
import { datesLine, mostToGo, routineLine } from '@/lib/plan-view';
import { h, modeOf } from '@/lib/targets-view';
import { CATEGORY_ORDER } from '@/lib/week-view';
import { CATEGORIES, CATEGORY_COLOR, CATEGORY_LABEL } from '@/types/logi';

/** Plan: everything set in advance, one row each. */
export default function PlanPage() {
  const week = useCurrentWeek();
  // Opening this tab first on Monday morning must still roll the week over.
  useRollover();
  const { target } = useWeekTarget(week);
  const { activities, loading: weekLoading } = useWeekActivities(week);
  const plan = useDayPlan();
  const { groups, loading: routineLoading } = useRoutines();
  const { upcoming, now, loading: datesLoading } = useEvents();

  const weekly = target?.weekly ?? null;
  const did = useMemo(() => actualHours(activities, now), [activities, now]);
  const next = plan ? nextBlock(plan[planDayOf(logicalWeekday(now))], logicalDate(now), now) : null;
  const empty = plan !== null && Object.values(plan).every((d) => d.length === 0);
  const routine = routineLoading ? null : routineLine(groups);
  const dates = datesLoading ? null : datesLine(upcoming, now);

  return (
    <>
      <PageTitle>Plan</PageTitle>
      <div className="flex flex-col">
        <Row
          href="/targets"
          name="Targets"
          value={weekly ? `${h(CATEGORIES.reduce((t, c) => t + weekly[c], 0))} a week` : null}
          more={weekly && !weekLoading ? mostToGo(weekly, did) : null}
        >
          {weekly ? (
            <span aria-hidden="true" className="mt-2 flex h-2.5 w-full gap-0.5 overflow-hidden rounded-[5px]">
              {CATEGORY_ORDER.map((c) => (
                <span key={c} style={{ flex: `${weekly[c]} 1 0`, backgroundColor: CATEGORY_COLOR[c] }} />
              ))}
            </span>
          ) : null}
        </Row>
        <Row
          href="/day"
          name="Schedule"
          value={target ? `${modeOf(target)} week` : null}
          more={
            plan === null
              ? null
              : next
                ? `Next: ${CATEGORY_LABEL[next.category]} ${plainClock(next.start)} - ${plainClock(next.end)}`
                : empty
                  ? 'No blocks yet'
                  : 'Nothing more today'
          }
        />
        <Row href="/routine" name="Routine" value={routine?.value ?? null} more={routine?.more ?? null} />
        <Row href="/reminders" name="Dates" value={dates?.value ?? null} more={dates?.more ?? null} />
      </div>
    </>
  );
}

function Row({
  href,
  name,
  value,
  more,
  children,
}: {
  href: string;
  name: string;
  /** null = still loading. */
  value: string | null;
  more: string | null;
  children?: ReactNode;
}) {
  return (
    <Link href={href} className="flex flex-col gap-1 border-b border-line py-[18px] transition active:opacity-70">
      <span className="flex justify-between gap-3 text-sm text-ink-soft">
        <span>{name}</span>
        <span>Open</span>
      </span>
      <span className="text-[22px] font-semibold leading-tight tracking-[-0.01em] tabular-nums [overflow-wrap:anywhere]">
        {value ?? '-'}
      </span>
      <span className="text-[15px] tabular-nums text-ink-soft">{more ?? '\u00a0'}</span>
      {children}
    </Link>
  );
}
