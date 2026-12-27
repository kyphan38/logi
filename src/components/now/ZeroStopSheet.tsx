import SheetShell from '@/components/SheetShell';
import { btn } from '@/lib/ui';

/** Start then stop within a minute is almost always a mistake, so ask. */
export default function ZeroStopSheet({
  busy,
  onDiscard,
  onSave,
}: {
  busy: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) {
  return (
    // No onClose: the record must be saved or discarded.
    <SheetShell
      label="Less than a minute. Save anyway?"
      center
      className="w-full max-w-lg rounded-t-lg bg-surface-2 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:rounded-lg md:pb-5"
    >
      <h3 className="mb-4 text-base font-semibold text-ink">Less than a minute. Save anyway?</h3>
      <div className="flex gap-2">
        <button type="button" onClick={onDiscard} disabled={busy} className={`${btn('secondary')} flex-1`}>
          Discard
        </button>
        <button type="button" onClick={onSave} disabled={busy} className={`${btn('primary')} flex-1`}>
          Save
        </button>
      </div>
    </SheetShell>
  );
}
