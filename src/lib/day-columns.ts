// ---------------------------------------------------------------------------
// logi - One day as two columns to scale (History > Day): Plan next to Did.
//
// Pixels run down from the first hour shown. Blocks that would cover each other
// stand side by side in lanes, so a session is never hidden behind another.
//
// Pure file: no React, no Firestore.
// ---------------------------------------------------------------------------
import { planMinute, type PlanBlock } from '@/lib/day-plan';
import { minuteOfDay } from '@/lib/day-strip';
import { DAY_CUTOFF_HOUR, type Activity, type Category } from '@/types/logi';

export const HOUR_PX = 27;
/** One line of 13px text. */
export const MIN_BLOCK_PX = 23;

/** The usual day. Earlier or later records stretch it, up to the logical day. */
const USUAL_FROM = 6;
const USUAL_TO = 23;
const LAST_HOUR = DAY_CUTOFF_HOUR + 24;

interface Item {
  id: string;
  category: Category;
  /** Minutes from 00:00 of the logical day. */
  from: number;
  to: number;
}

export interface ColumnBlock {
  id: string;
  category: Category;
  top: number;
  height: number;
  /** Position inside its group of blocks standing side by side. */
  lane: number;
  lanes: number;
}

export interface DayColumns {
  height: number;
  hours: { label: string; top: number }[];
  plan: ColumnBlock[];
  did: ColumnBlock[];
  /** Where "now" is, null on another day. */
  nowTop: number | null;
}

function place(items: Item[], fromMin: number, height: number): ColumnBlock[] {
  const px = (min: number) => ((min - fromMin) / 60) * HOUR_PX;
  const sorted = [...items].sort((a, b) => a.from - b.from || b.to - a.to);
  const out: ColumnBlock[] = [];
  let group: ColumnBlock[] = [];
  let reach = -Infinity;

  const close = () => {
    const lanes = Math.max(0, ...group.map((b) => b.lane + 1));
    for (const b of group) out.push({ ...b, lanes });
    group = [];
  };

  for (const i of sorted) {
    const h = Math.max(MIN_BLOCK_PX, px(i.to) - px(i.from) - 2);
    const top = Math.max(0, Math.min(px(i.from) + 1, height - h));
    if (top >= reach) close();
    const ends: number[] = [];
    for (const b of group) ends[b.lane] = Math.max(ends[b.lane] ?? 0, b.top + b.height);
    const free = ends.findIndex((e) => e <= top);
    group.push({ id: i.id, category: i.category, top, height: h, lane: free === -1 ? ends.length : free, lanes: 1 });
    reach = Math.max(reach, top + h);
  }
  close();
  return out;
}

const hourLabel = (h: number) => `${h > 24 ? h - 24 : h}:00`;

export function dayColumns(
  blocks: readonly PlanBlock[],
  activities: readonly Activity[],
  date: string,
  now: number,
): DayColumns {
  const plan: Item[] = blocks.map((b, i) => ({
    id: `p${i}`,
    category: b.category,
    from: planMinute(b.start),
    to: planMinute(b.end),
  }));
  const did: Item[] = activities.map((a) => {
    const from = minuteOfDay(a.startAt, date);
    return { id: a.id, category: a.category, from, to: Math.max(from, minuteOfDay(a.endAt ?? now, date)) };
  });

  const all = [...plan, ...did];
  const from = Math.max(
    DAY_CUTOFF_HOUR,
    Math.min(USUAL_FROM, ...all.map((i) => Math.floor(i.from / 60))),
  );
  const to = Math.min(LAST_HOUR, Math.max(USUAL_TO, ...all.map((i) => Math.ceil(i.to / 60))));
  const height = (to - from) * HOUR_PX;
  // A sleep-over session keeps its real end; the column stops at 04:00.
  const cut = (items: Item[]) =>
    items.map((i) => ({ ...i, from: Math.max(i.from, from * 60), to: Math.min(i.to, to * 60) }));

  const hours: DayColumns['hours'] = [];
  for (let h = Math.ceil(from / 3) * 3; h < to; h += 3) {
    hours.push({ label: hourLabel(h), top: (h - from) * HOUR_PX });
  }

  const nowMin = minuteOfDay(now, date);
  return {
    height,
    hours,
    plan: place(cut(plan), from * 60, height),
    did: place(cut(did), from * 60, height),
    nowTop: nowMin >= from * 60 && nowMin <= to * 60 ? ((nowMin - from * 60) / 60) * HOUR_PX : null,
  };
}
