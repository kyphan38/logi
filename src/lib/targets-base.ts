// Internal helpers for logi targets repository. Callers outside src/lib should import from @/lib/targets.

import { collection, doc, type DocumentData } from 'firebase/firestore';

import { db } from '@/lib/firebase-client';
import { type DebtBalance, type Weekly } from '@/lib/rollover';
import { CATEGORIES, type PresetId, type WeekTarget } from '@/types/logi';

export const weekCol = (uid: string) => collection(db, 'users', uid, 'weekTargets');
export const weekRef = (uid: string, week: string) => doc(db, 'users', uid, 'weekTargets', week);
export const debtRef = (uid: string) => doc(db, 'users', uid, 'meta', 'debt');
export const rolloverRef = (uid: string) => doc(db, 'users', uid, 'meta', 'rollover');

/**
 * The "reviewed this week" flag: `{ "2026-W35": <epoch> }`.
 *
 * Kept separate from `weekTargets/{week}` because the rules block updates when
 * `lockedAt != null` - the week locks at 21:00 Sunday, while review opens at
 * 19:00 Sunday and stays open until the end of Tuesday. Sharing the doc loses
 * the flag exactly when it matters most.
 */
export const reviewsRef = (uid: string) => doc(db, 'users', uid, 'meta', 'reviews');

/** `meta/backup` = { lastExport: <epoch> }. */
export const backupRef = (uid: string) => doc(db, 'users', uid, 'meta', 'backup');

export function toWeekly(d: DocumentData | undefined): Weekly {
  const out = {} as Weekly;
  for (const c of CATEGORIES) out[c] = typeof d?.[c] === 'number' ? (d[c] as number) : 0;
  return out;
}

export function toDebt(d: DocumentData | undefined): DebtBalance {
  const out: DebtBalance = {};
  for (const c of CATEGORIES) {
    const v = d?.[c];
    if (typeof v === 'number' && v > 0) out[c] = v;
  }
  return out;
}

export function toWeekTarget(week: string, d: DocumentData): WeekTarget {
  return {
    week: (d.week as string) ?? week,
    preset: (d.preset as PresetId) ?? 'normal',
    weekly: toWeekly(d.weekly as DocumentData | undefined),
    debtApplied: toDebt(d.debtApplied as DocumentData | undefined),
    changedAt: (d.changedAt as number) ?? 0,
    lateChange: d.lateChange === true,
    lockedAt: (d.lockedAt as number | null) ?? null,
  };
}

export function seedDoc(wt: WeekTarget): DocumentData {
  return {
    week: wt.week,
    preset: wt.preset,
    weekly: wt.weekly,
    debtApplied: wt.debtApplied,
    changedAt: wt.changedAt,
    lateChange: wt.lateChange,
    lockedAt: wt.lockedAt,
  };
}
