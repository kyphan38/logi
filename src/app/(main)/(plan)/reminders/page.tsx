'use client';

// ============================================================
// logi - Reminder screen (Stage 9)
//
// Dates the user types in THEMSELVES: deadlines, checkups, weddings. Very
// different from the habit nudges in `@/lib/reminders`, which the app infers.
//
// Upcoming on top, nearest first. Past items fold at the bottom: kept so they
// can be deleted, but not taking space from what is still useful.
// ============================================================

import { useCallback, useState } from 'react';

import EventRow from '@/components/EventRow';
import EventSheet from '@/components/EventSheet';
import { LoadRows } from '@/components/LoadState';
import SubPage from '@/components/SubPage';
import { useAuth } from '@/contexts/AuthContext';
import { usePush } from '@/contexts/ToastContext';
import { useEvents } from '@/hooks/useEvents';
import { logicalDate } from '@/lib/balance';
import {
  archiveEvent,
  createEvent,
  EventError,
  hardDeleteEvent,
  restoreEvent,
  updateEvent,
  type EventInput,
} from '@/lib/event-store';
import { MAX_EVENTS, MILESTONES, type EventItem } from '@/types/logi';
import { PANEL_BUTTON } from '@/lib/ui';

/** null = closed, 'new' = adding, EventItem = editing that one. */
type Sheet = null | 'new' | EventItem;

export default function RemindersPage() {
  const { uid } = useAuth();
  const { events, upcoming, past, now, loading, error } = useEvents();
  const push = usePush();

  const [sheet, setSheet] = useState<Sheet>(null);
  const [busy, setBusy] = useState(false);
  const [showPast, setShowPast] = useState(false);

  const today = logicalDate(now);
  const full = events.length >= MAX_EVENTS;

  const save = useCallback(
    async (input: EventInput) => {
      if (!uid) return;
      const editing = sheet !== 'new' && sheet !== null ? sheet : null;
      setBusy(true);
      try {
        if (editing) {
          await updateEvent(uid, editing, input);
          push('Date updated.');
        } else {
          const id = await createEvent(uid, input, events);
          // Undo is a hard delete: the doc was just created, no reminder mark has touched it.
          push('Date added.', {
            label: 'Undo',
            run: () => void hardDeleteEvent(uid, id).catch(() => {}),
          });
        }
        setSheet(null);
      } catch (e) {
        push(e instanceof EventError ? e.message : 'Could not save. Try again.');
      } finally {
        setBusy(false);
      }
    },
    [uid, sheet, events, push]
  );

  const remove = useCallback(async () => {
    if (!uid || sheet === null || sheet === 'new') return;
    const target = sheet;
    setBusy(true);
    try {
      await archiveEvent(uid, target.id);
      setSheet(null);
      push(`Removed "${target.title}".`, {
        label: 'Undo',
        run: () => void restoreEvent(uid, target.id).catch(() => {}),
      });
    } catch {
      push('Could not remove. Try again.');
    } finally {
      setBusy(false);
    }
  }, [uid, sheet, push]);

  return (
    <SubPage title="Dates">
      {error ? <p className="text-[15px]">{error}</p> : null}

      {loading ? (
        <LoadRows rows={3} />
      ) : upcoming.length === 0 ? (
        <div className="flex flex-col gap-1 border-t border-line pt-4 text-[15px]">
          <p>Nothing coming up.</p>
          <p className="text-ink-soft">
            Reminds you {MILESTONES.filter((m) => m > 0).join(', ')} days before and on the day.
          </p>
        </div>
      ) : (
        <ul>
          {upcoming.map((e) => (
            <li key={e.id}>
              <EventRow event={e} now={now} onEdit={() => setSheet(e)} />
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => setSheet('new')}
        disabled={full}
        className={`${PANEL_BUTTON} shrink-0 border-line-strong`}
      >
        {full ? `${MAX_EVENTS} dates max` : 'Add date'}
      </button>

      {past.length > 0 ? (
        <div>
          <button
            type="button"
            onClick={() => setShowPast((v) => !v)}
            aria-expanded={showPast}
            className="min-h-11 text-sm text-ink-soft hover:text-ink active:text-ink"
          >
            {showPast ? 'Hide' : 'Show'} past ({past.length})
          </button>
          {showPast ? (
            <ul>
              {past.map((e) => (
                <li key={e.id}>
                  <EventRow event={e} now={now} onEdit={() => setSheet(e)} />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {sheet !== null ? (
        <EventSheet
          event={sheet === 'new' ? null : sheet}
          today={today}
          now={now}
          busy={busy}
          onCancel={() => setSheet(null)}
          onSave={(input) => void save(input)}
          onArchive={() => void remove()}
        />
      ) : null}
    </SubPage>
  );
}
