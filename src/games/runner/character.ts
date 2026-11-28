/**
 * The runner: a squishy of the workshop, drawn once at the start of a run from the same saved-data format as every squishy: from behind (no face, no decorations) while it runs,
 * and with its face when it turns round at the finish line.
 * The picture from behind: an animal has its own (`shapes/<id>-back.webp` and its part map, made by scripts/squishy-art.py: `loadBackShape`); the nine sweets are the same from
 * behind, so they use the front picture with no face. Until the pictures of the backs exist, an animal cannot run: the prototype runs the ready-made cat (a donut when the pictures are missing).
 */
import { ANIMALS, loadBackShape, loadShape, originalColors, type Loaded } from '../squishy/shapes';
import { newSquishy, type SquishyData } from '../squishy/save';
import { drawSquishy } from '../squishy/squishy';
import { anchorOf, place as placeFront, placeBack } from '../../lobby/carnival/dress';

const base = (): string => import.meta.env?.BASE_URL ?? '/';
const loadImg = (url: string): Promise<HTMLImageElement | null> =>
  new Promise((ok) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => ok(null);
    im.src = url;
  });

/** the ready-made runner of the prototype: a donut (round, the same from every side) */
export const readyRunner = (): SquishyData => ({ ...newSquishy('cat'), colors: originalColors('cat'), name: 'חתול' });
/** a sweet that needs no picture from behind: the fallback when an animal has none */
export const fallbackRunner = (): SquishyData => ({ ...newSquishy('donut'), colors: originalColors('donut'), name: 'סופגנייה' });

const isAnimal = (shape: string): boolean => (ANIMALS as readonly string[]).includes(shape);

/** can this squishy run now? A sweet always can; an animal only when its picture from behind exists. */
export async function canRun(d: SquishyData): Promise<boolean> {
  return !isAnimal(d.shape) || !!(await loadBackShape(d.shape));
}

/** two pictures cropped to the shape: [from behind, from the front] */
/**
 * `scale` is the pixel ratio of the screen (up to 2): the pictures are made 512 px on the long side times it, so that they are as sharp as the gates and the rest (the squishy picture
 * itself is 512 px, and is never made smaller before it is drawn on the screen).
 */
export async function drawRunner(d: SquishyData = readyRunner(), accessories: string[] = [], scale = 1): Promise<{ back: HTMLCanvasElement; front: HTMLCanvasElement; shape: string; foot: { rgb: [number, number, number]; lx: number } }> {
  if (!(await canRun(d))) d = fallbackRunner();
  const anchors = anchorOf(`shape:${d.shape}${isAnimal(d.shape) && (await loadBackShape(d.shape)) ? '-back' : ''}`);
  const frontAnchors = anchorOf(`shape:${d.shape}`);
  const sprites = new Map<string, HTMLImageElement | null>(await Promise.all(accessories.map(async (id) => [id, await loadImg(`${base()}park/items/${id}.webp`)] as const)));
  const front = await loadShape(d.shape);
  const behind: Loaded = (isAnimal(d.shape) && (await loadBackShape(d.shape))) || front;
  const big = document.createElement('canvas');
  big.width = big.height = 512;
  const g0 = big.getContext('2d', { willReadFrequently: true })!;
  // a bigger sheet to dress on: a hat or a crown stands out of the 512 picture
  const PADX = 160;
  const work = document.createElement('canvas');
  work.width = work.height = 512 + 2 * PADX;
  const g = work.getContext('2d', { willReadFrequently: true })!;
  /** the accessories on the picture: on the back (placeBack: the cape over the body) or on the front (the same places as in the carnival, hats and the rest; the cape is behind the body there) */
  const dress = (face: boolean): void => {
    for (const id of accessories) {
      const img = sprites.get(id);
      if (!img) continue;
      if (face) {
        // the front, with the face: the cape behind, the rest in front (drawn simply on top here: a front cape would hide the body, so it is left out)
        if (id === 'cape') continue;
        const p = placeFront(id, frontAnchors);
        if (p) g.drawImage(img, PADX + (p.u - p.s / 2) * 512, PADX + (p.v - p.s / 2) * 512, p.s * 512, p.s * 512);
      } else {
        const p = placeBack(id, anchors);
        if (p) g.drawImage(img, PADX + (p.u - p.s / 2) * 512, PADX + (p.v - p.s / 2) * 512, p.s * 512, p.s * 512);
      }
    }
  };
  const crop = (loaded: Loaded, face: boolean): HTMLCanvasElement => {
    drawSquishy(g0, loaded, d, face ? { face: 'open' } : { noFace: true, noDecor: true });
    g.clearRect(0, 0, work.width, work.height);
    g.drawImage(big, PADX, PADX);
    dress(face);
    // the box of what is drawn now (the accessories may stand out of the shape)
    const WS = work.width;
    const px = g.getImageData(0, 0, WS, WS).data;
    let x0 = WS, y0 = WS, x1 = 0, y1 = 0;
    for (let i = 3; i < px.length; i += 4) {
      if (px[i] > 40) {
        const p = (i - 3) / 4;
        const x = p % WS, y = (p / WS) | 0;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    const c = document.createElement('canvas');
    // at least 512 px on the long side, times the pixel ratio of the screen (up to 2)
    const k = (512 * Math.min(2, Math.max(1, scale))) / Math.max(x1 - x0 + 1, y1 - y0 + 1);
    c.width = Math.max(1, Math.round((x1 - x0 + 1) * k));
    c.height = Math.max(1, Math.round((y1 - y0 + 1) * k));
    const cg = c.getContext('2d')!;
    cg.imageSmoothingQuality = 'high';
    cg.drawImage(work, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, c.width, c.height);
    return c;
  };
  const back = crop(behind, false);
  // the colour at the bottom of the body (the average of what is opaque in the lowest third), for the paws that are drawn in code
  const bg = back.getContext('2d')!;
  const hh = Math.max(1, Math.round(back.height / 3));
  const px = bg.getImageData(0, back.height - hh, back.width, hh).data;
  // the colour of the body, not the average (a tail or a belly of another colour would make it muddy): the most common colour, in buckets of 32 levels, then the average inside it
  const bucket = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] > 200) {
      const k = ((px[i] >> 5) << 6) | ((px[i + 1] >> 5) << 3) | (px[i + 2] >> 5);
      const e = bucket.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
      e.n++;
      e.r += px[i];
      e.g += px[i + 1];
      e.b += px[i + 2];
      bucket.set(k, e);
    }
  }
  let top: { n: number; r: number; g: number; b: number } | null = null;
  for (const e of bucket.values()) if (!top || e.n > top.n) top = e;
  const rgb: [number, number, number] = top ? [top.r / top.n, top.g / top.n, top.b / top.n] : [200, 160, 120];
  // where the paws stand: an animal sits on its hind legs (a little further apart), the sweets have no legs
  return { back, front: crop(front, true), shape: d.shape, foot: { rgb, lx: isAnimal(d.shape) ? 0.3 : 0.36 } };
}
