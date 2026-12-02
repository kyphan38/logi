import { test } from 'node:test';
import assert from 'node:assert/strict';

import type { ParsedCommand } from '@/lib/parse-sanitize';
import {
  CARD_TTL_MS,
  INFLIGHT_TTL_MS,
  loadVoiceSession,
  saveInflight,
  saveVoiceCards,
  type KeyStore,
} from '@/lib/voice-session';

function memory(): KeyStore & { size: () => number } {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    size: () => m.size,
  };
}

const cmd = { intent: 'start', category: 'work', transcript: 'x' } as ParsedCommand;
const T = 1_000_000;

test('an open card comes back after a reload, and expires later', () => {
  const store = memory();
  saveVoiceCards(store, 'u', { pending: { cmd, requestId: 'r1' }, clarify: null, batch: null }, T);
  assert.deepEqual(loadVoiceSession(store, 'u', T + 1000).pending, { cmd, requestId: 'r1' });
  assert.equal(loadVoiceSession(store, 'other', T).pending, null);
  assert.equal(loadVoiceSession(store, 'u', T + CARD_TTL_MS + 1).pending, null);
  assert.equal(store.size(), 0);
});

test('closing every card removes the stored copy', () => {
  const store = memory();
  saveVoiceCards(store, 'u', { pending: null, clarify: { question: 'q', options: [], transcript: null, requestId: 'r' }, batch: null }, T);
  assert.equal(store.size(), 1);
  saveVoiceCards(store, 'u', { pending: null, clarify: null, batch: null }, T);
  assert.equal(store.size(), 0);
});

test('an in-flight recording is kept briefly with its request id', () => {
  const store = memory();
  const rec = { base64: 'AAA', mimeType: 'audio/webm', durationMs: 900, requestId: 'r2' };
  saveInflight(store, 'u', rec, T);
  assert.deepEqual(loadVoiceSession(store, 'u', T + 5000).inflight, rec);
  assert.equal(loadVoiceSession(store, 'u', T + INFLIGHT_TTL_MS + 1).inflight, null);
  saveInflight(store, 'u', rec, T);
  saveInflight(store, 'u', null, T);
  assert.equal(loadVoiceSession(store, 'u', T).inflight, null);
});

test('no storage (server render) gives an empty session', () => {
  assert.deepEqual(loadVoiceSession(null, 'u', T), { pending: null, clarify: null, batch: null, inflight: null });
});
