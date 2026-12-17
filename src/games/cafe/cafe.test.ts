import { describe, expect, it } from 'vitest';
import { ANIMALS } from './animals';
import { MENU } from './menu';
import {
  CUSTOMERS_PER_DAY,
  ITEMS_PER_ORDER,
  checkTray,
  feedbackLine,
  makeDay,
  makeDayFor,
  nextNeededItem,
  numberWord,
  orderPhrase,
  quantityPhrase,
  standaloneWord,
  starsForDay,
} from './orders';
import { PLAYABLE_DAYS, TOTAL_DAYS, dayConfig, isUnlocked, nextDay, recordDay } from './journey';
import {
  billTotal,
  changeIsRight,
  coinsFor,
  coinsPhrase,
  countingSteps,
  makePayment,
  maxBillForLevel,
  sumCoins,
} from './till';

describe('makeDay', () => {
  it('brings four different animals, each ordering two different menu items', () => {
    const day = makeDay(() => 0.42);
    expect(day).toHaveLength(CUSTOMERS_PER_DAY);
    expect(CUSTOMERS_PER_DAY).toBe(4);
    expect(new Set(day.map((c) => c.animal.id)).size).toBe(CUSTOMERS_PER_DAY);
    for (const customer of day) {
      expect(customer.order).toHaveLength(ITEMS_PER_ORDER);
      expect(new Set(customer.order).size).toBe(ITEMS_PER_ORDER);
      for (const id of customer.order) expect(MENU.some((item) => item.id === id)).toBe(true);
    }
  });

  it('the stage-5 menu has ten items, each with pointed words, a gender and a price', () => {
    expect(MENU).toHaveLength(10);
    for (const item of MENU) {
      expect(item.pointed.length).toBeGreaterThan(0);
      expect(item.plural.length).toBeGreaterThan(0);
      expect(item.pluralPointed.length).toBeGreaterThan(0);
      expect(['m', 'f']).toContain(item.gender);
    }
    expect(MENU.map((i) => i.id)).toContain('hot-chocolate');
    expect(MENU.map((i) => i.id)).toContain('ice-cream');
    expect(MENU.map((i) => i.id)).toContain('pancakes');
    expect(MENU.map((i) => i.id)).toContain('fruit-salad');
    for (const item of MENU) {
      expect(item.price).toBeGreaterThanOrEqual(1);
      expect(item.price).toBeLessThanOrEqual(5);
    }
  });

  it('only orders from the menu, whatever the rng does', () => {
    for (const seed of [0, 0.25, 0.5, 0.75, 0.999]) {
      for (const customer of makeDay(() => seed)) {
        for (const id of customer.order) expect(MENU.map((i) => i.id)).toContain(id);
        expect(new Set(customer.order).size).toBe(customer.order.length);
      }
    }
  });

  it('every animal has a favourite that is on the menu', () => {
    for (const animal of ANIMALS) {
      expect(MENU.map((i) => i.id)).toContain(animal.favourite);
    }
  });
});

describe('checkTray', () => {
  it('accepts exactly the order', () => {
    expect(checkTray(['cookie'], ['cookie'])).toEqual({ ok: true });
    expect(checkTray(['cookie', 'milk'], ['milk', 'cookie'])).toEqual({ ok: true });
  });

  it('reports a missing item, including an empty tray', () => {
    expect(checkTray(['cookie'], [])).toEqual({ ok: false, kind: 'missing', missing: ['cookie'] });
    expect(checkTray(['cookie', 'milk'], ['cookie'])).toEqual({
      ok: false,
      kind: 'missing',
      missing: ['milk'],
    });
  });

  it('reports an extra item', () => {
    expect(checkTray(['cookie'], ['cookie', 'milk'])).toEqual({
      ok: false,
      kind: 'extra',
      extra: ['milk'],
    });
  });

  it('reports a wrong item as missing + extra', () => {
    expect(checkTray(['cookie'], ['milk'])).toEqual({
      ok: false,
      kind: 'wrong',
      missing: ['cookie'],
      extra: ['milk'],
    });
  });

  it('counts duplicates: two juices are not one juice', () => {
    expect(checkTray(['orange-juice', 'orange-juice'], ['orange-juice'])).toEqual({
      ok: false,
      kind: 'missing',
      missing: ['orange-juice'],
    });
    expect(checkTray(['orange-juice'], ['orange-juice', 'orange-juice'])).toEqual({
      ok: false,
      kind: 'extra',
      extra: ['orange-juice'],
    });
  });
});

describe('feedbackLine', () => {
  it('asks gently, naming the item', () => {
    expect(feedbackLine({ ok: false, kind: 'missing', missing: ['cookie'] })).toContain('עוגייה');
    expect(feedbackLine({ ok: false, kind: 'extra', extra: ['milk'] })).toContain('חלב');
    expect(feedbackLine({ ok: false, kind: 'wrong', missing: ['orange-juice'], extra: ['milk'] })).toContain(
      'מיץ תפוזים',
    );
    expect(feedbackLine({ ok: false, kind: 'missing', missing: ['croissant', 'lemonade'] })).toContain('קרואסון');
    expect(feedbackLine({ ok: false, kind: 'missing', missing: ['croissant', 'lemonade'] })).toContain('לימונדה');
  });
});

describe('starsForDay', () => {
  it('gives 3 stars for a perfect day, 2 for up to two corrections, else 1', () => {
    expect(starsForDay(0)).toBe(3);
    expect(starsForDay(1)).toBe(2);
    expect(starsForDay(2)).toBe(2);
    expect(starsForDay(3)).toBe(1);
    expect(starsForDay(10)).toBe(1);
  });

  it('week 3: bubble re-shows count together with corrections', () => {
    expect(starsForDay(0, 0)).toBe(3);
    expect(starsForDay(0, 1)).toBe(2);
    expect(starsForDay(1, 1)).toBe(2);
    expect(starsForDay(0, 3)).toBe(1);
    expect(starsForDay(2, 1)).toBe(1);
  });
});

describe('quantities (stage 4)', () => {
  it('number words agree with gender', () => {
    expect(numberWord(1, 'm')).toBe('אחד');
    expect(numberWord(1, 'f')).toBe('אחת');
    expect(numberWord(2, 'm')).toBe('שני');
    expect(numberWord(2, 'f')).toBe('שתי');
    expect(numberWord(3, 'm')).toBe('שלושה');
    expect(numberWord(3, 'f')).toBe('שלוש');
    expect(standaloneWord(2, 'm')).toBe('שניים');
    expect(standaloneWord(2, 'f')).toBe('שתיים');
  });

  it('quantity phrases read naturally', () => {
    expect(quantityPhrase({ id: 'orange-juice', count: 2 })).toBe('שני מיצי תפוזים');
    expect(quantityPhrase({ id: 'cookie', count: 1 })).toBe('עוגייה אחת');
    expect(quantityPhrase({ id: 'cookie', count: 2 })).toBe('שתי עוגיות');
    expect(quantityPhrase({ id: 'milk', count: 1 })).toBe('כוס חלב אחת');
    expect(quantityPhrase({ id: 'milk', count: 2 })).toBe('שתי כוסות חלב');
    expect(quantityPhrase({ id: 'hot-chocolate', count: 2 })).toBe('שני שוקו');
    expect(quantityPhrase({ id: 'ice-cream', count: 2 })).toBe('שתי גלידות');
    expect(quantityPhrase({ id: 'orange-juice', count: 2 }, true)).toContain('שְׁנֵי');
    expect(
      orderPhrase([
        { id: 'orange-juice', count: 2 },
        { id: 'cookie', count: 1 },
      ]),
    ).toBe('שני מיצי תפוזים ועוגייה אחת');
  });

  it('feedback names a quantity mistake exactly', () => {
    const order = ['orange-juice', 'orange-juice', 'cookie'] as const;
    const check = checkTray(order, ['orange-juice', 'cookie']);
    expect(check.ok).toBe(false);
    if (!check.ok) {
      expect(feedbackLine(check, order, ['orange-juice', 'cookie'])).toBe(
        'ביקשתי שני מיצי תפוזים, יש כאן אחד',
      );
    }
    const extra = checkTray(['cookie'], ['cookie', 'cookie']);
    if (!extra.ok) {
      expect(feedbackLine(extra, ['cookie'], ['cookie', 'cookie'])).toBe(
        'ביקשתי עוגייה אחת, יש כאן שתיים',
      );
    }
    const missing = checkTray(order, ['cookie']);
    if (!missing.ok) {
      expect(feedbackLine(missing, order, ['cookie'])).toContain('שני מיצי תפוזים');
    }
  });

  it('nextNeededItem points at the first missing copy for the help glow', () => {
    expect(nextNeededItem(['cookie', 'cookie'], ['cookie'])).toBe('cookie');
    expect(nextNeededItem(['cookie'], ['cookie'])).toBeNull();
    expect(nextNeededItem(['milk', 'cookie'], [])).toBe('milk');
  });

  it('week 3 days: 5 customers, quantities, 8-item menu, two tables, memory', () => {
    for (const seed of [0, 0.3, 0.7, 0.999]) {
      const day = makeDayFor(10, () => seed);
      expect(day).toHaveLength(5);
      expect(new Set(day.map((c) => c.animal.id)).size).toBe(5);
      for (const c of day) {
        expect(c.lines).toHaveLength(2);
        expect(c.lines[0].count).toBe(2);
        expect(c.lines[1].count).toBe(1);
        expect(c.order).toHaveLength(3);
        expect(new Set(c.lines.map((l) => l.id)).size).toBe(2);
        for (const id of c.order) expect(MENU.map((i) => i.id)).toContain(id);
      }
    }
    expect(dayConfig(10)).toMatchObject({
      week: 3, customers: 5, menuSize: 8, quantities: true, tables: 2, memory: true, playable: true,
    });
  });
});

describe('journey (stage 5)', () => {
  it('has 16 days, all four weeks playable, week 4 is the till', () => {
    expect(TOTAL_DAYS).toBe(16);
    expect(PLAYABLE_DAYS).toBe(16);
    expect(dayConfig(1)).toMatchObject({ week: 1, customers: 3, menuSize: 4, itemsPerOrder: 1, orderStyle: 'picture', tables: 1, memory: false, playable: true });
    expect(dayConfig(8)).toMatchObject({ week: 2, customers: 4, menuSize: 6, itemsPerOrder: 2, orderStyle: 'word', celebration: true });
    expect(dayConfig(9)).toMatchObject({ week: 3, playable: true, celebration: false });
    expect(dayConfig(12)).toMatchObject({ week: 3, celebration: true, playable: true });
    expect(dayConfig(13)).toMatchObject({ week: 4, customers: 6, menuSize: 10, till: true, playable: true });
    expect(dayConfig(16)).toMatchObject({ week: 4, celebration: true, playable: true });
    expect(dayConfig(12).till).toBe(false);
  });
  it('unlocks a day only after the previous day is finished', () => {
    expect(isUnlocked(1, {})).toBe(true);
    expect(isUnlocked(2, {})).toBe(false);
    expect(isUnlocked(2, { 1: 2 })).toBe(true);
    expect(isUnlocked(9, { 8: 3 })).toBe(true);
    expect(isUnlocked(12, { 11: 1 })).toBe(true);
    expect(isUnlocked(13, { 12: 3 })).toBe(true);
    expect(isUnlocked(13, {})).toBe(false);
    expect(isUnlocked(16, { 15: 1 })).toBe(true);
  });
  it('nextDay and recordDay keep best stars', () => {
    expect(nextDay({})).toBe(1);
    expect(nextDay({ 1: 3, 2: 1 })).toBe(3);
    const all = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i + 1, 3]));
    expect(nextDay(all)).toBe(16);
    expect(nextDay({ ...all, 16: 0 })).toBe(16);
    expect(recordDay({ 1: 3 }, 1, 1)).toEqual({ 1: 3 });
    expect(recordDay({}, 4, 2)).toEqual({ 4: 2 });
  });
  it('week 1 days: 3 customers, one item from the first four', () => {
    const day = makeDayFor(2, () => 0.42);
    expect(day).toHaveLength(3);
    for (const c of day) {
      expect(c.order).toHaveLength(1);
      expect(MENU.slice(0, 4).map((i) => i.id)).toContain(c.order[0]);
    }
  });
});

describe('till (stage 5)', () => {
  it('bills an order with quantities', () => {
    // two orange juices (2 each) + one cookie (1) = 5
    expect(billTotal([{ id: 'orange-juice', count: 2 }, { id: 'cookie', count: 1 }])).toBe(5);
    expect(billTotal([{ id: 'pancakes', count: 2 }, { id: 'fruit-salad', count: 1 }])).toBe(8);
    expect(billTotal([])).toBe(0);
  });

  it('breaks amounts into 5- and 1-coins', () => {
    expect(coinsFor(0)).toEqual([]);
    expect(coinsFor(3)).toEqual([1, 1, 1]);
    expect(coinsFor(5)).toEqual([5]);
    expect(coinsFor(12)).toEqual([5, 5, 1, 1]);
    for (let n = 0; n <= 20; n++) expect(sumCoins(coinsFor(n))).toBe(n);
  });

  it('payment is exact, rounded up to five, or five more — change always makeable', () => {
    expect(makePayment(7, () => 0)).toMatchObject({ total: 7, paidTotal: 7, change: 0 });
    expect(makePayment(7, () => 0.5)).toMatchObject({ total: 7, paidTotal: 10, change: 3 });
    expect(makePayment(7, () => 0.95)).toMatchObject({ total: 7, paidTotal: 15, change: 8 });
    expect(makePayment(10, () => 0.95).change).toBe(0); // already a round five
    for (const total of [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 13, 15]) {
      for (const roll of [0, 0.29, 0.3, 0.6, 0.84, 0.85, 0.999]) {
        const bill = makePayment(total, () => roll);
        expect(bill.paidTotal).toBeGreaterThanOrEqual(total);
        expect(bill.change).toBe(bill.paidTotal - total);
        expect(sumCoins(bill.paid)).toBe(bill.paidTotal);
        expect(sumCoins(coinsFor(bill.change))).toBe(bill.change);
        expect(changeIsRight(bill, coinsFor(bill.change))).toBe(true);
      }
    }
  });

  it('exact payment needs an empty bowl; a wrong bowl is not right', () => {
    const exact = makePayment(5, () => 0.5);
    expect(exact.change).toBe(0);
    expect(changeIsRight(exact, [])).toBe(true);
    expect(changeIsRight(exact, [1])).toBe(false);
    const bill = makePayment(7, () => 0.5);
    expect(changeIsRight(bill, [1, 1, 1])).toBe(true);
    expect(changeIsRight(bill, [5])).toBe(false);
    expect(changeIsRight(bill, [])).toBe(false);
  });

  it('counting together walks the cumulative totals', () => {
    expect(countingSteps([])).toEqual([]);
    expect(countingSteps([1, 1, 1])).toEqual([1, 2, 3]);
    expect(countingSteps([5, 1, 1])).toEqual([5, 6, 7]);
  });

  it('caps bills by maths level and phrases coins in Hebrew', () => {
    expect(maxBillForLevel(1)).toBe(10);
    expect(maxBillForLevel(3)).toBe(15);
    expect(maxBillForLevel('auto')).toBe(15);
    expect(maxBillForLevel(undefined)).toBe(15);
    expect(coinsPhrase(1)).toBe('מטבע אחד');
    expect(coinsPhrase(2)).toBe('שני מטבעות');
    expect(coinsPhrase(5)).toBe('חמישה מטבעות');
    expect(coinsPhrase(10)).toBe('עשרה מטבעות');
  });

  it('week 4 days: 6 customers from a 10-item menu, bills within the gentle cap', () => {
    for (const seed of [0, 0.3, 0.7, 0.999]) {
      const day = makeDayFor(14, () => seed);
      expect(day).toHaveLength(6);
      expect(new Set(day.map((c) => c.animal.id)).size).toBe(6);
      for (const c of day) {
        for (const id of c.order) expect(MENU.map((i) => i.id)).toContain(id);
        expect(billTotal(c.lines)).toBeLessThanOrEqual(maxBillForLevel(1));
      }
    }
    expect(ANIMALS).toHaveLength(6);
  });
});

import { DECOR, buyDecor, chooseDecor, dayTip, type DecorState } from './decor';
import { STICKER_VISITS, guestBook, recordVisit, stickerJustUnlocked } from './guestbook';

describe('guest book (stage 6)', () => {
  it('a card per animal: silhouette before the first visit, sticker from the third', () => {
    const fresh = guestBook({});
    expect(fresh).toHaveLength(6);
    for (const entry of fresh) {
      expect(entry.met).toBe(false);
      expect(entry.sticker).toBe(false);
      expect(entry.favouriteName.length).toBeGreaterThan(0);
    }
    const book = guestBook({ 'noa-rabbit': 1, 'mitsi-cat': STICKER_VISITS, 'dubi-bear': 7 });
    const byId = Object.fromEntries(book.map((e) => [e.animal.id, e]));
    expect(byId['noa-rabbit']).toMatchObject({ visits: 1, met: true, sticker: false });
    expect(byId['mitsi-cat'].sticker).toBe(true);
    expect(byId['dubi-bear'].sticker).toBe(true);
    expect(byId['popi-panda'].met).toBe(false);
  });

  it('recordVisit counts without mutating, sticker opens exactly on visit three', () => {
    const before = { 'noa-rabbit': 2 };
    const after = recordVisit(before, 'noa-rabbit');
    expect(before).toEqual({ 'noa-rabbit': 2 });
    expect(after).toEqual({ 'noa-rabbit': 3 });
    expect(recordVisit({}, 'mitsi-cat')).toEqual({ 'mitsi-cat': 1 });
    expect(stickerJustUnlocked(0)).toBe(false);
    expect(stickerJustUnlocked(2)).toBe(true);
    expect(stickerJustUnlocked(3)).toBe(false);
  });
});

describe('decorations (stage 6)', () => {
  const empty: DecorState = { tips: 0, decorOwned: [], decorChosen: [] };

  it('has at least six decorations with rising prices and SVG art', () => {
    expect(DECOR.length).toBeGreaterThanOrEqual(6);
    for (const item of DECOR) {
      expect(item.price).toBeGreaterThan(0);
      expect(item.art).toContain('<svg');
    }
    const prices = DECOR.map((d) => d.price);
    expect(Math.max(...prices)).toBeGreaterThan(Math.min(...prices));
  });

  it('buying spends tips, owns and chooses; not enough tips changes nothing', () => {
    const rich: DecorState = { tips: 10, decorOwned: [], decorChosen: [] };
    const bought = buyDecor(rich, 'plant');
    expect(bought.ok).toBe(true);
    if (bought.ok) {
      expect(bought.state.tips).toBe(6);
      expect(bought.state.decorOwned).toEqual(['plant']);
      expect(bought.state.decorChosen).toEqual(['plant']);
    }
    expect(rich.tips).toBe(10); // input untouched
    expect(buyDecor(empty, 'plant')).toEqual({ ok: false, reason: 'not-enough-tips' });
    expect(buyDecor(rich, 'nope')).toEqual({ ok: false, reason: 'unknown' });
    if (bought.ok) expect(buyDecor(bought.state, 'plant')).toEqual({ ok: false, reason: 'owned' });
  });

  it('choosing toggles and replaces within a category (one tablecloth at a time)', () => {
    let state: DecorState = { tips: 20, decorOwned: [], decorChosen: [] };
    for (const id of ['cloth-pink', 'cloth-blue', 'balloons']) {
      const r = buyDecor(state, id);
      if (r.ok) state = r.state;
    }
    expect(state.decorChosen).toContain('cloth-blue');
    expect(state.decorChosen.includes('cloth-pink')).toBe(false);
    expect(state.decorChosen).toContain('balloons');
    state = chooseDecor(state, 'cloth-pink');
    expect(state.decorChosen).toContain('cloth-pink');
    expect(state.decorChosen.includes('cloth-blue')).toBe(false);
    state = chooseDecor(state, 'cloth-pink'); // tap again: take it down
    expect(state.decorChosen.includes('cloth-pink')).toBe(false);
    expect(chooseDecor(state, 'rug')).toBe(state); // not owned: no-op
  });

  it('day tips are one per star, so decorations are reachable before week 4', () => {
    expect(dayTip(3)).toBe(3);
    expect(dayTip(1)).toBe(1);
    expect(dayTip(0)).toBe(0);
    // a week of good days already affords the first decorations
    expect(dayTip(3) * 4).toBeGreaterThanOrEqual(DECOR[0].price);
  });
});
