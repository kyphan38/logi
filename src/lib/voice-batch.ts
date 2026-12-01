// ============================================================
// logi - Several activities from one utterance (voice batch). Pure file.
// One line per entry for the confirm card, and which entries can be saved as
// they are (the rest are left out, each with a reason).
// ============================================================

import type { ParsedCommand } from '@/lib/parse-sanitize';
import { dayNote, hm } from '@/lib/voice-context';
import { planVoice, type PlanContext, type VoicePlan } from '@/lib/voice-plan';

const CATEGORY: Record<string, string> = { learn: 'Learn', work: 'Work', fitness: 'Fitness', leisure: 'Leisure' };

/** "Work · devops · 08:00-12:00", "Learn · from 19:00", "Bedtime 23:30, yesterday". */
export function describeEntry(cmd: ParsedCommand, now: number): string {
  if (cmd.intent === 'bedtime') {
    return cmd.bedtimeAt === null ? 'Bedtime' : `Bedtime ${hm(cmd.bedtimeAt)}${dayNote(cmd.bedtimeAt, now)}`;
  }
  if (cmd.intent === 'stop') return cmd.targetText ? `Stop ${cmd.targetText}` : 'Stop the running activity';
  if (cmd.intent === 'edit') return cmd.targetText ? `Change ${cmd.targetText}` : 'Change the last entry';
  if (cmd.intent === 'delete') return cmd.targetText ? `Delete ${cmd.targetText}` : 'Delete the last entry';
  const parts = [cmd.category ? CATEGORY[cmd.category] : 'Activity'];
  if (cmd.label) parts.push(cmd.label);
  if (cmd.startAt !== null && cmd.endAt !== null) {
    parts.push(`${hm(cmd.startAt)}-${hm(cmd.endAt)}${dayNote(cmd.startAt, now)}`);
  } else if (cmd.startAt !== null) {
    parts.push(`${cmd.intent === 'schedule' ? 'at' : 'from'} ${hm(cmd.startAt)}${dayNote(cmd.startAt, now)}`);
  }
  return parts.join(' · ');
}

export interface BatchItem {
  cmd: ParsedCommand;
  /** Has every field it needs; the others are shown but left out. */
  ready: boolean;
  /** Why it is left out, shown under the entry. Null when ready. */
  note: string | null;
}

/**
 * "The last entry" is resolved to a record saved before this sentence, not to
 * an earlier entry of the batch, and the card does not show an edit's new
 * values. So edit and delete are said alone, and stop may only end a running
 * activity ("stop work, start the gym").
 */
function noteFor(plan: VoicePlan, ctx: PlanContext): string | null {
  const { intent, targetActivityId } = plan.cmd;
  if (intent === 'edit' || intent === 'delete') return 'Say it on its own.';
  if (intent === 'stop' && !ctx.active.some((a) => a.id === targetActivityId)) {
    return 'Which one? Say it on its own.';
  }
  if (plan.kind === 'commit' || (plan.kind === 'confirm' && plan.missing.length === 0)) return null;
  if (plan.kind === 'retired') return plan.message;
  // The card cannot take an answer, but the question tells what to fill in.
  if (plan.cmd.intent === 'clarify') return `${plan.cmd.clarifyQuestion ?? 'Not clear.'} Add it by hand.`;
  if (plan.kind !== 'confirm') return 'Not understood. Add it by hand.';
  if (plan.missing.includes('category')) return 'Needs a category. Add it by hand.';
  return 'Needs a time. Add it by hand.';
}

/** Plans each entry like a single sentence; only complete ones are saved from the batch. */
export function planBatch(entries: ParsedCommand[], ctx: PlanContext): BatchItem[] {
  return entries.map((cmd) => {
    const plan = planVoice(cmd, ctx);
    const note = noteFor(plan, ctx);
    return { cmd: plan.cmd, ready: note === null, note };
  });
}
