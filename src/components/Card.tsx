import type { ReactNode } from 'react';

import { HEADING } from '@/lib/ui';

/**
 * One chart or one table: title and its control on top, a short reading hint at
 * the end. No frame: white space and the heading keep the sections apart.
 */
export default function Card({
  title,
  action,
  footnote,
  children,
  label,
}: {
  title?: string;
  /** This chart's own control. Always on the title row. */
  action?: ReactNode;
  footnote?: ReactNode;
  children: ReactNode;
  /** Screen reader label when there is no visible `title`. */
  label?: string;
}) {
  return (
    <section aria-label={label ?? title} className="flex flex-col gap-3">
      {title || action ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          {title ? <h2 className={HEADING}>{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
      {footnote ? <p className="text-[13px] leading-snug text-ink-soft">{footnote}</p> : null}
    </section>
  );
}
