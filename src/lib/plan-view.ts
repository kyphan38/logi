// ---------------------------------------------------------------------------
// logi - The four rows of the Plan page, and the week strips of Schedule
//
// Pure file: no React, no Firestore.
// ---------------------------------------------------------------------------
import { planMinute, type DayPlan } from '@/lib/day-plan';
import type { Span } from '@/lib/day-strip';
import { countdownText, daysUntil } from '@/lib/events';
import type { Weekly } from '@/lib/rollover';
import { h } from '@/lib/targets-view';
import { CATEGORIES, CATEGORY_LABEL, type EventItem, type RoutineGroup } from '@/types/logi';

/** "Learn 31h, 13.2h to go": the category with the most hours left. */
export function mostToGo(goal: Weekly, did: Weekly): string {
  const left = CATEGORIES.map((c) => ({ c, left: goal[c] - did[c] })).sort((a, b) => b.left - a.left)[0];
  if (left.left < 0.05) return 'All targets reached';
  return `${CATEGORY_LABEL[left.c]} ${h(goal[left.c])}, ${h(left.left)} to go`;
}

const items = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;

export function routineLine(groups: readonly RoutineGroup[]): { value: string; more: string } {
  const total = groups.reduce((t, g) => t + g.items.length, 0);
  if (total === 0) return { value: 'No items yet', more: 'Things to tick each day' };
  return { value: items(total), more: groups.map((g) => `${g.title} ${g.items.length}`).join(' · ') };
}

/** The nearest date first; `upcoming` is already sorted. */
export function datesLine(upcoming: readonly EventItem[], now: number): { value: string; more: string } {
  const [first, ...rest] = upcoming;
  if (!first) return { value: 'Nothing coming up', more: 'Exams, deadlines, trips' };
  const when = countdownText(daysUntil(first.date, now)).toLowerCase();
  return { value: `${first.title} ${when}`, more: rest.length > 0 ? `${rest.length} more after that` : 'Nothing after that' };
}

/** 6:00 to 24:00, stretched only when a block sits outside it. */
export function scheduleSpan(plan: DayPlan): Span {
  const all = Object.values(plan).flat();
  const from = Math.min(6 * 60, ...all.map((b) => planMinute(b.start)));
  const to = Math.max(24 * 60, ...all.map((b) => planMinute(b.end)));
  return { from: Math.floor(from / 60) * 60, to: Math.ceil(to / 60) * 60 };
}
