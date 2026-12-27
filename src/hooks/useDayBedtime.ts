'use client';

import { useState } from 'react';

import type { PushToast } from '@/contexts/ToastContext';
import { capWait } from '@/hooks/useActivities';
import { bedtimeDate, logBedtime, useDayLog } from '@/hooks/useBedtime';
import { formatBedtime } from '@/lib/bedtime';
import { clearBedtime } from '@/lib/bedtime-store';
import { prettyDay } from '@/lib/datetime';

/**
 * The bedtime of the day being viewed, with save, clear and Undo.
 *
 * Keyed by LOGICAL DAY: a mark at 02:00 on Saturday night already sits on
 * Friday. Read that exact key, never step back a day again.
 */
export function useDayBedtime(uid: string | null, selected: string, push: PushToast) {
  const { log } = useDayLog(selected);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  /** Shared Undo for save and clear: restore the old mark if any, else clear. */
  function restore(date: string, prev: number | null) {
    if (!uid) return;
    const back = prev === null ? clearBedtime(uid, date) : logBedtime(uid, prev);
    void back.catch((e) => push(`Could not undo. ${(e as Error).message}`));
  }

  /** Only the viewed day's mark is known; `null` beats restoring another night's value. */
  const markOf = (date: string) => (date === log.date ? log.bedtimeAt : null);

  async function write(date: string, act: () => Promise<unknown>, done: string, failed: string) {
    if (!uid || busy) return;
    setOpen(false);
    setBusy(true);
    const prev = markOf(date);
    try {
      await capWait(act(), (e) => push(`Sync failed. ${(e as Error).message}`));
      push(done, { label: 'Undo', run: () => restore(date, prev) });
    } catch (e) {
      push(`${failed} ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  const save = (at: number) => {
    const date = bedtimeDate(at);
    return write(
      date,
      () => logBedtime(uid!, at),
      `Bedtime ${formatBedtime(at)} logged for ${prettyDay(date)}.`,
      'Could not log bedtime.',
    );
  };

  const clear = (date: string) =>
    write(date, () => clearBedtime(uid!, date), `Bedtime cleared for ${prettyDay(date)}.`, 'Could not clear bedtime.');

  return { log, open, setOpen, busy, save, clear };
}
