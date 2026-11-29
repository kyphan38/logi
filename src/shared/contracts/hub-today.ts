// Generated from _shared/modules/contracts/hub-today.ts. Edit there, then run: ws kit sync
/**
 * Cross-repo Firestore contract for hub `/api/today` (`hub/src/lib/today/sources.ts`).
 *
 * `hub` reads four apps' Firestore collections directly using a read-only service
 * account. Each source app checks its own model type against the matching interface
 * here so renaming a field fails `npm run typecheck` inside that app before deploy.
 */

/** users/{uid}/transactions/{txId} in fina */
export interface HubFinaTxDoc {
  occurredAt: number;
  source: string;
}

/** users/{uid}/entries/{YYYY-MM-DD} in hodi */
export interface HubHodiEntryDoc {
  date: string;
  words: number;
}

/** users/{uid}/quotes/{quoteId} in legi */
export interface HubLegiQuoteDoc {
  createdAt: number;
  deletedAt: number | null;
  kind: string;
}

/** users/{uid}/activities/{id} in logi */
export interface HubLogiActivityDoc {
  logicalDate: string;
  status: string;
  category: string;
}

export const HUB_FINA_LOGGED_SOURCES: readonly string[] = ['web', 'import'];
export const HUB_LEGI_LOGGED_KINDS: readonly string[] = ['quote', 'thought'];

export function isHubFinaLoggedTx(d: Partial<HubFinaTxDoc>): boolean {
  return typeof d.occurredAt === 'number' && HUB_FINA_LOGGED_SOURCES.includes(String(d.source));
}

export function isHubHodiLoggedEntry(d: Partial<HubHodiEntryDoc>): boolean {
  return Number(d.words) > 0 && typeof d.date === 'string' && d.date.length > 0;
}

export function isHubLegiLoggedQuote(d: Partial<HubLegiQuoteDoc>): boolean {
  return d.deletedAt == null && typeof d.createdAt === 'number' && HUB_LEGI_LOGGED_KINDS.includes(String(d.kind));
}

export function isHubLogiLoggedActivity(d: Partial<HubLogiActivityDoc>): boolean {
  return (
    typeof d.logicalDate === 'string' &&
    d.logicalDate.length > 0 &&
    d.status !== 'scheduled' &&
    d.category !== 'sleep'
  );
}
