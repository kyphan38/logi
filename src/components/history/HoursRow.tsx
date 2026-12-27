import { CATEGORY_COLOR, CATEGORY_LABEL, type Category } from '@/types/logi';

const h1 = (n: number) => Math.round(n * 10) / 10;

/** One category against its goal: name, "17.8h of 31h", bar. Over is said in words. */
export default function HoursRow({
  category,
  did,
  goal,
  note = '',
}: {
  category: Category;
  did: number;
  goal: number;
  /** A quiet word after the numbers: "behind", "week done". */
  note?: string;
}) {
  const over = goal > 0 && h1(did) > h1(goal);
  const fill = goal > 0 ? Math.min(1, did / goal) : did > 0 ? 1 : 0;
  return (
    <div className="flex flex-col gap-[7px]">
      <div className="flex items-baseline justify-between gap-3 text-[15px]">
        <span className="min-w-0 truncate">{CATEGORY_LABEL[category]}</span>
        <span className="shrink-0 tabular-nums text-ink-soft">
          <span className="text-ink">{h1(did)}h</span>
          {goal > 0 ? ` of ${h1(goal)}h` : ''}
          {over ? <span className="font-medium text-ink"> over</span> : null}
          {note ? ` · ${note}` : ''}
        </span>
      </div>
      <div aria-hidden="true" className="h-2 overflow-hidden rounded bg-sunk">
        <div
          className="h-full rounded-r-[2px]"
          style={{ width: `${fill * 100}%`, backgroundColor: CATEGORY_COLOR[category] }}
        />
      </div>
    </div>
  );
}
