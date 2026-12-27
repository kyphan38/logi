'use client';

import Swatch from '@/components/Swatch';
import { useElapsed } from '@/hooks/useTick';
import { useTap } from '@/hooks/useTap';
import { toClockInput } from '@/lib/clock';
import { hm, hms } from '@/lib/datetime';
import type { NowTile } from '@/lib/day-progress';
import { ROW_BUTTON } from '@/lib/ui';
import { CATEGORY_COLOR, CATEGORY_LABEL, type Activity } from '@/types/logi';

import RollingDigits from './RollingDigits';

function PendingDot() {
  return (
    <span
      title="Waiting to sync"
      aria-label="Waiting to sync"
      role="img"
      className="h-1.5 w-1.5 shrink-0 rounded-full bg-ink-muted"
    />
  );
}

/** "50m of 8h today". Over the target says so in a word, not a color. */
function DoneToday({ tile }: { tile: NowTile }) {
  const did = hm(tile.actual * 3_600_000);
  if (tile.noTarget) return <span>{did} today</span>;
  return (
    <span>
      {did} of {hm(tile.target * 3_600_000)} today
      {tile.over ? <span className="font-medium text-ink"> over</span> : null}
    </span>
  );
}

/**
 * A running session. The first one is the main thing on Today: a big clock,
 * today's progress and the page's one filled button. The others are rows.
 */
export default function ActiveSessionCard({
  activity,
  tile,
  main,
  onStop,
  onEdit,
  busy,
  pending = false,
}: {
  activity: Activity;
  /** Today's hours of this category against today's target. */
  tile?: NowTile;
  main: boolean;
  onStop: () => void;
  /** Tap on the session itself - opens RecordSheet to edit the start time / label. */
  onEdit?: () => void;
  busy: boolean;
  /** The write is still queued, not on the server yet. */
  pending?: boolean;
}) {
  const elapsed = useElapsed(activity.startAt);
  const name = CATEGORY_LABEL[activity.category];
  // The Stop button sits outside the tap area, so no need to stop bubbling,
  // and no <button> inside a <button>.
  const tap = useTap(busy ? undefined : onEdit);
  const hint = tap ? `${name} running, tap to edit` : undefined;

  if (!main) {
    return (
      <div className="flex items-center gap-2 border-t border-line pt-2">
        <div className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-[15px]" aria-label={hint} {...tap}>
          <Swatch category={activity.category} live />
          <span className="shrink-0">{name}</span>
          <span className="min-w-0 flex-1 truncate text-ink-soft">{activity.label}</span>
          {pending ? <PendingDot /> : null}
          <span className="shrink-0 tabular-nums">
            <RollingDigits text={hms(elapsed)} />
          </span>
        </div>
        <button type="button" onClick={onStop} disabled={busy} aria-label={`Stop ${name}`} className={ROW_BUTTON}>
          Stop
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-col gap-3.5" aria-label={hint} {...tap}>
        <div className="flex items-center gap-2 text-[17px] leading-snug">
          <Swatch category={activity.category} live />
          <span className="shrink-0 font-medium">{name}</span>
          <span className="min-w-0 truncate text-ink-soft">{activity.label}</span>
          {pending ? <PendingDot /> : null}
        </div>
        <p className="text-[68px] font-semibold leading-none tracking-[-0.045em] tabular-nums">
          <RollingDigits text={hms(elapsed)} />
        </p>
        <div className="flex justify-between gap-3 text-sm tabular-nums text-ink-soft">
          <span>
            Since {toClockInput(activity.startAt)}
            {activity.dueAt ? ` · until ${toClockInput(activity.dueAt)}` : ''}
          </span>
          {tile ? <DoneToday tile={tile} /> : null}
        </div>
        {tile && !tile.noTarget ? (
          <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-[3px] bg-sunk">
            <div
              className="h-full origin-left"
              style={{
                transform: `scaleX(${tile.fill})`,
                transition: 'transform 260ms var(--ease-soft)',
                backgroundColor: CATEGORY_COLOR[activity.category],
              }}
            />
          </div>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onStop}
        disabled={busy}
        aria-label={`Stop ${name}`}
        className="h-[54px] w-full rounded-[10px] bg-ink text-[17px] font-semibold text-surface-0 transition active:scale-[0.98] disabled:opacity-50"
      >
        Stop
      </button>
    </div>
  );
}
