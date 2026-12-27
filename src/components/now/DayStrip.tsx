'use client';

import Link from 'next/link';

import { catTint } from '@/lib/category-style';
import type { PlanBlock } from '@/lib/day-plan';
import { DAY_SPAN, loggedParts, minuteOfDay, nextBlock, percentAt, planParts, plainClock } from '@/lib/day-strip';
import { HEADING } from '@/lib/ui';
import { CATEGORY_COLOR, CATEGORY_LABEL, type Activity } from '@/types/logi';

/** The logical day starts at 4:00, so the labels sit at their true places. */
const LABELS = [6, 12, 18, 24];

/** Today in one strip: solid = done, dashed = planned, the line = now. */
export default function DayStrip({
  blocks,
  activities,
  date,
  now,
}: {
  blocks: PlanBlock[];
  activities: Activity[];
  date: string;
  now: number;
}) {
  const next = nextBlock(blocks, date, now);
  return (
    <section aria-label="Day" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={HEADING}>Day</h2>
        <span className="truncate text-sm tabular-nums text-ink-soft">
          {next ? (
            `Next: ${CATEGORY_LABEL[next.category]} ${plainClock(next.start)} - ${plainClock(next.end)}`
          ) : blocks.length === 0 ? (
            <Link href="/day" className="-my-3 inline-flex min-h-11 items-center hover:text-ink active:text-ink">
              Add a plan
            </Link>
          ) : null}
        </span>
      </div>
      <div aria-hidden="true" className="relative h-[34px] overflow-hidden rounded-sm bg-sunk">
        {planParts(blocks, DAY_SPAN).map((p) => (
          <span
            key={p.id}
            className="absolute inset-y-0 border border-dashed"
            style={{
              left: `${p.left}%`,
              width: `${p.width}%`,
              backgroundColor: catTint(p.category),
              borderColor: CATEGORY_COLOR[p.category],
            }}
          />
        ))}
        {loggedParts(activities, date, now, DAY_SPAN).map((p) => (
          <span
            key={p.id}
            className="absolute inset-y-0 min-w-px"
            style={{ left: `${p.left}%`, width: `${p.width}%`, backgroundColor: CATEGORY_COLOR[p.category] }}
          />
        ))}
        <span
          className="absolute inset-y-0 w-0.5 bg-ink"
          style={{ left: `${percentAt(minuteOfDay(now, date), DAY_SPAN)}%` }}
        />
      </div>
      <div aria-hidden="true" className="relative h-4 text-xs tabular-nums text-ink-soft">
        {LABELS.map((h) => (
          <span
            key={h}
            className="absolute -translate-x-1/2"
            style={{ left: `${percentAt(h * 60, DAY_SPAN)}%` }}
          >
            {h}:00
          </span>
        ))}
      </div>
    </section>
  );
}
