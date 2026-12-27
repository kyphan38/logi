import assert from 'node:assert/strict';
import { test } from 'node:test';

import { modeOf, stepHours } from '@/lib/targets-view';
import { PRESETS, type WeekTarget } from '@/types/logi';

test('stepHours moves to whole hours and stops at the bounds', () => {
  const b = { min: 3, max: 70 };
  assert.equal(stepHours(31, 1, b), 32);
  assert.equal(stepHours(30.7, 1, b), 31);
  assert.equal(stepHours(30.7, -1, b), 30);
  assert.equal(stepHours(3, -1, b), 3);
  assert.equal(stepHours(70, 1, b), 70);
});

test('modeOf says Custom once the hours differ from the preset', () => {
  const t = { preset: 'normal', weekly: { ...PRESETS.normal.weekly }, debtApplied: {} } as unknown as WeekTarget;
  assert.equal(modeOf(t), 'Normal');
  assert.equal(modeOf({ ...t, weekly: { ...t.weekly, learn: 35, work: 39 } }), 'Custom');
});
