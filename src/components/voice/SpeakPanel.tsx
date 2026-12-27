'use client';

import type { ReactNode } from 'react';

import type { useSpeak } from '@/hooks/useSpeak';
import { PANEL_BUTTON } from '@/lib/ui';

/** The frame above the bottom bar: recording, thinking and the answer cards share it. */
export function VoicePanel({ children, label }: { children: ReactNode; label: string }) {
  return (
    <section aria-label={label} className="relative z-40 border-t border-line-strong bg-surface-2">
      {/* A tall card scrolls inside itself, never dragging the page. */}
      <div className="sheet-up content-width max-h-[70dvh] overflow-x-hidden overflow-y-auto overscroll-contain px-5 pb-4 pt-[18px]">
        {children}
      </div>
    </section>
  );
}

/** What the mic is doing now. Cancel and Done show once the finger is off the button. */
export default function SpeakPanel({ speak }: { speak: ReturnType<typeof useSpeak> }) {
  const { recording, armed, latched, secs, level, done, drop } = speak;
  const title = armed ? 'Release to cancel' : recording ? 'Listening' : 'Starting the mic';
  return (
    <VoicePanel label="Recording">
      <div className="flex flex-col gap-3">
        <div role="status" className="flex items-baseline justify-between gap-3">
          <span className="text-xl font-medium text-ink">{title}</span>
          <span className="text-sm tabular-nums text-ink-soft">{secs}s</span>
        </div>
        <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-[3px] bg-sunk">
          <div
            className="h-full origin-left bg-ink transition-transform duration-75"
            style={{ transform: `scaleX(${recording ? Math.max(0.02, level) : 0})` }}
          />
        </div>
        {latched ? (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={drop} className={`${PANEL_BUTTON} border-line-strong`}>
              Cancel
            </button>
            <button
              type="button"
              disabled={!recording}
              onClick={() => void done()}
              className={`${PANEL_BUTTON} border-ink font-medium`}
            >
              Done
            </button>
          </div>
        ) : (
          <p className="text-sm text-ink-soft">Release to send, slide up to cancel</p>
        )}
      </div>
    </VoicePanel>
  );
}
