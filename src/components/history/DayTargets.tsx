import HoursRow from '@/components/history/HoursRow';
import { gaugeNote, type DayLine } from '@/lib/day-target';
import { HEADING } from '@/lib/ui';
import { CATEGORY_ORDER } from '@/lib/week-view';

/** The day against what the week still needs. Nothing to show without a target. */
export default function DayTargets({ lines }: { lines: DayLine[] }) {
  if (lines.length === 0) return null;
  return (
    <section aria-label="Targets" className="flex flex-col gap-4">
      <h2 className={HEADING}>Against targets</h2>
      {CATEGORY_ORDER.map((c) => {
        const l = lines.find((x) => x.category === c);
        return l ? <HoursRow key={c} category={c} did={l.actual} goal={l.target} note={gaugeNote(l)} /> : null;
      })}
    </section>
  );
}
