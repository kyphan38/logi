'use client';

import { useState } from 'react';

import { GroupSheet, ItemSheet, type ItemDraft } from '@/components/RoutineSheet';
import { LoadRows } from '@/components/LoadState';
import { useAuth } from '@/contexts/AuthContext';
import { usePush } from '@/contexts/ToastContext';
import { useRoutines } from '@/hooks/useRoutine';
import { logicalWeekday } from '@/lib/balance';
import {
  DOW_SHORT,
  GRID_DOWS,
  daysLabel,
  itemsForDay,
  minutesLabel,
  moveItem,
  removeItem,
  upsertItem,
} from '@/lib/routine';
import {
  archiveGroup,
  createGroup,
  renameGroup,
  restoreGroup,
  saveItems,
  swapGroups,
} from '@/lib/routine-store';
import { CATEGORY_LABEL, type RoutineGroup, type RoutineItem } from '@/types/logi';
import { HEADING, PANEL_BUTTON } from '@/lib/ui';

// ---------------------------------------------------------------------------
// logi - Editing the Routine (Plan > Routine)
//
// A template repeating every week, no week navigation: edits here apply from
// now on. Pick a weekday in the chip row to see and add that day's items;
// "All" shows every item with its weekdays.
// ---------------------------------------------------------------------------

type ItemTarget = { group: RoutineGroup; item: RoutineItem | null };

function newId(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
}

function Chevron({ up }: { up: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true">
      <path
        d={up ? 'M4 10l4-4 4 4' : 'M4 6l4 4 4-4'}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const ICON_BTN =
  'flex h-11 w-10 shrink-0 items-center justify-center text-ink-soft transition active:scale-95 disabled:opacity-30';

function Arrows({
  name,
  first,
  last,
  busy,
  onMove,
}: {
  name: string;
  first: boolean;
  last: boolean;
  busy: boolean;
  onMove: (dir: -1 | 1) => void;
}) {
  return (
    <>
      <button type="button" className={ICON_BTN} disabled={busy || first} onClick={() => onMove(-1)} aria-label={`Move ${name} up`}>
        <Chevron up />
      </button>
      <button type="button" className={ICON_BTN} disabled={busy || last} onClick={() => onMove(1)} aria-label={`Move ${name} down`}>
        <Chevron up={false} />
      </button>
    </>
  );
}

export default function RoutineSection() {
  const { uid } = useAuth();
  const { groups, loading } = useRoutines();
  const push = usePush();

  /** `null` = show all. Default is today's weekday (logical day, 04:00 cut). */
  const [todayDow] = useState(() => logicalWeekday(Date.now()));
  const [dow, setDow] = useState<number | null>(todayDow);
  /** Shows the up and down arrows. */
  const [moving, setMoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [groupSheet, setGroupSheet] = useState<{ group: RoutineGroup | null } | null>(null);
  const [itemSheet, setItemSheet] = useState<ItemTarget | null>(null);

  async function run(fn: () => Promise<void>, fail: string): Promise<boolean> {
    if (!uid) return false;
    setBusy(true);
    try {
      await fn();
      return true;
    } catch (e) {
      push(`${fail} ${(e as Error).message}`);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function onSaveGroup(title: string) {
    if (!uid) return;
    const g = groupSheet?.group ?? null;
    const ok = await run(
      () => (g ? renameGroup(uid, g.id, title) : createGroup(uid, title, groups).then(() => {})),
      'Could not save group.'
    );
    if (ok) setGroupSheet(null);
  }

  async function onArchiveGroup() {
    const g = groupSheet?.group;
    if (!uid || !g) return;
    const ok = await run(() => archiveGroup(uid, g.id), 'Could not remove group.');
    if (!ok) return;
    setGroupSheet(null);
    push(`Removed "${g.title}".`, {
      label: 'Undo',
      run: () => {
        void restoreGroup(uid, g.id).catch((e) => push(`Could not undo. ${(e as Error).message}`));
      },
    });
  }

  async function onSaveItem(draft: ItemDraft) {
    if (!uid || !itemSheet) return;
    const { group, item } = itemSheet;
    const next = upsertItem(group.items, { id: item?.id ?? newId(), ...draft });
    const ok = await run(() => saveItems(uid, group.id, next), 'Could not save item.');
    if (ok) setItemSheet(null);
  }

  async function onRemoveItem() {
    if (!uid || !itemSheet?.item) return;
    const { group, item } = itemSheet;
    const before = group.items;
    const ok = await run(
      () => saveItems(uid, group.id, removeItem(before, item.id)),
      'Could not remove item.'
    );
    if (!ok) return;
    setItemSheet(null);
    push(`Removed "${item.text}".`, {
      label: 'Undo',
      run: () => {
        void saveItems(uid, group.id, before).catch((e) =>
          push(`Could not undo. ${(e as Error).message}`)
        );
      },
    });
  }

  function onMoveItem(group: RoutineGroup, id: string, dir: -1 | 1) {
    if (!uid) return;
    const next = moveItem(group.items, id, dir, dow);
    if (next === group.items) return;
    void run(() => saveItems(uid, group.id, next), 'Could not move item.');
  }

  function onMoveGroup(i: number, dir: -1 | 1) {
    const a = groups[i];
    const b = groups[i + dir];
    if (!uid || !a || !b) return;
    void run(() => swapGroups(uid, a, b), 'Could not move group.');
  }

  const hasItems = groups.some((g) => g.items.length > 0) || groups.length > 1;

  return (
    <section aria-label="Routine" className="flex flex-col gap-6">
      {/* One day, or "All" with the weekdays of each item. */}
      <div className="grid grid-cols-8 gap-1" role="group" aria-label="Day">
        {[null, ...GRID_DOWS].map((d) => {
          const on = d === dow;
          return (
            <button
              key={d ?? 'all'}
              type="button"
              aria-pressed={on}
              aria-label={d === null ? 'All days' : DOW_SHORT[d]}
              onClick={() => setDow(d)}
              className={`min-h-11 rounded-md text-xs transition active:scale-[0.97] ${
                on ? 'bg-ink font-medium text-surface-0' : 'text-ink'
              }`}
            >
              {d === null ? 'All' : DOW_SHORT[d]}
            </button>
          );
        })}
      </div>

      {loading ? (
        <LoadRows />
      ) : (
        <>
          {groups.length === 0 ? (
            <p className="text-[15px] text-ink-soft">No groups yet. Try &quot;Morning&quot; or &quot;Evening&quot;.</p>
          ) : null}

          {groups.map((group, gi) => {
            const items = dow === null ? group.items : itemsForDay(group, dow);
            return (
              <div key={group.id}>
                <div className="flex items-center">
                  <h2 className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setGroupSheet({ group })}
                      disabled={busy}
                      aria-label={`Edit group ${group.title}`}
                      className={`${HEADING} flex min-h-11 w-full items-center text-left`}
                    >
                      <span className="truncate">{group.title}</span>
                    </button>
                  </h2>
                  {moving ? (
                    <Arrows
                      name={group.title}
                      first={gi === 0}
                      last={gi === groups.length - 1}
                      busy={busy}
                      onMove={(dir) => onMoveGroup(gi, dir)}
                    />
                  ) : null}
                </div>

                <ul>
                  {items.length === 0 ? (
                    <li className="flex min-h-12 items-center border-t border-line text-ink-soft">
                      {dow === null ? 'No items yet.' : `Nothing on ${DOW_SHORT[dow]}.`}
                    </li>
                  ) : null}
                  {items.map((item, ii) => (
                    <li key={item.id} className="flex items-center border-t border-line">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setItemSheet({ group, item })}
                        className="flex min-h-12 min-w-0 flex-1 items-center justify-between gap-3 py-1 text-left"
                      >
                        <span className="min-w-0 [overflow-wrap:anywhere]">{item.text}</span>
                        <span className="shrink-0 text-right text-sm tabular-nums text-ink-soft">
                          {[
                            dow === null ? daysLabel(item.days) : null,
                            item.category ? CATEGORY_LABEL[item.category] : null,
                            item.minutes ? minutesLabel(item.minutes) : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </button>
                      {moving ? (
                        <Arrows
                          name={item.text}
                          first={ii === 0}
                          last={ii === items.length - 1}
                          busy={busy}
                          onMove={(dir) => onMoveItem(group, item.id, dir)}
                        />
                      ) : null}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setItemSheet({ group, item: null })}
                  aria-label={`Add item to ${group.title}`}
                  className={`${PANEL_BUTTON} mt-2 w-full border-line-strong`}
                >
                  Add item
                </button>
              </div>
            );
          })}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => setGroupSheet({ group: null })}
              className="min-h-11 text-ink-soft hover:text-ink active:text-ink disabled:opacity-40"
            >
              Add group
            </button>
            {hasItems ? (
              <button
                type="button"
                aria-pressed={moving}
                onClick={() => setMoving((v) => !v)}
                className="min-h-11 text-ink-soft hover:text-ink active:text-ink"
              >
                {moving ? 'Done' : 'Change order'}
              </button>
            ) : null}
          </div>
        </>
      )}

      {groupSheet ? (
        <GroupSheet
          group={groupSheet.group}
          busy={busy}
          onCancel={() => setGroupSheet(null)}
          onSave={(t) => void onSaveGroup(t)}
          onArchive={() => void onArchiveGroup()}
        />
      ) : null}

      {itemSheet ? (
        <ItemSheet
          item={itemSheet.item}
          groupTitle={itemSheet.group.title}
          defaultDays={[dow ?? todayDow]}
          busy={busy}
          onCancel={() => setItemSheet(null)}
          onSave={(d) => void onSaveItem(d)}
          onRemove={() => void onRemoveItem()}
        />
      ) : null}
    </section>
  );
}
