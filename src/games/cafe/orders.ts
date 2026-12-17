// Pure café logic: making a day's orders, checking a tray against an order,
// and counting the day's stars. No DOM here, so it is unit-tested directly.

import { ANIMALS, type Animal } from './animals';
import { MENU, itemById, type MenuItemId } from './menu';
import { dayConfig } from './journey';

export interface Customer {
  animal: Animal;
  /** What she ordered, as menu item ids. Stage 2: two different items. */
  order: MenuItemId[];
}

/** How many customers come in one day (stage 2, week 2 of the spec). */
export const CUSTOMERS_PER_DAY = 4;
/** Items per order (stage 2: two different items; quantities come later). */
export const ITEMS_PER_ORDER = 2;
/** The tray holds at most this many items. */
export const TRAY_MAX = 4;

/**
 * A day's customers: every animal once, in a shuffled order, each ordering
 * two different items from the menu. `rng` is injectable for tests.
 */
export function makeDay(rng: () => number = Math.random): Customer[] {
  return makeDayFor(5, rng); // a week-2 day, as in stage 2
}

/** A journey day's customers, sized by that day's week (see journey.ts). */
export function makeDayFor(day: number, rng: () => number = Math.random): Customer[] {
  const cfg = dayConfig(day);
  const menu = MENU.slice(0, cfg.menuSize);
  const animals = shuffled(ANIMALS, rng).slice(0, cfg.customers);
  return animals.map((animal) => ({
    animal,
    order: shuffled(menu, rng).slice(0, cfg.itemsPerOrder).map((item) => item.id),
  }));
}

function shuffled<T>(list: readonly T[], rng: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export type TrayCheck =
  | { ok: true }
  /** Something from the order is not on the tray yet. */
  | { ok: false; kind: 'missing'; missing: MenuItemId[] }
  /** The tray holds everything ordered, plus something extra. */
  | { ok: false; kind: 'extra'; extra: MenuItemId[] }
  /** The tray holds something else entirely (missing and extra at once). */
  | { ok: false; kind: 'wrong'; missing: MenuItemId[]; extra: MenuItemId[] };

/** Compare a tray with an order, counting duplicates (two juices ≠ one). */
export function checkTray(order: readonly MenuItemId[], tray: readonly MenuItemId[]): TrayCheck {
  const missing = difference(order, tray);
  const extra = difference(tray, order);
  if (missing.length === 0 && extra.length === 0) return { ok: true };
  if (extra.length === 0) return { ok: false, kind: 'missing', missing };
  if (missing.length === 0) return { ok: false, kind: 'extra', extra };
  return { ok: false, kind: 'wrong', missing, extra };
}

/** Items in `a` beyond what `b` covers, one entry per uncovered copy. */
function difference(a: readonly MenuItemId[], b: readonly MenuItemId[]): MenuItemId[] {
  const covered = new Map<MenuItemId, number>();
  for (const id of b) covered.set(id, (covered.get(id) ?? 0) + 1);
  const out: MenuItemId[] = [];
  for (const id of a) {
    const left = covered.get(id) ?? 0;
    if (left > 0) covered.set(id, left - 1);
    else out.push(id);
  }
  return out;
}

/**
 * The gentle sentence the animal says when the tray is not right yet.
 * Always a request, never a scolding (SPEC-cafe §3.2).
 */
export function feedbackLine(check: Exclude<TrayCheck, { ok: true }>): string {
  const names = (ids: MenuItemId[]): string => ids.map((id) => itemById(id).name).join(' ו');
  if (check.kind === 'missing') return `חסר לי ${names(check.missing)}`;
  if (check.kind === 'extra') return `את ${names(check.extra)} לא ביקשתי`;
  return `ביקשתי ${names(check.missing)}`;
}

/**
 * Stars for a finished day (SPEC-cafe §3.4): 3 when every order was right
 * first try, 2 with up to two gentle corrections, otherwise 1 for finishing.
 * There is no way to earn 0 — the day always ends well.
 */
export function starsForDay(corrections: number): 1 | 2 | 3 {
  if (corrections <= 0) return 3;
  if (corrections <= 2) return 2;
  return 1;
}
