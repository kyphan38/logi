'use client';

// ============================================================
// logi - One weekly balance line, on the Now screen.
//
// Gray only (DESIGN.md): the words already say over or short.
// Over / conflict is a bit bolder. This app does not judge.
// ============================================================

import Link from 'next/link';

import type { BannerLine } from '@/lib/banner';

const TONE: Record<BannerLine['kind'], string> = {
  conflict: 'border-ink font-medium text-ink',
  over: 'border-ink font-medium text-ink',
  under: 'border-line-strong text-ink',
  // Not enough data: a faint line, no colored frame - it is a note, not a warning.
  sparse: 'border-line text-ink-muted',
};

export default function BalanceBanner({ line }: { line: BannerLine | null }) {
  if (!line) return null; // Nothing to say, say nothing.

  return (
    <Link
      href="/targets"
      className={[
        // A left rule, not a box: ink when it is a warning (over, conflict).
        'flex items-center justify-between gap-3 border-l-2 min-h-11 pl-3 text-[15px] transition active:scale-[0.99]',
        TONE[line.kind],
      ].join(' ')}
    >
      <span className="tabular-nums">{line.text}</span>
      <span aria-hidden="true" className="shrink-0 opacity-60">
        ›
      </span>
    </Link>
  );
}
