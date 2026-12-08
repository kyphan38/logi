// Internal query/subscription helpers for logi activity repository. Import from @/lib/activities.

import {
  getDocs,
  getDocsFromCache,
  limit as fsLimit,
  onSnapshot,
  orderBy,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';

import {
  byStartAsc,
  col,
  isOffline,
  isRetired,
  mapDocs,
  metaOf,
  onlyRunning,
  type SnapMeta,
} from '@/lib/activities-base';
import { findStale } from '@/lib/balance';
import { inRange, queryPlan } from '@/lib/range';
import { type Activity, type ActivityStatus } from '@/types/logi';

/**
 * Running sessions. No orderBy, so a single-field index is enough;
 * sorted on the client (always a tiny count).
 */
export function subscribeActive(
  uid: string,
  cb: (activities: Activity[], meta: SnapMeta) => void,
  onError?: (e: unknown) => void
): Unsubscribe {
  const q = query(col(uid), where('status', '==', 'active'));
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      const list = mapDocs(snap.docs).sort(byStartAsc);
      cb(onlyRunning(uid, list), metaOf(snap));
    },
    (e) => onError?.(e)
  );
}

/**
 * Every activity of one logical day ("2026-08-26").
 *
 * Queries exactly ONE day. It used to fetch the day before too, to draw
 * "Asleep until 7:30 AM"; with Sleep gone nobody needs it
 * (AMENDMENT-remove-sleep sections 6 + 9).
 *
 * A session crossing midnight (e.g. Leisure 22:00 -> 01:00) belongs to the
 * logical day of `startAt`, and is drawn whole on that day - not cut.
 */
export function subscribeByDate(
  uid: string,
  date: string,
  cb: (activities: Activity[], meta: SnapMeta) => void,
  onError?: (e: unknown) => void
): Unsubscribe {
  const q = query(col(uid), where('logicalDate', '==', date), orderBy('startAt', 'asc'));
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      cb(mapDocs(snap.docs), metaOf(snap));
    },
    (e) => onError?.(e)
  );
}

/**
 * Listens to a whole logical week. For the balance banner.
 * The `logicalWeek ASC + startAt ASC` index exists since Stage 1.
 */
export function subscribeByWeek(
  uid: string,
  week: string,
  cb: (activities: Activity[], meta: SnapMeta) => void,
  onError?: (e: unknown) => void
): Unsubscribe {
  const q = query(col(uid), where('logicalWeek', '==', week), orderBy('startAt', 'asc'));
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      // Drop 'scheduled' records: a plan, not hours lived.
      const list = mapDocs(snap.docs).filter((a) => a.status !== 'scheduled');
      cb(list, metaOf(snap));
    },
    (e) => onError?.(e)
  );
}

/**
 * Listens to a whole RANGE for Analytics (Stage 5).
 *
 * ONE query for the whole range - never per day. `queryPlan()` picks the
 * cheaper way:
 *   <= 4 weeks -> `logicalWeek in [...]`, sharing cache with History/Now
 *   longer     -> a range on `logicalDate` (index `logicalDate ASC + startAt ASC`)
 *
 * Week queries over-fetch at both ends, so `inRange()` filters again.
 */
export function subscribeByRange(
  uid: string,
  range: { from: string; to: string },
  cb: (activities: Activity[], meta: SnapMeta) => void,
  onError?: (e: unknown) => void
): Unsubscribe {
  const plan = queryPlan(range);
  const q =
    plan.mode === 'weeks'
      ? query(col(uid), where('logicalWeek', 'in', plan.weeks), orderBy('startAt', 'asc'))
      : query(
          col(uid),
          where('logicalDate', '>=', plan.from),
          where('logicalDate', '<=', plan.to),
          orderBy('logicalDate', 'asc'),
          orderBy('startAt', 'asc')
        );

  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      const list = mapDocs(snap.docs)
        // 'scheduled' is a plan, not hours lived -> not in the chart.
        .filter((a) => a.status !== 'scheduled' && inRange(a.logicalDate, range))
        .sort(byStartAsc);
      cb(list, metaOf(snap));
    },
    (e) => onError?.(e)
  );
}

/**
 * One-time read of a whole range (Stage 7): AI insight needs the PREVIOUS
 * period to compare, and that period never changes, so no extra listener.
 * Reuses `subscribeByRange`'s exact `queryPlan()`.
 */
export async function listByRange(
  uid: string,
  range: { from: string; to: string }
): Promise<Activity[]> {
  const plan = queryPlan(range);
  const q =
    plan.mode === 'weeks'
      ? query(col(uid), where('logicalWeek', 'in', plan.weeks), orderBy('startAt', 'asc'))
      : query(
          col(uid),
          where('logicalDate', '>=', plan.from),
          where('logicalDate', '<=', plan.to),
          orderBy('logicalDate', 'asc'),
          orderBy('startAt', 'asc')
        );

  const snap = await getDocs(q);
  return mapDocs(snap.docs)
    .filter((a) => a.status !== 'scheduled' && inRange(a.logicalDate, range))
    .sort(byStartAsc);
}

/** One-time read of running sessions. */
export async function listActive(uid: string): Promise<Activity[]> {
  const q = query(col(uid), where('status', '==', 'active'));
  const snap = isOffline() ? await getDocsFromCache(q) : await getDocs(q);
  return onlyRunning(uid, mapDocs(snap.docs).sort(byStartAsc));
}

/** An active session over 15h -> ask for the end time again. Never auto-deleted. */
export async function listStale(uid: string): Promise<Activity[]> {
  return findStale(await listActive(uid));
}

/**
 * The last N records - context for the Gemini prompt.
 * Skips 'scheduled' (not happened) and 'abandoned' (junk that misleads the model).
 * Index: status ASC + startAt DESC.
 */
export async function listRecent(uid: string, n = 5): Promise<Activity[]> {
  const q = query(
    col(uid),
    where('status', 'in', ['done', 'active'] satisfies ActivityStatus[]),
    orderBy('startAt', 'desc'),
    fsLimit(n)
  );
  const snap = isOffline() ? await getDocsFromCache(q) : await getDocs(q);
  return mapDocs(snap.docs);
}

/** Booked sessions not yet started - for the "starts in 4:32" countdown. */
export function subscribeScheduled(
  uid: string,
  cb: (activities: Activity[], meta: SnapMeta) => void,
  onError?: (e: unknown) => void
): Unsubscribe {
  const q = query(
    col(uid),
    where('status', '==', 'scheduled' satisfies ActivityStatus),
    orderBy('startAt', 'asc')
  );
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      const list = mapDocs(snap.docs);
      cb(list, metaOf(snap));
    },
    (e) => onError?.(e)
  );
}

/** Recent logical days with data - for the small dots under the day picker. */
export function subscribeRecentDates(
  uid: string,
  sinceDate: string,
  cb: (dates: Set<string>) => void,
  onError?: (e: unknown) => void
): Unsubscribe {
  const q = query(col(uid), where('logicalDate', '>=', sinceDate));
  return onSnapshot(
    q,
    (snap) =>
      cb(
        new Set(
          snap.docs
            .filter((d) => !isRetired(d.data()))
            .map((d) => d.data().logicalDate as string)
        )
      ),
    (e) => onError?.(e)
  );
}
