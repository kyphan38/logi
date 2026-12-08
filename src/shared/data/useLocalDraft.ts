// Generated from _shared/modules/data/useLocalDraft.ts. Edit there, then run: ws kit sync
'use client';

import { useCallback, useState } from 'react';

function read<T>(key: string, empty: T): T {
  try {
    if (typeof window === 'undefined') return empty;
    const raw = localStorage.getItem(key);
    return raw === null ? empty : (JSON.parse(raw) as T);
  } catch {
    return empty;
  }
}

function write<T>(key: string, value: T, empty: T): void {
  try {
    if (JSON.stringify(value) === JSON.stringify(empty)) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode: memory only.
  }
}

/**
 * State that survives a reload on this device. Writing `empty` removes the
 * stored copy, so a saved or cancelled draft leaves nothing behind.
 */
export function useLocalDraft<T>(key: string, empty: T) {
  const [state, setState] = useState(() => ({ key, value: read(key, empty) }));
  // Key changed (another uid): load that key's copy during render.
  let current = state;
  if (state.key !== key) {
    current = { key, value: read(key, empty) };
    setState(current);
  }

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setState((prev) => {
        const value = typeof next === 'function' ? (next as (p: T) => T)(prev.value) : next;
        write(prev.key, value, empty);
        return { key: prev.key, value };
      });
    },
    // `empty` is a literal at each call site; its identity does not matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return [current.value, set] as const;
}
