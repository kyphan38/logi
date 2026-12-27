'use client';

import ActiveSessionCard from '@/components/ActiveSessionCard';
import type { useLeavingCards } from '@/hooks/useLeavingCards';
import type { NowTile } from '@/lib/day-progress';
import type { Activity } from '@/types/logi';

/** Stopped cards only animate out; their buttons do nothing. */
const ignore = () => {};

/** Running sessions, the first one big. Stopped ones stay a moment to slide out. */
export default function RunningSessions({
  active,
  motion,
  flip,
  tiles,
  busy,
  pendingIds,
  overlapH,
  onStop,
  onEdit,
}: {
  active: Activity[];
  motion: ReturnType<typeof useLeavingCards>;
  flip: (id: string) => (el: HTMLElement | null) => void;
  tiles: NowTile[];
  busy: boolean;
  pendingIds: ReadonlySet<string>;
  overlapH: number;
  onStop: (id: string) => void;
  onEdit: (a: Activity) => void;
}) {
  const { cards, gone, slot, risen } = motion;
  if (cards.length === 0) return null;
  const tileOf = (a: Activity) => tiles.find((t) => t.category === a.category);

  return (
    <section className="flex flex-col gap-3.5" aria-label="Running sessions">
      {active.map((a) => (
        <div
          key={a.id}
          ref={flip(a.id)}
          className={risen.has(a.id) ? 'rise' : undefined}
          style={{ order: slot.get(a.id) }}
        >
          <ActiveSessionCard
            activity={a}
            tile={tileOf(a)}
            main={slot.get(a.id) === 0}
            busy={busy}
            pending={pendingIds.has(a.id)}
            onStop={() => onStop(a.id)}
            onEdit={() => onEdit(a)}
          />
        </div>
      ))}
      {gone.map((a) => (
        <div key={a.id} ref={flip(a.id)} className="row-out" style={{ order: slot.get(a.id) }} aria-hidden="true">
          <ActiveSessionCard activity={a} tile={tileOf(a)} main={slot.get(a.id) === 0} busy onStop={ignore} />
        </div>
      ))}
      {active.length > 1 ? (
        <p
          ref={flip('parallel')}
          className="text-sm tabular-nums text-ink-soft"
          style={{ order: cards.length }}
        >
          {active.length} at once · {overlapH.toFixed(1)}h overlap
        </p>
      ) : null}
    </section>
  );
}
