/**
 * "What changed?" (SPEC-diff.md): the maker of a picture, with no drawing. It gets a seed, a scene and a level and gives back the things of the two pictures and the list of the differences, each
 * with its rectangle. Every rule of fairness (SPEC 6) is kept here: a picture that breaks one is thrown away and made again (the next attempt of the same seed), and `audit` is the check that
 * the screen and the tests use to see that a picture is fair.
 *
 * The measures are in the units of the scene (1000 x 750). The rules are in pixels of a screen 360 wide; the picture there is 328 px wide, and on a screen 320 wide it is 288 px: the rules are
 * kept for the narrower one (PX units to a pixel), so that they hold on both.
 */
import assetsJson from './assets.json';
import scenesJson from './scenes.json';

export type Rng = () => number;
export type RGB = [number, number, number];
export const IMG_W = 1000;
export const IMG_H = 750;
/** the units of the scene in one pixel of the narrowest picture (320 px screen: 288 px) */
export const PX = IMG_W / 288;
/** SPEC 6: the area of a tap at least 56 px, two differences at least 60 px apart, nothing nearer than 8 px to the edge, no more than 30% of a thing covered, at most two in a quarter */
export const MIN_TAP = 56 * PX;
export const MIN_APART = 60 * PX;
export const EDGE = 8 * PX;
export const MAX_COVER = 0.3;
export const MAX_PER_QUARTER = 2;
export const MIN_HUE = 60;
/** the food and the toy are 45% to 55% of the height of the ones who sit; nothing covers more than 15% of one who sits, and his face (the upper third) is never covered at all */
export const SMALL_RATIO: [number, number] = [0.45, 0.55];
export const SEAT_COVER = 0.15;
/** the circle round what was found: at most 40% of the width of the picture (all of it, with its white edge) and always inside the picture */
export const RING_MAX = 0.4 * IMG_W;
export const RING_PAD = 9;
export const MIN_COUNT = 3;
export const MAX_COUNT = 7;

export interface Asset { src: string; family: string; white?: boolean; squishy?: boolean; /** the colour that a food shows (food only) */ tone?: string; bbox: [number, number, number, number]; aspect: number }
export const ASSETS = assetsJson as unknown as Record<string, Asset>;
/** `size`: a big place changes from fineness 1, a small one (the food, the toy) only from 3 */
export interface Slot { id: string; x: number; y: number; w: number; h: number; layer: number; pool: string; size: 'big' | 'small'; /** a thing that takes the place of another here keeps its height (the ones who sit, the food) */ sameHeight?: boolean; /** a small thing: its height as a share of the height of the ones who sit */ ratio?: [number, number]; /** a soft shadow under it (not for what is in the sky) */ shadow?: boolean }
export interface Scene {
  id: string;
  /** the most differences that this scene holds (6 here; a scene with more places holds more: stage 1) */
  maxDiffs?: number;
  title: string;
  w: number;
  h: number;
  bg: { src?: string; crop?: [number, number, number, number]; /** a picture made for the scene (the whole picture, the blanket in it): when the file is there it is the background and the blanket of the code is not drawn */ dedicated?: string; /** a background drawn by the code (the cafe: wall, windows, counter, table), with no picture file */ painted?: string };
  /** where the blanket of the picture is: [y, left x, right x] of its far edge and of its near edge; what sits on it stands inside */
  blanketArea?: { top: [number, number, number]; bottom: [number, number, number] };
  blanket?: { top: [number, number, number, number]; bottom: [number, number, number, number]; colors: [string, string] };
  slots: Slot[];
  pools: Record<string, string[]>;
}
export const SCENES = (scenesJson as unknown as { scenes: Scene[] }).scenes;
export const sceneById = (id: string): Scene => SCENES.find((s) => s.id === id) ?? SCENES[0];

/** a squishy that can sit in a scene: the saved one of the shelf (its own colours) or a ready one; `main` is the colour of its biggest part */
export interface SquishyPick { id: string; shape: string; colors: RGB[]; main: RGB }

export interface Item {
  slot: string;
  /** the id of the picture in assets.json (a squishy: sq:<mold>) */
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
  layer: number;
  /** a white thing painted with this colour (#rrggbb) */
  tint?: string;
  /** a squishy: which one, and the colour of each of its parts */
  sq?: string;
  colors?: RGB[];
}
export type DiffType = 'missing' | 'swap' | 'color';
export interface Rect { x: number; y: number; w: number; h: number }
export interface Diff {
  type: DiffType;
  slot: string;
  /** the area of the tap (at least 56 px) and the thing in the first picture and in the second (null: it is not there) */
  rect: Rect;
  a: Item | null;
  b: Item | null;
}
export interface Level { count: number; fineness: number }
/** the difficulty choices on the opening screen: easy pictures have few, big differences */
export const DIFF_PRESETS: { label: string; level: Level }[] = [
  { label: 'קל · 3', level: { count: 3, fineness: 1 } },
  { label: 'בינוני · 4', level: { count: 4, fineness: 2 } },
  { label: 'קשה · 6', level: { count: 6, fineness: 3 } },
];
export interface Picture { seed: number; attempts: number; scene: string; level: Level; a: Item[]; b: Item[]; diffs: Diff[] }

// ---------------------------------------------------------------- random numbers
export function mulberry32(a: number): Rng {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const attemptRng = (seed: number, attempt: number): Rng => mulberry32((Math.imul(seed | 0, 2654435761) + Math.imul(attempt + 1, 40503) + 1013904223) | 0);
const pick = <T>(rng: Rng, a: T[]): T => a[Math.floor(rng() * a.length)];
function shuffle<T>(rng: Rng, a: T[]): T[] {
  const o = [...a];
  for (let i = o.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
}

// ---------------------------------------------------------------- colours
export function rgbToHsl([r, g, b]: RGB): { h: number; s: number; l: number } {
  const R = r / 255, G = g / 255, B = b / 255;
  const mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn;
  const l = (mx + mn) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) {
    if (mx === R) h = ((G - B) / d) % 6;
    else if (mx === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s, l };
}
export function hslToRgb(h: number, s: number, l: number): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r, g, b] = hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = l - c / 2;
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}
export const hueDiff = (a: number, b: number): number => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};
export const hexToRgb = (hex: string): RGB => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
/** the colours that a white thing is painted with: clear, saturated, one in every part of the wheel */
export const TINTS = ['#ff4d5e', '#ff9a2e', '#ffd23f', '#4cc96b', '#2bc4b4', '#3d8bff', '#9b6bff', '#ff6fb5'];
const tintHue = (hex: string): number => rgbToHsl(hexToRgb(hex)).h;
/** can a squishy be given another colour? (its main colour must be a real colour, not white or grey or black) */
export const recolorable = (main: RGB): boolean => {
  const { s, l } = rgbToHsl(main);
  return s >= 0.25 && l >= 0.2 && l <= 0.85;
};
/** the same squishy with every colour that is a real colour turned round the wheel by `turn` degrees (white, grey and black parts stay) */
export function turnColors(colors: RGB[], turn: number): RGB[] {
  return colors.map((c) => {
    const { h, s, l } = rgbToHsl(c);
    return s < 0.12 ? c : hslToRgb(h + turn, s, l);
  });
}

/** foods that show a near colour (a yellow egg and a yellow banana, a red apple and an orange pizza): one is never swapped for the other */
const NEAR_TONES: Record<string, string[]> = { red: ['orange', 'pink', 'brown'], orange: ['red', 'yellow', 'brown'], yellow: ['orange', 'white'], brown: ['red', 'orange'], pink: ['red', 'rainbow', 'white'], white: ['yellow', 'pink'], rainbow: ['pink'] };
export const tonesClear = (a: string | undefined, b: string | undefined): boolean => !!a && !!b && a !== b && !(NEAR_TONES[a] ?? []).includes(b) && !(NEAR_TONES[b] ?? []).includes(a);

// ---------------------------------------------------------------- the things
const fitItem = (slot: Slot, kind: string, scale = 1): { x: number; y: number; w: number; h: number } => {
  const a = ASSETS[kind];
  let w = slot.h * scale * a.aspect;
  let h = slot.h * scale;
  if (w > slot.w * scale) {
    w = slot.w * scale;
    h = w / a.aspect;
  }
  return { x: slot.x - w / 2, y: slot.y - h, w, h };
};
/** how big a thing is drawn in its place: a small thing exactly the size of its place, the others a little different from picture to picture */
const scaleFor = (_slot: Slot, rng: Rng): number => 0.9 + rng() * 0.1;
/** a thing of exactly this height in its place (null when it would be wider than the place) */
const fitHeight = (slot: Slot, kind: string, h: number): { x: number; y: number; w: number; h: number } | null => {
  const w = h * ASSETS[kind].aspect;
  return w > slot.w + 1e-6 ? null : { x: slot.x - w / 2, y: slot.y - h, w, h };
};
const rectOf = (i: Item): Rect => ({ x: i.x, y: i.y, w: i.w, h: i.h });
/** the order of drawing: the layer, then the lower on the picture is the nearer */
export const drawOrder = (items: Item[]): Item[] => [...items].sort((p, q) => p.layer - q.layer || p.y + p.h - (q.y + q.h));
/** the share of a thing that the things in front of it cover (the rectangles of what is drawn; the sides that are empty count too, so this is a little more than the truth) */
export function covered(item: Item, items: Item[]): number {
  const order = drawOrder(items);
  const k = order.indexOf(order.find((o) => o.slot === item.slot)!);
  const front = order.slice(k + 1);
  const n = 12;
  let hit = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const px = item.x + ((i + 0.5) / n) * item.w;
      const py = item.y + ((j + 0.5) / n) * item.h;
      if (front.some((o) => px >= o.x && px <= o.x + o.w && py >= o.y && py <= o.y + o.h)) hit++;
    }
  }
  return hit / (n * n);
}
const inter = (p: Rect, q: Rect): number => Math.max(0, Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x)) * Math.max(0, Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y));
/** the share of a part (a rectangle) of a thing that the things in front of it cover */
export function coveredIn(part: Rect, item: Item, items: Item[]): number {
  const order = drawOrder(items);
  const k = order.findIndex((o) => o.slot === item.slot);
  const front = order.slice(k + 1);
  const n = 12;
  let hit = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const px = part.x + ((i + 0.5) / n) * part.w;
      const py = part.y + ((j + 0.5) / n) * part.h;
      if (front.some((o) => px >= o.x && px <= o.x + o.w && py >= o.y && py <= o.y + o.h)) hit++;
    }
  }
  return hit / (n * n);
}
const nearEdge = (r: Rect): boolean => r.x < EDGE || r.y < EDGE || r.x + r.w > IMG_W - EDGE || r.y + r.h > IMG_H - EDGE;

/** the area of a tap for a difference: the things that differ (both pictures), at least 56 px each way, kept inside the picture */
function tapRect(a: Item | null, b: Item | null): Rect {
  const rs = [a, b].filter((x): x is Item => !!x).map(rectOf);
  const x0 = Math.min(...rs.map((r) => r.x)), y0 = Math.min(...rs.map((r) => r.y));
  const x1 = Math.max(...rs.map((r) => r.x + r.w)), y1 = Math.max(...rs.map((r) => r.y + r.h));
  const w = Math.max(x1 - x0, MIN_TAP), h = Math.max(y1 - y0, MIN_TAP);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return { x: Math.min(IMG_W - w, Math.max(0, cx - w / 2)), y: Math.min(IMG_H - h, Math.max(0, cy - h / 2)), w, h };
}
const center = (r: Rect): [number, number] => [r.x + r.w / 2, r.y + r.h / 2];
/** 0: the upper half of the picture, 1: the lower */
const halfOf = (r: Rect): number => (center(r)[1] < IMG_H / 2 ? 0 : 1);
const quarter = (r: Rect): number => {
  const [cx, cy] = center(r);
  return (cx < IMG_W / 2 ? 0 : 1) + (cy < IMG_H / 2 ? 0 : 2);
};

function mainHue(it: Item, sq: SquishyPick[]): number | null {
  if (it.tint) return tintHue(it.tint);
  if (it.colors && it.sq) {
    const p = sq.find((x) => x.id === it.sq);
    if (!p) return null;
    // the colour of the main part is the colour of the same place in the list of colours
    const k = p.colors.findIndex((c) => c[0] === p.main[0] && c[1] === p.main[1] && c[2] === p.main[2]);
    return rgbToHsl(it.colors[Math.max(0, k)]).h;
  }
  return null;
}

// ---------------------------------------------------------------- making a picture
function fill(rng: Rng, scene: Scene, squishies: SquishyPick[]): Item[] {
  const items: Item[] = [];
  const usedKinds = new Set<string>();
  const usedFamilies = new Set<string>();
  const usedSq = new Set<string>();
  for (const slot of scene.slots) {
    // the height that a thing has here: a small thing is a share of the height of the ones who sit (they are placed before it, in the order of the places); the ones who sit have the height of their place
    let want: number | null = null;
    if (slot.ratio) {
      const seated = items.filter((i) => i.slot.startsWith('sit'));
      const mean = seated.reduce((a, i) => a + i.h, 0) / Math.max(1, seated.length);
      want = mean * (slot.ratio[0] + 0.02 + rng() * (slot.ratio[1] - slot.ratio[0] - 0.04));
    } else if (slot.sameHeight) want = slot.h;
    const fits = (kind: string): boolean => want === null || fitHeight(slot, kind, want) !== null;
    const place = (kind: string): { x: number; y: number; w: number; h: number } => (want === null ? fitItem(slot, kind, scaleFor(slot, rng)) : fitHeight(slot, kind, want)!);
    if (slot.pool === 'squish') {
      const free = squishies.filter((s) => !usedSq.has(s.id) && !usedKinds.has(`sq:${s.shape}`) && fits(`sq:${s.shape}`));
      if (!free.length) continue;
      const s = pick(rng, free);
      usedSq.add(s.id);
      usedKinds.add(`sq:${s.shape}`);
      items.push({ slot: slot.id, kind: `sq:${s.shape}`, sq: s.id, colors: s.colors.map((c) => [...c] as RGB), layer: slot.layer, ...place(`sq:${s.shape}`) });
      continue;
    }
    const pool = scene.pools[slot.pool].filter((k) => !usedFamilies.has(ASSETS[k].family) && fits(k));
    const kind = pick(rng, pool);
    usedKinds.add(kind);
    usedFamilies.add(ASSETS[kind].family);
    const it: Item = { slot: slot.id, kind, layer: slot.layer, ...place(kind) };
    if (ASSETS[kind].white) it.tint = pick(rng, TINTS);
    items.push(it);
  }
  return items;
}

interface Option { type: DiffType; slot: string; a: Item; b: Item | null }

/** every difference that a slot could have in this picture */
function options(rng: Rng, scene: Scene, a: Item[], level: Level, squishies: SquishyPick[]): Option[] {
  const out: Option[] = [];
  const kindsUsed = new Set(a.map((i) => i.kind));
  const familiesUsed = new Set(a.map((i) => ASSETS[i.kind]?.family));
  for (const it of a) {
    const slot = scene.slots.find((s) => s.id === it.slot)!;
    // fineness 1 and 2: only the big things change; the food and the toy from 3
    if (slot.size === 'small' && level.fineness < 3) continue;
    out.push({ type: 'missing', slot: it.slot, a: it, b: null });
    // another thing of another family, not already in the picture
    if (slot.pool !== 'squish') {
      const own = ASSETS[it.kind].family;
      // a small food is swapped only for a food of a clearly different colour; a small toy, for a toy painted a different colour
      const alts = scene.pools[slot.pool].filter((k) => ASSETS[k].family !== own && !familiesUsed.has(ASSETS[k].family) && !kindsUsed.has(k) && (slot.size !== 'small' || !ASSETS[it.kind].tone || tonesClear(ASSETS[it.kind].tone, ASSETS[k].tone)) && (!slot.sameHeight || fitHeight(slot, k, it.h) !== null));
      for (const k of shuffle(rng, alts).slice(0, 3)) {
        const b: Item = { slot: it.slot, kind: k, layer: it.layer, ...(slot.sameHeight ? fitHeight(slot, k, it.h)! : fitItem(slot, k, scaleFor(slot, rng))) };
        if (ASSETS[k].white) {
          const far = it.tint ? TINTS.filter((t) => hueDiff(tintHue(it.tint!), tintHue(t)) >= MIN_HUE) : TINTS;
          b.tint = pick(rng, far);
        }
        out.push({ type: 'swap', slot: it.slot, a: it, b });
      }
    } else {
      // a squishy is swapped for another squishy of another mold (a different picture of the same pool)
      const alts = squishies.filter((s) => !kindsUsed.has(`sq:${s.shape}`) && !a.some((x) => x.sq === s.id) && (!slot.sameHeight || fitHeight(slot, `sq:${s.shape}`, it.h) !== null));
      for (const s of shuffle(rng, alts).slice(0, 2)) out.push({ type: 'swap', slot: it.slot, a: it, b: { slot: it.slot, kind: `sq:${s.shape}`, sq: s.id, colors: s.colors.map((c) => [...c] as RGB), layer: it.layer, ...(slot.sameHeight ? fitHeight(slot, `sq:${s.shape}`, it.h)! : fitItem(slot, `sq:${s.shape}`, scaleFor(slot, rng))) } });
    }
    if (level.fineness >= 2) {
      if (it.tint) {
        const h0 = tintHue(it.tint);
        for (const t of shuffle(rng, TINTS.filter((t) => hueDiff(h0, tintHue(t)) >= MIN_HUE)).slice(0, 2)) out.push({ type: 'color', slot: it.slot, a: it, b: { ...it, tint: t } });
      } else if (it.sq && it.colors) {
        const p = squishies.find((s) => s.id === it.sq);
        if (p && recolorable(p.main)) {
          const h0 = rgbToHsl(p.main).h;
          for (const turn of shuffle(rng, [90, 120, 150, 180, 210, 240, 270]).slice(0, 2)) {
            const colors = turnColors(it.colors, turn);
            const k = Math.max(0, p.colors.findIndex((c) => c[0] === p.main[0] && c[1] === p.main[1] && c[2] === p.main[2]));
            if (hueDiff(h0, rgbToHsl(colors[k]).h) >= MIN_HUE) out.push({ type: 'color', slot: it.slot, a: it, b: { ...it, colors } });
          }
        }
      }
    }
  }
  return out;
}

const area = (i: Item): number => i.w * i.h;

/** one try with one stream of random numbers: the things, then the differences; null when this try has no way to give `count` fair differences */
function attemptOnce(rng: Rng, scene: Scene, level: Level, squishies: SquishyPick[]): { a: Item[]; b: Item[]; diffs: Diff[] } | null {
  const a = fill(rng, scene, squishies);
  const opts = options(rng, scene, a, level, squishies);
  // the finer the level, the smaller the things that are changed (still never under the tap area)
  const weight = (o: Option): number => rng() * (level.fineness >= 3 ? 1 + 600000 / Math.max(2000, area(o.a)) : 1);
  const ordered = opts.map((o) => ({ o, w: weight(o) })).sort((p, q) => q.w - p.w).map((x) => x.o);
  const chosen: Diff[] = [];
  const bFor = (list: Option[]): Item[] => {
    const bySlot = new Map(list.map((o) => [o.slot, o]));
    const out: Item[] = [];
    for (const it of a) {
      const o = bySlot.get(it.slot);
      if (!o) out.push({ ...it });
      else if (o.b) out.push({ ...o.b });
    }
    return out;
  };
  const taken: Option[] = [];
  /** one more difference, if it keeps every rule with the ones that are already chosen */
  const admit = (o: Option): boolean => {
    if (taken.length >= level.count || taken.some((t) => t.slot === o.slot)) return false;
    const rect = tapRect(o.a, o.b);
    if (nearEdge(rectOf(o.a)) || (o.b && nearEdge(rectOf(o.b)))) return false;
    if (chosen.some((d) => Math.hypot(center(d.rect)[0] - center(rect)[0], center(d.rect)[1] - center(rect)[1]) < MIN_APART)) return false;
    if (chosen.filter((d) => quarter(d.rect) === quarter(rect)).length >= MAX_PER_QUARTER) return false;
    const b = bFor([...taken, o]);
    if (covered(o.a, a) > MAX_COVER) return false;
    if (o.b && covered(b.find((x) => x.slot === o.slot)!, b) > MAX_COVER) return false;
    taken.push(o);
    chosen.push({ type: o.type, slot: o.slot, rect, a: { ...o.a }, b: o.b ? { ...o.b } : null });
    return true;
  };
  // three or more: one in the upper half and one in the lower half first, then the rest
  if (level.count >= 3) {
    for (const half of [0, 1]) for (const o of ordered) if (halfOf(tapRect(o.a, o.b)) === half && admit(o)) break;
  }
  for (const o of ordered) if (taken.length < level.count) admit(o);
  if (chosen.length < level.count) return null;
  return { a, b: bFor(taken), diffs: chosen };
}

/**
 * A fair picture for the seed. The same seed, scene and level always give the same picture (and the same `attempts`). A try that breaks a rule of fairness is thrown away and the next
 * try is made (the attempt number goes into the seed of the random numbers); `attempts` is how many tries it took (1: the first was fair).
 */
/** the most differences that this scene holds */
export const maxDiffsOf = (scene: Scene): number => Math.min(MAX_COUNT, scene.maxDiffs ?? MAX_COUNT);

export function generate(seed: number, sceneId: string, level: Level, squishies: SquishyPick[], maxAttempts = 400): Picture {
  const scene = sceneById(sceneId);
  const lv: Level = { count: Math.max(MIN_COUNT, Math.min(maxDiffsOf(scene), Math.round(level.count))), fineness: Math.max(1, Math.min(4, Math.round(level.fineness))) };
  let last: Picture | null = null;
  for (let n = 1; n <= maxAttempts; n++) {
    const r = attemptOnce(attemptRng(seed, n), scene, lv, squishies);
    if (!r) continue;
    const pic: Picture = { seed, attempts: n, scene: scene.id, level: lv, ...r };
    if (audit(pic, squishies).length === 0) return pic;
    last = pic;
  }
  if (last) return last;
  // no fair picture with so many differences in this scene: the biggest count that works (the scene is planned for 3 to 5)
  if (lv.count > MIN_COUNT) return generate(seed, sceneId, { ...lv, count: lv.count - 1 }, squishies, maxAttempts);
  throw new Error(`no fair picture for seed ${seed}`);
}

/** how many of the tries were thrown away (for the report): the attempts of a picture minus the one that was kept */
export const rejected = (p: Picture): number => p.attempts - 1;

// ---------------------------------------------------------------- the check
/** Everything that SPEC 6 asks, looked at on the finished picture. An empty list: the picture is fair. */
export function audit(p: Picture, squishies: SquishyPick[] = []): string[] {
  const bad: string[] = [];
  const scene = sceneById(p.scene);
  if (p.diffs.length !== p.level.count) bad.push(`count ${p.diffs.length} is not ${p.level.count}`);
  // the two pictures are the same except for the differences, slot by slot
  const bySlotA = new Map(p.a.map((i) => [i.slot, i]));
  const bySlotB = new Map(p.b.map((i) => [i.slot, i]));
  const diffSlots = new Set(p.diffs.map((d) => d.slot));
  if (diffSlots.size !== p.diffs.length) bad.push('two differences in one place');
  for (const s of scene.slots) {
    const ia = bySlotA.get(s.id), ib = bySlotB.get(s.id);
    if (!diffSlots.has(s.id) && JSON.stringify(ia ?? null) !== JSON.stringify(ib ?? null)) bad.push(`the places ${s.id} differ and are not a difference`);
  }
  for (const d of p.diffs) {
    const ia = bySlotA.get(d.slot) ?? null, ib = bySlotB.get(d.slot) ?? null;
    if (JSON.stringify(ia) !== JSON.stringify(d.a) || JSON.stringify(ib) !== JSON.stringify(d.b)) bad.push(`${d.slot}: the difference is not what the pictures hold`);
    if (!d.a) bad.push(`${d.slot}: nothing in the first picture`);
    // the area of the tap
    if (d.rect.w < MIN_TAP - 1e-6 || d.rect.h < MIN_TAP - 1e-6) bad.push(`${d.slot}: the tap area is under 56 px`);
    if (d.rect.x < -1e-6 || d.rect.y < -1e-6 || d.rect.x + d.rect.w > IMG_W + 1e-6 || d.rect.y + d.rect.h > IMG_H + 1e-6) bad.push(`${d.slot}: the tap area is out of the picture`);
    // seen: not covered by more than 30% in either picture, and not near the edge
    for (const [it, list] of [[d.a, p.a], [d.b, p.b]] as const) {
      if (!it) continue;
      if (covered(it, list) > MAX_COVER + 1e-9) bad.push(`${d.slot}: covered more than 30%`);
      if (nearEdge(rectOf(it))) bad.push(`${d.slot}: nearer than 8 px to the edge`);
    }
    if (d.type === 'missing' && d.b) bad.push(`${d.slot}: missing but there is a thing in the second picture`);
    if (d.type === 'swap') {
      if (!d.b) bad.push(`${d.slot}: a swap with nothing`);
      else if (d.a && (ASSETS[d.a.kind].family === ASSETS[d.b.kind].family || d.a.kind === d.b.kind)) bad.push(`${d.slot}: swapped for a thing of the same family`);
    }
    if (d.type === 'color' && d.a && d.b) {
      const ha = mainHue(d.a, squishies), hb = mainHue(d.b, squishies);
      if (d.a.kind !== d.b.kind) bad.push(`${d.slot}: a colour change that changes the thing`);
      if (ha === null || hb === null || hueDiff(ha, hb) < MIN_HUE) bad.push(`${d.slot}: the colour is not 60 degrees away`);
    }
  }
  // the size of what changes: the big things from fineness 1, the small ones only from 3; a small thing is not drawn under 48 px
  for (const d of p.diffs) {
    const slot = scene.slots.find((x) => x.id === d.slot);
    if (!slot) continue;
    if (slot.size === 'small' && p.level.fineness < 3) bad.push(`${d.slot}: a small thing changed at fineness ${p.level.fineness}`);
    if (slot.size === 'small' && d.type === 'swap' && d.a && d.b) {
      if (ASSETS[d.a.kind].tone && !tonesClear(ASSETS[d.a.kind].tone, ASSETS[d.b.kind].tone)) bad.push(`${d.slot}: foods of a near colour swapped`);
      if (d.a.tint && d.b.tint && hueDiff(tintHue(d.a.tint), tintHue(d.b.tint)) < MIN_HUE) bad.push(`${d.slot}: toys of a near colour swapped`);
    }
  }
  // the layout: the food and the toy are 45% to 55% of the height of the ones who sit, in both pictures; nothing covers more than 15% of one who sits, and his face (the upper third) is never covered
  for (const list of [p.a, p.b]) {
    const seated = list.filter((i) => i.slot.startsWith('sit'));
    const mean = seated.reduce((x, i) => x + i.h, 0) / Math.max(1, seated.length);
    for (const it of list) {
      const slot = scene.slots.find((x) => x.id === it.slot);
      if (slot?.ratio && mean > 0 && (it.h < SMALL_RATIO[0] * mean - 1e-6 || it.h > SMALL_RATIO[1] * mean + 1e-6)) bad.push(`${it.slot}: its height is not 45-55% of the one who sits`);
    }
    for (const it of seated) {
      if (covered(it, list) > SEAT_COVER + 1e-9) bad.push(`${it.slot}: covered more than 15%`);
      if (coveredIn({ x: it.x, y: it.y, w: it.w, h: it.h / 3 }, it, list) > 0) bad.push(`${it.slot}: the face is covered`);
    }
    // the corner is seen whole, and nothing overlaps the toy and the corner
    const corner = list.find((i) => i.slot === 'corner');
    if (corner && covered(corner, list) > 0) bad.push('the corner is covered');
    const toy = list.find((i) => i.slot === 'toy');
    if (corner && toy && inter(rectOf(corner), rectOf(toy)) > 0) bad.push('the toy and the corner overlap');
  }
  // spread: with three or more, one in the upper half and one in the lower half
  if (p.diffs.length >= 3) {
    if (!p.diffs.some((d) => halfOf(d.rect) === 0)) bad.push('no difference in the upper half');
    if (!p.diffs.some((d) => halfOf(d.rect) === 1)) bad.push('no difference in the lower half');
  }
  // apart and spread
  for (let i = 0; i < p.diffs.length; i++) {
    for (let j = i + 1; j < p.diffs.length; j++) {
      const [ax, ay] = center(p.diffs[i].rect), [bx, by] = center(p.diffs[j].rect);
      if (Math.hypot(ax - bx, ay - by) < MIN_APART - 1e-6) bad.push(`${p.diffs[i].slot} and ${p.diffs[j].slot} are under 60 px apart`);
    }
  }
  for (let q = 0; q < 4; q++) if (p.diffs.filter((d) => quarter(d.rect) === q).length > MAX_PER_QUARTER) bad.push(`more than two in quarter ${q}`);
  return bad;
}

/** the circle that goes round a difference that was found: as big as the things that differ, at most 40% of the width of the picture, and always inside the picture (its middle is moved in if it must be) */
export function ringOf(d: Diff): { cx: number; cy: number; r: number } {
  const rs = [d.a, d.b].filter((x): x is Item => !!x).map(rectOf);
  const x0 = Math.min(...rs.map((r) => r.x)), y0 = Math.min(...rs.map((r) => r.y));
  const x1 = Math.max(...rs.map((r) => r.x + r.w)), y1 = Math.max(...rs.map((r) => r.y + r.h));
  const r = Math.min(RING_MAX / 2 - RING_PAD, Math.max(46, Math.hypot(x1 - x0, y1 - y0) / 2 + 14));
  const m = r + RING_PAD;
  return { cx: Math.min(IMG_W - m, Math.max(m, (x0 + x1) / 2)), cy: Math.min(IMG_H - m, Math.max(m, (y0 + y1) / 2)), r };
}

/** the difference that a tap at (x, y) of the scene finds, among the ones that are not found yet (the nearest middle when areas overlap); null: nothing */
export function hitDiff(p: Picture, x: number, y: number, found: ReadonlySet<number>): number {
  let best = -1;
  let bestD = Infinity;
  p.diffs.forEach((d, i) => {
    if (found.has(i)) return;
    const r = d.rect;
    if (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) return;
    const [cx, cy] = center(r);
    const dist = Math.hypot(cx - x, cy - y);
    if (dist < bestD) {
      bestD = dist;
      best = i;
    }
  });
  return best;
}
export { center as rectCenter, quarter as rectQuarter, halfOf as rectHalf };
