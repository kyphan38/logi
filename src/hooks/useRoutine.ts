'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { EMPTY_CHECKS, setChecked, subscribeChecks, subscribeRoutines } from '@/lib/routine-store';
import { useKept } from '@/shared/data/useKept';
import type { RoutineChecks, RoutineGroup } from '@/types/logi';

const EMPTY_GROUPS: RoutineGroup[] = [];

/** Active routine groups (archived filtered out), in order. */
export function useRoutines() {
  const { uid } = useAuth();

  const [kept, setGroups] = useKept<RoutineGroup[] | null>(uid ? `${uid}|routines` : null, null);
  const [error, setError] = useState<string | null>(null);

  const [prevUid, setPrevUid] = useState(uid);
  if (prevUid !== uid) {
    setPrevUid(uid);
    setError(null);
  }

  useEffect(() => {
    if (!uid) return;
    return subscribeRoutines(
      uid,
      (list) => {
        setGroups(list);
        setError(null);
      },
      (e) => {
        setError(e instanceof Error ? e.message : String(e));
      }
    );
  }, [uid, setGroups]);

  return { groups: kept ?? EMPTY_GROUPS, loading: kept === null && error === null, error };
}

/**
 * Ticks for ONE logical day, with toggling.
 *
 * `date` changes at 04:00 (the caller derives it from `logicalDate`) → the
 * hook reads the new day's empty doc. That is the whole "reset" mechanism.
 *
 * The tap goes first, Firestore follows: `optimistic` beats the snapshot until
 * the snapshot catches up, otherwise the tick would flicker off and on again.
 */
export function useRoutineChecks(date: string) {
  const { uid } = useAuth();

  const empty = useMemo(() => EMPTY_CHECKS(date), [date]);
  const [checks, setChecks] = useKept<RoutineChecks>(uid ? `${uid}|checks|${date}` : null, empty);
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});

  const key = `${uid ?? ''}|${date}`;
  const [prevKey, setPrevKey] = useState(key);
  if (prevKey !== key) {
    setPrevKey(key);
    setOptimistic({});
  }

  useEffect(() => {
    if (!uid) return;
    return subscribeChecks(uid, date, (c) => {
      setChecks(c);
      // Once the server matches a tap, release that tap.
      setOptimistic((o) => {
        let changed = false;
        const next: Record<string, boolean> = {};
        for (const [id, on] of Object.entries(o)) {
          if ((c.checked[id] !== undefined) === on) changed = true;
          else next[id] = on;
        }
        return changed ? next : o;
      });
    });
  }, [uid, date, setChecks]);

  const isChecked = useCallback(
    (id: string) => optimistic[id] ?? checks.checked[id] !== undefined,
    [optimistic, checks]
  );

  const toggle = useCallback(
    async (id: string) => {
      if (!uid) return;
      const on = !(optimistic[id] ?? checks.checked[id] !== undefined);
      setOptimistic((o) => ({ ...o, [id]: on }));
      try {
        await setChecked(uid, date, id, on);
      } catch (e) {
        // Write failed → go back to exactly what Firestore holds.
        setOptimistic((o) => {
          const next = { ...o };
          delete next[id];
          return next;
        });
        throw e;
      }
    },
    [uid, date, optimistic, checks]
  );

  return { isChecked, toggle };
}
