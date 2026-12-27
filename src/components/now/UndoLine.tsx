/** Stays in the page, so there is no hurry like with a toast. */
export default function UndoLine({ text, busy, onUndo }: { text: string; busy: boolean; onUndo: () => void }) {
  return (
    <div role="status" className="rise flex items-center justify-between gap-3 rounded-md bg-surface-1 pl-3.5 pr-1.5">
      <span className="min-w-0 truncate text-[15px] tabular-nums">{text}</span>
      <button
        type="button"
        onClick={onUndo}
        disabled={busy}
        className="min-h-11 shrink-0 px-2 text-[15px] font-medium text-ink disabled:opacity-50"
      >
        Undo
      </button>
    </div>
  );
}
