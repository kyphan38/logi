// Internal scheduled-lifecycle and backup/restore helpers for logi activity repository. Import from @/lib/activities.

import {
  getDocs,
  getDocsFromCache,
  limit as fsLimit,
  orderBy,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { col, isOffline, isRetired, mapDocs, ref, toActivity } from '@/lib/activities-base';
import { derive } from '@/lib/activity-rules';
import { db } from '@/lib/firebase-client';
import { type Activity, type ActivityStatus } from '@/types/logi';

/**
 * Booked but never happened. Past this age, count it as dropped.
 * Seven days: long enough for a booking next week to stay intact, short
 * enough not to pile into a junk list.
 */
export const SCHEDULED_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** A `scheduled` record past due - just the comparison, separate so it can be tested. */
export function isStaleScheduled(a: Activity, now: number = Date.now()): boolean {
  return a.status === 'scheduled' && now - a.startAt > SCHEDULED_MAX_AGE_MS;
}

/**
 * Cleans up bookings that never happened: 'scheduled' -> 'abandoned'.
 *
 * MUST run before `promoteScheduled`. Without it, a booking from ten days ago
 * would be promoted to 'active' with an ancient startAt, then show as a
 * session running for 240 hours.
 *
 * No delete: the record stays for review, it just does not count as hours.
 */
export async function abandonStaleScheduled(uid: string, now: number = Date.now()): Promise<number> {
  const q = query(
    col(uid),
    where('status', '==', 'scheduled' satisfies ActivityStatus),
    where('startAt', '<=', now - SCHEDULED_MAX_AGE_MS),
    orderBy('startAt', 'asc')
  );
  const snap = isOffline() ? await getDocsFromCache(q) : await getDocs(q);
  for (const d of snap.docs) {
    await updateDoc(ref(uid, d.id), {
      status: 'abandoned' satisfies ActivityStatus,
      updatedAt: Date.now(),
    });
  }
  return snap.docs.length;
}

/**
 * Delayed start: when the time comes, 'scheduled' -> 'active'. Returns how many moved.
 * startAt is kept (the booked time), so the timer stays correct derived state.
 *
 * Deliberately does NOT block same-category duplicates like startActivity: the
 * app allows parallel sessions, and a booked record must start on time, not be
 * silently skipped. If two sessions share a category, the user stops one.
 *
 * Index: status ASC + startAt ASC.
 */
export async function promoteScheduled(uid: string, now: number = Date.now()): Promise<number> {
  const q = query(
    col(uid),
    where('status', '==', 'scheduled' satisfies ActivityStatus),
    where('startAt', '<=', now),
    orderBy('startAt', 'asc')
  );
  const snap = isOffline() ? await getDocsFromCache(q) : await getDocs(q);
  for (const d of snap.docs) {
    if (isRetired(d.data())) continue;
    const a = toActivity(d.id, d.data());
    await updateDoc(ref(uid, a.id), {
      status: 'active' satisfies ActivityStatus,
      ...derive(a.startAt, null),
      updatedAt: Date.now(),
    });
  }
  return snap.docs.length;
}

/**
 * Every record, for the "All time" export.
 *
 * One read, no listener. Costs exactly N reads - after a year about 2-3
 * thousand, still under the free tier's 50k/day, and export is monthly.
 */
export async function listAll(uid: string): Promise<Activity[]> {
  const q = query(col(uid), orderBy('startAt', 'asc'));
  const snap = await getDocs(q);
  return mapDocs(snap.docs);
}

/** The oldest record - to know how long data has been collected. Reads exactly 1 doc. */
export async function firstActivityDate(uid: string): Promise<string | null> {
  const q = query(col(uid), orderBy('startAt', 'asc'), fsLimit(1));
  const snap = await getDocs(q);
  return snap.empty ? null : (snap.docs[0].data().logicalDate as string);
}

/** Ids only, to know which records exist before restoring. */
export async function listAllIds(uid: string): Promise<Set<string>> {
  const snap = await getDocs(query(col(uid)));
  return new Set(snap.docs.map((d) => d.id));
}

/** Firestore allows up to 500 operations per batch; leave a safety margin. */
const BATCH_SIZE = 400;

/**
 * Writes the records from a backup file. ADD ONLY.
 *
 * Reads existing ids RIGHT BEFORE writing and filters again, even though the
 * caller already did: minutes may pass between the preview and the tap, and
 * every second is a chance to overwrite a new record with an older copy.
 */
export async function restoreActivities(uid: string, add: Activity[]): Promise<number> {
  if (add.length === 0) return 0;

  const existing = await listAllIds(uid);
  const todo = add.filter((a) => !existing.has(a.id));
  let written = 0;

  for (let i = 0; i < todo.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    for (const a of todo.slice(i, i + BATCH_SIZE)) {
      batch.set(ref(uid, a.id), restoreDoc(a));
    }
    await batch.commit();
    written += Math.min(BATCH_SIZE, todo.length - i);
  }
  return written;
}

/**
 * Rebuilds a doc from a file record.
 *
 * Recomputes derived fields instead of trusting the file: it may come from an
 * older app version, or be edited by hand. `startAt` is the ground truth, the
 * rest is derived.
 */
function restoreDoc(a: Activity) {
  const endAt = a.endAt ?? null;
  return {
    category: a.category,
    label: a.label ?? null,
    startAt: a.startAt,
    endAt,
    ...derive(a.startAt, endAt),
    status: a.status,
    source: a.source ?? 'manual',
    confidence: a.confidence ?? null,
    rawText: a.rawText ?? null,
    createdAt: a.createdAt ?? a.startAt,
    updatedAt: Date.now(),
  };
}
