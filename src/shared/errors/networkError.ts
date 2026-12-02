// Generated from _shared/modules/errors/networkError.ts. Edit there, then run: ws kit sync
// Tells a dropped connection apart from a real error, so the screen can say what to do.
// Pure: no React, no Firebase import.
//
// iOS Safari cuts a request when the app goes to the background; fetch() then throws
// TypeError("Load failed"). Firebase callables report the same case as
// "functions/internal" with the bare message "internal", or as unavailable / timeout.

export const NETWORK_MESSAGE = 'Connection lost before the reply came. Stay on this page and try again.';

// Lower-case starts of the TypeError messages fetch() throws when the network drops.
const FETCH_NETWORK_MESSAGES = [
  'load failed', // Safari, iOS
  'failed to fetch', // Chrome, Edge
  'networkerror when attempting to fetch resource', // Firefox
  'the network connection was lost', // older Safari
  'the internet connection appears to be offline', // older Safari
  'network request failed', // React Native style polyfills
];

type ErrorLike = { name?: unknown; code?: unknown; message?: unknown };

function parts(e: unknown): { name: string; code: string; message: string } {
  const { name, code, message } = (e ?? {}) as ErrorLike;
  return {
    name: typeof name === 'string' ? name : '',
    code: typeof code === 'string' ? code : '',
    message: typeof message === 'string' ? message.trim().toLowerCase() : '',
  };
}

/** True when the request never got an answer. A user abort (AbortError) is not one. */
export function isNetworkError(e: unknown): boolean {
  if (e == null || typeof e !== 'object') return false;
  const { name, code, message } = parts(e);
  if (name === 'AbortError') return false;
  if (code === 'functions/unavailable' || code === 'functions/deadline-exceeded') return true;
  if (code === 'functions/internal') return message === '' || message.startsWith('internal');
  if (name === 'TypeError') return FETCH_NETWORK_MESSAGES.some((m) => message.startsWith(m));
  return false;
}

/** The text to show: a clear line for a dropped connection, else the error's own message or the fallback. */
export function userMessage(e: unknown, fallback: string): string {
  if (isNetworkError(e)) return NETWORK_MESSAGE;
  const msg = (e as ErrorLike | null)?.message;
  return typeof msg === 'string' && msg.trim() ? msg : fallback;
}
