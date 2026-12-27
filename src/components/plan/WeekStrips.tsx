'use client';

import Swatch from '@/components/Swatch';
import { planDayOf, type DayPlan, type PlanDay } from '@/lib/day-plan';
import { percentAt, planParts } from '@/lib/day-strip';
import { scheduleSpan } from '@/lib/plan-view';
import { DOW_SHORT, GRID_DOWS } from '@/lib/routine';
import { CATEGORY_ORDER } from '@/lib/week-view';
import { CATEGORY_COLOR, CATEGORY_LABEL } from '@/types/logi';

/** Labels at the two ends stay inside the strip. */
const shift = (p: number) => (p < 4 ? '0' : p > 96 ? '-100%' : '-50%');

/** The planned week, one strip a day. Tap a day to edit it. */
export default function WeekStrips({
  plan,
  selected,
  onSelect,
}: {
  plan: DayPlan;
  selected: PlanDay;
  onSelect: (day: PlanDay) => void;
}) {
  const span = scheduleSpan(plan);
  return (
    <div className="flex flex-col gap-4">
      {GRID_DOWS.map((dow) => {
        const day = planDayOf(dow);
        return (
          <button
            key={dow}
            type="button"
            aria-pressed={day === selected}
            aria-label={`Edit ${DOW_SHORT[dow]}`}
            onClick={() => onSelect(day)}
            className="grid grid-cols-[40px_1fr] items-center gap-2 text-left transition active:opacity-70"
          >
            <span className={day === selected ? 'font-medium' : 'text-ink-soft'}>{DOW_SHORT[dow]}</span>
            <span className="relative block h-10 overflow-hidden rounded-sm bg-sunk">
              {planParts(plan[day], span).map((p) => (
                <span
                  key={p.id}
                  className="absolute inset-y-0"
                  style={{ left: `${p.left}%`, width: `${p.width}%`, backgroundColor: CATEGORY_COLOR[p.category] }}
                />
              ))}
            </span>
          </button>
        );
      })}
      <div aria-hidden="true" className="relative ml-12 h-4 text-xs tabular-nums text-ink-soft">
        {[6, 12, 18, 24].map((h) => {
          const p = percentAt(h * 60, span);
          return (
            <span key={h} className="absolute" style={{ left: `${p}%`, transform: `translateX(${shift(p)})` }}>
              {h}:00
            </span>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
        {CATEGORY_ORDER.map((c) => (
          <span key={c} className="flex items-center gap-1.5">
            <Swatch category={c} />
            {CATEGORY_LABEL[c]}
          </span>
        ))}
      </div>
    </div>
  );
}
