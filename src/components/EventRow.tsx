'use client';

import { countdownParts, daysUntil, whenLabel } from '@/lib/events';
import { MILESTONES, type EventItem } from '@/types/logi';

/** One date: name and day on the left, how long is left on the right. Tap to edit. */
export default function EventRow({ event, now, onEdit }: { event: EventItem; now: number; onEdit: () => void }) {
  const days = daysUntil(event.date, now);
  const { value, unit } = countdownParts(days);
  // Show that the app WILL remind, so the date needs no second note elsewhere.
  const ahead = MILESTONES.filter((m) => m < days).length;

  return (
    <button
      type="button"
      onClick={onEdit}
      className="flex min-h-[72px] w-full items-center justify-between gap-3 border-t border-line py-2.5 text-left transition active:opacity-70"
    >
      <span className="min-w-0">
        <span className={`block truncate ${days < 0 ? 'text-ink-soft' : ''}`}>{event.title}</span>
        <span className="block text-sm tabular-nums text-ink-soft">
          {whenLabel(event.date, event.time)}
          {ahead > 0 ? ` · ${ahead} reminder${ahead === 1 ? '' : 's'}` : ''}
        </span>
        {event.note ? <span className="block truncate text-sm text-ink-soft">{event.note}</span> : null}
      </span>
      {/* The word "Today" carries the warning, no color. */}
      <span
        className={`shrink-0 text-xl tabular-nums ${days < 0 ? 'text-ink-soft' : ''} ${days === 0 ? 'font-medium' : ''}`}
      >
        {value} {unit}
      </span>
    </button>
  );
}
