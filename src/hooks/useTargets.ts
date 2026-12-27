'use client';

// ============================================================
// logi - Weekly targets + debt ledger for the UI.
//
// `useRollover()` is the week rollover hook. There is no server cron, so it
// runs on the client when the app opens and returns to the foreground.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { useOnForeground } from '@/hooks/useOnForeground';
import { useTick } from '@/hooks/useTick';
import { crunchStreak, logicalWeek } from '@/lib/balance';
import { createOnce } from '@/lib/once';
import type { DebtBalance } from '@/lib/rollover';
import {
  getDebt,
  listRecentWeekTargets,
  lockIfClosed,
  runRollover,
  subscribeDebt,
  subscribeWeekTarget,
  totalDebt,
  type RolloverResult,
} from '@/lib/targets';
import { addWeeks } from '@/lib/week';
import { useKept } from '@/shared/data/useKept';
import { DEBT_LOCK_THRESHOLD, type WeekTarget } from '@/types/logi';

const EMPTY_DEBT: DebtBalance = {};
const NO_TARGETS: WeekTarget[] = [];

/** The current logical week; changes at 04:00 Monday by itself, no reload. */
export function useCurrentWeek(): string {
  return logicalWeek(useTick(60_000, true));
}

// ------------------------------------------------------------
// Week rollover
// ------------------------------------------------------------

/**
 * Runs rollover once per week, per app session.
 *
 * Three layers against double runs, because adding debt twice is silent and
 * very hard to trace:
 *  1. `once` - blocks two parallel calls in the same tab.
 *  2. `runTransaction` in `targets.ts` - blocks two tabs / two devices.
 *  3. The `lastProcessedWeek` marker - blocks every later run.
 *
 * Errors are swallowed: the user can do nothing with "rollover failed", and
 * the next app open retries.
 */
export function useRollover(): RolloverResult | null {
  const { uid } = useAuth();
  const week = useCurrentWeek();

  const [result, setResult] = useState<RolloverResult | null>(null);
  const once = useRef(createOnce());

  const run = useCallback(() => {
    if (!uid) return;
    // Offline, the transaction hangs until the network returns. Leave it for next time.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    void once.current
      .run(`${uid}|${week}`, async () => {
        const res = await runRollover(uid);
        setResult(res);
        // Lazy lock. Two weeks to check:
        //  - last week: rollover may not have reached it (e.g. that week has no doc).
        //  - this week: from 21:00 Sun to 04:00 Mon the "current" week is
        //    already closed, but rollover has not run since the marker is still this week.
        for (const w of [addWeeks(week, -1), week]) {
          await lockIfClosed(uid, w).catch(() => {});
        }
      })
      .catch(() => {
        // `once` has released the id - the next foreground retries.
      });
  }, [uid, week]);

  useEffect(run, [run]);
  useOnForeground(run);

  return result;
}

// ------------------------------------------------------------
// A week's target
// ------------------------------------------------------------

export function useWeekTarget(week: string | null) {
  const { uid } = useAuth();

  const key = uid && week ? `${uid}|target|${week}` : null;
  // Undefined until the first answer; null when that week has no doc.
  const [kept, setTarget] = useKept<WeekTarget | null | undefined>(key, undefined);
  const [error, setError] = useState<string | null>(null);

  const [prevKey, setPrevKey] = useState(key);
  if (prevKey !== key) {
    setPrevKey(key);
    setError(null);
  }

  useEffect(() => {
    if (!uid || !week) return;
    return subscribeWeekTarget(
      uid,
      week,
      (wt) => {
        setTarget(wt);
        setError(null);
      },
      (e) => {
        setError((e as Error).message);
      }
    );
  }, [uid, week, setTarget]);

  return { target: kept ?? null, loading: kept === undefined && error === null, error };
}

// ------------------------------------------------------------
// Debt ledger
// ------------------------------------------------------------

export function useDebt() {
  const { uid } = useAuth();

  // Keyed by the uid, so one person's debt never shows on another's screen.
  const [kept, setBalance] = useKept<DebtBalance | null>(uid ? `${uid}|debt` : null, null);
  const balance = kept ?? EMPTY_DEBT;
  /** Whose load failed: stop waiting, keep nothing. */
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) return;
    return subscribeDebt(
      uid,
      setBalance,
      () => setFailed(uid)
    );
  }, [uid, setBalance]);

  const total = totalDebt(balance);
  return {
    balance,
    total,
    loading: kept === null && (uid === null || failed !== uid),
    /** Over 20h of debt locks Crunch - no borrowing forever. */
    crunchLocked: total > DEBT_LOCK_THRESHOLD,
  };
}

// ------------------------------------------------------------
// Preset history
// ------------------------------------------------------------

/** The last 6 weeks, to ask "4/6 weeks of crunch - is this still an exception?" */
export function useCrunchStreak(deps: unknown = null) {
  const { uid } = useAuth();

  const [history, setHistory] = useKept<WeekTarget[]>(uid ? `${uid}|recentTargets` : null, NO_TARGETS);

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    void listRecentWeekTargets(uid, 6)
      .then((list) => {
        if (alive) setHistory(list);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [uid, deps, setHistory]);

  return { history, streak: crunchStreak(history) };
}

export { getDebt };
