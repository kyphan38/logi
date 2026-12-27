'use client';

// ============================================================
// logi - Confirm card for several activities said at once.
// Lists what was understood; complete entries start ticked. The others say why
// they cannot be saved from here (fill them in by hand afterwards).
// ============================================================

import { useState } from 'react';

import { PANEL_BUTTON } from '@/lib/ui';
import { describeEntry, type BatchItem } from '@/lib/voice-batch';

export default function VoiceBatchCard({
  items,
  now,
  busy,
  onSave,
  onCancel,
}: {
  items: BatchItem[];
  now: number;
  busy: boolean;
  onSave: (indexes: number[]) => void;
  onCancel: () => void;
}) {
  const [picked, setPicked] = useState<boolean[]>(() => items.map((i) => i.ready));
  const chosen = picked.flatMap((on, i) => (on && items[i].ready ? [i] : []));

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-xl font-medium text-ink">Log these?</h2>
      <ul className="flex flex-col gap-1.5">
        {items.map((item, i) => (
          <li key={i}>
            <label className={`flex items-center min-h-11 gap-3 text-[15px] ${item.ready ? '' : 'text-ink-muted'}`}>
              <input
                type="checkbox"
                checked={picked[i] && item.ready}
                disabled={!item.ready || busy}
                onChange={(e) => setPicked((p) => p.map((v, j) => (j === i ? e.target.checked : v)))}
                className="size-4 shrink-0"
              />
              <span className="min-w-0 flex-1">
                {describeEntry(item.cmd, now)}
                {item.note && <span className="block text-[13px]">{item.note}</span>}
                {item.ready && item.cmd.overlap && (
                  <span className="block text-[13px] text-ink-muted">Overlaps {item.cmd.overlap}.</span>
                )}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className={`${PANEL_BUTTON} border-line-strong`}>
          Cancel
        </button>
        <button
          type="button"
          disabled={busy || chosen.length === 0}
          onClick={() => onSave(chosen)}
          className={`${PANEL_BUTTON} border-ink font-medium`}
        >
          {busy ? 'Saving' : chosen.length === items.length ? 'Add all' : `Add ${chosen.length}`}
        </button>
      </div>
    </div>
  );
}
