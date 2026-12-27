import Link from 'next/link';
import type { ReactNode } from 'react';

import TopBar from '@/components/TopBar';

/** A page opened from Plan: the way back on the title row, then its own title. */
export default function SubPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <TopBar>
        <Link
          href="/plan"
          className="inline-flex min-h-11 items-center text-[15px] text-ink-soft hover:text-ink active:text-ink"
        >
          Back to Plan
        </Link>
      </TopBar>
      <div className="flex flex-col gap-[18px]">
        <h1 className="text-2xl font-semibold tracking-[-0.01em]">{title}</h1>
        {children}
      </div>
    </>
  );
}
