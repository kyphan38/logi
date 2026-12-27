'use client';

import { useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { useTick } from '@/hooks/useTick';
import { subscribeEvents } from '@/lib/event-store';
import { splitEvents } from '@/lib/events';
import { useKept } from '@/shared/data/useKept';
import type { EventItem } from '@/types/logi';

const EMPTY: EventItem[] = [];

/**
 * Upcoming events, split into two blocks and sorted.
 *
 * The clock ticks every 60 SECONDS, not because every minute matters: "In 3
 * days" only changes at 04:00. But leaving the app open overnight is common,
 * and a list saying "Tomorrow" when that day has already come is a visible error.
 */
export function useEvents() {
  const { uid } = useAuth();
  const now = useTick(60_000, true);

  const [kept, setEvents] = useKept<EventItem[] | null>(uid ? `${uid}|events` : null, null);
  const events = kept ?? EMPTY;
  const [error, setError] = useState<string | null>(null);

  // User changed → clear during render. The list itself is keyed by the uid.
  const [prevUid, setPrevUid] = useState(uid);
  if (prevUid !== uid) {
    setPrevUid(uid);
    setError(null);
  }

  useEffect(() => {
    if (!uid) return;
    const unsub = subscribeEvents(
      uid,
      (list) => {
        setEvents(list);
        setError(null);
      },
      (e) => {
        setError(e instanceof Error ? e.message : String(e));
      }
    );
    return unsub;
  }, [uid, setEvents]);

  const { upcoming, past } = useMemo(() => splitEvents(events, now), [events, now]);

  return { events, upcoming, past, now, loading: kept === null && error === null, error };
}
