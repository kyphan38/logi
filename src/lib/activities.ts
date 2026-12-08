// ============================================================
// logi - Activity repository
// EVERY Firestore operation on activities goes through this module.
// No component may call addDoc / updateDoc / deleteDoc directly.
// Path: users/{uid}/activities/{id}
// ============================================================

import { addDoc, deleteDoc, updateDoc } from 'firebase/firestore';

import { col, getActivity, ref } from '@/lib/activities-base';
import { listActive } from '@/lib/activities-queries';
import {
  ActivityError,
  assertCategory,
  derive,
  statusForTimes,
  validateTimes,
} from '@/lib/activity-rules';
import {
  type Activity,
  type ActivitySource,
  type ActivityStatus,
  type Category,
} from '@/types/logi';

// Pure rules (validation, derived fields) live in activity-rules.ts so the
// server can use them without the client SDK. Re-exported for old imports.
export {
  ActivityError,
  derive,
  assertCategory,
  validateTimes,
  statusForTimes,
  type ActivityErrorCode,
} from '@/lib/activity-rules';

export { mapDocs, getActivity, NO_PENDING, type SnapMeta } from '@/lib/activities-base';

export {
  subscribeActive,
  subscribeByDate,
  subscribeByWeek,
  subscribeByRange,
  listByRange,
  listActive,
  listStale,
  listRecent,
  subscribeScheduled,
  subscribeRecentDates,
} from '@/lib/activities-queries';

export {
  SCHEDULED_MAX_AGE_MS,
  isStaleScheduled,
  abandonStaleScheduled,
  promoteScheduled,
  listAll,
  firstActivityDate,
  listAllIds,
  restoreActivities,
} from '@/lib/activities-maintenance';

// ------------------------------------------------------------
// Writes
// ------------------------------------------------------------

/**
 * Where a record came from. Voice saves it for checking when Gemini parses
 * wrong: `rawText` keeps the sentence, `confidence` says how sure the parser was.
 */
export interface Provenance {
  source?: ActivitySource;
  confidence?: number | null;
  rawText?: string | null;
}

export interface StartInput extends Provenance {
  category: Category;
  label?: string | null;
  startAt?: number;
  /** 'scheduled' = booked ahead (delayed start). Default is 'active'. */
  status?: Extract<ActivityStatus, 'active' | 'scheduled'>;
  /** Started from a routine item: which one, and when to ask "Done?". */
  routineItemId?: string;
  dueAt?: number;
}

/**
 * Creates a running session, or books one ahead with `status: 'scheduled'`.
 * Blocks duplicates: an `active` session in the same category -> throw 'duplicate'.
 * Does NOT auto-stop other sessions - running in parallel is valid.
 */
export async function startActivity(uid: string, input: StartInput): Promise<string> {
  assertCategory(input.category);
  const now = Date.now();
  const startAt = input.startAt ?? now;
  const status = input.status ?? 'active';
  validateTimes(startAt, null, status, now);

  // Only running sessions can duplicate. Scheduled ones cannot.
  if (status === 'active') {
    const running = await listActive(uid);
    if (running.some((a) => a.category === input.category)) {
      throw new ActivityError('duplicate', `Already tracking ${input.category}`);
    }
  }

  const created = await addDoc(col(uid), {
    category: input.category,
    label: input.label ?? null,
    startAt,
    endAt: null,
    ...derive(startAt, null),
    status,
    source: input.source ?? 'manual',
    confidence: input.confidence ?? null,
    rawText: input.rawText ?? null,
    ...(input.routineItemId
      ? { routineItemId: input.routineItemId, dueAt: input.dueAt ?? null }
      : {}),
    createdAt: now,
    updatedAt: now,
  });
  return created.id;
}

/** Stops a session. endAt defaults to now. */
export async function stopActivity(uid: string, id: string, endAt?: number): Promise<void> {
  const current = await getActivity(uid, id);
  const end = endAt ?? Date.now();
  validateTimes(current.startAt, end, 'done');

  await updateDoc(ref(uid, id), {
    endAt: end,
    status: 'done' satisfies ActivityStatus,
    ...derive(current.startAt, end),
    updatedAt: Date.now(),
  });
}

/**
 * Edits an activity.
 * ALWAYS reruns derive() when the patch touches startAt / endAt - forgetting is
 * a silent bug: the record still shows in History but vanishes from weekly stats.
 */
export async function updateActivity(
  uid: string,
  id: string,
  patch: Partial<Omit<Activity, 'id'>>
): Promise<void> {
  const current = await getActivity(uid, id);

  const next: Record<string, unknown> = {};
  if (patch.category !== undefined) {
    assertCategory(patch.category);
    next.category = patch.category;
  }
  if (patch.label !== undefined) next.label = patch.label ?? null;
  if (patch.status !== undefined) next.status = patch.status;
  if (patch.source !== undefined) next.source = patch.source;
  if (patch.confidence !== undefined) next.confidence = patch.confidence ?? null;
  if (patch.rawText !== undefined) next.rawText = patch.rawText ?? null;
  if (patch.dueAt !== undefined) next.dueAt = patch.dueAt ?? null;

  const touchesTime = patch.startAt !== undefined || patch.endAt !== undefined;
  if (touchesTime) {
    const startAt = patch.startAt ?? current.startAt;
    const endAt = patch.endAt !== undefined ? patch.endAt : current.endAt;
    // When times change, status must follow. Callers need not remember this rule.
    const status = statusForTimes(endAt, (patch.status ?? current.status) as ActivityStatus);
    validateTimes(startAt, endAt, status);

    next.status = status;
    next.startAt = startAt;
    next.endAt = endAt;
    Object.assign(next, derive(startAt, endAt));
  }

  next.updatedAt = Date.now();
  await updateDoc(ref(uid, id), next);
}

export async function deleteActivity(uid: string, id: string): Promise<void> {
  await deleteDoc(ref(uid, id));
}

export interface PastInput extends Provenance {
  category: Category;
  label?: string | null;
  startAt: number;
  endAt: number;
  /** For Undo: rebuild the just-deleted record exactly. */
  status?: ActivityStatus;
}

/** Adds a finished record (manual entry, or Undo after a delete). */
export async function createPastActivity(uid: string, input: PastInput): Promise<string> {
  assertCategory(input.category);
  const status = input.status ?? 'done';
  validateTimes(input.startAt, input.endAt, status);

  const now = Date.now();
  const created = await addDoc(col(uid), {
    category: input.category,
    label: input.label ?? null,
    startAt: input.startAt,
    endAt: input.endAt,
    ...derive(input.startAt, input.endAt),
    status,
    source: input.source ?? 'manual',
    confidence: input.confidence ?? null,
    rawText: input.rawText ?? null,
    createdAt: now,
    updatedAt: now,
  });
  return created.id;
}
