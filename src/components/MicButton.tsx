'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { useTick } from '@/hooks/useTick';
import { useRecorder, type Recording } from '@/hooks/useRecorder';

/** Swipe up past this and release = cancel, nothing is sent. */
const CANCEL_DY = 80;

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-[26px] w-[26px]">
      <path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z" strokeLinecap="round" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" strokeLinecap="round" />
    </svg>
  );
}

/** Processing: a dot that fades out and back, no spinner (DESIGN.md). */
function Spinner() {
  return <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-current" aria-hidden="true" />;
}

/**
 * Hold-to-talk FAB, floating above the bottom nav.
 * Hidden when the browser cannot record - then only manual entry is left.
 */
export default function MicButton({
  onResult,
  disabled = false,
  thinking = false,
}: {
  onResult: (r: Recording) => void;
  disabled?: boolean;
  /** Waiting for /api/parse. Keep the indicator so the user knows it is still thinking. */
  thinking?: boolean;
}) {
  const { state, start, stop, cancel, level, error, supported } = useRecorder();
  const [startedAt, setStartedAt] = useState(0);
  const [armed, setArmed] = useState(false); // in the cancel zone
  const startYRef = useRef(0);

  const recording = state === 'recording';
  const busy = state === 'requesting' || state === 'processing' || thinking;

  const now = useTick(250, recording);
  const secs = recording && startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;

  const drop = useCallback(() => {
    if (state !== 'requesting' && state !== 'recording') return;
    setArmed(false);
    cancel();
  }, [state, cancel]);

  // Escape drops the take while asking for the mic or recording.
  useEffect(() => {
    if (state !== 'requesting' && state !== 'recording') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') drop();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, drop]);

  if (!supported) return null;

  function press(e: React.PointerEvent<HTMLButtonElement>) {
    if (disabled || busy || recording) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startYRef.current = e.clientY;
    setArmed(false);
    setStartedAt(Date.now());
    navigator.vibrate?.(10); // a light buzz on Android; iOS ignores it
    // Call directly, NO await before it: Safari needs getUserMedia in the same tap tick.
    void start();
  }

  function move(e: React.PointerEvent<HTMLButtonElement>) {
    if (!recording) return;
    setArmed(startYRef.current - e.clientY > CANCEL_DY);
  }

  async function release() {
    if (!recording && !busy) return;
    if (armed) {
      drop();
      return;
    }
    const rec = await stop();
    if (rec) onResult(rec);
  }

  const label = armed ? 'Release to cancel' : recording ? `${secs}s · slide up to cancel` : null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-end gap-2 px-5 md:bottom-6 md:pl-[180px] md:pr-6">
      {error ? (
        <p
          role="alert"
          className="pointer-events-auto max-w-xs rounded-md bg-ink px-3 py-2 text-xs font-medium text-surface-0"
        >
          {error}
        </p>
      ) : null}

      {label ? (
        <span
          className={[
            'rounded-full px-3 py-1 text-xs font-medium tabular-nums',
            armed
              ? 'bg-surface-2 text-ink ring-1 ring-ink'
              : 'bg-ink text-surface-0',
          ].join(' ')}
        >
          {label}
        </span>
      ) : null}

      <div className="pointer-events-auto relative">
        {/* Wave ring - grows and shrinks with `level`, sits under the button so it never blocks the finger. */}
        {recording ? (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-ink-muted/25 transition-transform duration-75"
            style={{ transform: `scale(${1 + level * 0.9})` }}
          />
        ) : null}

        <button
          type="button"
          disabled={disabled}
          aria-label={recording ? 'Release to log' : 'Hold to record'}
          onPointerDown={press}
          onPointerMove={move}
          onPointerUp={release}
          onPointerCancel={drop}
          // Without these two lines iOS shows the copy/paste menu on a long press.
          onContextMenu={(e) => e.preventDefault()}
          style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}
          className={[
            // 64px on phones (thumb reach), 56px on desktop with a mouse.
            'relative flex h-16 w-16 select-none items-center justify-center rounded-full transition md:h-14 md:w-14',
            // Strong shadow + a thin halo: sets the button apart from the content behind.
            'shadow-[0_8px_24px_rgb(0_0_0/0.28)] ring-1 ring-black/5',
            'disabled:opacity-50',
            recording
              // 64 → 76px.
              ? 'scale-[1.1875] bg-surface-2 text-ink ring-4 ring-ink/40'
              : 'bg-ink text-surface-0',
            armed ? 'opacity-60' : '',
          ].join(' ')}
        >
          {busy ? <Spinner /> : <MicIcon />}
          {recording ? (
            <span
              aria-hidden="true"
              className="absolute inset-0 animate-pulse rounded-full ring-2 ring-ink-muted"
            />
          ) : null}
        </button>
      </div>

      {state === 'processing' || thinking ? (
        <span className="rounded-full bg-ink px-3 py-1 text-xs text-surface-0">
          Thinking…
        </span>
      ) : null}
    </div>
  );
}
