// Runs the real useVoice with a tiny hook runtime and a fake parser and writer.
import * as nodeModule from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import type { ParsedCommand } from '@/lib/parse-sanitize';
import { H } from './_helpers.ts';

const STUB = new URL('./_voice-stubs.ts', import.meta.url).href;
const STUBBED = ['react', '@/lib/activities', '@/lib/voice-command'];
type Resolve = (specifier: string, context: unknown, next: (s: string, c: unknown) => unknown) => unknown;
// @types/node 20 does not know registerHooks yet.
const { registerHooks } = nodeModule as unknown as { registerHooks: (hooks: { resolve: Resolve }) => void };
registerHooks({
  resolve: (specifier, context, next) =>
    STUBBED.includes(specifier) ? { url: STUB, shortCircuit: true } : next(specifier, context),
});
const stubs = await import('./_voice-stubs.ts');
// Renamed: outside React the hooks lint rule does not apply.
const { useVoice: voiceHook } = await import('@/hooks/useVoice');

const cmd = (over: Partial<ParsedCommand>): ParsedCommand => ({
  intent: 'start',
  category: 'work',
  label: null,
  startAt: Date.now() - H,
  endAt: null,
  bedtimeAt: null,
  confidence: 0.95,
  clarifyQuestion: null,
  clarifyOptions: null,
  targetActivityId: null,
  transcript: 'x',
  ...over,
});

test('clarify answer: several entries open the batch card, none is dropped', async () => {
  const replies = [
    [cmd({ intent: 'clarify', clarifyQuestion: '10 AM or 10 PM?', clarifyOptions: ['10 AM', '10 PM'] })],
    [cmd({}), cmd({ category: 'learn' })],
  ];
  globalThis.fetch = async () => Response.json({ entries: replies.shift() });
  const render = () => {
    stubs.rewind();
    return voiceHook('u', [], () => {});
  };

  await render().handleRecording({ base64: 'a', mimeType: 'audio/mp4' } as never, () => {});
  assert.equal(render().clarify?.question, '10 AM or 10 PM?');
  await render().answerClarify('10 AM', () => {});

  const voice = render();
  assert.deepEqual(voice.batch?.items.map((i) => i.cmd.category), ['work', 'learn']);
  assert.equal(voice.clarify, null);
  assert.equal(stubs.applied.length, 0);
});
