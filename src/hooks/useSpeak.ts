'use client';

// The Speak button's gesture: hold and release sends, a short tap keeps
// recording until Done, sliding up while holding cancels.

import { useCallback, useEffect, useRef, useState } from 'react';

import { useRecorder, type Recording } from '@/hooks/useRecorder';
import { useTick } from '@/hooks/useTick';

/** Swipe up past this and release = cancel, nothing is sent. */
const CANCEL_DY = 80;
/** Released sooner than this = a tap, not a hold. */
const TAP_MS = 400;

export function useSpeak(onResult: (r: Recording) => void, disabled: boolean) {
  const { state, start, stop, cancel, level, error, supported } = useRecorder();
  const [startedAt, setStartedAt] = useState(0);
  const [armed, setArmed] = useState(false); // in the cancel zone
  const [latched, setLatched] = useState(false); // tapped: records until Done
  const down = useRef<{ y: number; at: number } | null>(null);
  const lastPointerAt = useRef(0);
  const dropped = useRef(false);
  const armedNow = useRef(false);

  const recording = state === 'recording';
  const open = state === 'requesting' || recording;
  const now = useTick(250, recording);
  const secs = recording && startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;

  const begin = useCallback(() => {
    dropped.current = false;
    armedNow.current = false;
    setArmed(false);
    setLatched(false);
    setStartedAt(Date.now());
    navigator.vibrate?.(10); // a light buzz on Android; iOS ignores it
    // Call directly, NO await before it: Safari needs getUserMedia in the same tap tick.
    void start();
  }, [start]);

  const drop = useCallback(() => {
    dropped.current = true;
    down.current = null;
    setArmed(false);
    setLatched(false);
    cancel();
  }, [cancel]);

  const done = useCallback(async () => {
    down.current = null;
    setLatched(false);
    const rec = await stop();
    if (rec) onResult(rec);
  }, [stop, onResult]);

  // At the time limit the recorder stops by itself and keeps the take: send it.
  const prev = useRef(state);
  useEffect(() => {
    const before = prev.current;
    prev.current = state;
    if (before !== 'recording' || state !== 'idle' || dropped.current) return;
    // Held in the cancel zone at the limit: nothing is sent.
    if (armedNow.current) cancel();
    else void done();
  }, [state, done, cancel]);

  // Escape drops the take while asking for the mic or recording.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') drop();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, drop]);

  const toggle = () => {
    if (open) {
      if (recording) void done();
      return;
    }
    if (disabled || state !== 'idle') return;
    begin();
    setLatched(true);
  };

  const handlers = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      lastPointerAt.current = e.timeStamp;
      if (open) {
        if (latched && recording) void done();
        return;
      }
      if (disabled || state !== 'idle') return;
      e.currentTarget.setPointerCapture(e.pointerId);
      down.current = { y: e.clientY, at: e.timeStamp };
      begin();
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!down.current || !recording) return;
      armedNow.current = down.current.y - e.clientY > CANCEL_DY;
      setArmed(armedNow.current);
    },
    onPointerUp: (e: React.PointerEvent) => {
      lastPointerAt.current = e.timeStamp;
      const d = down.current;
      if (!d) return;
      down.current = null;
      // Read from this event: the last move may not have rendered yet.
      if (recording && d.y - e.clientY > CANCEL_DY) drop();
      // Still asking for the mic counts as a tap: the browser's question took the finger away.
      else if (!recording || e.timeStamp - d.at < TAP_MS) setLatched(true);
      else void done();
    },
    onPointerCancel: () => {
      if (!down.current) return;
      down.current = null;
      if (recording) drop();
      else setLatched(true);
    },
    // Keyboard and screen readers send a click with no pointer before it.
    onClick: (e: React.MouseEvent) => {
      if (e.detail === 0 && e.timeStamp - lastPointerAt.current > 700) toggle();
    },
    // Without this iOS shows the copy/paste menu on a long press.
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };

  return { state, open, recording, armed, latched, secs, level, error, supported, handlers, done, drop };
}
