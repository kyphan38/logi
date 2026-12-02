// Generated from _shared/modules/errors/reportErrors.ts. Edit there, then run: ws kit sync
'use client';

// Sends browser errors to the hub (/api/errors) so they show on kyphan38.com/health.
// Fire and forget with navigator.sendBeacon: text/plain needs no CORS preflight.
// Only the path is sent, never the query (it may hold ids), and at most a few per page.

import { useEffect } from 'react';

import { isNetworkError } from './networkError';

const ENDPOINT = 'https://kyphan38.com/api/errors';
const MAX_PER_PAGE = 5;

let sent = 0;
const seen = new Set<string>();

/** Reports one error. Silent on localhost, for dropped connections, after a few reports, and for repeats. */
export function reportError(app: string, error: unknown): void {
  if (typeof window === 'undefined' || !navigator.sendBeacon) return;
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') return;
  // A phone leaving the app mid-request is not a bug; it would fill /health with "Load failed".
  if (isNetworkError(error)) return;
  const e = error instanceof Error ? error : new Error(String(error));
  const message = e.message || String(error);
  if (!message || seen.has(message) || sent >= MAX_PER_PAGE) return;
  seen.add(message);
  sent++;
  const body = JSON.stringify({ app, message: message.slice(0, 500), stack: (e.stack ?? '').slice(0, 2000), path: location.pathname });
  navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain' }));
}

/** Mount once in the root layout: reports uncaught errors and unhandled promise rejections. */
export function useErrorReporting(app: string): void {
  useEffect(() => {
    const onError = (e: ErrorEvent) => reportError(app, e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => reportError(app, e.reason);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, [app]);
}

/** A component form of useErrorReporting, for server layouts: <ErrorReporter app="fina" />. */
export function ErrorReporter({ app }: { app: string }): null {
  useErrorReporting(app);
  return null;
}
