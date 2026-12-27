'use client';

// ---------------------------------------------------------------------------
// logi - Data for the Analytics screen (Stage 5)
//
// One range → ONE activities query + ONE weekTargets query. Never a query
// loop per day.
// ---------------------------------------------------------------------------
import { useEffect, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { subscribeByRange } from '@/lib/activities';
import { weeksOf, type Range } from '@/lib/range';
import { fullPeriod } from '@/lib/range-table';
import { subscribeWeekTargets } from '@/lib/targets';
import { useKept } from '@/shared/data/useKept';
import { PRESETS, type Activity, type Category, type WeekTarget } from '@/types/logi';

const EMPTY: Activity[] = [];

type Targets = Pick<RangeData, 'weekTargets' | 'lateWeeks'>;
const NO_TARGETS: Targets = { weekTargets: new Map(), lateWeeks: new Set() };

export interface RangeData {
  activities: Activity[];
  /** logicalWeek → that week's target. A week with no doc falls back to PRESETS.normal. */
  weekTargets: Map<string, Record<Category, number>>;
  /** Weeks whose target changed after 21:00 Sunday - the chart must say so, not hide it. */
  lateWeeks: Set<string>;
  loading: boolean;
  error: string | null;
  /** Rebuild both queries. For the Retry button on a flaky network. */
  reload: () => void;
}

export function useRangeData(range: Range): RangeData {
  const { uid } = useAuth();

  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const { from, to, kind } = range;

  // Keyed by the range, so old numbers never show under a new range's labels.
  const key = uid ? `${uid}|range|${from}|${to}|${kind}` : null;
  const [keptActs, setActivities] = useKept<Activity[] | null>(key && `${key}|acts`, null);
  const [keptTargets, setTargets] = useKept<Targets | null>(key && `${key}|targets`, null);

  // Range changed or Retry → clear the old error at once.
  const run = `${key}|${nonce}`;
  const [prevRun, setPrevRun] = useState(run);
  // What to show when a load failed. Local to this run: a stand-in is never kept.
  const [actsFailed, setActsFailed] = useState<string | null>(null);
  const [fallback, setFallback] = useState<{ run: string; weekTargets: Targets['weekTargets'] } | null>(null);
  const standIn = fallback?.run === run ? fallback : null;
  const weekTargets = keptTargets?.weekTargets ?? standIn?.weekTargets ?? NO_TARGETS.weekTargets;
  const lateWeeks = keptTargets?.lateWeeks ?? NO_TARGETS.lateWeeks;
  if (prevRun !== run) {
    setPrevRun(run);
    setError(null);
  }

  useEffect(() => {
    if (!uid) return;
    void nonce; // Retry: a new nonce reruns both effects.
    return subscribeByRange(
      uid,
      { from, to },
      (list) => {
        setActivities(list);
        setError(null);
      },
      (e) => {
        setError((e as Error).message);
        setActsFailed(run);
      }
    );
  }, [uid, from, to, nonce, run, setActivities]);

  useEffect(() => {
    if (!uid) return;
    void nonce;
    // Fetch enough weeks for both the range and fullPeriod (RangeTable covers the whole month)
    const period = fullPeriod(range);
    const weeks = weeksOf(period);

    return subscribeWeekTargets(
      uid,
      weeks,
      (map) => {
        const out = new Map<string, Record<Category, number>>();
        const late = new Set<string>();
        for (const w of weeks) {
          const wt = map.get(w);
          out.set(w, weeklyOf(wt));
          if (wt?.lateChange) late.add(w);
        }
        setTargets({ weekTargets: out, lateWeeks: late });
      },
      (e: unknown) => {
        // Without targets the chart can still draw "actual"; do not block the page.
        const out = new Map<string, Record<Category, number>>();
        for (const w of weeks) out.set(w, PRESETS.normal.weekly);
        setFallback({ run, weekTargets: out });
        setError((e as Error).message);
      }
    );
  }, [uid, from, to, kind, nonce, run, setTargets]);

  return {
    activities: keptActs ?? EMPTY,
    weekTargets,
    lateWeeks,
    loading: (keptActs === null && actsFailed !== run) || (keptTargets === null && !standIn),
    error,
    reload: () => setNonce((n) => n + 1),
  };
}

function weeklyOf(wt: WeekTarget | undefined): Record<Category, number> {
  return wt ? wt.weekly : PRESETS.normal.weekly;
}
