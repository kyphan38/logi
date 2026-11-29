import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calSegments, dayAxis, median, nightSignals, overlapMin } from '@/lib/signal-math';

test('dayAxis shifts hours before 04:00 past midnight so 01:00 sorts after 23:30', () => {
  assert.equal(dayAxis(6 * 60), 360);
  assert.equal(dayAxis(23 * 60 + 30), 1410);
  assert.equal(dayAxis(1 * 60), 1500);
});

test('calSegments splits midnight-crossing sessions into two calendar days', () => {
  const start = new Date(2026, 10, 28, 23, 0, 0).getTime();
  const end = new Date(2026, 10, 29, 1, 30, 0).getTime();
  const segs = calSegments(start, end);
  assert.equal(segs.length, 2);
  assert.equal(segs[0].startMin, 23 * 60);
  assert.equal(segs[0].endMin, 24 * 60);
  assert.equal(segs[1].startMin, 0);
  assert.equal(segs[1].endMin, 90);
  assert.equal(overlapMin(segs[0], 20 * 60, 24 * 60), 60);
});

test('median and nightSignals summarize day edges', () => {
  assert.equal(median([]), null);
  assert.equal(median([10, 30, 20, 40]), 25);
  const night = nightSignals([
    { day: '2026-11-28', firstStartMin: 5 * 60 + 30, lastEndMin: 23 * 60 + 30, late: true },
    { day: '2026-11-29', firstStartMin: 8 * 60, lastEndMin: 21 * 60 + 30, late: false },
  ]);
  assert.equal(night.lateNightActivityDays, 1);
  assert.equal(night.earlyStartDays, 1);
  assert.equal(night.lastActivitySpreadMin, 120);
  assert.equal(night.daysWithActivity, 2);
});
