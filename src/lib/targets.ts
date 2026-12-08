// ============================================================
// logi - Week target & debt repository
// EVERY Firestore operation on targets/debt goes through this module.
// Path:
//   users/{uid}/weekTargets/{week}   e.g. "2026-W35"
//   users/{uid}/meta/debt
//   users/{uid}/meta/rollover
//
// Pure logic lives in `rollover.ts`. This module only reads in and writes out.
// ============================================================

import {
  documentId,
  getDoc,
  getDocs,
  limit as fsLimit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';

import { db } from '@/lib/firebase-client';
import {
  buildWeekly,
  reapplyDebt,
  roundToBudget,
  type DebtBalance,
  type Weekly,
} from '@/lib/rollover';
import { TargetError, WEEK_CLOSED, assertOpen, assertValid } from '@/lib/target-rules';
import {
  debtRef,
  seedDoc,
  toDebt,
  toWeekTarget,
  weekCol,
  weekRef,
} from '@/lib/targets-base';
import { isLateChange, isWeekClosed } from '@/lib/week';
import { CATEGORIES, PRESETS, type DebtLedger, type PresetId, type WeekTarget } from '@/types/logi';

// Pure rules live in `target-rules.ts` so they can be tested without Firestore.
export { TargetError, WEEK_CLOSED, previewSwitch, totalDebt } from '@/lib/target-rules';

export {
  type RolloverResult,
  runRollover,
  type ReviewFlags,
  getReviews,
  subscribeReviews,
  markReviewed,
  setupNextWeek,
  getLastExport,
  markExported,
  listAllWeekTargets,
} from '@/lib/targets-lifecycle';

// ------------------------------------------------------------
// Read
// ------------------------------------------------------------

export async function getWeekTarget(uid: string, week: string): Promise<WeekTarget | null> {
  const snap = await getDoc(weekRef(uid, week));
  return snap.exists() ? toWeekTarget(week, snap.data()) : null;
}

export async function getDebt(uid: string): Promise<DebtLedger> {
  const snap = await getDoc(debtRef(uid));
  const d = snap.data();
  return { balance: toDebt(d?.balance as DocumentData | undefined), updatedAt: d?.updatedAt ?? 0 };
}

/**
 * Targets of several consecutive weeks, for Analytics (Stage 5).
 *
 * The doc id is the week ("2026-W35"), and string order matches time order,
 * even across years ("2025-W52" < "2026-W01"). So one range query on
 * documentId() is enough - no `in`, no 30-item limit.
 *
 * Weeks without a doc are absent from the Map; callers fall back to PRESETS.normal.
 */
export async function listWeekTargets(
  uid: string,
  weeks: string[]
): Promise<Map<string, WeekTarget>> {
  const out = new Map<string, WeekTarget>();
  if (weeks.length === 0) return out;

  const sorted = [...weeks].sort();
  const q = query(
    weekCol(uid),
    where(documentId(), '>=', sorted[0]),
    where(documentId(), '<=', sorted[sorted.length - 1]),
    orderBy(documentId())
  );
  const snap = await getDocs(q);
  const want = new Set(weeks);
  for (const d of snap.docs) {
    if (want.has(d.id)) out.set(d.id, toWeekTarget(d.id, d.data()));
  }
  return out;
}

/** The last N weeks, ascending - `crunchStreak()` reads from the end. */
export async function listRecentWeekTargets(uid: string, n = 6): Promise<WeekTarget[]> {
  const q = query(weekCol(uid), orderBy('week', 'desc'), fsLimit(n));
  const snap = await getDocs(q);
  return snap.docs.map((d) => toWeekTarget(d.id, d.data())).reverse();
}

export function subscribeWeekTarget(
  uid: string,
  week: string,
  cb: (wt: WeekTarget | null) => void,
  onError?: (e: unknown) => void
): Unsubscribe {
  return onSnapshot(
    weekRef(uid, week),
    (snap) => cb(snap.exists() ? toWeekTarget(week, snap.data()) : null),
    (e) => onError?.(e)
  );
}

/**
 * Listens to targets of several consecutive weeks in realtime (for Analytics).
 */
export function subscribeWeekTargets(
  uid: string,
  weeks: string[],
  cb: (map: Map<string, WeekTarget>) => void,
  onError?: (e: unknown) => void
): Unsubscribe {
  if (weeks.length === 0) {
    cb(new Map());
    return () => {};
  }

  const sorted = [...weeks].sort();
  const q = query(
    weekCol(uid),
    where(documentId(), '>=', sorted[0]),
    where(documentId(), '<=', sorted[sorted.length - 1]),
    orderBy(documentId())
  );
  const want = new Set(weeks);
  return onSnapshot(
    q,
    (snap) => {
      const out = new Map<string, WeekTarget>();
      for (const d of snap.docs) {
        if (want.has(d.id)) out.set(d.id, toWeekTarget(d.id, d.data()));
      }
      cb(out);
    },
    (e) => onError?.(e)
  );
}

export function subscribeDebt(
  uid: string,
  cb: (debt: DebtBalance) => void,
  onError?: (e: unknown) => void
): Unsubscribe {
  return onSnapshot(
    debtRef(uid),
    (snap) => cb(toDebt(snap.data()?.balance as DocumentData | undefined)),
    (e) => onError?.(e)
  );
}

// ------------------------------------------------------------
// Writes
// ------------------------------------------------------------

/**
 * Creates the week's target if missing. Runs in a transaction because it
 * spends debt: two tabs on Targets without a transaction would spend it twice.
 */
export async function ensureWeekTarget(uid: string, week: string): Promise<WeekTarget> {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(weekRef(uid, week));
    if (snap.exists()) return toWeekTarget(week, snap.data());

    const debtSnap = await tx.get(debtRef(uid));
    const debt = toDebt(debtSnap.data()?.balance as DocumentData | undefined);

    const now = Date.now();
    const { weekly, applied, remaining } = buildWeekly(PRESETS.normal.weekly, debt);
    const wt: WeekTarget = {
      week,
      preset: 'normal',
      weekly,
      debtApplied: applied,
      changedAt: now,
      lateChange: false,
      lockedAt: null,
    };

    tx.set(weekRef(uid, week), seedDoc(wt));
    if (Object.keys(applied).length > 0) {
      tx.set(debtRef(uid), { balance: remaining, updatedAt: now });
    }
    return wt;
  });
}

/**
 * Changes the preset. This week's debt was spent once when the doc was created,
 * so here only the recorded `debtApplied` is added back - nothing more from
 * `meta/debt`. Otherwise five preset changes make the debt evaporate.
 */
export async function setPreset(
  uid: string,
  week: string,
  presetId: PresetId,
  now: number = Date.now()
): Promise<void> {
  const current = await getWeekTarget(uid, week);
  assertOpen(current, week, now);

  const debtApplied = current?.debtApplied ?? {};
  const weekly = reapplyDebt(PRESETS[presetId].weekly, debtApplied);
  assertValid(weekly);

  if (!current) {
    await setDoc(weekRef(uid, week), {
      week,
      preset: presetId,
      weekly,
      debtApplied,
      changedAt: now,
      lateChange: isLateChange(now),
      lockedAt: null,
    });
    return;
  }
  await updateDoc(weekRef(uid, week), {
    preset: presetId,
    weekly,
    changedAt: now,
    lateChange: current.lateChange || isLateChange(now),
  });
}

/** Saves a custom target. The slider already called `rebalance()`, so the total must be exactly 89h. */
export async function setCustomTargets(
  uid: string,
  week: string,
  weekly: Weekly,
  now: number = Date.now()
): Promise<void> {
  const current = await getWeekTarget(uid, week);
  assertOpen(current, week, now);

  const settled = roundToBudget(weekly);
  assertValid(settled);

  if (!current) {
    await setDoc(weekRef(uid, week), {
      week,
      preset: 'normal',
      weekly: settled,
      debtApplied: {},
      changedAt: now,
      lateChange: isLateChange(now),
      lockedAt: null,
    });
    return;
  }
  await updateDoc(weekRef(uid, week), {
    weekly: settled,
    changedAt: now,
    lateChange: current.lateChange || isLateChange(now),
  });
}

/** Closes the week. Already locked -> nothing to do; rules block updates when `lockedAt != null`. */
export async function lockWeek(uid: string, week: string, at: number = Date.now()): Promise<void> {
  const current = await getWeekTarget(uid, week);
  if (!current || current.lockedAt !== null) return;
  await updateDoc(weekRef(uid, week), { lockedAt: at });
}

/**
 * Lazy lock: opening the app after 21:00 Sunday closes that week.
 * There is no cron, so this is the only way.
 */
export async function lockIfClosed(
  uid: string,
  week: string,
  now: number = Date.now()
): Promise<boolean> {
  if (!isWeekClosed(week, now)) return false;
  const current = await getWeekTarget(uid, week);
  if (!current || current.lockedAt !== null) return false;
  await updateDoc(weekRef(uid, week), { lockedAt: Math.min(now, Date.now()) });
  return true;
}

/**
 * "Reset baseline" - with crunch in 4 of 6 weeks, crunch is no longer an exception.
 * Sets this week to Crunch and CLEARS the debt that kind of cut created.
 * Does not change `BASELINE_DAILY` in logi.ts.
 */
export async function resetBaseline(
  uid: string,
  week: string,
  now: number = Date.now()
): Promise<void> {
  const crunch = PRESETS.crunch.weekly;

  await runTransaction(db, async (tx) => {
    const wSnap = await tx.get(weekRef(uid, week));
    const dSnap = await tx.get(debtRef(uid));

    if (wSnap.exists() && (wSnap.data().lockedAt ?? null) !== null) {
      throw new TargetError('locked', WEEK_CLOSED);
    }

    // Only forgive debt in categories that Crunch cuts. Other debt still has to be paid.
    const debt = toDebt(dSnap.data()?.balance as DocumentData | undefined);
    const next: DebtBalance = {};
    for (const c of CATEGORIES) {
      const owed = debt[c] ?? 0;
      if (owed > 0 && crunch[c] >= PRESETS.normal.weekly[c]) next[c] = owed;
    }

    const wt: WeekTarget = {
      week,
      preset: 'crunch',
      weekly: roundToBudget({ ...crunch }),
      debtApplied: {},
      changedAt: now,
      lateChange: isLateChange(now),
      lockedAt: null,
    };

    tx.set(weekRef(uid, week), seedDoc(wt));
    tx.set(debtRef(uid), { balance: next, updatedAt: now });
  });
}
