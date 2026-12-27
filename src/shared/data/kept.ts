// Generated from _shared/modules/data/kept.ts. Edit there, then run: ws kit sync
// The last content of each screen, in memory for this page load only. Empty on the
// first load, so hydration matches the static HTML. Clear it on sign-out.
const kept = new Map<string, unknown>();

export const keptValue = <T>(key: string | null, first: T): T =>
  key !== null && kept.has(key) ? (kept.get(key) as T) : first;

export function keepValue(key: string, value: unknown): void {
  kept.set(key, value);
}

/** Forget every key that starts with `prefix`, after a write makes that content old. */
export function dropKept(prefix: string): void {
  for (const key of kept.keys()) if (key.startsWith(prefix)) kept.delete(key);
}

export function clearKept(): void {
  kept.clear();
}
