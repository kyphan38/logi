// Pure time-window, calendar-segment, and day-rhythm helpers for lib/signals.ts.
import { DAY_CUTOFF_HOUR, type Category } from '@/types/logi';

export const MIN = 60_000;

/** Below this many samples every cross-correlation is chance -> return `null`. */
export const MIN_SAMPLE = 3;

/** A heavy Work day: over 9h. For group G and `skippedAfterWorkDays`. */
export const HIGH_WORK_H = 9;

/**
 * No sleep data anymore (AMENDMENT-remove-sleep section 10), so LATE ACTIVITY
 * is used as an indirect signal.
 */
export const LATE_NIGHT_MIN = 23 * 60;
/** Starting the day before this mark counts as early. */
export const EARLY_START_MIN = 6 * 60;

/** Group B - Day rhythm, replacing the old Sleep group. */
export interface NightSignals {
  lateNightActivityDays: number;
  lastActivityMedian: number | null;
  lastActivitySpreadMin: number | null;
  earlyStartDays: number;
  daysWithActivity: number;
}

/** A session clipped to the range window. */
export interface Sess {
  category: Category;
  start: number;
  end: number;
  rawStart: number;
  rawEnd: number;
  day: string;
  minutes: number;
  fullHours: number;
}

/** A slice of a session within ONE calendar day, in minutes. */
export interface Seg {
  weekday: number;
  startMin: number;
  endMin: number;
}

/** A logical day with logs, reduced to its two ends. */
export interface DayEdges {
  day: string;
  firstStartMin: number;
  lastEndMin: number;
  late: boolean;
}

export function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function mean(xs: number[]): number {
  return xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function round0(v: number | null): number | null {
  return v === null ? null : Math.round(v);
}

export function round1(v: number | null): number | null {
  return v === null ? null : Math.round(v * 10) / 10;
}

export function minutesOfDay(ts: number): number {
  const d = new Date(ts);
  return d.getHours() * 60 + d.getMinutes();
}

/**
 * The LOGICAL DAY axis: minutes in the day, with hours before 04:00 shifted +1440
 * so 01:00 (1500) sorts after 23:30 (1410) within the same logical day.
 */
export function dayAxis(min: number): number {
  return min < DAY_CUTOFF_HOUR * 60 ? min + 1440 : min;
}

function midnightOf(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function nextMidnight(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 1);
  return d.getTime();
}

/** Splits [s, e) by calendar day (00:00 wall-clock cut). */
export function calSegments(s: number, e: number): Seg[] {
  const out: Seg[] = [];
  let cur = s;
  for (let guard = 0; cur < e && guard < 400; guard++) {
    const day0 = midnightOf(cur);
    const day1 = nextMidnight(cur);
    const stop = Math.min(e, day1);
    out.push({
      weekday: new Date(day0).getDay(),
      startMin: (cur - day0) / MIN,
      endMin: (stop - day0) / MIN,
    });
    cur = stop;
  }
  return out;
}

export function overlapMin(seg: Seg, a: number, b: number): number {
  return Math.max(0, Math.min(seg.endMin, b) - Math.max(seg.startMin, a));
}

export const isWeekend = (weekday: number) => weekday === 0 || weekday === 6;

export function hoursInWindows(
  sessions: Sess[],
  category: Category,
  windows: [number, number][],
  dayFilter?: (weekday: number) => boolean,
): number {
  let min = 0;
  for (const s of sessions) {
    if (s.category !== category) continue;
    for (const seg of calSegments(s.start, s.end)) {
      if (dayFilter && !dayFilter(seg.weekday)) continue;
      for (const [a, b] of windows) min += overlapMin(seg, a, b);
    }
  }
  return min / 60;
}

export function hoursOutsideWindow(
  sessions: Sess[],
  category: Category,
  a: number,
  b: number,
  dayFilter?: (weekday: number) => boolean,
): number {
  let min = 0;
  for (const s of sessions) {
    if (s.category !== category) continue;
    for (const seg of calSegments(s.start, s.end)) {
      if (dayFilter && !dayFilter(seg.weekday)) continue;
      min += seg.endMin - seg.startMin - overlapMin(seg, a, b);
    }
  }
  return min / 60;
}

export function dayEdges(sessions: Sess[]): DayEdges[] {
  const map = new Map<string, DayEdges>();
  for (const s of sessions) {
    const startMin = dayAxis(minutesOfDay(s.rawStart));
    const endMin = dayAxis(minutesOfDay(s.rawEnd));
    const late = endMin >= LATE_NIGHT_MIN;

    const prev = map.get(s.day);
    if (!prev) {
      map.set(s.day, { day: s.day, firstStartMin: startMin, lastEndMin: endMin, late });
      continue;
    }
    prev.firstStartMin = Math.min(prev.firstStartMin, startMin);
    prev.lastEndMin = Math.max(prev.lastEndMin, endMin);
    prev.late = prev.late || late;
  }
  return [...map.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
}

export function nightSignals(edges: DayEdges[]): NightSignals {
  const ends = edges.map((e) => e.lastEndMin);
  return {
    lateNightActivityDays: edges.filter((e) => e.late).length,
    lastActivityMedian: round0(median(ends)),
    lastActivitySpreadMin:
      ends.length >= 2 ? Math.round(Math.max(...ends) - Math.min(...ends)) : null,
    earlyStartDays: edges.filter((e) => e.firstStartMin < EARLY_START_MIN).length,
    daysWithActivity: edges.length,
  };
}
