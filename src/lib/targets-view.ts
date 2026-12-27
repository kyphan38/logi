// Pure parts of the Targets screen (modes, labels, short hour format).

import { reapplyDebt, type Weekly } from '@/lib/rollover';
import { CATEGORIES, PRESETS, type Category, type PresetId, type WeekTarget } from '@/types/logi';

export const PRESET_ORDER: PresetId[] = ['normal', 'crunch', 'deep_learn', 'recovery'];

/**
 * Custom is the FIFTH MODE, not a separate block underneath.
 *
 * Four presets used to sit in a dropdown while four sliders always showed
 * below under "CUSTOM". The screen said two opposite things at once:
 * "Mode: Recovery" above, "Custom 43.5h" below. Now there is ONE list of five
 * choices, and only the selected mode shows its controls.
 */
export type ModeId = PresetId | 'custom';
export const MODE_ORDER: ModeId[] = [...PRESET_ORDER, 'custom'];
export const SHORT: Record<Category, string> = {
  work: 'W',
  learn: 'L',
  fitness: 'F',
  leisure: 'Le',
};

export const h = (n: number) => `${Math.round(n * 10) / 10}h`;
export const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * With Sleep gone, NO category is fixed: all 4 can be dragged
 * (AMENDMENT-remove-sleep section 11). The name `ADJUSTABLE` stays to avoid
 * touching every caller, but it now equals `CATEGORIES`.
 */
export const ADJUSTABLE = CATEGORIES;

export function summary(weekly: Weekly): string {
  return ADJUSTABLE.map((c) => `${SHORT[c]}${Math.round(weekly[c])}`).join(' · ');
}

/**
 * Saved hours DIFFER from the preset in the doc: this week is really Custom.
 * Without this the screen keeps saying "Recovery" after 20h were moved away.
 */
export function isCustom(target: WeekTarget): boolean {
  const base = reapplyDebt(PRESETS[target.preset].weekly, target.debtApplied ?? {});
  return ADJUSTABLE.some((c) => Math.abs(target.weekly[c] - base[c]) > 0.05);
}

/** "Normal", "Crunch", "Custom". */
export function modeOf(target: WeekTarget): string {
  return isCustom(target) ? 'Custom' : PRESETS[target.preset].label;
}

/** The next whole hour up or down, inside the budget. The same value = cannot move. */
export function stepHours(value: number, dir: -1 | 1, bounds: { min: number; max: number }): number {
  const next = dir === 1 ? Math.floor(value + 0.001) + 1 : Math.ceil(value - 0.001) - 1;
  return Math.min(bounds.max, Math.max(bounds.min, next));
}
