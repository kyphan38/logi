'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { minutesLabel, type RoutineDayGroup } from '@/lib/routine';
import { MOVE_LIMIT_PX, isRealTap, type Press } from '@/lib/tap-guard';
import type { RoutineItem } from '@/types/logi';
import { HEADING, ROW_BUTTON } from '@/lib/ui';

// ---------------------------------------------------------------------------
// logi - Today's routine on the Today screen (Stage 10)
//
// Shows only the next open item, so the page stays short; "Show all" opens the
// whole day. Tap again to untick. No Undo: a mistap is undone by tapping again.
// An item with a category gets a Start button that runs it as a session.
//
// Taps share the scroll mistap guard with the Start buttons - this list is
// long, so a swipe ending on a row is common.
// ---------------------------------------------------------------------------

export default function RoutineChecklist({
  groups,
  isChecked,
  onToggle,
  runningIds,
  busy,
  onStart,
}: {
  groups: RoutineDayGroup[];
  isChecked: (itemId: string) => boolean;
  onToggle: (itemId: string) => void;
  /** Items with a session running now. */
  runningIds: ReadonlySet<string>;
  busy: boolean;
  onStart: (item: RoutineItem) => void;
}) {
  const [open, setOpen] = useState(false);
  const down = useRef<{ x: number; y: number; at: number; id: string } | null>(null);
  const lastScrollAt = useRef<number | null>(null);
  // Items ticked while the page is open. Only these animate; a list that
  // loads already ticked just shows its marks.
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const toggle = useCallback(
    (id: string) => {
      setTouched((t) => (t.has(id) ? t : new Set(t).add(id)));
      onToggle(id);
    },
    [onToggle],
  );

  useEffect(() => {
    const onScroll = (e: Event) => {
      lastScrollAt.current = e.timeStamp;
      down.current = null;
    };
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', onScroll, { capture: true });
  }, []);

  const pressStart = useCallback((id: string, e: React.PointerEvent) => {
    down.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, id };
  }, []);

  const pressMove = useCallback((e: React.PointerEvent) => {
    const d = down.current;
    if (!d) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > MOVE_LIMIT_PX) down.current = null;
  }, []);

  const press = useCallback(
    (id: string, e: React.PointerEvent) => {
      const d = down.current;
      down.current = null;
      if (!d || d.id !== id) return;
      const p: Press = {
        downX: d.x,
        downY: d.y,
        downAt: d.at,
        upX: e.clientX,
        upY: e.clientY,
        upAt: e.timeStamp,
        lastScrollAt: lastScrollAt.current,
      };
      if (isRealTap(p)) toggle(id);
    },
    [toggle]
  );

  if (groups.length === 0) return null;

  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const doneAll = groups.reduce((n, g) => n + g.done, 0);
  const next = groups.flatMap((g) => g.items).find((it) => !isChecked(it.id)) ?? null;
  const shown = open
    ? groups
    : groups.flatMap((g) => (next && g.items.includes(next) ? [{ ...g, items: [next] }] : []));

  return (
    <section aria-label="Today's routine" className="flex flex-col">
      <div className="flex items-center justify-between gap-3">
        <h2 className={HEADING}>
          Routine{' '}
          <span
            // A new key replays `pop` once when the day becomes complete.
            key={next ? 'open' : 'complete'}
            className={`inline-block font-normal tabular-nums text-ink-soft ${!next && touched.size > 0 ? 'pop' : ''}`}
          >
            {doneAll} of {total}
          </span>
        </h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="min-h-11 text-sm text-ink-soft hover:text-ink active:text-ink"
        >
          {open ? 'Show next' : 'Show all'}
        </button>
      </div>

      {shown.map(({ group, items }, gi) => {
        return (
          <div key={group.id} className="flex flex-col">
            {open && groups.length > 1 ? (
              <h3 className={`truncate pb-1.5 text-sm text-ink-soft ${gi > 0 ? 'pt-4' : 'pt-1'}`}>{group.title}</h3>
            ) : null}
            <ul className="flex flex-col">
              {items.map((item) => {
                const on = isChecked(item.id);
                const moved = touched.has(item.id);
                return (
                  <li
                    key={item.id}
                    className="flex items-center border-t border-line"
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onPointerDown={(e) => pressStart(item.id, e)}
                      onPointerMove={pressMove}
                      onPointerUp={(e) => press(item.id, e)}
                      onPointerCancel={() => (down.current = null)}
                      onKeyDown={(e) => {
                        // The keyboard does not go through pointer events.
                        if (e.key === ' ' || e.key === 'Enter') {
                          e.preventDefault();
                          toggle(item.id);
                        }
                      }}
                      onContextMenu={(e) => e.preventDefault()}
                      className="flex min-h-12 min-w-0 flex-1 select-none items-center gap-3 text-left touch-manipulation transition active:bg-surface-1"
                    >
                      <span
                        aria-hidden="true"
                        className={[
                          'flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-sm border-[1.5px]',
                          on ? 'border-ink bg-ink text-surface-0' : 'border-line-strong',
                        ].join(' ')}
                      >
                        {on ? (
                          <svg
                            viewBox="0 0 16 16"
                            className={`h-3.5 w-3.5 ${moved ? 'pop' : ''}`}
                            fill="none"
                          >
                            <path
                              d="M3.5 8.5l3 3 6-7"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        ) : null}
                      </span>
                      <span
                        className={['min-w-0 flex-1 text-[15px]', on ? 'text-ink-soft' : 'text-ink'].join(' ')}
                      >
                        {/* The strike grows across the text itself, not the whole row. */}
                        <span className="relative">
                          {item.text}
                          <span
                            aria-hidden="true"
                            className="strike"
                            data-on={on}
                            data-instant={moved ? undefined : 'true'}
                          />
                        </span>
                      </span>
                      {item.minutes ? (
                        <span className="shrink-0 text-sm tabular-nums text-ink-soft">
                          {minutesLabel(item.minutes)}
                        </span>
                      ) : null}
                    </button>
                    {item.category && !on ? (
                      runningIds.has(item.id) ? (
                        <span className="flex min-h-11 shrink-0 items-center pl-3 text-sm text-ink-soft">
                          Running
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onStart(item)}
                          disabled={busy}
                          aria-label={`Start ${item.text}`}
                          className={`${ROW_BUTTON} ml-3`}
                        >
                          Start
                        </button>
                      )
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
