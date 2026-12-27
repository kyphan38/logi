import { test } from 'node:test';
import assert from 'node:assert/strict';

import type { PlanBlock } from '@/lib/day-plan';
import { DAY_SPAN, loggedParts, minuteOfDay, nextBlock, percentAt, plainClock, planParts } from '@/lib/day-strip';
import type { Activity } from '@/types/logi';

const DATE = '2026-12-27';
const at = (h: number, m = 0) => new Date(2026, 11, 27, h, m).getTime();
const act = (o: Partial<Activity>): Activity =>
  ({ id: 'a', category: 'learn', status: 'done', startAt: at(9), endAt: at(10), ...o }) as Activity;

test('the strip runs from 04:00 to 04:00', () => {
  assert.equal(percentAt(4 * 60, DAY_SPAN), 0);
  assert.equal(percentAt(16 * 60, DAY_SPAN), 50);
  assert.equal(percentAt(28 * 60, DAY_SPAN), 100);
});

test('a time after midnight stays on the same logical day', () => {
  assert.equal(minuteOfDay(at(25, 30), DATE), 1530);
  const [p] = planParts([{ start: '23:00', end: '01:00', category: 'leisure' }], DAY_SPAN);
  assert.ok(Math.abs(p.left - (19 / 24) * 100) < 1e-9);
  assert.ok(Math.abs(p.width - (2 / 24) * 100) < 1e-9);
});

test('a block outside the span is dropped, one across its edge is cut', () => {
  const span = { from: 6 * 60, to: 24 * 60 };
  const blocks: PlanBlock[] = [
    { start: '04:30', end: '05:30', category: 'fitness' },
    { start: '05:00', end: '07:00', category: 'fitness' },
  ];
  const parts = planParts(blocks, span);
  assert.equal(parts.length, 1);
  assert.equal(parts[0].left, 0);
  assert.ok(Math.abs(parts[0].width - (1 / 18) * 100) < 1e-9);
});

test('a running session reaches now; scheduled and abandoned are left out', () => {
  const parts = loggedParts(
    [
      act({ id: 'run', status: 'active', endAt: null }),
      act({ id: 'later', status: 'scheduled', startAt: at(20), endAt: null }),
      act({ id: 'dropped', status: 'abandoned' }),
    ],
    DATE,
    at(12),
    DAY_SPAN,
  );
  assert.deepEqual(parts.map((p) => p.id), ['run']);
  assert.ok(Math.abs(parts[0].width - (3 / 24) * 100) < 1e-9);
});

test('next block is the first one not started', () => {
  const blocks: PlanBlock[] = [
    { start: '09:00', end: '12:00', category: 'learn' },
    { start: '14:00', end: '17:00', category: 'learn' },
  ];
  assert.equal(nextBlock(blocks, DATE, at(9, 1))?.start, '14:00');
  assert.equal(nextBlock(blocks, DATE, at(18)), null);
});

test('clock without a leading zero', () => {
  assert.equal(plainClock('09:00'), '9:00');
  assert.equal(plainClock('00:30'), '0:30');
  assert.equal(plainClock('14:00'), '14:00');
});
