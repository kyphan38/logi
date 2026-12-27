'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useIndicator } from '@/hooks/useIndicator';

export type SubTab = { href: string; label: string };

/**
 * One switch for the views of a tab (History: Day, Week, Trend, Year).
 * Each view keeps its own URL, so old links and push notifications still work.
 */
export default function SubTabs({ tabs, label }: { tabs: readonly SubTab[]; label: string }) {
  const pathname = usePathname();
  const { container, indicator } = useIndicator<HTMLElement, HTMLSpanElement>(pathname);

  return (
    <nav ref={container} aria-label={label} className="relative flex shrink-0 rounded-md bg-sunk p-[3px]">
      {/* The open view's fill, sliding between them. */}
      <span
        ref={indicator}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-[3px] left-0 rounded-sm bg-surface-2"
      />
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            replace
            aria-current={active ? 'page' : undefined}
            data-active={active}
            className={[
              'relative flex h-11 min-w-0 flex-1 items-center justify-center rounded-sm text-[15px] transition-colors',
              active ? 'font-medium text-ink' : 'text-ink-soft hover:text-ink active:text-ink',
            ].join(' ')}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
