'use client';

import TopBar from '@/components/TopBar';
import { formatBedtime } from '@/lib/bedtime';
import { dayMonth, hm } from '@/lib/datetime';

const WORD = '-my-2 min-h-11 transition hover:text-ink active:text-ink disabled:opacity-50';

/** Title and gear on top; date, hours, bedtime and (in the evening) the summary in one quiet line. */
export default function NowHeader({
  today,
  trackedMs,
  bedtimeAt,
  busy,
  showToday,
  bedtimeHint,
  onBedtime,
  onToday,
}: {
  today: string;
  trackedMs: number;
  bedtimeAt: number | null;
  busy: boolean;
  showToday: boolean;
  /** G10: a faint line from 30 minutes before the planned bedtime. */
  bedtimeHint?: string | null;
  onBedtime: () => void;
  onToday: () => void;
}) {
  return (
    <div className="flex flex-col">
      <TopBar>
        <h1 className="text-2xl font-semibold tracking-[-0.01em]">Today</h1>
      </TopBar>
      <p className="flex flex-wrap items-center gap-x-1.5 text-sm tabular-nums text-ink-soft">
        <span>{dayMonth(today)}</span>
        <span aria-hidden="true">·</span>
        <span>{hm(trackedMs)} tracked</span>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={onBedtime}
          disabled={busy}
          aria-label={bedtimeAt ? `Bedtime ${formatBedtime(bedtimeAt)}, tap to edit` : 'Log bedtime'}
          className={WORD}
        >
          {bedtimeAt ? `bed ${formatBedtime(bedtimeAt)}` : 'log bedtime'}
        </button>
        {showToday ? (
          <>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={onToday} className={WORD}>
              summary
            </button>
          </>
        ) : null}
      </p>
      {bedtimeHint ? <p className="mt-1.5 text-sm text-ink">{bedtimeHint}</p> : null}
    </div>
  );
}
