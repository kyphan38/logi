// Stand-ins for react, activities and voice-command in use-voice.test.ts.
import type { ParsedCommand } from '@/lib/parse-sanitize';

// Hooks keep their values by call order, like React does between renders.
const slots: unknown[] = [];
let cursor = 0;

export function rewind(): void {
  cursor = 0;
}

export function useState<T>(init: T): [T, (v: T) => void] {
  const k = cursor++;
  if (!(k in slots)) slots[k] = init;
  return [slots[k] as T, (v) => (slots[k] = v)];
}

export function useRef<T>(init: T): { current: T } {
  const k = cursor++;
  if (!(k in slots)) slots[k] = { current: init };
  return slots[k] as { current: T };
}

export const useCallback = <T>(fn: T): T => fn;

export class ActivityError extends Error {}

export const applied: ParsedCommand[] = [];

export async function applyVoice(_uid: string, cmd: ParsedCommand) {
  applied.push(cmd);
  return { message: 'ok', activityId: 'new', undo: async () => {} };
}

export { planVoice } from '@/lib/voice-plan';
export const useEffect = (): void => {};
