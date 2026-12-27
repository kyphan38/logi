'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { useOnForeground } from '@/hooks/useOnForeground';
import { useTick } from '@/hooks/useTick';
import {
  abandonStaleScheduled,
  NO_PENDING,
  promoteScheduled,
  subscribeActive,
  subscribeByDate,
  subscribeByWeek,
  subscribeRecentDates,
  subscribeScheduled,
  type SnapMeta,
} from '@/lib/activities';
import { actualHours, overlapHours } from '@/lib/balance';
import { useKept } from '@/shared/data/useKept';
import type { Activity, Category } from '@/types/logi';

const EMPTY: Activity[] = [];
const EMPTY_META: SnapMeta = { hasPendingWrites: false, fromCache: false, pendingIds: NO_PENDING };

/**
 * Offline, a Firestore write promise only resolves once the server gets it -
 * possibly hours later. The local cache updates at once, so the UI only locks
 * for at most `ms`, then unlocks. A late error is still reported via `onLateError`.
 */
export function capWait(
  p: Promise<unknown>,
  onLateError: (e: unknown) => void,
  ms = 1200
): Promise<void> {
  let capped = false;
  const guarded = p.then(
    () => undefined,
    (e) => {
      if (!capped) throw e;
      onLateError(e);
    }
  );
  const cap = new Promise<void>((resolve) =>
    setTimeout(() => {
      capped = true;
      resolve();
    }, ms)
  );
  return Promise.race([guarded, cap]);
}

// ------------------------------------------------------------
// Running sessions
// ------------------------------------------------------------

export function useActiveActivities() {
  const { uid } = useAuth();

  const [kept, setActivities] = useKept<Activity[] | null>(uid ? `${uid}|active` : null, null);
  const [answered, setAnswered] = useState(false);
  const [meta, setMeta] = useState<SnapMeta>(EMPTY_META);
  const [error, setError] = useState<string | null>(null);

  // User changed → reset during render. The list itself is keyed by the uid.
  const [prevUid, setPrevUid] = useState(uid);
  if (prevUid !== uid) {
    setPrevUid(uid);
    setError(null);
    setAnswered(false);
  }

  useEffect(() => {
    if (!uid) return;
    const unsub = subscribeActive(
      uid,
      (list, m) => {
        setActivities(list);
        setMeta(m);
        setAnswered(true);
        setError(null);
      },
      (e) => {
        setError((e as Error).message);
        setAnswered(true);
      }
    );
    return unsub;
  }, [uid, setActivities]);

  return {
    activities: kept ?? EMPTY,
    /** Nothing to show yet, not even from the last visit. */
    loading: kept === null && !answered,
    /** This visit's first snapshot is in. Starting a session waits for it. */
    answered,
    hasPendingWrites: meta.hasPendingWrites,
    pendingIds: meta.pendingIds,
    fromCache: meta.fromCache,
    error,
  };
}

// ------------------------------------------------------------
// Scheduled sessions (Task 6)
// ------------------------------------------------------------

/** If the time comes while the app is closed, nobody promotes. So recheck every 30 seconds. */
const PROMOTE_EVERY_MS = 30_000;

/**
 * `scheduled` sessions not yet due, plus moving them to `active` automatically.
 *
 * No push notification: the app being open is enough to promote. Runs on
 * mount, when the app returns to the foreground, and every 30 seconds while a
 * record is due. `startAt` keeps its scheduled value, so opening the app late
 * shows a timer already counting - truly "started at 22:05".
 */
export function useScheduledActivities() {
  const { uid } = useAuth();

  const [activities, setActivities] = useKept<Activity[]>(uid ? `${uid}|scheduled` : null, EMPTY);
  const [meta, setMeta] = useState<SnapMeta>(EMPTY_META);

  useEffect(() => {
    if (!uid) return;
    const unsub = subscribeScheduled(uid, (list, m) => {
      setActivities(list);
      setMeta(m);
    });
    return unsub;
  }, [uid, setActivities]);

  // Two overlapping promotions would overwrite each other. Only one at a time.
  const running = useRef(false);
  const promote = useCallback(async () => {
    if (!uid || running.current) return;
    running.current = true;
    try {
      // Clean up first, then promote: a booking from ten days ago must become
      // 'abandoned', never a session running for 240 hours.
      await abandonStaleScheduled(uid);
      await promoteScheduled(uid);
    } catch {
      // Offline: promote next time. Nothing to tell the user.
    } finally {
      running.current = false;
    }
  }, [uid]);

  // Mount (and every user change).
  useEffect(() => {
    void promote();
  }, [promote]);

  // Back to the foreground - the most common case: booked 22:05, app opened at 22:30.
  useOnForeground(() => void promote());

  // The time comes while the app is open. Only query when a record is really due.
  const due = activities.length > 0 ? activities[0].startAt : null;
  useEffect(() => {
    if (due === null) return;
    const id = setInterval(() => {
      if (Date.now() >= due) void promote();
    }, PROMOTE_EVERY_MS);
    return () => clearInterval(id);
  }, [due, promote]);

  return { activities, pendingIds: meta.pendingIds };
}

// ------------------------------------------------------------
// One logical day
// ------------------------------------------------------------

export function useDayActivities(logicalDate: string | null) {
  const { uid } = useAuth();

  const key = uid && logicalDate ? `${uid}|day|${logicalDate}` : null;
  const [kept, setActivities] = useKept<Activity[] | null>(key, null);
  const activities = kept ?? EMPTY;
  const [meta, setMeta] = useState<SnapMeta>(EMPTY_META);
  const [error, setError] = useState<string | null>(null);
  const loading = kept === null && error === null;

  // User or day changed → reset during render.
  const [prevKey, setPrevKey] = useState(key);
  if (prevKey !== key) {
    setPrevKey(key);
    setError(null);
  }

  useEffect(() => {
    if (!uid || !logicalDate) return;
    const unsub = subscribeByDate(
      uid,
      logicalDate,
      (list, m) => {
        setActivities(list);
        setMeta(m);
        setError(null);
      },
      (e) => {
        setError((e as Error).message);
      }
    );
    return unsub;
  }, [uid, logicalDate, setActivities]);

  // Running sessions count up to "now" → re-tick every minute so totals stay right.
  const now = useTick(60_000, activities.some((a) => a.endAt === null));

  const totals = useMemo(
    () => actualHours(activities, now) as Record<Category, number>,
    [activities, now]
  );
  const overlap = useMemo(() => overlapHours(activities, now), [activities, now]);

  return {
    activities,
    totals,
    overlap,
    loading,
    hasPendingWrites: meta.hasPendingWrites,
    pendingIds: meta.pendingIds,
    error,
  };
}

// ------------------------------------------------------------
// Logical days with data - for the small dots under the day strip
// ------------------------------------------------------------

const NO_DATES: ReadonlySet<string> = new Set();

export function useRecentDates(sinceDate: string): ReadonlySet<string> {
  const { uid } = useAuth();
  const [dates, setDates] = useKept<ReadonlySet<string>>(uid ? `${uid}|dates|${sinceDate}` : null, NO_DATES);

  useEffect(() => {
    if (!uid) return;
    return subscribeRecentDates(uid, sinceDate, setDates, () => setDates(NO_DATES));
  }, [uid, sinceDate, setDates]);

  return dates;
}

// ------------------------------------------------------------
// One logical week - for the balance banner
// ------------------------------------------------------------

export function useWeekActivities(logicalWeek: string | null) {
  const { uid } = useAuth();

  const key = uid && logicalWeek ? `${uid}|week|${logicalWeek}` : null;
  const [kept, setActivities] = useKept<Activity[] | null>(key, null);
  /** The key whose load failed: stop waiting, keep nothing. */
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    if (!uid || !logicalWeek) return;
    return subscribeByWeek(
      uid,
      logicalWeek,
      setActivities,
      // The banner is secondary. If the query fails it quietly disappears, never
      // pushing an error onto Now that nobody can act on.
      () => setFailed(key)
    );
  }, [uid, logicalWeek, key, setActivities]);

  return { activities: kept ?? EMPTY, loading: kept === null && (key === null || failed !== key) };
}
