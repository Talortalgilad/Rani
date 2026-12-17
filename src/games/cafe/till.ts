// Pure till logic (SPEC-cafe §3.3, build stage 5): the bill, how the animal
// pays in 1- and 5-coins, and the change Rani gives back. No DOM here, so it
// is unit-tested directly. Amounts stay gentle and are capped by the app's
// maths level when the host exposes it.

import { itemById, type MenuItemId } from './menu';
import type { OrderLine } from './orders';

export type Coin = 1 | 5;

export interface Bill {
  /** Total to pay, in coins. */
  total: number;
  /** Coins the animal puts on the table. */
  paid: Coin[];
  paidTotal: number;
  /** Change owed back to her (0 = exact payment). */
  change: number;
}

/** Total price of an order, counting quantities. */
export function billTotal(lines: readonly OrderLine[]): number {
  return lines.reduce((sum, l) => sum + itemById(l.id).price * l.count, 0);
}

export function billTotalForIds(ids: readonly MenuItemId[]): number {
  return ids.reduce((sum, id) => sum + itemById(id).price, 0);
}

/** Break an amount into 5- and 1-coins, biggest first. */
export function coinsFor(amount: number): Coin[] {
  const coins: Coin[] = [];
  let left = Math.max(0, Math.floor(amount));
  while (left >= 5) { coins.push(5); left -= 5; }
  while (left >= 1) { coins.push(1); left -= 1; }
  return coins;
}

export const sumCoins = (coins: readonly number[]): number =>
  coins.reduce((a, b) => a + b, 0);

/**
 * The biggest bill a maths level should meet. Level 1 keeps totals within
 * 10; higher levels may reach 15 (SPEC §3.3: matched to her maths level,
 * never harder than the gate). `auto`/unknown is treated as level 2.
 */
export function maxBillForLevel(level: number | 'auto' | undefined): number {
  const n = typeof level === 'number' ? Math.min(Math.max(1, level), 5) : 2;
  return n <= 1 ? 10 : 15;
}

/**
 * How the animal pays a bill: sometimes exact, usually rounded up to the
 * next five, occasionally five more so the change itself needs a 5-coin.
 * Change is always makeable from 1- and 5-coins and never negative.
 * `rng` is injectable for tests.
 */
export function makePayment(total: number, rng: () => number = Math.random): Bill {
  const roll = rng();
  let paidTotal: number;
  if (roll < 0.3 || total % 5 === 0) {
    paidTotal = total; // exact — no change needed
  } else if (roll < 0.85) {
    paidTotal = Math.ceil(total / 5) * 5;
  } else {
    paidTotal = Math.ceil(total / 5) * 5 + 5;
  }
  return { total, paid: coinsFor(paidTotal), paidTotal, change: paidTotal - total };
}

/** Is the change in the bowl exactly right? */
export function changeIsRight(bill: Bill, given: readonly number[]): boolean {
  return sumCoins(given) === bill.change;
}

/**
 * The counting-together sequence for a wrong bowl: cumulative totals as the
 * animal counts coin by coin with Rani (teaching, not a test — §3.3).
 */
export function countingSteps(given: readonly number[]): number[] {
  const steps: number[] = [];
  let sum = 0;
  for (const coin of given) { sum += coin; steps.push(sum); }
  return steps;
}

/** Hebrew coin phrase: "מטבע אחד", "חמישה מטבעות", "עשרה מטבעות". */
export function coinsPhrase(amount: number): string {
  if (amount === 1) return 'מטבע אחד';
  if (amount === 2) return 'שני מטבעות';
  const words: Record<number, string> = {
    3: 'שלושה', 4: 'ארבעה', 5: 'חמישה', 6: 'שישה', 7: 'שבעה',
    8: 'שמונה', 9: 'תשעה', 10: 'עשרה', 11: 'אחד עשר', 12: 'שנים עשר',
    13: 'שלושה עשר', 14: 'ארבעה עשר', 15: 'חמישה עשר',
  };
  return `${words[amount] ?? amount} מטבעות`;
}
