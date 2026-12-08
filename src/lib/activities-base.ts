// Internal helpers for logi activity repository. Callers outside src/lib should import from @/lib/activities.

import {
  collection,
  doc,
  getDoc,
  getDocFromCache,
  updateDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';

import { ActivityError, derive } from '@/lib/activity-rules';
import { db } from '@/lib/firebase-client';
import {
  type Activity,
  type ActivitySource,
  type ActivityStatus,
  type Category,
} from '@/types/logi';

export function col(uid: string) {
  return collection(db, 'users', uid, 'activities');
}

export function ref(uid: string, id: string) {
  return doc(db, 'users', uid, 'activities', id);
}

export function toActivity(id: string, d: DocumentData): Activity {
  return {
    id,
    category: d.category as Category,
    label: d.label ?? null,
    startAt: d.startAt as number,
    endAt: d.endAt ?? null,
    durationMin: d.durationMin ?? null,
    logicalDate: d.logicalDate as string,
    logicalWeek: d.logicalWeek as string,
    status: d.status as ActivityStatus,
    source: (d.source ?? 'manual') as ActivitySource,
    confidence: d.confidence ?? null,
    rawText: d.rawText ?? null,
    createdAt: d.createdAt ?? d.startAt,
    updatedAt: d.updatedAt ?? d.startAt,
    routineItemId: typeof d.routineItemId === 'string' ? d.routineItemId : null,
    dueAt: typeof d.dueAt === 'number' ? d.dueAt : null,
  };
}

/**
 * Defensive filter - AMENDMENT-remove-sleep section 4.2.
 *
 * 'sleep' records were deleted from Firestore, but the device's offline cache
 * may still hold some, or a record may have been waiting to sync when the
 * delete script ran. Filter on the client after the snapshot: a `where` in the
 * query would need a new index for no gain.
 */
const RETIRED_CATEGORIES: readonly string[] = ['sleep'];

export function isRetired(d: DocumentData): boolean {
  return RETIRED_CATEGORIES.includes(d.category as string);
}

/** Map snapshot -> Activity[], dropping every retired category. */
export function mapDocs(docs: QueryDocumentSnapshot[]): Activity[] {
  const out: Activity[] = [];
  for (const d of docs) {
    if (isRetired(d.data())) continue;
    out.push(toActivity(d.id, d.data()));
  }
  return out;
}

/**
 * Offline, read the cache directly: getDoc/getDocs wait for the network
 * timeout before falling back to cache, making offline Start/Stop slow.
 */
export function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/** Reads 1 activity. Used internally when the current startAt/endAt are needed to re-derive. */
export async function getActivity(uid: string, id: string): Promise<Activity> {
  const r = ref(uid, id);
  const snap = isOffline() ? await getDocFromCache(r) : await getDoc(r);
  if (!snap.exists()) throw new ActivityError('not-found', 'Activity not found');
  return toActivity(snap.id, snap.data());
}

export interface SnapMeta {
  hasPendingWrites: boolean;
  fromCache: boolean;
  /** Ids of records still in the write queue - for the pending dot on cards. */
  pendingIds: ReadonlySet<string>;
}

export const NO_PENDING: ReadonlySet<string> = new Set<string>();

export function metaOf(snap: {
  metadata: { hasPendingWrites: boolean; fromCache: boolean };
  docs: { id: string; metadata: { hasPendingWrites: boolean } }[];
}): SnapMeta {
  return {
    hasPendingWrites: snap.metadata.hasPendingWrites,
    fromCache: snap.metadata.fromCache,
    pendingIds: new Set(snap.docs.filter((d) => d.metadata.hasPendingWrites).map((d) => d.id)),
  };
}

export const byStartAsc = (a: Activity, b: Activity) => a.startAt - b.startAt;

/**
 * Running = no endAt. An `active` record with an endAt is broken data (the old
 * voice edit path set endAt but forgot status) - filter it out of Now, then
 * fix it in Firestore. Once written it leaves the query, so no loop.
 */
export function onlyRunning(uid: string, list: Activity[]): Activity[] {
  const running = list.filter((a) => a.endAt === null);
  if (running.length === list.length) return list;

  for (const a of list) {
    if (a.endAt === null) continue;
    void updateDoc(ref(uid, a.id), {
      status: 'done' satisfies ActivityStatus,
      ...derive(a.startAt, a.endAt),
      updatedAt: Date.now(),
    }).catch(() => {});
  }
  return running;
}
