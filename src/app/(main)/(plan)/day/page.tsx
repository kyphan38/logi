'use client';

import { useState } from 'react';

import { LoadRows } from '@/components/LoadState';
import SubPage from '@/components/SubPage';
import Swatch from '@/components/Swatch';
import BlockEditor from '@/components/plan/BlockEditor';
import WeekStrips from '@/components/plan/WeekStrips';
import { useAuth } from '@/contexts/AuthContext';
import { useDayPlan } from '@/hooks/useDayPlan';
import { logicalWeekday } from '@/lib/balance';
import {
  blockHours,
  cleanPlan,
  MAX_BLOCKS,
  PLAN_DAY_LABEL,
  planDayOf,
  type DayPlan,
  type PlanDay,
} from '@/lib/day-plan';
import { saveDayPlan } from '@/lib/day-plan-store';
import { plainClock } from '@/lib/day-strip';
import { h } from '@/lib/targets-view';
import { HEADING, PANEL_BUTTON } from '@/lib/ui';
import { CATEGORY_LABEL } from '@/types/logi';

/** Plan > Schedule: the usual week as time blocks. Today and History compare with it. */
export default function SchedulePage() {
  const { uid } = useAuth();
  const plan = useDayPlan();
  const [day, setDay] = useState<PlanDay>(() => planDayOf(logicalWeekday(Date.now())));
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!plan) {
    return (
      <SubPage title="Schedule">
        <LoadRows rows={7} />
      </SubPage>
    );
  }

  const blocks = plan[day];
  const save = (next: DayPlan) => {
    if (!uid) return;
    setError(null);
    saveDayPlan(uid, cleanPlan(next)).catch((e) => setError(`Could not save. ${(e as Error).message}`));
  };

  return (
    <SubPage title="Schedule">
      <WeekStrips
        plan={plan}
        selected={day}
        onSelect={(d) => {
          setDay(d);
          setAdding(false);
        }}
      />

      <section aria-label={PLAN_DAY_LABEL[day]} className="flex flex-col pt-3">
        <div className="flex items-baseline justify-between gap-3 pb-2">
          <h2 className={HEADING}>{PLAN_DAY_LABEL[day]}</h2>
          <span className="text-sm tabular-nums text-ink-soft">
            {h(blocks.reduce((t, b) => t + blockHours(b), 0))} planned
          </span>
        </div>
        {blocks.length === 0 ? (
          <p className="flex min-h-12 items-center border-t border-line text-ink-soft">No blocks yet.</p>
        ) : (
          <ul>
            {blocks.map((b, i) => (
              <li
                key={`${b.start}-${b.category}-${i}`}
                className="flex min-h-12 items-center gap-2 border-t border-line tabular-nums"
              >
                <Swatch category={b.category} />
                <span className="min-w-0 flex-1 truncate">{CATEGORY_LABEL[b.category]}</span>
                <span className="text-ink-soft">
                  {plainClock(b.start)} - {plainClock(b.end)}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${CATEGORY_LABEL[b.category]} ${b.start}`}
                  onClick={() => save({ ...plan, [day]: blocks.filter((_, j) => j !== i) })}
                  className="min-h-11 pl-3 text-sm text-ink-soft hover:text-ink active:text-ink"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        {adding ? (
          <BlockEditor
            onAdd={(b) => {
              save({ ...plan, [day]: [...blocks, b] });
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        ) : blocks.length < MAX_BLOCKS ? (
          <button type="button" onClick={() => setAdding(true)} className={`${PANEL_BUTTON} mt-2 border-line-strong`}>
            Add block
          </button>
        ) : null}
        {error ? (
          <p role="alert" className="pt-2 text-sm">
            {error}
          </p>
        ) : null}
      </section>
    </SubPage>
  );
}
