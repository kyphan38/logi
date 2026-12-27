'use client';

// ---------------------------------------------------------------------------
// logi - Plan > Targets
//
// Zero-sum budget: a week has exactly 89h. Hours cannot be added, only moved.
// ---------------------------------------------------------------------------
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { LoadRows } from '@/components/LoadState';
import SubPage from '@/components/SubPage';
import WeeklyReview from '@/components/WeeklyReview';
import ConfirmSheet from '@/components/targets/ConfirmSheet';
import DebtSection from '@/components/targets/DebtSection';
import HourRow from '@/components/targets/HourRow';
import ModeCard from '@/components/targets/ModeCard';
import StreakPrompt from '@/components/targets/StreakPrompt';
import { useAuth } from '@/contexts/AuthContext';
import { usePush } from '@/contexts/ToastContext';
import { useCrunchStreak, useCurrentWeek, useDebt, useRollover, useWeekTarget } from '@/hooks/useTargets';
import { useTargetsDraft } from '@/hooks/useTargetsDraft';
import { dragBounds, MAX_PINNED } from '@/lib/balance';
import { budgetMessages, PRESET_HINT } from '@/lib/copy';
import { h, MODE_ORDER, PRESET_ORDER, summary } from '@/lib/targets-view';
import { btn, FIGURE, ROW_BUTTON } from '@/lib/ui';
import { weekLabel } from '@/lib/week';
import { CATEGORY_ORDER } from '@/lib/week-view';
import { CATEGORIES, PRESETS, type PresetId } from '@/types/logi';

/**
 * `useSearchParams` renders on the client, so Next requires a Suspense around
 * it for a static build.
 */
export default function TargetsPage() {
  return (
    <SubPage title="Targets">
      <Suspense fallback={<LoadRows />}>
        <TargetsView />
      </Suspense>
    </SubPage>
  );
}

function TargetsView() {
  const { uid } = useAuth();
  const push = usePush();
  const week = useCurrentWeek();
  // Opening this page first on Monday morning must still roll the week over.
  useRollover();

  const { target, loading } = useWeekTarget(week);
  const { balance: debt, total: debtTotal, crunchLocked } = useDebt();
  const { streak } = useCrunchStreak(target?.preset ?? null);

  // `/targets?suggest=crunch` only marks the preset. The user still taps and
  // confirms, like any other preset change.
  const raw = useSearchParams().get('suggest');
  const suggested: PresetId | null =
    raw !== null && (PRESET_ORDER as readonly string[]).includes(raw) ? (raw as PresetId) : null;

  const d = useTargetsDraft({ uid, week, target, suggested, push });
  const { weekly, mode, pinned, locked, busy } = d;

  if (!uid) return null;
  if (!weekly) return loading ? <LoadRows /> : null;

  const errors = budgetMessages(weekly);
  const total = CATEGORIES.reduce((t, c) => t + weekly[c], 0);

  return (
    <div className="flex flex-col gap-6 pb-4">
      <div className="flex items-center justify-between gap-3">
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className={FIGURE}>{h(total)}</span>
          <span className="text-[15px] text-ink-soft">
            a week · {mode === 'custom' ? 'Custom' : PRESETS[mode].label} week
          </span>
        </p>
        <button
          type="button"
          onClick={() => d.setModeOpen((v) => !v)}
          aria-expanded={d.modeOpen}
          aria-label={d.modeOpen ? 'Close the week types' : 'Change the week type'}
          className={ROW_BUTTON}
        >
          {d.modeOpen ? 'Close' : 'Change'}
        </button>
      </div>

      {locked ? <p className="text-[15px] text-ink-soft">This week is closed.</p> : null}
      {suggested !== null && suggested !== target?.preset ? (
        <p className="text-[15px] text-ink-soft">Suggested: {PRESETS[suggested].label}</p>
      ) : null}

      {streak.shouldPrompt && !d.keepStreak && !locked ? (
        <StreakPrompt
          count={streak.count}
          of={streak.of}
          busy={busy}
          onReset={d.doResetBaseline}
          onKeep={() => d.setKeepStreak(true)}
        />
      ) : null}

      {d.modeOpen ? (
        <div role="group" aria-label="Week type" className="flex flex-col gap-2">
          {MODE_ORDER.map((id) =>
            id === 'custom' ? (
              <ModeCard
                key={id}
                label="Custom"
                hint="Your own hours"
                summary={summary(weekly)}
                selected={mode === 'custom'}
                disabled={locked || busy}
                onSelect={d.pickCustom}
              />
            ) : (
              <ModeCard
                key={id}
                label={PRESETS[id].label}
                hint={PRESET_HINT[id]}
                summary={summary(PRESETS[id].weekly)}
                selected={mode === id}
                suggested={suggested === id && mode !== id}
                // Over 20h of debt, no more borrowing.
                lockedReason={id === 'crunch' && crunchLocked ? `Locked: ${h(debtTotal)} of debt` : null}
                disabled={locked || busy}
                onSelect={() => d.setConfirm(id)}
              />
            ),
          )}
        </div>
      ) : null}

      <section aria-label="Hours a week">
        {CATEGORY_ORDER.map((c) => {
          const isPinned = pinned.has(c);
          return (
            <HourRow
              key={c}
              category={c}
              value={weekly[c]}
              bounds={dragBounds(weekly, c, pinned)}
              pinned={isPinned}
              // The other three are pinned: moving this one could not be balanced.
              derived={!isPinned && pinned.size >= MAX_PINNED}
              canPin={isPinned || pinned.size < MAX_PINNED}
              disabled={locked || busy}
              onChange={(v) => d.drag(c, v)}
              onTogglePin={() => d.togglePin(c)}
            />
          );
        })}
        {errors.map((e) => (
          <p key={e} className="pt-2 text-sm font-medium">
            {e}
          </p>
        ))}
        {d.dirty && !locked ? (
          <div className="flex gap-2 pt-3">
            <button type="button" onClick={d.cancelCustom} className={`${btn('secondary')} flex-1`}>
              Cancel
            </button>
            <button
              type="button"
              onClick={d.saveCustom}
              disabled={busy || !d.check?.ok}
              className={`${btn('primary')} flex-1`}
            >
              Save
            </button>
          </div>
        ) : null}
      </section>

      <DebtSection debt={debt} applied={target?.debtApplied ?? {}} />

      <div className="flex min-h-14 items-center justify-between gap-3 border-y border-line">
        <span className="min-w-0">
          Weekly review
          <span className="block text-sm text-ink-soft">{weekLabel(week)}</span>
        </span>
        <button type="button" onClick={() => d.setReviewOpen(week)} aria-label="Open the weekly review" className="min-h-11 text-ink-soft hover:text-ink active:text-ink">
          Open
        </button>
      </div>
      {d.reviewOpen ? <WeeklyReview week={d.reviewOpen} onClose={() => d.setReviewOpen(null)} /> : null}

      {d.confirm ? (
        <ConfirmSheet
          to={d.confirm}
          from={weekly}
          target={target}
          busy={busy}
          onCancel={() => d.setConfirm(null)}
          onConfirm={() => d.applyPreset(d.confirm!)}
        />
      ) : null}
    </div>
  );
}
