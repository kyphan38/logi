'use client';

// ============================================================
// logi - When unsure, ask back exactly ONE question (Task 5).
// Tap a choice → send back to the parser → show the confirm card.
// A second round makes people stop using voice, so there is none.
// ============================================================

import { PANEL_BUTTON } from '@/lib/ui';

export default function ClarifyCard({
  question,
  options,
  transcript,
  busy,
  onPick,
  onManual,
  onCancel,
}: {
  question: string;
  options: string[];
  transcript: string | null;
  busy: boolean;
  /** After a choice, ask the parser one last time; never ask the user again. */
  onPick: (option: string) => void;
  onManual: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-col gap-3" role="group" aria-label="Clarify voice entry">
      {transcript ? <p className="text-sm text-ink-soft">You said: &quot;{transcript}&quot;</p> : null}
      <h2 className="text-xl font-medium text-ink">{question}</h2>

      <div className="grid grid-cols-2 gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            disabled={busy}
            onClick={() => onPick(o)}
            className={`${PANEL_BUTTON} border-ink font-medium`}
          >
            {o}
          </button>
        ))}
        <button type="button" disabled={busy} onClick={onManual} className={`${PANEL_BUTTON} border-line-strong`}>
          Type it
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className={`${PANEL_BUTTON} border-line-strong`}>
          {busy ? 'Working' : 'Cancel'}
        </button>
      </div>
    </div>
  );
}
