import { describe, expect, it } from 'vitest';
import { ANIMALS } from './animals';
import { MENU } from './menu';
import { CUSTOMERS_PER_DAY, ITEMS_PER_ORDER, checkTray, feedbackLine, makeDay, starsForDay } from './orders';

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

  it('the stage-2 menu has six items, each with a pointed reading word', () => {
    expect(MENU).toHaveLength(6);
    for (const item of MENU) expect(item.pointed.length).toBeGreaterThan(0);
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
});
