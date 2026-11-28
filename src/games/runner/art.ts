/**
 * The pictures of the chase (public/runner/items/*.webp and public/runner/bg/*.webp, made by scripts/runner-art.py from the sheets of assets/runner-raw).
 * Each item is trimmed to what is drawn and made smaller once, so that a frame is only `drawImage` of a small canvas. Until they are loaded the plain shapes of render.ts are used.
 */
const base = (): string => import.meta.env?.BASE_URL ?? '/';

export interface World {
  id: string;
  bg: string;
  /** where the horizon is in the picture (0..1 of its height) */
  hz: number;
  /** the road: the light and the dark band, and the line between the lanes */
  road: [string, string];
  line: string;
  /** the colour of the band of ground at the sides (under the picture, so that nothing is empty when the screen is wider than the picture) */
  ground: string;
  /** the kerbs of the road: two colours in stripes, and the little things scattered on the road (pebbles, sprinkles, shells) */
  curb: [string, string];
  speck: string[];
}
export const WORLDS: World[] = [
  { id: 'carnival', bg: 'bg-runner-carnival', hz: 0.505, road: ['#f4dca6', '#efd196'], line: 'rgba(255,255,255,.75)', ground: '#9ad98a', curb: ['#ff5d8f', '#fff6e0'], speck: ['#d9b878', '#fff0c4'] },
  { id: 'candy', bg: 'bg-runner-candy', hz: 0.462, road: ['#ffd6e6', '#ffc7de'], line: 'rgba(255,255,255,.8)', ground: '#ffc4d8', curb: ['#ff8fc0', '#fff3a8'], speck: ['#ff7aa8', '#7fe0ff', '#ffe066', '#b79cff'] },
  { id: 'beach', bg: 'bg-runner-beach', hz: 0.468, road: ['#e9c383', '#e0b573'], line: 'rgba(255,255,255,.7)', ground: '#f2d9a6', curb: ['#2bb7d9', '#ffffff'], speck: ['#c99a55', '#fff2d8', '#ff9f80'] },
];

/** the lollipop tree, tent, lamp, tree, flags, booth, cotton tree, signpost and balloon stand, and how tall each is (in lanes) */
export const DECOR: { id: string; h: number }[] = [
  { id: 'lollitree', h: 2.1 }, { id: 'tent', h: 1.6 }, { id: 'lamp', h: 2.4 }, { id: 'tree', h: 2.4 }, { id: 'flags', h: 2.2 },
  { id: 'booth', h: 1.5 }, { id: 'cottontree', h: 2.1 }, { id: 'signpost', h: 1.5 }, { id: 'balloonstand', h: 1.3 },
];
/** the low obstacles (cleared by a jump) and the tall ones, with their height as a share of the height of the squishy: a low one is half of it at the most, a tall one is far above it */
export const LOW: { id: string; h: number }[] = [
  { id: 'crate', h: 0.42 }, { id: 'barrier', h: 0.4 }, { id: 'haybale', h: 0.42 }, { id: 'gifts', h: 0.48 }, { id: 'puddle', h: 0.2 }, { id: 'bushes', h: 0.4 },
];
export const TALL: { id: string; h: number }[] = [{ id: 'cart', h: 1.55 }, { id: 'drums', h: 1.75 }, { id: 'pillar', h: 1.9 }];

export interface Art {
  items: Record<string, HTMLCanvasElement>;
  bg: Record<string, HTMLImageElement>;
  /** the round sign of the gate (fractions of the picture): where the number is drawn */
  sign: { cx: number; cy: number; r: number };
}

const loadImage = (url: string): Promise<HTMLImageElement | null> =>
  new Promise((ok) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => ok(null);
    im.src = url;
  });

/** trimmed to its alpha and at most `max` px on the long side */
export function trimmed(im: HTMLImageElement, max: number): HTMLCanvasElement {
  const c0 = document.createElement('canvas');
  c0.width = im.naturalWidth;
  c0.height = im.naturalHeight;
  const g0 = c0.getContext('2d', { willReadFrequently: true })!;
  g0.drawImage(im, 0, 0);
  const d = g0.getImageData(0, 0, c0.width, c0.height).data;
  let x0 = c0.width, y0 = c0.height, x1 = 0, y1 = 0;
  for (let i = 3; i < d.length; i += 4) {
    if (d[i] > 24) {
      const p = (i - 3) / 4;
      const x = p % c0.width, y = (p / c0.width) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(c0, x0, y0, w, h, 0, 0, c.width, c.height);
  return c;
}

/** the round sign of the gate: the plain light yellow disc */
function findSign(c: HTMLCanvasElement): { cx: number; cy: number; r: number } {
  const d = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data;
  let sx = 0, sy = 0, n = 0, x0 = c.width, x1 = 0;
  for (let y = 0; y < c.height * 0.5; y++) {
    for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4;
      if (d[i + 3] > 200 && d[i] > 225 && d[i + 1] > 205 && d[i + 2] > 120 && d[i + 2] < 215) {
        sx += x;
        sy += y;
        n++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
      }
    }
  }
  if (n < 50) return { cx: 0.5, cy: 0.18, r: 0.17 };
  return { cx: sx / n / c.width, cy: sy / n / c.height, r: ((x1 - x0) / 2 / c.width) * 0.86 };
}

const ITEMS = ['crate', 'barrier', 'haybale', 'gifts', 'puddle', 'bushes', 'cart', 'drums', 'pillar', 'gate', 'finish', 'star', 'balloons', 'magnet', 'shield', 'boost', 'heart', 'run1', 'run2', 'laugh', 'surprised', 'sorry', 'wave', 'flyaway', 'oneballoon', ...DECOR.map((d) => d.id)];

const yieldToMain = (): Promise<void> => new Promise((ok) => setTimeout(ok, 0));

export async function loadArt(world: World = WORLDS[0]): Promise<Art> {
  const items: Record<string, HTMLCanvasElement> = {};
  const bg: Record<string, HTMLImageElement> = {};
  await Promise.all([
    ...ITEMS.map(async (id) => {
      const im = await loadImage(`${base()}runner/items/${id}.webp`);
      if (im) {
        // one picture at a time, with a breath in between: the loading mark on the screen keeps turning
        await yieldToMain();
        items[id] = trimmed(im, id === 'finish' || id === 'gate' ? 512 : 256);
      }
    }),
    (async () => {
      const im = await loadImage(`${base()}runner/bg/${world.bg}.webp`);
      if (im) bg[world.id] = im;
    })(),
  ]);
  return { items, bg, sign: items.gate ? findSign(items.gate) : { cx: 0.5, cy: 0.18, r: 0.17 } };
}
