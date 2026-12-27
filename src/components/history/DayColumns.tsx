'use client';

import Link from 'next/link';
import { useMemo } from 'react';

import { catTint } from '@/lib/category-style';
import { hm } from '@/lib/datetime';
import { dayColumns, type ColumnBlock } from '@/lib/day-columns';
import { blockHours, type PlanBlock } from '@/lib/day-plan';
import { plainClock } from '@/lib/day-strip';
import { formatClockRange } from '@/lib/timeline';
import { CATEGORY_COLOR, CATEGORY_LABEL, type Activity } from '@/types/logi';

/** Under a minute counts as a mistap - shown faint. */
const ZERO_MS = 60_000;
const BLOCK = 'absolute overflow-hidden whitespace-nowrap rounded-sm border px-2 py-[3px] text-left text-[13px] leading-[1.3]';

function box(b: ColumnBlock): React.CSSProperties {
  const share = 100 / b.lanes;
  return {
    top: b.top,
    height: b.height,
    left: `${b.lane * share}%`,
    width: b.lanes > 1 ? `calc(${share}% - 2px)` : '100%',
    backgroundColor: catTint(b.category),
    borderColor: CATEGORY_COLOR[b.category],
  };
}

/** The day to scale: the plan on the left, what happened on the right. Tap a session to edit it. */
export default function DayColumns({
  blocks,
  activities,
  date,
  now,
  rise = false,
  onSelect,
}: {
  blocks: PlanBlock[];
  activities: Activity[];
  date: string;
  now: number;
  /** Sessions rise in one after another, right after the user picks another day. */
  rise?: boolean;
  onSelect: (a: Activity) => void;
}) {
  const day = useMemo(() => dayColumns(blocks, activities, date, now), [blocks, activities, date, now]);
  const byId = new Map(activities.map((a) => [a.id, a]));

  return (
    <section aria-label="Plan and done">
      <div className="grid grid-cols-[40px_1fr_1fr] gap-2 pb-1.5 text-[13px] text-ink-soft">
        <span />
        <span>
          Plan
          {blocks.length === 0 ? (
            <>
              {' · '}
              <Link href="/day" className="-my-3.5 inline-flex min-h-11 items-center text-ink">
                Add
              </Link>
            </>
          ) : null}
        </span>
        <span>Did{activities.length === 0 ? ' · nothing yet' : ''}</span>
      </div>
      <div className="relative" style={{ height: day.height }}>
        {day.hours.map((h) => (
          <div key={h.label} aria-hidden="true" className="absolute inset-x-0 border-t border-line" style={{ top: h.top }}>
            <span className="absolute left-0 top-[3px] text-xs tabular-nums text-ink-soft">{h.label}</span>
          </div>
        ))}

        <div className="absolute inset-y-0 left-12 w-[calc(50%-28px)]">
          {day.plan.map((p, i) => {
            const b = blocks[Number(p.id.slice(1))] ?? blocks[i];
            return (
              <div
                key={p.id}
                title={`${plainClock(b.start)} - ${plainClock(b.end)}`}
                className={`${BLOCK} border-dashed`}
                style={box(p)}
              >
                {CATEGORY_LABEL[p.category]} <span className="tabular-nums">{hm(blockHours(b) * 3_600_000)}</span>
              </div>
            );
          })}
        </div>

        <div className="absolute inset-y-0 left-[calc(50%+28px)] w-[calc(50%-28px)]">
          {day.did.map((p, i) => {
            const a = byId.get(p.id)!;
            const end = a.endAt ?? now;
            const zero = a.endAt !== null && end - a.startAt < ZERO_MS;
            const word = a.status === 'abandoned' ? 'dropped' : a.endAt === null ? 'running' : '';
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelect(a)}
                aria-label={`Edit ${CATEGORY_LABEL[a.category]}, ${formatClockRange(a.startAt, end)}${word ? `, ${word}` : ''}`}
                className={`${BLOCK} flex flex-col items-start transition active:scale-[0.98] ${zero ? 'text-ink-soft' : ''} ${rise ? 'rise' : ''}`}
                style={{
                  ...box(p),
                  opacity: word === 'dropped' ? 0.6 : undefined,
                  // 20ms more per block, capped, so a long day still settles fast.
                  animationDelay: rise ? `${Math.min(i, 7) * 20}ms` : undefined,
                }}
              >
                <span className="max-w-full truncate">
                  {CATEGORY_LABEL[a.category]} <span className="tabular-nums">{hm(end - a.startAt)}</span>
                </span>
                {word && p.height > 38 ? <span className="text-ink-soft">{word}</span> : null}
              </button>
            );
          })}
          {day.nowTop !== null ? (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 h-0.5 bg-ink"
              style={{ top: day.nowTop }}
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}
