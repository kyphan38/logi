'use client';

import { useState } from 'react';

import BalanceBanner from '@/components/BalanceBanner';
import NextEventBanner from '@/components/NextEventBanner';
import ReminderBanner from '@/components/ReminderBanner';
import WeeklyReview from '@/components/WeeklyReview';
import { useReviewDue } from '@/hooks/useReview';
import type { BannerLine } from '@/lib/banner';
import type { Reminder } from '@/lib/reminders';
import { ROW_BUTTON } from '@/lib/ui';

/** Quiet lines under the Start buttons: they inform, they do not lead. */
export default function Notices({
  reminder,
  balance,
  busy,
  onStartLearn,
  onDismiss,
}: {
  reminder: Reminder | null;
  balance: BannerLine | null;
  busy: boolean;
  onStartLearn: () => void;
  onDismiss: () => void;
}) {
  // Weekly Review: from 19:00 Sunday, valid until the end of Tuesday.
  const reviewWeek = useReviewDue();
  const [reviewOpen, setReviewOpen] = useState<string | null>(null);

  return (
    // `empty:hidden`: no lines, no extra gap on the page.
    <div className="flex flex-col gap-3 empty:hidden">
      {reviewWeek ? (
        <div className="flex items-center justify-between gap-3 border-l-2 border-line-strong pl-3">
          <p className="text-[15px] text-ink">Review your week</p>
          <button type="button" onClick={() => setReviewOpen(reviewWeek)} className={ROW_BUTTON}>
            Open
          </button>
        </div>
      ) : null}
      {/* Reminders beat the balance line: they have a more concrete action. */}
      {reminder ? (
        <ReminderBanner reminder={reminder} busy={busy} onStartLearn={onStartLearn} onDismiss={onDismiss} />
      ) : (
        <BalanceBanner line={balance} />
      )}
      <NextEventBanner />
      {reviewOpen ? <WeeklyReview week={reviewOpen} onClose={() => setReviewOpen(null)} /> : null}
    </div>
  );
}
