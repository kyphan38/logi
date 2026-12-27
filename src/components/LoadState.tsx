import { ROW_BUTTON } from '@/lib/ui';

/** Gray bars while a chart loads. */
export function LoadRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex breathe flex-col gap-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex flex-col gap-[7px]">
          <div className="h-4 w-24 rounded-sm bg-surface-1" />
          <div className="h-2 w-full rounded bg-surface-1" />
        </div>
      ))}
    </div>
  );
}

/** One line of text with a button: a failed load, a reminder. */
export function NoteRow({ text, action, onAction }: { text: string; action: string; onAction: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="min-w-0 text-[15px] text-ink-soft">{text}</p>
      <button type="button" onClick={onAction} className={ROW_BUTTON}>
        {action}
      </button>
    </div>
  );
}
