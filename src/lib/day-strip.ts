// ---------------------------------------------------------------------------
// logi - One day as a strip (Today, Plan > Schedule)
//
// Positions are percent of a span of minutes counted from 00:00 of the logical
// day, so 01:30 after midnight is minute 1530. Today's strip covers the whole
// logical day, 04:00 to 04:00.
//
// Pure file: no React, no Firestore.
// ---------------------------------------------------------------------------
import { blockWindow, planMinute, type PlanBlock } from '@/lib/day-plan';
import { dayWindow } from '@/lib/timeline';
import { DAY_CUTOFF_HOUR, type Activity, type Category } from '@/types/logi';

export interface Span {
  /** Minutes from 00:00 of the logical day. */
  from: number;
  to: number;
}

/** The logical day: 04:00 to 04:00. */
export const DAY_SPAN: Span = { from: DAY_CUTOFF_HOUR * 60, to: (DAY_CUTOFF_HOUR + 24) * 60 };

export interface StripPart {
  id: string;
  category: Category;
  /** Percent of the strip. */
  left: number;
  width: number;
}

/** Where a minute sits on the strip, 0..100. */
export function percentAt(minute: number, span: Span): number {
  const p = ((minute - span.from) / (span.to - span.from)) * 100;
  return Math.min(100, Math.max(0, p));
}

function part(id: string, category: Category, from: number, to: number, span: Span): StripPart | null {
  const left = percentAt(from, span);
  const width = percentAt(to, span) - left;
  return width > 0 ? { id, category, left, width } : null;
}

const notNull = (p: StripPart | null): p is StripPart => p !== null;

export function planParts(blocks: readonly PlanBlock[], span: Span): StripPart[] {
  return blocks
    .map((b, i) => part(`p${i}`, b.category, planMinute(b.start), planMinute(b.end), span))
    .filter(notNull);
}

/** Minutes from 00:00 of `date` to a moment. */
export function minuteOfDay(ts: number, date: string): number {
  return (ts - dayWindow(date).start) / 60_000 + DAY_CUTOFF_HOUR * 60;
}

/** Logged sessions; a running one reaches to `now`. */
export function loggedParts(
  activities: readonly Activity[],
  date: string,
  now: number,
  span: Span,
): StripPart[] {
  return activities
    .filter((a) => a.status !== 'abandoned' && a.status !== 'scheduled')
    .map((a) =>
      part(a.id, a.category, minuteOfDay(a.startAt, date), minuteOfDay(a.endAt ?? now, date), span),
    )
    .filter(notNull);
}

/** The first planned block that has not started yet. */
export function nextBlock(blocks: readonly PlanBlock[], date: string, now: number): PlanBlock | null {
  return blocks.find((b) => blockWindow(date, b).start > now) ?? null;
}

/** "09:00" → "9:00". */
export function plainClock(clock: string): string {
  return clock.replace(/^0(?=\d)/, '');
}
