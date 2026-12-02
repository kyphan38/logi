// ============================================================
// logi - Keeps the open voice card (and a recording still being parsed)
// in sessionStorage, so a reload or a quick app switch does not lose it.
// Pure: the storage is passed in, so tests use a Map.
// ============================================================

import type { ParsedCommand } from '@/lib/parse-sanitize';
import type { BatchItem } from '@/lib/voice-batch';

export interface StoredRecording {
  base64: string;
  mimeType: string;
  durationMs: number;
  requestId: string;
}

export interface VoiceSession {
  pending: { cmd: ParsedCommand; requestId: string } | null;
  clarify: { question: string; options: string[]; transcript: string | null; requestId: string } | null;
  batch: { items: BatchItem[]; requestId: string } | null;
  /** Sent to /api/parse but no answer yet when the page went away. */
  inflight: StoredRecording | null;
}

export interface KeyStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** An open card older than this is stale: the moment it described has passed. */
export const CARD_TTL_MS = 15 * 60_000;
/** A parse older than this is not resent; the user has moved on. */
export const INFLIGHT_TTL_MS = 2 * 60_000;

export const EMPTY_SESSION: VoiceSession = { pending: null, clarify: null, batch: null, inflight: null };

const cardKey = (uid: string) => `logi.voice.${uid}`;
const inflightKey = (uid: string) => `logi.voiceInflight.${uid}`;

type Stamped<T> = { at: number; value: T };

function readStamped<T>(store: KeyStore, key: string, ttl: number, now: number): T | null {
  try {
    const raw = store.getItem(key);
    if (raw === null) return null;
    const s = JSON.parse(raw) as Stamped<T>;
    if (typeof s?.at !== 'number' || now - s.at > ttl) {
      store.removeItem(key);
      return null;
    }
    return s.value;
  } catch {
    return null;
  }
}

function writeStamped<T>(store: KeyStore, key: string, value: T | null, now: number): void {
  try {
    if (value === null) store.removeItem(key);
    else store.setItem(key, JSON.stringify({ at: now, value }));
  } catch {
    // Full or private mode: memory only.
  }
}

export function loadVoiceSession(store: KeyStore | null, uid: string, now = Date.now()): VoiceSession {
  if (!store) return EMPTY_SESSION;
  const cards = readStamped<Omit<VoiceSession, 'inflight'>>(store, cardKey(uid), CARD_TTL_MS, now);
  return {
    pending: cards?.pending ?? null,
    clarify: cards?.clarify ?? null,
    batch: cards?.batch ?? null,
    inflight: readStamped<StoredRecording>(store, inflightKey(uid), INFLIGHT_TTL_MS, now),
  };
}

export function saveVoiceCards(
  store: KeyStore | null,
  uid: string,
  cards: Omit<VoiceSession, 'inflight'>,
  now: number
): void {
  if (!store) return;
  const empty = cards.pending === null && cards.clarify === null && cards.batch === null;
  writeStamped(store, cardKey(uid), empty ? null : cards, now);
}

export function saveInflight(store: KeyStore | null, uid: string, rec: StoredRecording | null, now: number): void {
  if (!store) return;
  writeStamped(store, inflightKey(uid), rec, now);
}

/** sessionStorage when there is a browser, else null (server render, tests). */
export function browserSession(): KeyStore | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}
