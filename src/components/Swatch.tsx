import { CATEGORY_COLOR, type Category } from '@/types/logi';

/** The small color square in front of a category name. */
export default function Swatch({ category, live = false }: { category: Category; live?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`h-2.5 w-2.5 shrink-0 rounded-[3px] ${live ? 'breathe' : ''}`}
      style={{ backgroundColor: CATEGORY_COLOR[category] }}
    />
  );
}
