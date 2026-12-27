import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EMPTY_PLAN } from '@/lib/day-plan';
import { datesLine, mostToGo, routineLine, scheduleSpan } from '@/lib/plan-view';
import type { EventItem, RoutineGroup } from '@/types/logi';

const NOW = new Date(2026, 11, 27, 12).getTime();
const event = (title: string, date: string) => ({ id: title, title, date, time: null }) as unknown as EventItem;

test('mostToGo names the category with the most hours left', () => {
  const goal = { learn: 31, work: 40, fitness: 8, leisure: 10 };
  assert.equal(mostToGo(goal, { learn: 17.8, work: 38, fitness: 8, leisure: 3 }), 'Learn 31h, 13.2h to go');
  assert.equal(mostToGo(goal, { learn: 31, work: 45, fitness: 8, leisure: 10 }), 'All targets reached');
});

test('routineLine counts every group', () => {
  const g = (title: string, n: number) => ({ id: title, title, items: Array(n).fill({}) }) as unknown as RoutineGroup;
  assert.deepEqual(routineLine([g('Morning', 3), g('Evening', 2)]), { value: '5 items', more: 'Morning 3 · Evening 2' });
  assert.equal(routineLine([g('Morning', 1)]).value, '1 item');
  assert.equal(routineLine([]).value, 'No items yet');
});

test('datesLine says how far the first date is', () => {
  const list = [event('IELTS mock test', '2026-12-30'), event('Trip', '2027-01-20'), event('Exam', '2027-02-01')];
  assert.deepEqual(datesLine(list, NOW), { value: 'IELTS mock test in 3 days', more: '2 more after that' });
  assert.equal(datesLine([], NOW).value, 'Nothing coming up');
});

test('scheduleSpan is 6:00 to 24:00 and stretches for a block outside it', () => {
  assert.deepEqual(scheduleSpan(EMPTY_PLAN), { from: 360, to: 1440 });
  const late = { ...EMPTY_PLAN, saturday: [{ start: '22:00', end: '01:30', category: 'leisure' as const }] };
  assert.deepEqual(scheduleSpan(late), { from: 360, to: 1560 });
});
