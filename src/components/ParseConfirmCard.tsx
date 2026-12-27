'use client';

// ============================================================
// Confirm card after speaking.
// Shown when the parser is not sure enough, or a required field is missing.
// Editable in place - never makes the user say it again.
// ============================================================

import { useState } from 'react';
import { fromLocalInput, toLocalInput } from '@/lib/datetime';
import type { ParsedCommand } from '@/lib/parse-sanitize';
import type { MissingField } from '@/lib/voice-command';
import { CATEGORIES, CATEGORY_LABEL, type Activity, type Category } from '@/types/logi';
import { PANEL_BUTTON } from '@/lib/ui';

const FIELD =
  'min-h-11 w-full rounded-md border border-line-strong bg-surface-0 px-3 text-base';
const MISSING = 'border-ink';

const INTENT_TITLE: Record<ParsedCommand['intent'], string> = {
  start: 'Start this?',
  stop: 'Stop this?',
  log_past: 'Log this?',
  schedule: 'Schedule this?',
  edit: 'Change this?',
  delete: 'Delete this?',
  bedtime: 'Log bedtime?',
  clarify: 'One question',
  unknown: 'Not sure',
};

/** The word on the right button says what will happen. */
const ACTION: Record<ParsedCommand['intent'], string> = {
  start: 'Start',
  stop: 'Stop',
  log_past: 'Add',
  schedule: 'Add',
  edit: 'Save',
  delete: 'Delete',
  bedtime: 'Add',
  clarify: 'Confirm',
  unknown: 'Confirm',
};

export default function ParseConfirmCard({
  cmd,
  active,
  busy,
  onConfirm,
  onCancel,
}: {
  cmd: ParsedCommand;
  /** Running sessions - to pick from when "I'm done" does not say which one stops. */
  active: Activity[];
  busy: boolean;
  /** Returns the edited command, not the original. */
  onConfirm: (edited: ParsedCommand) => void;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState<Category | ''>(cmd.category ?? '');
  const [label, setLabel] = useState(cmd.label ?? '');
  const [startStr, setStartStr] = useState(cmd.startAt ? toLocalInput(cmd.startAt) : '');
  const [endStr, setEndStr] = useState(cmd.endAt ? toLocalInput(cmd.endAt) : '');
  const [bedStr, setBedStr] = useState(cmd.bedtimeAt ? toLocalInput(cmd.bedtimeAt) : '');
  const [target, setTarget] = useState(cmd.targetActivityId ?? '');

  const isBedtime = cmd.intent === 'bedtime';
  const isDelete = cmd.intent === 'delete';
  const isEdit = cmd.intent === 'edit';
  const needsTime = cmd.intent !== 'stop' && !isBedtime && !isDelete;
  // 'start' = running. No end time, and never ask for one.
  const running = cmd.intent === 'start';
  const needsEnd = cmd.intent === 'log_past';
  // Edit shows End too, empty = leave as is ("the gym yesterday ended at 8").
  const showEnd = needsEnd || isEdit;
  const needsStart = cmd.intent === 'log_past' || cmd.intent === 'schedule';
  const needsCategory = cmd.intent !== 'stop' && !isDelete;
  const needsTarget = cmd.intent === 'stop' || isEdit || isDelete;
  // An older record is not in the running list: show it in words, no picker.
  const fixedTarget = cmd.targetActivityId !== null && !active.some((a) => a.id === cmd.targetActivityId);
  // "Change it to 9 AM" names no category - do not force a choice they do not want to change.
  const categoryRequired = needsCategory && cmd.intent !== 'edit';

  const startAt = fromLocalInput(startStr);
  const endAt = running ? null : fromLocalInput(endStr);
  const bedAt = fromLocalInput(bedStr);

  // Missing fields are computed HERE, from what the card shows right now.
  // The `missing` list from when the card opened goes stale once the user
  // picks something, so an error used to show with no field in red - and back.
  const gaps: { field: MissingField; name: string }[] = [];
  if (isBedtime && bedAt === null) gaps.push({ field: 'bedtimeAt', name: 'Bedtime' });
  if (needsTarget && target === '') gaps.push({ field: 'target', name: 'Session' });
  if (categoryRequired && category === '') gaps.push({ field: 'category', name: 'Category' });
  if (needsStart && startAt === null) gaps.push({ field: 'startAt', name: 'Start' });
  if (needsEnd && endAt === null) gaps.push({ field: 'endAt', name: 'End' });

  const backwards = startAt !== null && endAt !== null && endAt <= startAt;

  // Confirm only unlocks when all fields are filled. Saves catching errors after saving.
  const ready = gaps.length === 0 && !backwards;

  // Name the missing field - "the red field" is useless when two are red.
  const problem = gaps.length
    ? `${gaps.map((g) => g.name).join(' and ')} ${gaps.length > 1 ? 'are' : 'is'} missing.`
    : backwards
      ? 'End must be after Start.'
      : null;

  function confirm() {
    onConfirm({
      ...cmd,
      category: category === '' ? null : category,
      label: label.trim() || null,
      startAt,
      endAt,
      bedtimeAt: isBedtime ? bedAt : cmd.bedtimeAt,
      targetActivityId: target || null,
    });
  }

  const hi = (f: MissingField) => (gaps.some((g) => g.field === f) ? ` ${MISSING}` : '');

  return (
    <div className="flex flex-col gap-3" role="group" aria-label="Confirm voice entry">
      {cmd.transcript ? <p className="text-sm text-ink-soft">You said: &quot;{cmd.transcript}&quot;</p> : null}
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xl font-medium text-ink">{INTENT_TITLE[cmd.intent]}</h2>
        <span className="text-[13px] tabular-nums text-ink-soft">{Math.round(cmd.confidence * 100)}% sure</span>
      </div>

      <div className="flex flex-col gap-3">
        {isBedtime ? (
          <label className="flex flex-col gap-1">
            <span className="text-[13px] text-ink-soft">
              Bedtime <span className="text-ink-muted">(a marker, not a session)</span>
            </span>
            <input
              type="datetime-local"
              value={bedStr}
              disabled={busy}
              onChange={(e) => setBedStr(e.target.value)}
              className={FIELD + hi('bedtimeAt')}
            />
          </label>
        ) : null}

        {needsTarget && fixedTarget ? (
          <div className="flex flex-col gap-1">
            <span className="text-[13px] text-ink-soft">Session</span>
            <p className={`${FIELD} flex items-center`}>{cmd.targetText ?? 'The record you named'}</p>
          </div>
        ) : needsTarget ? (
          <label className="flex flex-col gap-1">
            <span className="text-[13px] text-ink-soft">Session</span>
            <select
              value={target}
              disabled={busy}
              onChange={(e) => setTarget(e.target.value)}
              className={FIELD + hi('target')}
            >
              <option value="">Which one?</option>
              {active.map((a) => (
                <option key={a.id} value={a.id}>
                  {CATEGORY_LABEL[a.category]}
                  {a.label ? ` - ${a.label}` : ''}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {needsCategory ? (
          <label className="flex flex-col gap-1">
            <span className="text-[13px] text-ink-soft">Category</span>
            <select
              value={category}
              disabled={busy}
              onChange={(e) => setCategory(e.target.value as Category | '')}
              className={FIELD + hi('category')}
            >
              <option value="">{categoryRequired ? 'Pick one…' : 'Leave as is'}</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {needsCategory ? (
          <label className="flex flex-col gap-1">
            <span className="text-[13px] text-ink-soft">
              Label <span className="text-ink-muted">(optional)</span>
            </span>
            <input
              type="text"
              value={label}
              disabled={busy}
              placeholder="devops"
              onChange={(e) => setLabel(e.target.value)}
              className={FIELD}
            />
          </label>
        ) : null}

        {needsTime ? (
          <div className="flex gap-2">
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-[13px] text-ink-soft">Start</span>
              <input
                type="datetime-local"
                value={startStr}
                disabled={busy}
                onChange={(e) => setStartStr(e.target.value)}
                className={FIELD + hi('startAt')}
              />
            </label>
            {showEnd ? (
              <label className="flex flex-1 flex-col gap-1">
                <span className="text-[13px] text-ink-soft">End</span>
                <input
                  type="datetime-local"
                  value={endStr}
                  disabled={busy}
                  onChange={(e) => setEndStr(e.target.value)}
                  className={FIELD + hi('endAt')}
                />
              </label>
            ) : running ? (
              // An empty field here makes people think they must fill it. Say plainly it is running.
              <div className="flex flex-1 flex-col gap-1">
                <span className="text-[13px] text-ink-soft">End</span>
                <p className={`${FIELD} flex items-center text-ink-muted`}>
                  running
                </p>
              </div>
            ) : null}
          </div>
        ) : null}

        {cmd.overlap ? <p className="text-[13px] text-ink-muted">Overlaps {cmd.overlap}.</p> : null}

        {problem ? (
          <p role="alert" className="text-[13px] font-medium text-ink">
            {problem}
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className={`${PANEL_BUTTON} border-line-strong`}>
          Cancel
        </button>
        <button
          type="button"
          onClick={confirm}
          disabled={busy || !ready}
          className={`${PANEL_BUTTON} border-ink font-medium`}
        >
          {busy ? 'Saving' : ACTION[cmd.intent]}
        </button>
      </div>
    </div>
  );
}
