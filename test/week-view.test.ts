import assert from 'node:assert/strict';
import { test } from 'node:test';

import { weekDays, yearGrid } from '@/lib/week-view';
import type { Activity, Category } from '@/types/logi';

const act = (logicalDate: string, category: Category, hours: number) => {
  const [y, m, d] = logicalDate.split('-').map(Number);
  const startAt = new Date(y, m - 1, d, 9).getTime();
  return { id: logicalDate + category, logicalDate, category, startAt, endAt: startAt + hours * 3_600_000, status: 'done' } as unknown as Activity;
};
const NOW = new Date(2026, 11, 27, 12).getTime();

test('weekDays gives seven days, empty ones too', () => {
  const days = weekDays('2026-12-21', [act('2026-12-21', 'work', 4), act('2026-12-21', 'learn', 1), act('2026-12-23', 'learn', 2)], NOW);
  assert.deepEqual(days.map((d) => d.total), [5, 0, 2, 0, 0, 0, 0]);
  assert.equal(days[0].label, 'Mon');
  assert.equal(days[6].date, '2026-12-27');
});

test('yearGrid has real month lengths and no value for days to come', () => {
  const { rows, max } = yearGrid('2026', [act('2026-02-03', 'work', 6), act('2026-02-04', 'learn', 2)], '2026-12-27', NOW);
  assert.equal(rows.length, 12);
  assert.equal(rows[1].days.length, 28);
  assert.equal(rows[1].days[2].total, 6);
  assert.equal(rows[11].days[26].total, 0);
  assert.equal(rows[11].days[27].total, null);
  assert.equal(max, 6);
});
