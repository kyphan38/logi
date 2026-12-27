// Generated from _shared/modules/data/useKept.ts. Edit there, then run: ws kit sync
'use client';

import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';

import { keepValue, keptValue } from './kept';

/**
 * State that outlives its screen: coming back to a tab shows the last content at
 * once, while the screen loads fresh data behind it. For showing only: a write must
 * wait for the fresh data. On a failed load set nothing, or the stand-in is kept too.
 *
 * A new `key` (another day, another user) swaps the value during render, so content
 * of the old key never shows under the new one. Null key: nothing is kept.
 */
export function useKept<T>(key: string | null, first: T): [T, Dispatch<SetStateAction<T>>] {
  const [state, setState] = useState(() => ({ key, value: keptValue(key, first), isSet: false }));
  let current = state;
  if (state.key !== key) {
    current = { key, value: keptValue(key, first), isSet: false };
    setState(current);
  }
  const { isSet } = current;
  const value = key === null ? first : current.value;

  // Only what was set: `first` is a stand-in, not data.
  useEffect(() => {
    if (key !== null && isSet) keepValue(key, value);
  }, [key, isSet, value]);

  // A late answer for an old key is dropped.
  const setValue = useCallback<Dispatch<SetStateAction<T>>>(
    (next) =>
      setState((s) => {
        if (s.key !== key) return s;
        const to = typeof next === 'function' ? (next as (prev: T) => T)(s.value) : next;
        return s.isSet && Object.is(to, s.value) ? s : { key, value: to, isSet: true };
      }),
    [key],
  );

  return [value, setValue];
}
