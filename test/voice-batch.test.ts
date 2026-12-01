import { test } from 'node:test';
import assert from 'node:assert/strict';

import type { ParsedCommand } from '@/lib/parse-sanitize';
import { describeEntry, planBatch } from '@/lib/voice-batch';
import { at, H } from './_helpers.ts';

const NOW = at('2026-11-16', '20:00');
const cmd = (over: Partial<ParsedCommand>): ParsedCommand =>
  ({
    intent: 'log_past',
    category: 'work',
    label: null,
    startAt: null,
    endAt: null,
    bedtimeAt: null,
    confidence: 0.95,
    clarifyQuestion: null,
    clarifyOptions: null,
    targetActivityId: null,
    transcript: '',
    ...over,
  }) as ParsedCommand;

test('describe: a range, a running start, and a bedtime from last night', () => {
  assert.equal(describeEntry(cmd({ label: 'devops', startAt: at('2026-11-16', '08:00'), endAt: at('2026-11-16', '12:00') }), NOW), 'Work · devops · 08:00-12:00');
  assert.equal(describeEntry(cmd({ intent: 'start', category: 'learn', startAt: NOW - H }), NOW), 'Learn · from 19:00');
  assert.equal(describeEntry(cmd({ intent: 'bedtime', category: null, bedtimeAt: at('2026-11-15', '23:30') }), NOW), 'Bedtime 23:30, yesterday');
});

test('batch: complete entries are ready, ones missing a time are not', () => {
  const items = planBatch(
    [
      cmd({ startAt: at('2026-11-16', '08:00'), endAt: at('2026-11-16', '12:00') }),
      cmd({ category: 'fitness', startAt: at('2026-11-16', '18:00'), endAt: null }),
      cmd({ intent: 'bedtime', category: null, bedtimeAt: at('2026-11-15', '23:30') }),
    ],
    { active: [] },
  );
  assert.deepEqual(items.map((i) => i.ready), [true, false, true]);
});

test('batch: edit and delete are never saved from the batch', () => {
  const items = planBatch(
    [
      cmd({ intent: 'edit', category: 'learn' }),
      cmd({ intent: 'edit', category: 'learn', targetActivityId: 'run' }),
      cmd({ intent: 'delete', category: null }),
      cmd({ intent: 'delete', category: null, targetActivityId: 'older' }),
    ],
    { active: [{ id: 'run' }], lastCreatedId: 'older' },
  );
  assert.deepEqual(
    items.map((i) => [i.ready, i.note]),
    Array(4).fill([false, 'Say it on its own.']),
  );
});

test('batch: stop is ready only for a running activity', () => {
  const stop = (targetActivityId: string | null) => cmd({ intent: 'stop', category: null, targetActivityId });
  const one = planBatch([stop(null), stop('run'), stop('done')], { active: [{ id: 'run' }] });
  assert.deepEqual(one.map((i) => i.ready), [true, true, false]);
  assert.equal(one[0].cmd.targetActivityId, 'run');
  assert.equal(one[2].note, 'Which one? Say it on its own.');

  const two = planBatch([stop(null)], { active: [{ id: 'a' }, { id: 'b' }] });
  assert.deepEqual([two[0].ready, two[0].note], [false, 'Which one? Say it on its own.']);
});

test('batch: an entry that is not ready says why, a question stays a question', () => {
  const items = planBatch(
    [
      cmd({ intent: 'clarify', clarifyQuestion: '10 AM or 10 PM?' }),
      cmd({ category: null, startAt: at('2026-11-16', '08:00'), endAt: at('2026-11-16', '09:00') }),
      cmd({ startAt: at('2026-11-16', '18:00') }),
      cmd({ startAt: at('2026-11-16', '08:00'), endAt: at('2026-11-16', '12:00') }),
    ],
    { active: [] },
  );
  assert.deepEqual(
    items.map((i) => i.note),
    ['10 AM or 10 PM? Add it by hand.', 'Needs a category. Add it by hand.', 'Needs a time. Add it by hand.', null],
  );
});
