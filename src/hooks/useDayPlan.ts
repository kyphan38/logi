'use client';

import { useEffect } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { EMPTY_PLAN, type DayPlan } from '@/lib/day-plan';
import { subscribeDayPlan } from '@/lib/day-plan-store';
import { useKept } from '@/shared/data/useKept';

/** The day plan (G1), live. Null until the first read. */
export function useDayPlan(): DayPlan | null {
  const { uid } = useAuth();
  const [plan, setPlan] = useKept<DayPlan | null>(uid ? `${uid}|dayPlan` : null, null);
  useEffect(() => (uid ? subscribeDayPlan(uid, setPlan) : undefined), [uid, setPlan]);
  return uid ? plan : EMPTY_PLAN;
}
