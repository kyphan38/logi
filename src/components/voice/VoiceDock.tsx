'use client';

// Speak lives in the bottom bar, so logging by voice works from every page.
// The panel above the bar shows the recording, then what was understood.

import { useCallback, useEffect, useState } from 'react';

import BottomNav from '@/components/BottomNav';
import ClarifyCard from '@/components/ClarifyCard';
import ParseConfirmCard from '@/components/ParseConfirmCard';
import RecordSheet, { type SheetTarget } from '@/components/RecordSheet';
import VoiceBatchCard from '@/components/VoiceBatchCard';
import SpeakPanel, { VoicePanel } from '@/components/voice/SpeakPanel';
import { usePush } from '@/contexts/ToastContext';
import { useActiveActivities } from '@/hooks/useActivities';
import { useSpeak } from '@/hooks/useSpeak';
import { useTick } from '@/hooks/useTick';
import { useVoice } from '@/hooks/useVoice';
import { roundDown } from '@/lib/datetime';

export default function VoiceDock({ uid }: { uid: string }) {
  const { activities: active, answered } = useActiveActivities();
  const push = usePush();
  const now = useTick(60_000, true);
  const voice = useVoice(uid, active, push);
  const [sheet, setSheet] = useState<SheetTarget | null>(null);

  // When voice is stuck there must be a way out: the manual sheet, for the last hour.
  const openManual = useCallback(() => {
    const end = roundDown(Date.now(), 15);
    setSheet({ mode: 'create', startAt: end - 3_600_000, endAt: end });
  }, []);

  // A reload cut off a parse: send the same recording again once the running
  // activities are known (the plan depends on them).
  const { lost, resendLost, handleRecording } = voice;
  useEffect(() => {
    if (lost && answered) resendLost(openManual);
  }, [lost, answered, resendLost, openManual]);

  const cardOpen = voice.pending !== null || voice.clarify !== null || voice.batch !== null;
  const speak = useSpeak(
    useCallback((r) => void handleRecording(r, openManual), [handleRecording, openManual]),
    voice.saving || voice.thinking || cardOpen || !answered,
  );

  // A refused mic is told once, as a toast like every other failure.
  const { error } = speak;
  useEffect(() => {
    if (error) push(error);
  }, [error, push]);

  return (
    <>
      {/* Thinking or saving: the page fades slightly, still readable and clickable. */}
      {voice.thinking || voice.saving ? (
        <div
          aria-hidden="true"
          className="dim-in pointer-events-none fixed inset-0 z-30 bg-black/10 dark:bg-black/30"
        />
      ) : null}

      {speak.open ? (
        <SpeakPanel speak={speak} />
      ) : voice.clarify ? (
        <VoicePanel label="Clarify voice entry">
          <ClarifyCard
            question={voice.clarify.question}
            options={voice.clarify.options}
            transcript={voice.clarify.transcript}
            busy={voice.thinking || voice.saving}
            onPick={(o) => void voice.answerClarify(o, openManual)}
            onManual={() => {
              voice.cancelClarify();
              openManual();
            }}
            onCancel={voice.cancelClarify}
          />
        </VoicePanel>
      ) : voice.pending ? (
        <VoicePanel label="Confirm voice entry">
          <ParseConfirmCard
            key={voice.pending.requestId}
            cmd={voice.pending.cmd}
            active={active}
            busy={voice.saving}
            onConfirm={voice.confirmPending}
            onCancel={voice.cancelPending}
          />
        </VoicePanel>
      ) : voice.batch ? (
        <VoicePanel label="Confirm voice entries">
          <VoiceBatchCard
            key={voice.batch.requestId}
            items={voice.batch.items}
            now={now}
            busy={voice.saving}
            onSave={(idx) => void voice.saveBatch(idx)}
            onCancel={voice.cancelBatch}
          />
        </VoicePanel>
      ) : voice.thinking || speak.state === 'processing' ? (
        <VoicePanel label="Voice">
          <p role="status" className="breathe text-xl font-medium text-ink">
            Thinking
          </p>
        </VoicePanel>
      ) : null}

      <BottomNav speak={speak.supported ? speak : null} />

      {sheet ? (
        <RecordSheet
          target={sheet}
          uid={uid}
          now={now}
          onClose={() => setSheet(null)}
          onToast={(m) => push(m)}
          onDeleted={() => setSheet(null)}
        />
      ) : null}
    </>
  );
}
