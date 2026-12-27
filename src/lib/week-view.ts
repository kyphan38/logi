// ---------------------------------------------------------------------------
// logi - Numbers for History > Week and History > Year
//
// A day here is a logical day (04:00 cut), like every category total.
// Pure file: no React, no Firestore.
// ---------------------------------------------------------------------------
import { actualHours } from '@/lib/balance';
import { addDays } from '@/lib/timeline';
import { CATEGORIES, type Activity, type Category } from '@/types/logi';

/** Work first: the longest bar on top. */
export const CATEGORY_ORDER: readonly Category[] = ['work', 'learn', 'fitness', 'leisure'];

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export interface DayTotal {
  date: string;
  hours: Record<Category, number>;
  total: number;
}

function byDate(activities: readonly Activity[]): Map<string, Activity[]> {
  const out = new Map<string, Activity[]>();
  for (const a of activities) {
    const list = out.get(a.logicalDate);
    if (list) list.push(a);
    else out.set(a.logicalDate, [a]);
  }
  return out;
}

function totalOf(date: string, list: Activity[], now: number): DayTotal {
  const hours = actualHours(list, now);
  return { date, hours, total: CATEGORIES.reduce((t, c) => t + hours[c], 0) };
}

/** Monday to Sunday, days without records included. */
export function weekDays(monday: string, activities: readonly Activity[], now: number): (DayTotal & { label: string })[] {
  const map = byDate(activities);
  return DOW.map((label, i) => {
    const date = addDays(monday, i);
    return { label, ...totalOf(date, map.get(date) ?? [], now) };
  });
}

export interface YearRow {
  month: string;
  /** null = not here yet. */
  days: { date: string; total: number | null }[];
}

/** Twelve rows of days for the year grid, and the strongest day for its scale. */
export function yearGrid(
  year: string,
  activities: readonly Activity[],
  today: string,
  now: number,
): { rows: YearRow[]; max: number } {
  const map = byDate(activities);
  let max = 0;
  const rows = Array.from({ length: 12 }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, '0')}`;
    const count = new Date(Number(year), i + 1, 0).getDate();
    const days = Array.from({ length: count }, (_, d) => {
      const date = `${month}-${String(d + 1).padStart(2, '0')}`;
      if (date > today) return { date, total: null };
      const { total } = totalOf(date, map.get(date) ?? [], now);
      max = Math.max(max, total);
      return { date, total };
    });
    return { month, days };
  });
  return { rows, max };
}
