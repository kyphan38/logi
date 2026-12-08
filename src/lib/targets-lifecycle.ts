// Internal rollover, weekly review, and backup helpers for logi targets repository. Import from @/lib/targets.

import {
  documentId,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';

import { logicalWeek } from '@/lib/balance';
import { db } from '@/lib/firebase-client';
import {
  buildWeekly,
  planRollover,
  reapplyDebt,
  roundToBudget,
  weeksToRead,
  type RolloverPlan,
} from '@/lib/rollover';
import { TargetError, WEEK_CLOSED, assertValid } from '@/lib/target-rules';
import {
  backupRef,
  debtRef,
  reviewsRef,
  rolloverRef,
  seedDoc,
  toDebt,
  toWeekTarget,
  weekCol,
  weekRef,
} from '@/lib/targets-base';
import { addWeeks } from '@/lib/week';
import { PRESETS, type PresetId, type WeekTarget } from '@/types/logi';

// ------------------------------------------------------------
// Rollover
// ------------------------------------------------------------

export interface RolloverResult {
  processed: string[];
  skipped: string[];
  reason: RolloverPlan['reason'];
}

/**
 * Week rollover. Called when Now mounts and when the app returns to the foreground.
 *
 * Everything runs in `runTransaction`: read the marker, read the weeks'
 * targets, read the debt, then write it all at once. You use both a phone and
 * a laptop - without a transaction, opening the app on both around the same
 * time runs rollover twice.
 *
 * Firestore reruns a transaction on contention; the rerun reads the new
 * `lastProcessedWeek`, so the plan is empty. That is the idempotence guard.
 */
export async function runRollover(
  uid: string,
  now: number = Date.now()
): Promise<RolloverResult> {
  const currentWeek = logicalWeek(now);

  return runTransaction(db, async (tx) => {
    // ---- READS (Firestore requires every read before every write) ----
    const rollSnap = await tx.get(rolloverRef(uid));
    const last = (rollSnap.data()?.lastProcessedWeek as string | undefined) ?? null;

    const targets: Record<string, WeekTarget | null> = {};
    for (const w of weeksToRead(currentWeek, last)) {
      const s = await tx.get(weekRef(uid, w));
      targets[w] = s.exists() ? toWeekTarget(w, s.data()) : null;
    }

    const debtSnap = await tx.get(debtRef(uid));
    const debt = toDebt(debtSnap.data()?.balance as DocumentData | undefined);

    // ---- PLAN (pure, testable) ----
    const plan = planRollover({ currentWeek, lastProcessedWeek: last, debt, targets, now });

    // ---- WRITES ----
    for (const w of plan.locks) tx.update(weekRef(uid, w), { lockedAt: now });

    for (const seed of plan.creates) {
      tx.set(
        weekRef(uid, seed.week),
        seedDoc({
          week: seed.week,
          preset: seed.preset,
          weekly: seed.weekly,
          debtApplied: seed.debtApplied,
          changedAt: now,
          lateChange: false,
          lockedAt: null,
        })
      );
    }

    if (plan.debt) tx.set(debtRef(uid), { balance: plan.debt, updatedAt: now });

    if (plan.lastProcessedWeek) {
      tx.set(rolloverRef(uid), { lastProcessedWeek: plan.lastProcessedWeek, updatedAt: now });
    }

    return { processed: plan.processed, skipped: plan.skipped, reason: plan.reason };
  });
}

// ------------------------------------------------------------
// Weekly Review (Stage 6)
// ------------------------------------------------------------

export type ReviewFlags = Record<string, number>;

function toReviews(d: DocumentData | undefined): ReviewFlags {
  const out: ReviewFlags = {};
  for (const [k, v] of Object.entries(d ?? {})) {
    if (typeof v === 'number') out[k] = v;
  }
  return out;
}

export async function getReviews(uid: string): Promise<ReviewFlags> {
  const snap = await getDoc(reviewsRef(uid));
  return toReviews(snap.data());
}

export function subscribeReviews(
  uid: string,
  cb: (flags: ReviewFlags) => void,
  onError?: (e: unknown) => void
): Unsubscribe {
  return onSnapshot(
    reviewsRef(uid),
    (snap) => cb(toReviews(snap.data())),
    (e) => onError?.(e)
  );
}

/** For the Skip button - only closes the banner, never touches next week's target. */
export async function markReviewed(
  uid: string,
  week: string,
  at: number = Date.now()
): Promise<void> {
  await setDoc(reviewsRef(uid), { [week]: at }, { merge: true });
}

/**
 * Review screen 3: fix the preset for the NEXT week, created before rollover runs.
 *
 * One transaction for all three: write the target, spend debt, mark reviewed.
 * If next week's doc already exists (review run twice, or rollover ran first),
 * do NOT recreate it and do NOT spend debt again - only change the preset on
 * the recorded `debtApplied`, exactly like `setPreset()`. That is the idempotence guard.
 */
export async function setupNextWeek(
  uid: string,
  reviewedWeek: string,
  presetId: PresetId,
  now: number = Date.now()
): Promise<WeekTarget> {
  const week = addWeeks(reviewedWeek, 1);

  return runTransaction(db, async (tx) => {
    // ---- READS ----
    const wSnap = await tx.get(weekRef(uid, week));
    const existing = wSnap.exists() ? toWeekTarget(week, wSnap.data()) : null;
    const debtSnap = existing ? null : await tx.get(debtRef(uid));

    if (existing?.lockedAt != null) throw new TargetError('locked', WEEK_CLOSED);

    // ---- WRITES ----
    let wt: WeekTarget;

    if (existing) {
      // This week's debt was spent when the doc was created. Add back exactly what was recorded.
      const weekly = roundToBudget(reapplyDebt(PRESETS[presetId].weekly, existing.debtApplied));
      assertValid(weekly);
      wt = { ...existing, preset: presetId, weekly, changedAt: now };
      tx.update(weekRef(uid, week), { preset: presetId, weekly, changedAt: now });
    } else {
      const debt = toDebt(debtSnap!.data()?.balance as DocumentData | undefined);
      const { weekly, applied, remaining } = buildWeekly(PRESETS[presetId].weekly, debt);
      assertValid(weekly);

      wt = {
        week,
        preset: presetId,
        weekly,
        debtApplied: applied,
        changedAt: now,
        // Next week has not started - setting it ahead is not a "late change".
        lateChange: false,
        lockedAt: null,
      };
      tx.set(weekRef(uid, week), seedDoc(wt));
      if (Object.keys(applied).length > 0) {
        tx.set(debtRef(uid), { balance: remaining, updatedAt: now });
      }
    }

    tx.set(reviewsRef(uid), { [reviewedWeek]: now }, { merge: true });
    return wt;
  });
}

// ------------------------------------------------------------
// Backup (Stage 6 Task 3)
// ------------------------------------------------------------

export async function getLastExport(uid: string): Promise<number | null> {
  const snap = await getDoc(backupRef(uid));
  const v = snap.data()?.lastExport;
  return typeof v === 'number' ? v : null;
}

/** Written after the file has downloaded, not when the button is tapped. */
export async function markExported(uid: string, at: number = Date.now()): Promise<void> {
  await setDoc(backupRef(uid), { lastExport: at }, { merge: true });
}

/** Every week with a target - for the "All time" export. */
export async function listAllWeekTargets(uid: string): Promise<WeekTarget[]> {
  const snap = await getDocs(query(weekCol(uid), orderBy(documentId())));
  return snap.docs.map((d) => toWeekTarget(d.id, d.data()));
}
