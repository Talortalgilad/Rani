/**
 * The pictures of "What changed?": every thing is cut to its real box (assets.json), painted if it is a white thing or a squishy with its own colours, and kept as a small canvas, so that a
 * picture of the scene is only `drawImage` of what is already made. Nothing here is drawn in a frame.
 */
import { loadShape } from '../squishy/shapes';
import { drawSquishy } from '../squishy/squishy';
import { newSquishy } from '../squishy/save';
import { ASSETS, hexToRgb, sceneById, type Item, type Scene } from './gen';

const base = (): string => import.meta.env?.BASE_URL ?? '/';
const loadImg = (url: string): Promise<HTMLImageElement | null> =>
  new Promise((ok) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => ok(null);
    im.src = url;
  });
const MAX = 320;

export interface DiffArt {
  scene: Scene;
  bg: HTMLImageElement | null;
  /** the background is the picture that was made for the scene (the blanket is in it): the blanket of the code is not drawn */
  dedicated: boolean;
  /** the cut pictures of what is not painted (by id), and the cache of the painted ones */
  raw: Map<string, HTMLCanvasElement>;
  painted: Map<string, HTMLCanvasElement>;
  /** the shapes of the squishies (the part maps) that were asked for */
  shapes: Map<string, Awaited<ReturnType<typeof loadShape>>>;
  extra: Record<string, HTMLImageElement | null>;
}

function cut(im: HTMLImageElement | HTMLCanvasElement, bbox: [number, number, number, number]): HTMLCanvasElement {
  const W = 'naturalWidth' in im ? im.naturalWidth : im.width;
  const H = 'naturalHeight' in im ? im.naturalHeight : im.height;
  const sx = bbox[0] * W, sy = bbox[1] * H;
  const sw = (bbox[2] - bbox[0]) * W, sh = (bbox[3] - bbox[1]) * H;
  const k = Math.min(1, MAX / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * k));
  c.height = Math.max(1, Math.round(sh * k));
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

/** the pictures that a scene can use (the pools), cut and ready; the ones of the squishies are made when they are asked for */
export async function loadArt(sceneId: string): Promise<DiffArt> {
  const scene = sceneById(sceneId);
  const ids = [...new Set(Object.values(scene.pools).flat())];
  const raw = new Map<string, HTMLCanvasElement>();
  // the picture made for the scene, if its file is there; if not, a part of the background of the chase (and the blanket of the code)
  const ded = scene.bg.dedicated ? await loadImg(`${base()}${scene.bg.dedicated}`) : null;
  const [bg, ...ims] = await Promise.all([ded ? Promise.resolve(ded) : scene.bg.src ? loadImg(`${base()}${scene.bg.src}`) : Promise.resolve(null), ...ids.map((id) => loadImg(`${base()}${ASSETS[id].src}`))]);
  // one at a time with a breath in between, so that the mark of the loading keeps turning
  for (let i = 0; i < ids.length; i++) {
    const im = ims[i];
    if (im) raw.set(ids[i], cut(im, ASSETS[ids[i]].bbox));
    if (i % 6 === 5) await new Promise((ok) => setTimeout(ok, 0));
  }
  const extra: Record<string, HTMLImageElement | null> = { shovi: await loadImg(`${base()}runner/items/surprised.webp`), laugh: await loadImg(`${base()}runner/items/laugh.webp`) };
  return { scene, bg, dedicated: !!ded, raw, painted: new Map(), shapes: new Map(), extra };
}

/** a white thing painted with a colour: the colour is multiplied over it, so that the light and the shade stay, and the alpha is the one of the thing */
function paint(src: HTMLCanvasElement, hex: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d')!;
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'multiply';
  const [r, gg, b] = hexToRgb(hex);
  g.fillStyle = `rgb(${r},${gg},${b})`;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(src, 0, 0);
  return c;
}

/** the squishies that the items need are loaded (their part maps), once */
export async function prepareSquishies(art: DiffArt, items: Item[]): Promise<void> {
  for (const it of items) {
    if (!it.sq) continue;
    const shape = it.kind.slice(3);
    if (!art.shapes.has(shape)) art.shapes.set(shape, await loadShape(shape));
  }
}

/** the picture of a thing, ready to be drawn into the rectangle of the item (null while its picture is not there) */
export function spriteOf(art: DiffArt, it: Item): HTMLCanvasElement | null {
  if (it.sq && it.colors) {
    const key = `${it.kind}|${it.colors.map((c) => c.join(',')).join(';')}`;
    let c = art.painted.get(key);
    if (!c) {
      const shape = it.kind.slice(3);
      const loaded = art.shapes.get(shape);
      if (!loaded) return null;
      const big = document.createElement('canvas');
      big.width = big.height = 512;
      const d = { ...newSquishy(shape), colors: it.colors };
      drawSquishy(big.getContext('2d', { willReadFrequently: true })!, loaded, d, { face: 'open' });
      c = cut(big, ASSETS[it.kind].bbox);
      art.painted.set(key, c);
    }
    return c;
  }
  const raw = art.raw.get(it.kind);
  if (!raw) return null;
  if (!it.tint) return raw;
  const key = `${it.kind}|${it.tint}`;
  let c = art.painted.get(key);
  if (!c) {
    c = paint(raw, it.tint);
    art.painted.set(key, c);
  }
  return c;
}
