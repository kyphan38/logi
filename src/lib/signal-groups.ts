// Category and cross-correlation signal groups (Groups C-G) for lib/signals.ts.
import { logicalDate } from '@/lib/balance';
import { dailyTargetFor } from '@/lib/day-target';
import { daysBetween, weekOf, weekdayOf, type Range } from '@/lib/range';
import {
  HIGH_WORK_H,
  MIN_SAMPLE,
  calSegments,
  dayAxis,
  hoursInWindows,
  hoursOutsideWindow,
  isWeekend,
  mean,
  median,
  minutesOfDay,
  overlapMin,
  round1,
  type DayEdges,
  type Sess,
} from '@/lib/signal-math';
import { addDays } from '@/lib/timeline';
import { CATEGORIES, PRESETS, type Category } from '@/types/logi';

export interface WorkSignals {
  otHours: number;
  weekendWorkHours: number;
  lateWorkHours: number;
  longestWorkDay: { date: string; weekday: number; hours: number } | null;
  daysOver10hWork: number;
  officeDaysLogged: number;
  workEndSpreadMin: number | null;
}

export interface LearnSignals {
  morningLearnDays: number;
  morningLearnHours: number;
  eveningLearnDays: number;
  eveningLearnHours: number;
  weekendLearnHours: number;
  weekendLearnTarget: number;
  learnStreak: number;
  longestLearnBlockMin: number | null;
  daysWithZeroLearn: number;
  weekdayWorstForLearn: { weekday: number; hours: number } | null;
}

export interface FitnessSignals {
  sessions: number;
  sessionsPerWeek: number;
  longestGapDays: number | null;
  daysSinceLast: number | null;
  medianSessionMin: number | null;
  weekdayDistribution: number[];
  skippedAfterWorkDays: number;
}

export interface LeisureSignals {
  hours: number;
  lateLeisureHours: number;
  longestBlockMin: number | null;
  weekdayLeisureHours: number;
  weekendLeisureHours: number;
}

export interface Link {
  value: number;
  sampleSize: number;
}

export interface LinkSignals {
  learnOnHighWorkDays: Link | null;
  learnOnNormalDays: Link | null;
  learnAfterLateNights: Link | null;
  weekendLearnVsWeekendWork: { learn: number; work: number; sampleSize: number } | null;
  displacedBy: {
    up: Category;
    upHours: number;
    down: Category;
    downHours: number;
    sampleSize: number;
  } | null;
}

// Group C - Work
const WORK_START = 8 * 60;
const WORK_END = 17 * 60;
const LATE_WORK = 20 * 60;
const OFFICE_START = 7 * 60 + 45;
const LATE_WINDOWS: [number, number][] = [
  [LATE_WORK, 1440],
  [0, 4 * 60],
];

export function workSignals(
  sessions: Sess[],
  byDay: Map<string, Record<Category, number>>,
  elapsed: string[],
): WorkSignals {
  let longest: WorkSignals['longestWorkDay'] = null;
  let over10 = 0;
  for (const d of elapsed) {
    const h = byDay.get(d)?.work ?? 0;
    if (h > 10) over10++;
    if (h > 0 && (!longest || h > longest.hours)) {
      longest = { date: d, weekday: weekdayOf(d), hours: Math.round(h * 10) / 10 };
    }
  }

  const ends = new Map<string, number>();
  const starts = new Set<string>();
  for (const s of sessions) {
    if (s.category !== 'work') continue;
    const dayKey = logicalDate(s.rawStart);
    const endMin = dayAxis(minutesOfDay(s.rawEnd));
    ends.set(dayKey, Math.max(ends.get(dayKey) ?? 0, endMin));
    if (dayAxis(minutesOfDay(s.rawStart)) < OFFICE_START) starts.add(dayKey);
  }
  const endList = [...ends.values()];

  return {
    otHours: hoursOutsideWindow(sessions, 'work', WORK_START, WORK_END, (w) => !isWeekend(w)),
    weekendWorkHours: hoursInWindows(sessions, 'work', [[0, 1440]], isWeekend),
    lateWorkHours: hoursInWindows(sessions, 'work', LATE_WINDOWS),
    longestWorkDay: longest,
    daysOver10hWork: over10,
    officeDaysLogged: starts.size,
    workEndSpreadMin:
      endList.length >= 2 ? Math.round(Math.max(...endList) - Math.min(...endList)) : null,
  };
}

// Group D - Learn
const MORNING_START = 4 * 60;
const MORNING_END = 8 * 60;
const MORNING_MARK = 7 * 60;
const EVENING_START = 20 * 60;
const EVENING_END = 23 * 60;
export const STREAK_RATIO = 0.5;

export function learnSignals(
  sessions: Sess[],
  byDay: Map<string, Record<Category, number>>,
  elapsed: string[],
  weekTargets: Map<string, Record<Category, number>>,
  range: Range,
  today: string,
): LearnSignals {
  const learn = sessions.filter((s) => s.category === 'learn');

  const morningDays = new Set<string>();
  const eveningDays = new Set<string>();
  for (const s of learn) {
    if (minutesOfDay(s.rawStart) < MORNING_MARK) morningDays.add(s.day);
    for (const seg of calSegments(s.start, s.end)) {
      if (overlapMin(seg, EVENING_START, EVENING_END) > 0) eveningDays.add(s.day);
    }
  }

  const targetOf = (d: string) =>
    dailyTargetFor(weekdayOf(d), weekTargets.get(weekOf(d)) ?? PRESETS.normal.weekly).learn;

  let weekendTarget = 0;
  for (const d of elapsed) if (isWeekend(weekdayOf(d))) weekendTarget += targetOf(d);

  let streak = 0;
  const walk = [...elapsed];
  if (range.isPartial && walk[walk.length - 1] === today) walk.pop();
  for (let i = walk.length - 1; i >= 0; i--) {
    const d = walk[i];
    const t = targetOf(d);
    const got = byDay.get(d)?.learn ?? 0;
    if (t > 0 && got < t * STREAK_RATIO) break;
    if (t <= 0 && got <= 0) break;
    streak++;
  }

  const durations = learn.map((s) => s.minutes);

  return {
    morningLearnDays: morningDays.size,
    morningLearnHours: hoursInWindows(sessions, 'learn', [[MORNING_START, MORNING_END]]),
    eveningLearnDays: eveningDays.size,
    eveningLearnHours: hoursInWindows(sessions, 'learn', [[EVENING_START, EVENING_END]]),
    weekendLearnHours: hoursInWindows(sessions, 'learn', [[0, 1440]], isWeekend),
    weekendLearnTarget: weekendTarget,
    learnStreak: streak,
    longestLearnBlockMin: durations.length ? Math.round(Math.max(...durations)) : null,
    daysWithZeroLearn: elapsed.filter((d) => (byDay.get(d)?.learn ?? 0) <= 0).length,
    weekdayWorstForLearn: worstWeekday(byDay, elapsed),
  };
}

function worstWeekday(
  byDay: Map<string, Record<Category, number>>,
  elapsed: string[],
): { weekday: number; hours: number } | null {
  if (elapsed.length < 7) return null;
  const buckets: number[][] = [[], [], [], [], [], [], []];
  for (const d of elapsed) buckets[weekdayOf(d)].push(byDay.get(d)?.learn ?? 0);

  let worst: { weekday: number; hours: number } | null = null;
  for (let w = 0; w < 7; w++) {
    if (buckets[w].length === 0) continue;
    const h = Math.round(mean(buckets[w]) * 10) / 10;
    if (!worst || h < worst.hours) worst = { weekday: w, hours: h };
  }
  return worst;
}

// Group E - Fitness
export function fitnessSignals(
  sessions: Sess[],
  byDay: Map<string, Record<Category, number>>,
  elapsed: string[],
  dayCount: number,
  today: string,
): FitnessSignals {
  const fit = sessions.filter((s) => s.category === 'fitness');
  const dist = [0, 0, 0, 0, 0, 0, 0];
  for (const s of fit) dist[weekdayOf(s.day)]++;

  const fitDays = [...new Set(fit.map((s) => s.day))].sort();
  let longestGap: number | null = null;
  for (let i = 1; i < fitDays.length; i++) {
    const gap = daysBetween(fitDays[i - 1], fitDays[i]) - 1;
    if (longestGap === null || gap > longestGap) longestGap = gap;
  }

  const last = fitDays[fitDays.length - 1];
  const weeks = dayCount / 7;

  return {
    sessions: fit.length,
    sessionsPerWeek: weeks > 0 ? fit.length / weeks : 0,
    longestGapDays: longestGap,
    daysSinceLast: last ? Math.max(0, daysBetween(last, today) - 1) : null,
    medianSessionMin: round1(median(fit.map((s) => s.minutes))),
    weekdayDistribution: dist,
    skippedAfterWorkDays: elapsed.filter((d) => {
      const row = byDay.get(d);
      return (row?.work ?? 0) > HIGH_WORK_H && (row?.fitness ?? 0) <= 0;
    }).length,
  };
}

// Group F - Leisure
const LATE_LEISURE = 22 * 60;

export function leisureSignals(sessions: Sess[]): LeisureSignals {
  const lei = sessions.filter((s) => s.category === 'leisure');
  const durations = lei.map((s) => s.minutes);
  const lateWindows: [number, number][] = [
    [LATE_LEISURE, 1440],
    [0, 4 * 60],
  ];

  return {
    hours: lei.reduce((a, s) => a + s.minutes / 60, 0),
    lateLeisureHours: hoursInWindows(sessions, 'leisure', lateWindows),
    longestBlockMin: durations.length ? Math.round(Math.max(...durations)) : null,
    weekdayLeisureHours: hoursInWindows(sessions, 'leisure', [[0, 1440]], (w) => !isWeekend(w)),
    weekendLeisureHours: hoursInWindows(sessions, 'leisure', [[0, 1440]], isWeekend),
  };
}

// Group G - Cross-correlations
function link(values: number[]): Link | null {
  if (values.length < MIN_SAMPLE) return null;
  return { value: Math.round(mean(values) * 10) / 10, sampleSize: values.length };
}

export function linkSignals(i: {
  byDay: Map<string, Record<Category, number>>;
  elapsed: string[];
  edges: DayEdges[];
  actual: Record<Category, number>;
  prevActual: Record<Category, number> | null;
}): LinkSignals {
  const { byDay, elapsed, edges, actual, prevActual } = i;

  const high: number[] = [];
  const normal: number[] = [];
  for (const d of elapsed) {
    const row = byDay.get(d);
    if (!row) continue;
    (row.work > HIGH_WORK_H ? high : normal).push(row.learn);
  }

  const afterLateNightLearn: number[] = [];
  for (const e of edges) {
    if (!e.late) continue;
    const next = byDay.get(addDays(e.day, 1));
    if (!next) continue;
    afterLateNightLearn.push(next.learn);
  }

  const weekendDays = elapsed.filter((d) => isWeekend(weekdayOf(d)));
  let wLearn = 0;
  let wWork = 0;
  for (const d of weekendDays) {
    const row = byDay.get(d);
    wLearn += row?.learn ?? 0;
    wWork += row?.work ?? 0;
  }

  return {
    learnOnHighWorkDays: link(high),
    learnOnNormalDays: link(normal),
    learnAfterLateNights: link(afterLateNightLearn),
    weekendLearnVsWeekendWork:
      weekendDays.length >= MIN_SAMPLE
        ? {
            learn: Math.round(wLearn * 10) / 10,
            work: Math.round(wWork * 10) / 10,
            sampleSize: weekendDays.length,
          }
        : null,
    displacedBy: displacedBy(actual, prevActual, elapsed.length),
  };
}

const DISPLACE_MIN_H = 1;

function displacedBy(
  actual: Record<Category, number>,
  prev: Record<Category, number> | null,
  sampleSize: number,
): LinkSignals['displacedBy'] {
  if (!prev || sampleSize < MIN_SAMPLE) return null;

  let up: Category | null = null;
  let down: Category | null = null;
  for (const c of CATEGORIES) {
    const d = actual[c] - prev[c];
    if (d > 0 && (up === null || d > actual[up] - prev[up])) up = c;
    if (d < 0 && (down === null || d < actual[down] - prev[down])) down = c;
  }
  if (!up || !down) return null;

  const upHours = actual[up] - prev[up];
  const downHours = actual[down] - prev[down];
  if (upHours < DISPLACE_MIN_H || -downHours < DISPLACE_MIN_H) return null;

  return {
    up,
    upHours: Math.round(upHours * 10) / 10,
    down,
    downHours: Math.round(downHours * 10) / 10,
    sampleSize,
  };
}
