'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import { useIndicator } from '@/hooks/useIndicator';
import type { useSpeak } from '@/hooks/useSpeak';
import { tabTransition } from '@/shared/motion/tabTransition';

/** `paths`: every page that lights up this tab. */
type Tab = { href: string; paths: string[]; label: string };

// Grouped by time: today, looking back, looking forward.
const TABS: Tab[] = [
  { href: '/now', paths: ['/now'], label: 'Today' },
  { href: '/history', paths: ['/history', '/analytics'], label: 'History' },
  { href: '/plan', paths: ['/plan', '/targets', '/day', '/routine', '/reminders'], label: 'Plan' },
];

/**
 * logi's own nav (DESIGN.md "Nav: one signature per app"): no icons, mono
 * uppercase words like a clock face, the open tab marked by a bar on the top
 * edge. fina's bar marks below; keep them apart. Speak is the fourth cell on
 * every page: an action, so it has an outline and no bar.
 */
export default function BottomNav({ speak = null }: { speak?: ReturnType<typeof useSpeak> | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const current = TABS.find((t) =>
    t.paths.some((p) => pathname === p || pathname.startsWith(`${p}/`)),
  );
  const { container, indicator } = useIndicator<HTMLElement, HTMLSpanElement>(current?.href ?? '');

  return (
    <nav
      ref={container}
      aria-label="Main"
      // Named so it stays still while a tab tap crossfades the page (globals.css).
      style={{ viewTransitionName: 'tab-bar' }}
      className={[
        // Mobile: the bar sits at the end of the column, NOT `fixed`. `fixed`
        // sticks to the layout viewport bottom - on iOS Safari that is under
        // the toolbar when the page scrolls. As a flex column child it stays put.
        // Opaque background, no blur: blur makes iOS scrolling stutter.
        // `relative`: the sliding bar below anchors to the nav.
        'relative z-40 grid shrink-0 auto-cols-fr grid-flow-col border-t border-line bg-surface-0 font-mono text-[11px] uppercase tracking-[0.1em]',
        // Room for the iPhone home indicator.
        'pb-[env(safe-area-inset-bottom)]',
        // Desktop: becomes a left list.
        'md:fixed md:inset-y-0 md:left-0 md:flex md:w-[180px] md:flex-col md:gap-1 md:border-r md:border-t-0 md:p-3 md:pt-6',
      ].join(' ')}
    >
      {/* One bar on the top edge of the open tab, over the hairline. Phone only. */}
      <span
        ref={indicator}
        aria-hidden="true"
        className="pointer-events-none absolute -top-px left-0 h-0.5 bg-ink md:hidden"
      />
      {TABS.map((tab) => {
        const active = tab === current;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            onClick={(e) => tabTransition(e, tab.href, router.push)}
            aria-current={active ? 'page' : undefined}
            data-active={active}
            className={[
              'flex min-h-[54px] items-center justify-center transition-colors',
              'md:min-h-10 md:justify-start md:px-3',
              active ? 'font-medium text-ink' : 'text-ink-soft hover:text-ink active:text-ink',
            ].join(' ')}
          >
            {tab.label}
          </Link>
        );
      })}
      {speak ? (
        <button
          type="button"
          aria-pressed={speak.open}
          aria-label="Speak: hold to talk, or tap to start"
          {...speak.handlers}
          style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}
          // The tap area is the whole cell; the outline inside is 34px high.
          className="group flex min-h-[54px] select-none items-start pr-3 pt-2.5 uppercase tracking-[0.1em] md:min-h-0 md:px-3 md:pt-3"
        >
          <span
            className={[
              'flex h-[34px] w-full items-center justify-center rounded-md border transition group-active:scale-[0.97]',
              speak.open ? 'border-ink bg-surface-1 text-ink' : 'border-line-strong text-ink',
            ].join(' ')}
          >
            Speak
          </span>
        </button>
      ) : null}
    </nav>
  );
}
