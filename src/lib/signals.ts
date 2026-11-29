// ---------------------------------------------------------------------------
// logi - Deterministic stats for AI Insights (Stage 7 Task 1)
//
// Stage 7's fixed rule:
//     Code computes. The AI only interprets and picks what is worth saying.
//
// Pure: no React, no Firestore, no Gemini. Tested with `node --test`.
// Math helpers live in `signal-math.ts`; Groups C-G live in `signal-groups.ts`.
// ---------------------------------------------------------------------------
import { logicalDate } from '@/lib/balance';
import { logQuality, type LogQuality } from '@/lib/log-quality';
import { actualForRange, overlapForRange } from '@/lib/range-target';
import { daysBetween, daysOf, rangeLabel, weekOf, type Range } from '@/lib/range';
import {
  STREAK_RATIO,
  fitnessSignals,
  learnSignals,
  leisureSignals,
  linkSignals,
  workSignals,
  type FitnessSignals,
  type LearnSignals,
  type LeisureSignals,
  type Link,
  type LinkSignals,
  type WorkSignals,
} from '@/lib/signal-groups';
import {
  EARLY_START_MIN,
  HIGH_WORK_H,
  LATE_NIGHT_MIN,
  MIN,
  MIN_SAMPLE,
  dayEdges,
  median,
  nightSignals,
  round1,
  type NightSignals,
  type Sess,
} from '@/lib/signal-math';
import { addDays, dayWindow } from '@/lib/timeline';
import { CATEGORIES, PRESETS, type Activity, type Category, type PresetId } from '@/types/logi';

const H = 3_600_000;

export {
  EARLY_START_MIN,
  HIGH_WORK_H,
  LATE_NIGHT_MIN,
  MIN_SAMPLE,
  STREAK_RATIO,
  type FitnessSignals,
  type LearnSignals,
  type LeisureSignals,
  type Link,
  type LinkSignals,
  type NightSignals,
  type WorkSignals,
};

/** Group A - every category gets the same set of stats, no favorites. */
export interface CatStat {
  actual: number;
  expected: number;
  deviationPct: number | null;
  deltaVsPrevious: number | null;
  sessions: number;
  medianSessionMin: number | null;
  longestBlockMin: number | null;
  zeroDays: number;
}

export interface Signals {
  from: string;
  to: string;
  rangeLabel: string;
  dayCount: number;
  elapsedDays: number;
  preset: PresetId | null;
  logQuality: LogQuality;
  overlapHours: number;
  recordCount: number;
  hasPrevious: boolean;
  byCategory: Record<Category, CatStat>;
  night: NightSignals;
  work: WorkSignals;
  learn: LearnSignals;
  fitness: FitnessSignals;
  leisure: LeisureSignals;
  links: LinkSignals;
}

export interface PreviousPeriod {
  activities: Activity[];
  expected: Record<Category, number>;
}

export function previousRange(range: Range): Range {
  const n = daysBetween(range.from, range.to);
  return {
    from: addDays(range.from, -n),
    to: addDays(range.to, -n),
    kind: 'custom',
    isPartial: false,
  };
}

function zero(): Record<Category, number> {
  return Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
}

export function computeSignals(
  activities: Activity[],
  range: Range,
  expected: Record<Category, number>,
  weekTargets: Map<string, Record<Category, number>>,
  previous: PreviousPeriod | undefined,
  now: number,
): Signals {
  const days = daysOf(range);
  const today = logicalDate(now);
  const elapsed = days.filter((d) => d <= today);

  const sessions = toSessions(activities, range, now);
  const byDay = hoursByDay(sessions, days);

  const actual = actualForRange(activities, range, now);
  const prevActual = previous
    ? actualForRange(previous.activities, previousRange(range), now)
    : null;

  const byCategory = {} as Record<Category, CatStat>;
  for (const c of CATEGORIES) {
    const own = sessions.filter((s) => s.category === c);
    const durations = own.map((s) => s.minutes);
    byCategory[c] = {
      actual: actual[c],
      expected: expected[c] ?? 0,
      deviationPct:
        (expected[c] ?? 0) > 0 ? (actual[c] - expected[c]) / expected[c] : null,
      deltaVsPrevious: prevActual ? actual[c] - prevActual[c] : null,
      sessions: own.length,
      medianSessionMin: round1(median(durations)),
      longestBlockMin: durations.length ? Math.round(Math.max(...durations)) : null,
      zeroDays: elapsed.filter((d) => (byDay.get(d)?.[c] ?? 0) <= 0).length,
    };
  }

  const edges = dayEdges(sessions);
  const preset = presetOf(range, weekTargets);

  return {
    from: range.from,
    to: range.to,
    rangeLabel: rangeLabel(range),
    dayCount: days.length,
    elapsedDays: elapsed.length,
    preset,
    logQuality: logQuality(activities, range, now),
    overlapHours: overlapForRange(activities, range, now),
    recordCount: sessions.length,
    hasPrevious: previous != null,
    byCategory,
    night: nightSignals(edges),
    work: workSignals(sessions, byDay, elapsed),
    learn: learnSignals(sessions, byDay, elapsed, weekTargets, range, today),
    fitness: fitnessSignals(sessions, byDay, elapsed, days.length, today),
    leisure: leisureSignals(sessions),
    links: linkSignals({ byDay, elapsed, edges, actual, prevActual }),
  };
}

function presetOf(
  range: Range,
  weekTargets: Map<string, Record<Category, number>>,
): PresetId | null {
  const weekly = weekTargets.get(weekOf(range.from));
  if (!weekly) return null;
  for (const id of Object.keys(PRESETS) as PresetId[]) {
    const p = PRESETS[id].weekly;
    if (CATEGORIES.every((c) => Math.abs(p[c] - weekly[c]) < 0.05)) return id;
  }
  return null;
}

function toSessions(activities: Activity[], range: Range, now: number): Sess[] {
  const winStart = dayWindow(range.from).start;
  const winEnd = Math.min(dayWindow(range.to).end, now);
  const out: Sess[] = [];

  for (const a of activities) {
    if (a.status === 'abandoned' || a.status === 'scheduled') continue;
    const rawEnd = Math.min(a.endAt ?? now, now);
    const s = Math.max(a.startAt, winStart);
    const e = Math.min(rawEnd, winEnd);
    if (e <= s) continue;
    out.push({
      category: a.category,
      start: s,
      end: e,
      rawStart: a.startAt,
      rawEnd,
      day: logicalDate(a.startAt),
      minutes: (e - s) / MIN,
      fullHours: (rawEnd - a.startAt) / H,
    });
  }
  return out.sort((x, y) => x.start - y.start);
}

function hoursByDay(sessions: Sess[], days: string[]): Map<string, Record<Category, number>> {
  const map = new Map<string, Record<Category, number>>();
  for (const d of days) map.set(d, zero());

  for (const s of sessions) {
    let cur = s.start;
    for (let guard = 0; cur < s.end && guard < 400; guard++) {
      const d = logicalDate(cur);
      const stop = Math.min(s.end, dayWindow(d).end);
      const row = map.get(d);
      if (row) row[s.category] += (stop - cur) / H;
      cur = stop;
    }
  }
  return map;
}
