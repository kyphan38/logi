'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { catTint } from '@/lib/category-style';
import { reducedMotion } from '@/lib/motion';
import type { NowTile } from '@/lib/day-progress';
import { MOVE_LIMIT_PX, isRealTap, type Press } from '@/lib/tap-guard';
import { HEADING } from '@/lib/ui';
import { CATEGORY_LABEL, type Category } from '@/types/logi';

import StartWhenSheet, { type StartWhen } from './StartWhenSheet';

// -----------------------------------------------------------------------------
// logi - One Start button per category that is not running
//
// Start stays ONE tap - no confirm, no long-press. Mistap protection lives in
// `isRealTap()`, not in a confirmation step. Holding opens the time sheet.
// -----------------------------------------------------------------------------

/** Held longer than `isRealTap`'s threshold → open the time sheet, not Start. */
const LONG_PRESS_MS = 500;

/** Next to a running session the rest share one row. */
const COLS: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3' };

export default function CategoryGrid({
  tiles,
  running,
  busy,
  now,
  onStart,
}: {
  /** Today's progress for all 4 categories, in CATEGORIES order. */
  tiles: NowTile[];
  running: Set<Category>;
  busy: boolean;
  /** The page's "now", so time labels in the sheet match the recorded time. */
  now: number;
  onStart: (category: Category, when: StartWhen) => void;
}) {
  const [sheetFor, setSheetFor] = useState<Category | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longFired = useRef(false);
  const down = useRef<{ x: number; y: number; at: number } | null>(null);
  const lastScrollAt = useRef<number | null>(null);
  // The tile being held, so the sink effect can be undone from any path.
  const held = useRef<HTMLElement | null>(null);

  const clear = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    held.current?.removeAttribute('data-pressing');
    held.current = null;
  }, []);

  useEffect(() => clear, [clear]);

  // Layer 2 of 6c: right after a scroll every tap is suspect. `capture` catches
  // child container scrolls too, `passive` does not block scrolling.
  // Every time here comes from `event.timeStamp`, not `Date.now()`: one clock
  // (`performance.timeOrigin`), only used for differences, and it does not jump
  // when the system adjusts time while a finger is down.
  useEffect(() => {
    const onScroll = (e: Event) => {
      lastScrollAt.current = e.timeStamp;
      // While scrolling, a long-press is no longer a long-press.
      clear();
    };
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', onScroll, { capture: true });
  }, [clear]);

  const pressStart = (c: Category, e: React.PointerEvent) => {
    longFired.current = false;
    down.current = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    clear();
    // The tile sinks over the hold time, so the long-press can be felt coming.
    if (!reducedMotion()) {
      held.current = e.currentTarget as HTMLElement;
      held.current.setAttribute('data-pressing', 'true');
    }
    timer.current = setTimeout(() => {
      timer.current = null;
      held.current?.removeAttribute('data-pressing');
      held.current = null;
      navigator.vibrate?.(10);
      longFired.current = true;
      setSheetFor(c);
    }, LONG_PRESS_MS);
  };

  // The finger moved far, so this is a swipe: cancel the long-press too.
  const pressMove = (e: React.PointerEvent) => {
    const d = down.current;
    if (!d) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > MOVE_LIMIT_PX) clear();
  };

  const cancel = () => {
    clear();
    down.current = null;
  };

  const press = (c: Category, e: React.PointerEvent) => {
    clear();
    const d = down.current;
    down.current = null;
    // The long-press opened the sheet → ignore the click that comes with it.
    if (longFired.current) {
      longFired.current = false;
      return;
    }
    if (!d) return;
    const p: Press = {
      downX: d.x,
      downY: d.y,
      downAt: d.at,
      upX: e.clientX,
      upY: e.clientY,
      upAt: e.timeStamp,
      lastScrollAt: lastScrollAt.current,
    };
    if (!isRealTap(p)) return;
    onStart(c, { startAt: null, scheduled: false });
  };

  const free = tiles.filter((t) => !running.has(t.category));
  const idle = running.size === 0;
  const title = idle ? 'Start' : 'Start another';

  return (
    <>
      {free.length > 0 ? (
        <section aria-label={title} className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className={HEADING}>{title}</h2>
            <span className="text-sm text-ink-soft">Hold to pick a time</span>
          </div>
          <div className={`grid gap-2 ${COLS[free.length] ?? 'grid-cols-2'}`}>
            {free.map(({ category: c, label }) => (
              <button
                key={c}
                type="button"
                disabled={busy}
                onPointerDown={(e) => pressStart(c, e)}
                onPointerMove={pressMove}
                onPointerUp={(e) => press(c, e)}
                onPointerLeave={cancel}
                onPointerCancel={cancel}
                onContextMenu={(e) => e.preventDefault()}
                onKeyDown={(e) => {
                  // The keyboard does not go through pointer events.
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  e.preventDefault();
                  if (e.repeat) return;
                  onStart(c, { startAt: null, scheduled: false });
                }}
                aria-label={`Start ${CATEGORY_LABEL[c]}, ${label}, hold to pick a time`}
                className="h-[52px] touch-manipulation select-none rounded-md text-[15px] text-ink transition active:scale-[0.98] disabled:opacity-50"
                style={{ backgroundColor: catTint(c) }}
              >
                {CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {sheetFor ? (
        <StartWhenSheet
          category={sheetFor}
          now={now}
          onClose={() => setSheetFor(null)}
          onPick={(when) => {
            const c = sheetFor;
            setSheetFor(null);
            onStart(c, when);
          }}
        />
      ) : null}
    </>
  );
}
