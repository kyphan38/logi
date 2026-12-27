import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dayColumns, HOUR_PX, MIN_BLOCK_PX } from '@/lib/day-columns';
import type { Activity, Category } from '@/types/logi';

const DAY = '2026-12-27';
const at = (h: number, m = 0) => new Date(2026, 11, 27, h, m).getTime();
const act = (id: string, category: Category, startAt: number, endAt: number | null) =>
  ({ id, category, startAt, endAt, status: 'done' }) as unknown as Activity;
const NEXT_DAY = at(36);

test('a usual day runs from 6:00 to 23:00 with a line every 3 hours', () => {
  const c = dayColumns([], [], DAY, NEXT_DAY);
  assert.equal(c.height, 17 * HOUR_PX);
  assert.deepEqual(c.hours.map((h) => h.label), ['6:00', '9:00', '12:00', '15:00', '18:00', '21:00']);
  assert.equal(c.nowTop, null);
});

test('blocks sit at their time and keep a readable height', () => {
  const c = dayColumns(
    [{ start: '09:00', end: '12:00', category: 'learn' }],
    [act('a', 'learn', at(8), at(8, 5))],
    DAY,
    NEXT_DAY,
  );
  assert.equal(c.plan[0].top, 3 * HOUR_PX + 1);
  assert.equal(c.plan[0].height, 3 * HOUR_PX - 2);
  assert.equal(c.did[0].height, MIN_BLOCK_PX);
});

test('early and late records stretch the day, up to 04:00', () => {
  const c = dayColumns([], [act('a', 'fitness', at(5), at(6)), act('b', 'leisure', at(23), at(30))], DAY, NEXT_DAY);
  assert.equal(c.height, 23 * HOUR_PX);
  const late = c.did.find((b) => b.id === 'b')!;
  assert.ok(late.top + late.height <= c.height);
});

test('overlapping sessions stand side by side, later ones get the full width', () => {
  const c = dayColumns(
    [],
    [act('a', 'work', at(9), at(12)), act('b', 'learn', at(10), at(11)), act('c', 'fitness', at(15), at(16))],
    DAY,
    NEXT_DAY,
  );
  const by = Object.fromEntries(c.did.map((b) => [b.id, [b.lane, b.lanes]]));
  assert.deepEqual(by, { a: [0, 2], b: [1, 2], c: [0, 1] });
});

test('a running session reaches to now', () => {
  const c = dayColumns([], [act('a', 'learn', at(9), null)], DAY, at(11));
  assert.equal(c.did[0].height, 2 * HOUR_PX - 2);
  assert.equal(c.nowTop, 5 * HOUR_PX);
});
