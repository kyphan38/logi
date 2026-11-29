'use client';

// This app's setting for the shared recorder (src/shared/voice, from _shared).
import { useRecorder as useSharedRecorder } from '@/shared/voice/useRecorder';

export type { Recording, RecorderState } from '@/shared/voice/useRecorder';

/** Auto-stops after 30 seconds: about 400KB of mp4, plenty for one sentence. The take is kept for stop(). */
const MAX_MS = 30_000;

export function useRecorder() {
  return useSharedRecorder({ maxMs: MAX_MS });
}
