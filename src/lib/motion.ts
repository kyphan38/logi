// Motion helpers with no React, so `node --test` can cover them.

export { reducedMotion, leavingItems, sheetShouldClose, dragOffset } from '@/shared/motion/motion';

/** Indexes of characters that differ, for two strings of the same shape. */
export function changedDigits(prev: string, next: string): number[] {
  if (prev.length !== next.length) return [...next].map((_, i) => i);
  const out: number[] = [];
  for (let i = 0; i < next.length; i++) if (prev[i] !== next[i]) out.push(i);
  return out;
}
