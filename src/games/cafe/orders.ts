// Pure café logic: making a day's orders, checking a tray against an order,
// Hebrew quantity phrases, gentle feedback, and counting the day's stars.
// No DOM here, so it is unit-tested directly.

import { ANIMALS, type Animal } from './animals';
import { MENU, itemById, type MenuItemId } from './menu';
import { dayConfig } from './journey';

/** One line of an order: an item and how many of it (stage 4 quantities). */
export interface OrderLine {
  id: MenuItemId;
  count: number;
}

export interface Customer {
  animal: Animal;
  /** What she ordered, flattened to item ids (duplicates = quantities). */
  order: MenuItemId[];
  /** The same order grouped into lines, for display and speech. */
  lines: OrderLine[];
}

/** How many customers come in one day (stage 2, week 2 of the spec). */
export const CUSTOMERS_PER_DAY = 4;
/** Items per order (stage 2: two different items). */
export const ITEMS_PER_ORDER = 2;
/** The tray holds at most this many items. */
export const TRAY_MAX = 4;
/** Week 3: the order bubble hides after this long (memory, SPEC §3.1). */
export const BUBBLE_HIDE_MS = 5000;
/** After this long without an action, the next right item glows (SPEC §3.5). */
export const HELP_AFTER_MS = 20000;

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
  return animals.map((animal) => {
    const picked = shuffled(menu, rng).slice(0, cfg.itemsPerOrder);
    const lines: OrderLine[] = picked.map((item, i) => ({
      id: item.id,
      // Week 3 quantities: one line asks for two, the other for one, so every
      // order practices counting without ever overflowing the tray.
      count: cfg.quantities && i === 0 ? 2 : 1,
    }));
    return { animal, lines, order: lines.flatMap((l) => Array<MenuItemId>(l.count).fill(l.id)) };
  });
}

function shuffled<T>(list: readonly T[], rng: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ---------- Hebrew quantities ---------- */

const NUMBER_WORDS: Record<number, { m: string; f: string; mPointed: string; fPointed: string }> = {
  1: { m: 'אחד', f: 'אחת', mPointed: 'אֶחָד', fPointed: 'אַחַת' },
  2: { m: 'שני', f: 'שתי', mPointed: 'שְׁנֵי', fPointed: 'שְׁתֵּי' },
  3: { m: 'שלושה', f: 'שלוש', mPointed: 'שְׁלוֹשָׁה', fPointed: 'שָׁלוֹשׁ' },
  4: { m: 'ארבעה', f: 'ארבע', mPointed: 'אַרְבָּעָה', fPointed: 'אַרְבַּע' },
};

/** "שני" / "שתי" / "אחת" — the number word agreeing with the item's gender. */
export function numberWord(count: number, gender: 'm' | 'f', pointed = false): string {
  const words = NUMBER_WORDS[Math.min(Math.max(1, count), 4)];
  if (pointed) return gender === 'm' ? words.mPointed : words.fPointed;
  return gender === 'm' ? words.m : words.f;
}

/** A number standing alone: "יש כאן אחד / שתיים / שלושה". */
export function standaloneWord(count: number, gender: 'm' | 'f'): string {
  if (count === 2) return gender === 'm' ? 'שניים' : 'שתיים';
  return numberWord(count, gender);
}

/**
 * One order line as a Hebrew phrase: "מיץ תפוזים אחד", "שני מיצי תפוזים",
 * "עוגייה אחת", "שתי עוגיות", "כוס חלב אחת", "שתי כוסות חלב".
 */
export function quantityPhrase(line: OrderLine, pointed = false): string {
  const item = itemById(line.id);
  if (line.count <= 1) {
    const name = pointed ? (item.onePointed ?? item.pointed) : (item.one ?? item.name);
    return `${name} ${numberWord(1, item.gender, pointed)}`;
  }
  const plural = pointed ? item.pluralPointed : item.plural;
  return `${numberWord(line.count, item.gender, pointed)} ${plural}`;
}

/** A whole order as speech: "שני מיצי תפוזים ועוגייה אחת". */
export function orderPhrase(lines: readonly OrderLine[], pointed = false): string {
  return lines.map((l) => quantityPhrase(l, pointed)).join(' ו');
}

/** Group a flat item list into counted lines, keeping first-seen order. */
export function groupLines(ids: readonly MenuItemId[]): OrderLine[] {
  const lines: OrderLine[] = [];
  for (const id of ids) {
    const line = lines.find((l) => l.id === id);
    if (line) line.count++;
    else lines.push({ id, count: 1 });
  }
  return lines;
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

/** The next item the tray still needs, for the stuck-help glow (SPEC §3.5). */
export function nextNeededItem(
  order: readonly MenuItemId[],
  tray: readonly MenuItemId[],
): MenuItemId | null {
  return difference(order, tray)[0] ?? null;
}

/**
 * The gentle sentence the animal says when the tray is not right yet.
 * Always a request, never a scolding (SPEC-cafe §3.2). When the order and
 * tray are given, quantity mistakes are named exactly:
 * "ביקשתי שני מיצי תפוזים, יש כאן אחד".
 */
export function feedbackLine(
  check: Exclude<TrayCheck, { ok: true }>,
  order?: readonly MenuItemId[],
  tray?: readonly MenuItemId[],
): string {
  if (order && tray) {
    const wanted = groupLines(order);
    const have = groupLines(tray);
    const haveCount = (id: MenuItemId): number => have.find((l) => l.id === id)?.count ?? 0;
    // A quantity that is partly there: name both numbers.
    for (const line of wanted) {
      const got = haveCount(line.id);
      if (line.count > 1 && got > 0 && got < line.count) {
        const item = itemById(line.id);
        return `ביקשתי ${quantityPhrase(line)}, יש כאן ${standaloneWord(got, item.gender)}`;
      }
      if (got > line.count) {
        return `ביקשתי ${quantityPhrase(line)}, יש כאן ${standaloneWord(got, itemById(line.id).gender)}`;
      }
    }
    if (check.kind === 'missing') {
      const missingLines = wanted.filter((l) => haveCount(l.id) < l.count);
      return `חסר לי ${orderPhrase(missingLines)}`;
    }
    if (check.kind === 'extra') {
      return `את ${orderPhrase(groupLines(check.extra))} לא ביקשתי`;
    }
    const missingLines = wanted.filter((l) => haveCount(l.id) < l.count);
    return `ביקשתי ${orderPhrase(missingLines)}`;
  }
  const names = (ids: MenuItemId[]): string => ids.map((id) => itemById(id).name).join(' ו');
  if (check.kind === 'missing') return `חסר לי ${names(check.missing)}`;
  if (check.kind === 'extra') return `את ${names(check.extra)} לא ביקשתי`;
  return `ביקשתי ${names(check.missing)}`;
}

/**
 * Stars for a finished day (SPEC-cafe §3.4): 3 when every order was right
 * first try (week 3: and no bubble was re-shown), 2 with up to two gentle
 * corrections / re-shows in total, otherwise 1 for finishing.
 * There is no way to earn 0 — the day always ends well.
 */
export function starsForDay(corrections: number, reshows = 0): 1 | 2 | 3 {
  const total = corrections + reshows;
  if (total <= 0) return 3;
  if (total <= 2) return 2;
  return 1;
}
