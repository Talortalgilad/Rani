import { describe, expect, it } from 'vitest';
import { ASSETS, DIFF_PRESETS, MAX_PER_QUARTER, SMALL_RATIO, SEAT_COVER, coveredIn, maxDiffsOf, RING_MAX, RING_PAD, rectHalf, ringOf, tonesClear, MIN_APART, MIN_HUE, PX, audit, covered, drawOrder, generate, hitDiff, hueDiff, rejected, rgbToHsl, sceneById, turnColors, type Level, type Picture, type RGB, type SquishyPick } from './gen';

const mk = (id: string, shape: string, colors: RGB[], main = 0): SquishyPick => ({ id, shape, colors, main: colors[main] });
/** the ready squishies (the colours are the ones of the molds) */
const READY: SquishyPick[] = [
  mk('r1', 'cat', [[255, 214, 90], [120, 180, 255], [255, 120, 160], [255, 255, 255]]),
  mk('r2', 'rabbit', [[190, 150, 255], [255, 255, 255], [255, 150, 190], [255, 200, 90], [120, 200, 255]]),
  mk('r3', 'dog', [[255, 150, 90], [255, 220, 170], [90, 60, 40], [255, 255, 255]]),
  mk('r4', 'lion', [[250, 190, 90], [255, 140, 60], [150, 90, 60], [255, 255, 255]]),
  mk('r5', 'cupcake', [[255, 170, 200], [255, 230, 150]]),
];
/** a shelf with white squishies only (no colour that could change) */
const WHITE: SquishyPick[] = [mk('w1', 'cat', [[255, 255, 255], [250, 250, 250]]), mk('w2', 'dog', [[240, 240, 240], [255, 255, 255]])];

const hexRgb = (c: string): RGB => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const levelOf = (i: number): Level => ({ count: 3 + (i % 3), fineness: 1 + (i % 4) });

describe('the pictures of "What changed?"', () => {
  it('500 seeds: every picture keeps every rule of fairness, the two pictures are the same except for the differences, and the count is the asked one', () => {
    let rej = 0;
    let worst = 0;
    const types = { missing: 0, swap: 0, color: 0 };
    for (let seed = 1; seed <= 500; seed++) {
      const lv = levelOf(seed);
      const p = generate(seed, 'picnic', lv, READY);
      rej += rejected(p);
      worst = Math.max(worst, rejected(p));
      expect(audit(p, READY)).toEqual([]);
      expect(p.diffs).toHaveLength(lv.count);
      for (const d of p.diffs) types[d.type]++;
      // looked at again here, apart from `audit`: the number of things, the tap areas and the distances
      expect(p.a.length).toBeGreaterThanOrEqual(10);
      for (const d of p.diffs) {
        expect(d.rect.w).toBeGreaterThanOrEqual(56 * PX - 1e-6);
        expect(d.rect.h).toBeGreaterThanOrEqual(56 * PX - 1e-6);
      }
      for (let i = 0; i < p.diffs.length; i++) for (let j = i + 1; j < p.diffs.length; j++) {
        const A = p.diffs[i].rect, B = p.diffs[j].rect;
        expect(Math.hypot(A.x + A.w / 2 - B.x - B.w / 2, A.y + A.h / 2 - B.y - B.h / 2)).toBeGreaterThanOrEqual(MIN_APART - 1e-6);
      }
      // outside the differences the two lists are the same, thing by thing
      const changed = new Set(p.diffs.map((d) => d.slot));
      for (const it of p.a) if (!changed.has(it.slot)) expect(p.b.find((x) => x.slot === it.slot)).toEqual(it);
      for (const it of p.b) if (!changed.has(it.slot)) expect(p.a.find((x) => x.slot === it.slot)).toEqual(it);
      // the kinds of differences that the level allows: nothing but missing and swapped at fineness 1
      if (lv.fineness === 1) expect(p.diffs.every((d) => d.type !== 'color')).toBe(true);
    }
    // the report: the tries that were thrown away before a fair picture was found
    // eslint-disable-next-line no-console
    console.log(`500 seeds: ${(rej / 500).toFixed(3)} rejected on average (worst ${worst}); differences: ${JSON.stringify(types)}`);
    expect(types.missing).toBeGreaterThan(100);
    expect(types.swap).toBeGreaterThan(100);
    expect(types.color).toBeGreaterThan(50);
  });
  it('the same seed, scene and level always make the same picture', () => {
    for (const seed of [1, 7, 99, 12345]) {
      const a = generate(seed, 'picnic', { count: 4, fineness: 2 }, READY);
      const b = generate(seed, 'picnic', { count: 4, fineness: 2 }, READY);
      expect(b).toEqual(a);
    }
    expect(generate(1, 'picnic', { count: 4, fineness: 2 }, READY)).not.toEqual(generate(2, 'picnic', { count: 4, fineness: 2 }, READY));
  });
  it('a colour change is at least 60 degrees round the wheel, only for a squishy with a real colour or a white thing, and never between two near colours', () => {
    let colorDiffs = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const p = generate(seed, 'picnic', { count: 5, fineness: 2 }, READY);
      for (const d of p.diffs.filter((x) => x.type === 'color')) {
        colorDiffs++;
        expect(d.a!.kind).toBe(d.b!.kind);
        if (d.a!.tint) {
          expect(ASSETS[d.a!.kind].white).toBe(true);
          const h = (c: string): number => rgbToHsl([parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]).h;
          expect(hueDiff(h(d.a!.tint!), h(d.b!.tint!))).toBeGreaterThanOrEqual(MIN_HUE);
        } else {
          const pick = READY.find((s) => s.id === d.a!.sq)!;
          const k = pick.colors.findIndex((c) => c === pick.main);
          expect(hueDiff(rgbToHsl(d.a!.colors![k]).h, rgbToHsl(d.b!.colors![k]).h)).toBeGreaterThanOrEqual(MIN_HUE);
        }
      }
    }
    expect(colorDiffs).toBeGreaterThan(100);
    // white parts stay white when the colours are turned
    expect(turnColors([[255, 255, 255], [255, 0, 0]], 120)[0]).toEqual([255, 255, 255]);
  });
  it('a squishy whose colours are white is never given another colour (nothing to turn), and the picture is still fair', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const p = generate(seed, 'picnic', { count: 4, fineness: 2 }, WHITE);
      expect(audit(p, WHITE)).toEqual([]);
      for (const d of p.diffs.filter((x) => x.type === 'color')) expect(d.a!.sq).toBeUndefined();
    }
  });
  it('a swapped thing is a thing of another family, not a picture that looks the same', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const p = generate(seed, 'picnic', { count: 5, fineness: 1 }, READY);
      for (const d of p.diffs.filter((x) => x.type === 'swap')) {
        expect(d.a!.kind).not.toBe(d.b!.kind);
        expect(ASSETS[d.a!.kind].family).not.toBe(ASSETS[d.b!.kind].family);
      }
    }
  });
  it('the differences are spread (two in a quarter at the most), the changed things are seen (a third covered at the most), and every tap area is inside the picture', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const p: Picture = generate(seed, 'picnic', { count: 5, fineness: 3 }, READY);
      const q = [0, 0, 0, 0];
      for (const d of p.diffs) {
        q[(d.rect.x + d.rect.w / 2 < 500 ? 0 : 1) + (d.rect.y + d.rect.h / 2 < 375 ? 0 : 2)]++;
        expect(d.rect.x).toBeGreaterThanOrEqual(0);
        expect(d.rect.x + d.rect.w).toBeLessThanOrEqual(1000);
        for (const [it, list] of [[d.a, p.a], [d.b, p.b]] as const) if (it) expect(covered(it, list)).toBeLessThanOrEqual(0.3);
      }
      expect(Math.max(...q)).toBeLessThanOrEqual(MAX_PER_QUARTER);
    }
  });
  it('a tap in the area of a difference finds it, in the first or in the second picture alike, and a tap in an empty place finds nothing (and punishes nothing)', () => {
    const p = generate(5, 'picnic', { count: 4, fineness: 2 }, READY);
    const found = new Set<number>();
    p.diffs.forEach((d, i) => {
      expect(hitDiff(p, d.rect.x + d.rect.w / 2, d.rect.y + d.rect.h / 2, found)).toBe(i);
      expect(hitDiff(p, d.rect.x + 2, d.rect.y + 2, found)).toBe(i);
    });
    // found ones are not found twice
    expect(hitDiff(p, p.diffs[0].rect.x + 5, p.diffs[0].rect.y + 5, new Set([0]))).toBe(-1);
    // a place with no difference (the sky, far from every area)
    const free = [[5, 5]].find(([x, y]) => hitDiff(p, x, y, found) === -1);
    expect(free).toBeTruthy();
  });
  it('the scene has 10 to 12 places, in layers, and every place can be filled', () => {
    const s = sceneById('picnic');
    expect(s.slots.length).toBeGreaterThanOrEqual(10);
    expect(s.slots.length).toBeLessThanOrEqual(12);
    expect(new Set(s.slots.map((x) => x.layer)).size).toBeGreaterThanOrEqual(4);
    for (const slot of s.slots) if (slot.pool !== 'squish') expect(s.pools[slot.pool].length).toBeGreaterThanOrEqual(2);
    for (const k of Object.values(s.pools).flat()) expect(ASSETS[k]).toBeTruthy();
    // the things are drawn from the back to the front
    const p = generate(3, 'picnic', { count: 3, fineness: 1 }, READY);
    const order = drawOrder(p.a);
    for (let i = 1; i < order.length; i++) expect(order[i].layer).toBeGreaterThanOrEqual(order[i - 1].layer);
  });
  it('how many differences the scene holds: 3 to 5 always, and 6 as far as the places allow', () => {
    const got = { 3: 0, 4: 0, 5: 0, 6: 0, '6 at fineness 1': 0 };
    for (let seed = 1; seed <= 60; seed++) {
      for (const count of [3, 4, 5, 6] as const) if (generate(seed, 'picnic', { count, fineness: 3 }, READY).diffs.length === count) got[count]++;
      if (generate(seed, 'picnic', { count: 6, fineness: 1 }, READY).diffs.length === 6) got['6 at fineness 1']++;
    }
    // eslint-disable-next-line no-console
    console.log(`pictures with all the differences asked, of 60: ${JSON.stringify(got)}`);
    expect(got[6]).toBeGreaterThan(0);
  });
  it('the check really finds a picture that is not fair (so that "no rejection" is not because it sees nothing)', () => {
    const good = generate(11, 'picnic', { count: 4, fineness: 2 }, READY);
    expect(audit(good, READY)).toEqual([]);
    // two differences on top of each other
    const near = structuredClone(good);
    near.diffs[1].rect = { ...near.diffs[0].rect };
    expect(audit(near, READY).join(' ')).toMatch(/apart/);
    // a tap area that is too small
    const small = structuredClone(good);
    small.diffs[0].rect = { ...small.diffs[0].rect, w: 40, h: 40 };
    expect(audit(small, READY).join(' ')).toMatch(/56 px/);
    // a changed thing that is covered by the one in front of it
    const hid = structuredClone(good);
    const d = hid.diffs[0];
    const front = { ...d.a!, slot: 'cover', layer: 9 };
    hid.a.push(front);
    hid.b.push(front);
    expect(audit(hid, READY).join(' ')).toMatch(/covered more than 30%/);
    // a thing that differs where there is no difference
    const extra = structuredClone(good);
    const other = extra.b.find((x) => !extra.diffs.some((y) => y.slot === x.slot))!;
    other.x += 30;
    expect(audit(extra, READY).join(' ')).toMatch(/differ and are not a difference/);
    // a colour that is only a little away, and a thing replaced by its own family
    const col = generate(2, 'picnic', { count: 5, fineness: 2 }, READY);
    const cd = col.diffs.find((x) => x.type === 'color');
    if (cd?.a?.tint) {
      cd.b = { ...cd.b!, tint: cd.a.tint };
      col.b = col.b.map((x) => (x.slot === cd.slot ? cd.b! : x));
      expect(audit(col, READY).join(' ')).toMatch(/60 degrees/);
    }
    const sw = generate(3, 'picnic', { count: 5, fineness: 1 }, READY);
    const sd = sw.diffs.find((x) => x.type === 'swap' && x.a && !x.a.sq);
    if (sd) {
      const twin = sd.a!.kind === 'food:cake' ? 'food:cupcake' : sd.a!.kind === 'food:cookie' ? 'food:donut' : null;
      if (twin) {
        sd.b = { ...sd.b!, kind: twin };
        sw.b = sw.b.map((x) => (x.slot === sd.slot ? sd.b! : x));
        expect(audit(sw, READY).join(' ')).toMatch(/same family/);
      }
    }
  });
  it('a player who only uses the hint finishes every picture of 500 seeds (a tap in the middle of the area of each difference finds exactly that one), and a tap anywhere else is only "nothing"', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const p = generate(seed, 'picnic', levelOf(seed), READY);
      const found = new Set<number>();
      p.diffs.forEach((d, i) => {
        expect(hitDiff(p, d.rect.x + d.rect.w / 2, d.rect.y + d.rect.h / 2, found)).toBe(i);
        found.add(i);
      });
      expect(found.size).toBe(p.diffs.length);
    }
    // taps at random places: a difference or nothing, never anything else, and what is found stays found
    const p = generate(9, 'picnic', { count: 5, fineness: 2 }, READY);
    const found = new Set<number>();
    let s = 12345;
    const rnd = (): number => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 5000; i++) {
      const k = hitDiff(p, rnd() * 1000, rnd() * 750, found);
      expect(k).toBeGreaterThanOrEqual(-1);
      expect(k).toBeLessThan(p.diffs.length);
      if (k >= 0) {
        expect(found.has(k)).toBe(false);
        found.add(k);
      }
    }
  });
  it('fineness 1 and 2 change only the big things (trees, the stall, the sky, the ones who sit, the corner); the food and the toy only from 3', () => {
    const small = new Set(sceneById('picnic').slots.filter((s) => s.size === 'small').map((s) => s.id));
    expect(small).toEqual(new Set(['food-1', 'food-2', 'food-3', 'toy']));
    let smallChanged = 0;
    for (let seed = 1; seed <= 500; seed++) {
      const lv = { count: 3 + (seed % 3), fineness: 1 + (seed % 4) };
      const p = generate(seed, 'picnic', lv, READY);
      for (const d of p.diffs) {
        if (lv.fineness < 3) expect(small.has(d.slot)).toBe(false);
        else if (small.has(d.slot)) smallChanged++;
      }
    }
    expect(smallChanged).toBeGreaterThan(100);
  });
  it('the layout: the food and the toy are 45% to 55% of the height of the one who sits; they stand in the front row of the blanket in the gaps between the ones who sit, not in front of them; nothing covers more than 15% of one who sits, and his face (the upper third) is never covered', () => {
    const sc = sceneById('picnic');
    const sits = sc.slots.filter((x) => x.id.startsWith('sit'));
    const smalls = sc.slots.filter((x) => x.size === 'small');
    // by the places: a small thing is in a gap (its middle between two who sit, or beside the last), never in front of the middle of one
    for (const sm of smalls) for (const st of sits) expect(Math.abs(sm.x - st.x)).toBeGreaterThan(70);
    let worst = 0;
    for (let seed = 1; seed <= 500; seed++) {
      const p = generate(seed, 'picnic', { count: 3 + (seed % 3), fineness: 3 }, READY);
      for (const list of [p.a, p.b]) {
        const seated = list.filter((i) => i.slot.startsWith('sit'));
        const mean = seated.reduce((a, i) => a + i.h, 0) / seated.length;
        for (const it of list.filter((i) => smalls.some((x) => x.id === i.slot))) {
          expect(it.h / mean).toBeGreaterThanOrEqual(SMALL_RATIO[0] - 1e-9);
          expect(it.h / mean).toBeLessThanOrEqual(SMALL_RATIO[1] + 1e-9);
          // in the front row: its bottom is lower on the picture than the bottom of every one who sits
          for (const st of seated) expect(it.y + it.h).toBeGreaterThan(st.y + st.h);
        }
        for (const it of seated) {
          const c = covered(it, list);
          worst = Math.max(worst, c);
          expect(c).toBeLessThanOrEqual(SEAT_COVER);
          expect(coveredIn({ x: it.x, y: it.y, w: it.w, h: it.h / 3 }, it, list)).toBe(0);
        }
      }
    }
    // eslint-disable-next-line no-console
    console.log(`the worst cover of one who sits, in 1000 pictures: ${(worst * 100).toFixed(1)}%`);
  });
  it('the toy and the corner squishy do not overlap, and the corner is seen whole (nothing over it)', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const p = generate(seed, 'picnic', { count: 3, fineness: 3 }, READY);
      for (const list of [p.a, p.b]) {
        const corner = list.find((i) => i.slot === 'corner');
        const toy = list.find((i) => i.slot === 'toy');
        if (!corner || !toy) continue;
        const ox = Math.min(corner.x + corner.w, toy.x + toy.w) - Math.max(corner.x, toy.x);
        const oy = Math.min(corner.y + corner.h, toy.y + toy.h) - Math.max(corner.y, toy.y);
        expect(ox > 0 && oy > 0).toBe(false);
        expect(covered(corner, list)).toBe(0);
      }
    }
  });
  it('the food on the blanket is not crowded: the places of the small things do not touch each other, and the ones who sit do not hide them', () => {
    const slots = sceneById('picnic').slots.filter((s) => s.size === 'small');
    for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i], b = slots[j];
      expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual((a.w + b.w) / 2 - 1e-6);
    }
    for (let seed = 1; seed <= 100; seed++) {
      const p = generate(seed, 'picnic', { count: 3, fineness: 3 }, READY);
      for (const it of p.a.filter((x) => x.slot.startsWith('food') || x.slot === 'toy')) expect(covered(it, p.a)).toBeLessThanOrEqual(0.05);
    }
  });
  it('with three differences or more, one is in the upper half and one in the lower half', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const lv = { count: 3 + (seed % 5), fineness: 1 + (seed % 4) };
      const p = generate(seed, 'picnic', lv, READY);
      expect(p.diffs.some((d) => rectHalf(d.rect) === 0)).toBe(true);
      expect(p.diffs.some((d) => rectHalf(d.rect) === 1)).toBe(true);
    }
  });
  it('a small food is swapped only for a food of a clearly different colour, a small toy for a toy of another colour', () => {
    expect(tonesClear('yellow', 'brown')).toBe(true);
    expect(tonesClear('yellow', 'yellow')).toBe(false);
    expect(tonesClear('red', 'orange')).toBe(false);
    expect(tonesClear('orange', 'yellow')).toBe(false);
    let swaps = 0;
    for (let seed = 1; seed <= 500; seed++) {
      const p = generate(seed, 'picnic', { count: 5, fineness: 3 }, READY);
      for (const d of p.diffs.filter((x) => x.type === 'swap' && x.slot.startsWith('food'))) {
        swaps++;
        expect(tonesClear(ASSETS[d.a!.kind].tone, ASSETS[d.b!.kind].tone)).toBe(true);
      }
      for (const d of p.diffs.filter((x) => x.type === 'swap' && x.slot === 'toy')) expect(hueDiff(rgbToHsl(hexRgb(d.a!.tint!)).h, rgbToHsl(hexRgb(d.b!.tint!)).h)).toBeGreaterThanOrEqual(MIN_HUE);
    }
    expect(swaps).toBeGreaterThan(50);
  });
  it('the circle of a find: as big as the thing, at most 40% of the width of the picture (with its edge), and always inside the picture', () => {
    let big = 0;
    for (let seed = 1; seed <= 500; seed++) {
      const p = generate(seed, 'picnic', { count: 5, fineness: 1 + (seed % 4) }, READY);
      for (const d of p.diffs) {
        const r = ringOf(d);
        const m = r.r + RING_PAD;
        expect(2 * m).toBeLessThanOrEqual(RING_MAX + 1e-6);
        expect(r.cx - m).toBeGreaterThanOrEqual(-1e-6);
        expect(r.cx + m).toBeLessThanOrEqual(1000 + 1e-6);
        expect(r.cy - m).toBeGreaterThanOrEqual(-1e-6);
        expect(r.cy + m).toBeLessThanOrEqual(750 + 1e-6);
        // it goes round the thing (a small thing has a small circle, a tree a big one)
        const it = d.a!;
        if (Math.max(it.w, it.h) > 180) big++;
        else expect(r.r).toBeLessThan(150);
      }
    }
    expect(big).toBeGreaterThan(100);
  });
  it('the check finds a picture with all the differences in the upper half, and a small thing that changed at fineness 1', () => {
    const p = generate(21, 'picnic', { count: 3, fineness: 3 }, READY);
    const top = structuredClone(p);
    for (const d of top.diffs) d.rect = { ...d.rect, y: 10 };
    expect(audit(top, READY).join(' ')).toMatch(/lower half/);
    const fine = structuredClone(p);
    fine.level = { count: 3, fineness: 1 };
    if (fine.diffs.some((d) => ['food-1', 'food-2', 'food-3', 'toy'].includes(d.slot))) expect(audit(fine, READY).join(' ')).toMatch(/small thing changed/);
  });
  it('the scene fits its own background: the picture is there, the blanket is in it, and what sits on it stands inside the blanket (the far ones a little smaller), the trees and the stall on the grass between the blanket and the horizon, the sky above the horizon and away from the big wheel and the balloon, the corner on the grass beside the blanket', () => {
    const sc = sceneById('picnic');
    expect(sc.bg.src).toBe('runner/bg/bg-runner-carnival.webp');
    expect(Object.keys(import.meta.glob('../../../public/runner/bg/bg-runner-carnival.webp'))).toHaveLength(1);
    const area = sc.blanketArea!;
    const left = (y: number): number => area.top[1] + ((area.bottom[1] - area.top[1]) * (y - area.top[0])) / (area.bottom[0] - area.top[0]);
    const right = (y: number): number => area.top[2] + ((area.bottom[2] - area.top[2]) * (y - area.top[0])) / (area.bottom[0] - area.top[0]);
    const HORIZON = 370;
    // measured on the picture: the big wheel and the balloon of the background (units of the scene)
    const WHEEL = { x: 362, y: 232, w: 113, h: 132 }, BALLOON = { x: 575, y: 216, w: 54, h: 79 };
    const hit = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    for (let seed = 1; seed <= 150; seed++) {
      const p = generate(seed, 'picnic', { count: 3, fineness: 3 }, READY);
      for (const it of p.a) {
        const slot = sc.slots.find((x) => x.id === it.slot)!;
        const bottom = it.y + it.h;
        if (/^sit|^food|^toy/.test(slot.id)) {
          expect(bottom).toBeGreaterThanOrEqual(area.top[0]);
          expect(bottom).toBeLessThanOrEqual(area.bottom[0]);
          expect(it.x).toBeGreaterThanOrEqual(left(bottom) - 1e-6);
          expect(it.x + it.w).toBeLessThanOrEqual(right(bottom) + 1e-6);
        } else if (/^tree|^stall/.test(slot.id)) {
          expect(bottom).toBeGreaterThan(HORIZON + 40);
          expect(bottom).toBeLessThan(area.top[0]);
        } else if (slot.id === 'sky') {
          expect(bottom).toBeLessThan(HORIZON);
          expect(hit(it, WHEEL)).toBe(false);
          expect(hit(it, BALLOON)).toBe(false);
        } else if (slot.id === 'corner') {
          expect(it.x).toBeGreaterThan(right(bottom));
        }
      }
    }
    // the far ones are a little smaller (by the perspective of the blanket): the higher on the picture, the smaller the box
    const sits = sc.slots.filter((x) => x.id.startsWith('sit')).sort((a, b) => a.y - b.y);
    for (let i = 1; i < sits.length; i++) expect(sits[i].h).toBeGreaterThanOrEqual(sits[i - 1].h);
    expect(sits[0].h).toBeLessThan(sits[sits.length - 1].h);
  });
  it('the hot-air balloon of the background is not in the pool of the sky (two balloons would confuse what changed), and the sky still has things to swap and to paint', () => {
    const sky = sceneById('picnic').pools.sky;
    expect(sky).not.toContain('park:hotairballoon');
    expect(sky.length).toBeGreaterThanOrEqual(3);
    expect(sky.some((k) => ASSETS[k].white)).toBe(true);
    for (let seed = 1; seed <= 300; seed++) expect(generate(seed, 'picnic', { count: 3, fineness: 2 }, READY).a.some((i) => i.kind === 'park:hotairballoon')).toBe(false);
  });
  it('the sky has a free place, between the left tree and the big wheel and above them: it does not overlap the tree, the stall, the amusement park of the background, nor the wheel and the balloon, and its middle is at least 90 px (at 360 wide) from the middle of the tree', () => {
    const sc = sceneById('picnic');
    const sky = sc.slots.find((x) => x.id === 'sky')!;
    const tree = sc.slots.find((x) => x.id === 'tree-left')!;
    const box = (s: { x: number; y: number; w: number; h: number }): { x: number; y: number; w: number; h: number } => ({ x: s.x - s.w / 2, y: s.y - s.h, w: s.w, h: s.h });
    const hit = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    const skyBox = box(sky);
    // measured on the picture (units of the scene): the carousel, the tents, the stall of the background, the big wheel, the balloon
    const BG = [{ x: 294, y: 295, w: 81, h: 85 }, { x: 469, y: 301, w: 94, h: 76 }, { x: 612, y: 300, w: 73, h: 77 }, { x: 685, y: 339, w: 44, h: 41 }, { x: 362, y: 232, w: 113, h: 132 }, { x: 575, y: 216, w: 54, h: 79 }];
    for (const r of BG) expect(hit(skyBox, r)).toBe(false);
    expect(hit(skyBox, box(tree))).toBe(false);
    expect(hit(skyBox, box(sc.slots.find((x) => x.id === 'stall')!))).toBe(false);
    // above the tree, the stall and the wheel
    expect(skyBox.y + skyBox.h).toBeLessThanOrEqual(232);
    const [sx, sy] = [skyBox.x + skyBox.w / 2, skyBox.y + skyBox.h / 2];
    const tb = box(tree);
    const px = Math.hypot(sx - (tb.x + tb.w / 2), sy - (tb.y + tb.h / 2)) * (328 / 1000);
    expect(px).toBeGreaterThanOrEqual(90);
    // and every sky thing that is drawn there keeps the same
    for (let seed = 1; seed <= 200; seed++) {
      const it = generate(seed, 'picnic', { count: 3, fineness: 2 }, READY).a.find((i) => i.slot === 'sky')!;
      for (const r of BG) expect(hit(it, r)).toBe(false);
    }
  });
  it('this scene holds six differences at the most: the panel and the maker stop at 6', () => {
    expect(maxDiffsOf(sceneById('picnic'))).toBe(6);
    const p = generate(5, 'picnic', { count: 7, fineness: 3 }, READY);
    expect(p.level.count).toBe(6);
    expect(p.diffs).toHaveLength(6);
    expect(audit(p, READY)).toEqual([]);
  });
});

describe('difficulty presets', () => {
  it('three choices, harder means more and finer differences, all within the scene', () => {
    expect(DIFF_PRESETS).toHaveLength(3);
    for (let i = 1; i < DIFF_PRESETS.length; i++) {
      expect(DIFF_PRESETS[i].level.count).toBeGreaterThan(DIFF_PRESETS[i - 1].level.count);
      expect(DIFF_PRESETS[i].level.fineness).toBeGreaterThan(DIFF_PRESETS[i - 1].level.fineness);
    }
    for (const p of DIFF_PRESETS) expect(p.level.count).toBeLessThanOrEqual(maxDiffsOf(sceneById('picnic')));
  });
});

describe('the cafe scene', () => {
  it('500 seeds: every cafe picture keeps every rule of fairness, with the asked count, and the two pictures are the same except for the differences', () => {
    const types = { missing: 0, swap: 0, color: 0 };
    for (let seed = 1; seed <= 500; seed++) {
      const lv = levelOf(seed);
      const p = generate(seed, 'cafe', lv, READY);
      expect(p.scene).toBe('cafe');
      expect(audit(p, READY)).toEqual([]);
      expect(p.diffs).toHaveLength(lv.count);
      expect(p.a.length).toBeGreaterThanOrEqual(10);
      for (const d of p.diffs) types[d.type]++;
      const changed = new Set(p.diffs.map((d) => d.slot));
      for (const it of p.a) if (!changed.has(it.slot)) expect(p.b.find((x) => x.slot === it.slot)).toEqual(it);
      for (const it of p.b) if (!changed.has(it.slot)) expect(p.a.find((x) => x.slot === it.slot)).toEqual(it);
      if (lv.fineness === 1) expect(p.diffs.every((d) => d.type !== 'color')).toBe(true);
      // one difference in each half, spread over the quarters, apart from each other
      expect(p.diffs.some((d) => rectHalf(d.rect) === 0)).toBe(true);
      expect(p.diffs.some((d) => rectHalf(d.rect) === 1)).toBe(true);
    }
    // eslint-disable-next-line no-console
    console.log(`cafe 500 seeds: differences: ${JSON.stringify(types)}`);
    expect(types.missing).toBeGreaterThan(100);
    expect(types.swap).toBeGreaterThan(100);
    expect(types.color).toBeGreaterThan(50);
  });
  it('the same seed always makes the same cafe picture, and the presets fit the cafe too', () => {
    for (const seed of [1, 7, 99]) expect(generate(seed, 'cafe', { count: 4, fineness: 2 }, READY)).toEqual(generate(seed, 'cafe', { count: 4, fineness: 2 }, READY));
    expect(maxDiffsOf(sceneById('cafe'))).toBe(6);
    for (const p of DIFF_PRESETS) {
      expect(p.level.count).toBeLessThanOrEqual(maxDiffsOf(sceneById('cafe')));
      const pic = generate(42, 'cafe', p.level, READY);
      expect(pic.diffs).toHaveLength(p.level.count);
      expect(audit(pic, READY)).toEqual([]);
    }
    // six differences at the hardest preset, as far as the places allow
    let six = 0;
    for (let seed = 1; seed <= 60; seed++) if (generate(seed, 'cafe', { count: 6, fineness: 3 }, READY).diffs.length === 6) six++;
    expect(six).toBeGreaterThan(0);
  });
  it('the places of the cafe: 12 places in layers, every pool can be filled from the pictures there are, and the background is drawn by the code', () => {
    const s = sceneById('cafe');
    expect(s.bg.painted).toBe('cafe');
    expect(s.slots).toHaveLength(12);
    expect(new Set(s.slots.map((x) => x.layer)).size).toBeGreaterThanOrEqual(4);
    for (const slot of s.slots) if (slot.pool !== 'squish') expect(s.pools[slot.pool].length).toBeGreaterThanOrEqual(3);
    for (const k of Object.values(s.pools).flat()) expect(ASSETS[k]).toBeTruthy();
    // the small things (the food and the toy on the table) change only from fineness 3
    expect(new Set(s.slots.filter((x) => x.size === 'small').map((x) => x.id))).toEqual(new Set(['food-1', 'food-2', 'food-3', 'toy']));
    for (let seed = 1; seed <= 200; seed++) {
      const p = generate(seed, 'cafe', { count: 4, fineness: 1 }, READY);
      for (const d of p.diffs) expect(['food-1', 'food-2', 'food-3', 'toy']).not.toContain(d.slot);
    }
  });
  it('the layout of the cafe: the hanging decorations and the sign are above the counter, the shelf and the plant beside it, the ones who sit at the table with their faces never covered, and the food and the toy on the table in the gaps between them at 45-55% of their height', () => {
    const sc = sceneById('cafe');
    const sits = sc.slots.filter((x) => x.id.startsWith('sit'));
    const smalls = sc.slots.filter((x) => x.size === 'small');
    for (const sm of smalls) for (const st of sits) expect(Math.abs(sm.x - st.x)).toBeGreaterThan(70);
    // by the places, against the background the code draws: windows and board above y=340, counter top at 438, table cloth from 612
    for (const id of ['lamp-left', 'lamp-right', 'sign']) expect(sc.slots.find((x) => x.id === id)!.y).toBeLessThan(340);
    for (const id of ['shelf', 'plant']) {
      const slot = sc.slots.find((x) => x.id === id)!;
      expect(slot.y).toBeGreaterThan(340);
      expect(slot.y).toBeLessThan(470);
    }
    let worst = 0;
    for (let seed = 1; seed <= 500; seed++) {
      const p = generate(seed, 'cafe', { count: 3 + (seed % 3), fineness: 3 }, READY);
      for (const list of [p.a, p.b]) {
        const seated = list.filter((i) => i.slot.startsWith('sit'));
        expect(seated.length).toBeGreaterThanOrEqual(2); // one who sits may be the missing difference
        const mean = seated.reduce((a, i) => a + i.h, 0) / seated.length;
        for (const it of list.filter((i) => smalls.some((x) => x.id === i.slot))) {
          expect(it.h / mean).toBeGreaterThanOrEqual(SMALL_RATIO[0] - 1e-9);
          expect(it.h / mean).toBeLessThanOrEqual(SMALL_RATIO[1] + 1e-9);
          expect(it.y + it.h).toBeGreaterThan(612); // standing on the table cloth
          for (const st of seated) expect(it.y + it.h).toBeGreaterThan(st.y + st.h);
        }
        for (const it of seated) {
          worst = Math.max(worst, covered(it, list));
          expect(covered(it, list)).toBeLessThanOrEqual(SEAT_COVER);
          expect(coveredIn({ x: it.x, y: it.y, w: it.w, h: it.h / 3 }, it, list)).toBe(0);
        }
        // the hanging things and the sign are seen whole (nothing in front of them)
        for (const it of list.filter((i) => ['lamp-left', 'lamp-right', 'sign'].includes(i.slot))) expect(covered(it, list)).toBe(0);
      }
    }
    // eslint-disable-next-line no-console
    console.log(`cafe: the worst cover of one who sits, in 1000 pictures: ${(worst * 100).toFixed(1)}%`);
  });
  it('a player who only uses the hint finishes every cafe picture of 500 seeds', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const p = generate(seed, 'cafe', levelOf(seed), READY);
      const found = new Set<number>();
      p.diffs.forEach((d, i) => {
        expect(hitDiff(p, d.rect.x + d.rect.w / 2, d.rect.y + d.rect.h / 2, found)).toBe(i);
        found.add(i);
      });
      expect(found.size).toBe(p.diffs.length);
    }
  });
});
