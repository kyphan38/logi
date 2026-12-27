'use client';

import { useEffect, useMemo, useState } from 'react';

import BedtimeSheet from '@/components/BedtimeSheet';
import CategoryGrid from '@/components/CategoryGrid';
import StaleSessionModal from '@/components/StaleSessionModal';
import RecordSheet, { type SheetTarget } from '@/components/RecordSheet';
import ScheduledCard from '@/components/ScheduledCard';
import RoutineChecklist from '@/components/RoutineChecklist';
import RoutineDueSheet from '@/components/RoutineDueSheet';
import { useAuth } from '@/contexts/AuthContext';
import { usePush } from '@/contexts/ToastContext';
import {
  useActiveActivities,
  useDayActivities,
  useScheduledActivities,
  useWeekActivities,
} from '@/hooks/useActivities';
import { useTick } from '@/hooks/useTick';
import { useRecentBedtime } from '@/hooks/useBedtime';
import { useReminders } from '@/hooks/useReminders';
import { useFlip } from '@/hooks/useFlip';
import { useCurrentWeek, useRollover, useWeekTarget } from '@/hooks/useTargets';
import { useRoutineChecks, useRoutines } from '@/hooks/useRoutine';
import { useLeavingCards } from '@/hooks/useLeavingCards';
import { useNowActions } from '@/hooks/useNowActions';
import { useStartLink } from '@/hooks/useStartLink';
import { actualHours, findStale, logicalDate, logicalWeekday, overlapHours } from '@/lib/balance';
import { pickBalance } from '@/lib/banner';
import { nowTiles } from '@/lib/day-progress';
import { routineForDay } from '@/lib/routine';
import { CATEGORIES, CATEGORY_LABEL } from '@/types/logi';
import DayStrip from '@/components/now/DayStrip';
import DaySummarySheet from '@/components/now/DaySummarySheet';
import IdleHead from '@/components/now/IdleHead';
import Notices from '@/components/now/Notices';
import NowHeader from '@/components/now/NowHeader';
import RunningSessions from '@/components/now/RunningSessions';
import UndoLine from '@/components/now/UndoLine';
import ZeroStopSheet from '@/components/now/ZeroStopSheet';
import { useDayPlan } from '@/hooks/useDayPlan';
import { planDayOf } from '@/lib/day-plan';
import { nextBlock, plainClock } from '@/lib/day-strip';
import { showsTodayWord } from '@/lib/day-summary';
import { bedtimeHint } from '@/lib/bedtime-hint';
import { useSleepPlan } from '@/hooks/useSleepPlan';

export default function NowPage() {
  const { uid } = useAuth();

  // The logical day turns at 04:00, not midnight → a 60s tick is enough.
  const nowMinute = useTick(60_000, true);
  const today = logicalDate(nowMinute);

  const { activities: active, loading: activeLoading, answered, pendingIds } = useActiveActivities();
  const { activities: scheduled, pendingIds: scheduledPending } = useScheduledActivities();
  const { activities: todayActivities } = useDayActivities(today);
  const push = usePush();

  // Week rollover. There is no cron, so it hooks onto the app being opened.
  // Idempotent, so extra calls are harmless.
  useRollover();

  // Weekly balance. One line, or none.
  const week = useCurrentWeek();
  const { target: weekTarget } = useWeekTarget(week);
  const { activities: weekActivities } = useWeekActivities(week);
  const balanceLine = useMemo(
    () => pickBalance(weekActivities, weekTarget?.weekly ?? null, nowMinute),
    [weekActivities, weekTarget, nowMinute]
  );

  const { reminder, dismiss: dismissReminder } = useReminders(
    todayActivities,
    weekActivities,
    weekTarget?.weekly ?? null
  );
  const [sheet, setSheet] = useState<SheetTarget | null>(null);

  // Overlap shows in hours with one decimal - each step is 6 minutes. A
  // per-second tick here would re-render the WHOLE page 60 times a minute for
  // the same number. The seconds clock lives in each card (`useElapsed`).
  const overlap = useMemo(
    () => (active.length > 1 ? overlapHours(active, nowMinute) : 0),
    [active, nowMinute]
  );

  const running = useMemo(() => new Set(active.map((a) => a.category)), [active]);

  const motion = useLeavingCards(active, !answered);
  // Until we know whether a session runs, say neither "running" nor "nothing".
  const waiting = activeLoading && motion.cards.length === 0;
  // Everything below the cards slides to its new place instead of jumping.
  // Not on the first load: nothing the user did moved it.
  const flip = useFlip([
    ...motion.cards.map((a) => a.id),
    active.length > 1 ? 'parallel' : '',
    waiting ? 'waiting' : '',
  ]);

  // Today's hours per category against today's own target.
  const tiles = useMemo(
    () => nowTiles(todayActivities, weekTarget?.weekly ?? null, logicalWeekday(nowMinute), nowMinute),
    [todayActivities, weekTarget, nowMinute]
  );

  // "3h 20m tracked" in the header: real hours, parallel logs removed. No 24h
  // denominator anywhere - a day is not meant to be filled.
  const trackedMs = useMemo(() => {
    const actual = actualHours(todayActivities, nowMinute);
    const sum = CATEGORIES.reduce((t, c) => t + actual[c], 0);
    return Math.max(0, (sum - overlapHours(todayActivities, nowMinute)) * 3_600_000);
  }, [todayActivities, nowMinute]);

  // Today's routine (Stage 10): ticks only, not tied to hours. `today` turns at
  // 04:00 → the hook reads the new day's empty tick doc. That is the reset.
  const { groups: routineGroups } = useRoutines();
  const routine = useRoutineChecks(today);
  const routineToday = useMemo(
    () => routineForDay(routineGroups, logicalWeekday(nowMinute), routine.isChecked),
    [routineGroups, nowMinute, routine.isChecked]
  );
  const routineRunning = useMemo(
    () => new Set(active.flatMap((a) => (a.routineItemId ? [a.routineItemId] : []))),
    [active]
  );

  // A routine session past its planned length asks "Done?". The 60s tick
  // would ask up to a minute late, so one timer fires at the next due time.
  const nextDue = useMemo(() => {
    const due = active.flatMap((a) => (a.dueAt != null ? [a.dueAt] : []));
    return due.length > 0 ? Math.min(...due) : null;
  }, [active]);
  const [dueClock, setDueClock] = useState(0);
  useEffect(() => {
    if (nextDue === null) return;
    const t = setTimeout(() => setDueClock(Date.now()), Math.max(0, nextDue - Date.now()) + 50);
    return () => clearTimeout(t);
  }, [nextDue]);
  const clock = Math.max(nowMinute, dueClock);
  const dueSession = active.find((a) => a.dueAt != null && a.dueAt <= clock) ?? null;

  // Bedtime is a mark in dayLogs, not an activity. The small header button only
  // shows tonight; the sheet is where last night can be seen and edited.
  const { tonight: bedtimeLog, lastNight } = useRecentBedtime(today);
  const [bedtimeOpen, setBedtimeOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const sleepPlan = useSleepPlan();

  const dayPlan = useDayPlan();
  const blocks = dayPlan?.[planDayOf(logicalWeekday(nowMinute))] ?? [];
  const next = nextBlock(blocks, today, nowMinute);

  const {
    busy,
    zeroStop,
    stopped,
    undoStop,
    handleStart,
    handleStartRoutine,
    handleRoutineDone,
    handleRoutineMore,
    handleCancelScheduled,
    handleStop,
    commitStop,
    discardStop,
    handleBedtime,
    handleClearBedtime,
  } = useNowActions({
    uid,
    active,
    push,
    routine,
    today,
    bedtimeLog,
    lastNight,
    setBedtimeOpen,
    onTonightLogged: () => setSummaryOpen(true),
  });

  useStartLink(!!uid && answered, (category, label) =>
    void handleStart(category, { startAt: null, scheduled: false }, undefined, label),
  );

  // `active` sessions over 18h. `active` is a realtime stream, so this list
  // updates on mount, when the app returns to the foreground (useTick catches
  // 'focus'), and as soon as the user handles each one.
  const stale = useMemo(() => findStale(active, nowMinute), [active, nowMinute]);

  return (
    <div className="flex flex-1 flex-col gap-[26px]">
      <NowHeader
        today={today}
        trackedMs={trackedMs}
        bedtimeAt={bedtimeLog.bedtimeAt}
        busy={busy}
        showToday={showsTodayWord(nowMinute)}
        bedtimeHint={bedtimeHint(sleepPlan, today, nowMinute, bedtimeLog.bedtimeAt)}
        onBedtime={() => setBedtimeOpen(true)}
        onToday={() => setSummaryOpen(true)}
      />

      {waiting ? (
        <div className="breathe h-[84px] rounded-md bg-surface-1" aria-busy="true" aria-label="Loading sessions" />
      ) : motion.cards.length === 0 ? (
        <IdleHead
          next={next ? `Next: ${CATEGORY_LABEL[next.category]} at ${plainClock(next.start)}` : null}
        />
      ) : (
        <RunningSessions
          active={active}
          motion={motion}
          flip={flip}
          tiles={tiles}
          busy={busy}
          pendingIds={pendingIds}
          overlapH={overlap}
          onStop={(id) => void handleStop(id)}
          onEdit={(a) => setSheet({ mode: 'edit', activity: a })}
        />
      )}

      {/* One box, so everything under the clock slides together. */}
      <div ref={waiting ? undefined : flip('below')} className="flex flex-col gap-[26px]">
        {scheduled.length > 0 ? (
          <section className="flex flex-col gap-3" aria-label="Scheduled sessions">
            {scheduled.map((a) => (
              <ScheduledCard
                key={a.id}
                activity={a}
                busy={busy}
                pending={scheduledPending.has(a.id)}
                onCancel={() => handleCancelScheduled(a)}
              />
            ))}
          </section>
        ) : null}

        {stopped ? <UndoLine text={stopped.text} busy={busy} onUndo={() => void undoStop()} /> : null}

        <CategoryGrid tiles={tiles} running={running} busy={busy} now={nowMinute} onStart={handleStart} />

        <Notices
          reminder={reminder}
          balance={balanceLine}
          busy={busy}
          onStartLearn={() => void handleStart('learn', { startAt: null, scheduled: false })}
          onDismiss={dismissReminder}
        />

        <DayStrip blocks={blocks} activities={todayActivities} date={today} now={nowMinute} />

        <RoutineChecklist
          groups={routineToday}
          isChecked={routine.isChecked}
          onToggle={(id) =>
            void routine.toggle(id).catch((e) => push(`Could not save. ${(e as Error).message}`))
          }
          runningIds={routineRunning}
          busy={busy}
          onStart={handleStartRoutine}
        />
      </div>

      {zeroStop ? (
        <ZeroStopSheet
          busy={busy}
          onDiscard={() => void discardStop(zeroStop.id)}
          onSave={() => void commitStop(zeroStop.id, zeroStop.at)}
        />
      ) : null}

      {dueSession && !zeroStop && stale.length === 0 ? (
        <RoutineDueSheet
          key={`${dueSession.id}-${dueSession.dueAt}`}
          activity={dueSession}
          busy={busy}
          onDone={() => void handleRoutineDone(dueSession)}
          onMore={(m) => void handleRoutineMore(dueSession, m)}
        />
      ) : null}

      {stale.length > 0 ? (
        <StaleSessionModal
          key={stale[0].id}
          activity={stale[0]}
          now={nowMinute}
          remaining={stale.length - 1}
          onResolved={() => push('Session updated.')}
        />
      ) : null}

      {bedtimeOpen && uid ? (
        <BedtimeSheet
          tonight={bedtimeLog}
          lastNight={lastNight}
          now={nowMinute}
          busy={busy}
          onPick={(at) => void handleBedtime(at)}
          onClear={(date) => void handleClearBedtime(date)}
          onClose={() => setBedtimeOpen(false)}
        />
      ) : null}

      {summaryOpen ? (
        <DaySummarySheet
          today={today}
          tiles={tiles}
          routine={routineToday}
          onClose={() => setSummaryOpen(false)}
        />
      ) : null}

      {sheet && uid ? (
        <RecordSheet
          target={sheet}
          uid={uid}
          now={nowMinute}
          onClose={() => setSheet(null)}
          onToast={(m) => push(m)}
          onDeleted={() => setSheet(null)}
        />
      ) : null}
    </div>
  );
}
