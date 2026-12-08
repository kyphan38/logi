// Generated from _shared/modules/motion/tabTransition.ts. Edit there, then run: ws kit sync
// Crossfade on a tab tap (DESIGN.md "Motion"): the page changes inside a View
// Transition, the tab bar keeps its place. Only tab taps use it; links inside a
// page, browser back and the first paint swap at once (rule 8).
//
// Why not React's <ViewTransition>: in Next 16.4 it did not start on these
// navigations, so this drives the browser API directly, like mora.

type Doc = Document & {
  startViewTransition?: (update: () => Promise<void>) => { finished: Promise<unknown> };
};

/** '/talk/' and '/talk' are the same page. */
export function normalizePath(path: string): string {
  const bare = path.split(/[?#]/)[0].replace(/\/+$/, '');
  return bare === '' ? '/' : bare;
}

export function samePath(a: string, b: string): boolean {
  return normalizePath(a) === normalizePath(b);
}

/** A plain left click: modifier clicks keep their browser meaning (new tab...). */
export function isPlainClick(e: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

/** Longest wait for the new page before the fade runs anyway. */
const MAX_WAIT_MS = 600;

function pushAndWait(href: string, push: (href: string) => void): Promise<void> {
  push(href);
  const start = Date.now();
  // setTimeout, not requestAnimationFrame: rAF stops in a hidden page and the
  // transition would hang until the browser gives up.
  return new Promise((resolve) => {
    const tick = () => {
      if (samePath(location.pathname, href) || Date.now() - start > MAX_WAIT_MS) {
        // A short pause so the new page has painted before the snapshot.
        setTimeout(resolve, 32);
        return;
      }
      setTimeout(tick, 16);
    };
    tick();
  });
}

/**
 * onClick for a tab Link. Takes over the click and navigates inside a View
 * Transition; with no browser support, reduced motion or a modifier click it does
 * nothing and the Link navigates as usual. CSS: `:root[data-vt='tab']`.
 */
export function tabTransition(
  e: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented: boolean; preventDefault: () => void },
  href: string,
  push: (href: string) => void,
): void {
  const doc = document as Doc;
  if (!doc.startViewTransition || e.defaultPrevented || !isPlainClick(e)) return;
  if (document.visibilityState !== 'visible') return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (samePath(location.pathname, href)) return;
  e.preventDefault();
  const root = document.documentElement;
  root.dataset.vt = 'tab';
  const done = () => {
    delete root.dataset.vt;
  };
  doc.startViewTransition(() => pushAndWait(href, push)).finished.then(done, done);
}
