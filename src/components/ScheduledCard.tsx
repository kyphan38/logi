'use client';

import { useTick } from '@/hooks/useTick';
import { toClockInput } from '@/lib/clock';
import { countdown } from '@/lib/datetime';
import { ROW_BUTTON } from '@/lib/ui';
import { CATEGORY_COLOR, CATEGORY_LABEL, type Activity } from '@/types/logi';

/**
 * A scheduled session that has not started (Task 6). A row under the
 * running sessions on Today.
 *
 * If the time arrives before `promoteScheduled()` finishes writing, it shows
 * "starting" - the row disappears once the record turns `active`.
 */
export default function ScheduledCard({
  activity,
  onCancel,
  busy,
  pending = false,
}: {
  activity: Activity;
  onCancel: () => void;
  busy: boolean;
  /** The write is still queued, not on the server yet. */
  pending?: boolean;
}) {
  const now = useTick(1000, true);
  const left = activity.startAt - now;
  const color = CATEGORY_COLOR[activity.category];

  return (
    <div className="flex items-center gap-2 border-t border-line pt-2">
      <span
        aria-hidden="true"
        className="h-2.5 w-2.5 shrink-0 rounded-[3px] border border-dashed"
        style={{ borderColor: color }}
      />
      <div className="min-w-0 flex-1 text-[15px]">
        <p className="flex items-center gap-2">
          <span className="shrink-0">{CATEGORY_LABEL[activity.category]}</span>
          <span className="min-w-0 truncate text-ink-soft">{activity.label}</span>
          {pending ? (
            <span
              title="Waiting to sync"
              aria-label="Waiting to sync"
              role="img"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-ink-muted"
            />
          ) : null}
        </p>
        <p className="text-sm tabular-nums text-ink-soft">
          At {toClockInput(activity.startAt)} · {left > 0 ? `in ${countdown(left)}` : 'starting'}
        </p>
      </div>
      <button type="button" onClick={onCancel} disabled={busy} className={ROW_BUTTON}>
        Cancel
      </button>
    </div>
  );
}
