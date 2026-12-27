import { h } from '@/lib/targets-view';
import { HEADING } from '@/lib/ui';
import { CATEGORIES, CATEGORY_LABEL, type Category } from '@/types/logi';

export default function DebtSection({
  debt,
  applied,
}: {
  debt: Partial<Record<Category, number>>;
  applied: Partial<Record<Category, number>>;
}) {
  const rows = CATEGORIES.filter((c) => (debt[c] ?? 0) > 0 || (applied[c] ?? 0) > 0);
  if (rows.length === 0) return null;

  return (
    <section>
      <h2 className={`${HEADING} pb-2`}>Debt</h2>
      {rows.map((c) => (
        <p key={c} className="flex min-h-12 items-center justify-between gap-3 border-t border-line">
          <span>{CATEGORY_LABEL[c]}</span>
          <span className="tabular-nums text-ink-soft">
            {(applied[c] ?? 0) > 0 ? `${h(applied[c]!)} paid this week · ` : ''}
            <span className="text-ink">{h(debt[c] ?? 0)}</span>
          </span>
        </p>
      ))}
    </section>
  );
}
