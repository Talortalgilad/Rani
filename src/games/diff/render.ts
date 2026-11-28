/**
 * Draws one picture of "What changed?" on a canvas: the background of the scene (the picture that was made for it, with the blanket in it; without that file, a part of the background of the
 * chase and a blanket drawn by the code), and the things from the back to the front, each with a small shadow where it stands. The scene is 1000 x 750 units and the canvas is any size of the same
 * shape. The two pictures are drawn by this same function from two lists of things, so that outside the differences they are the same, pixel by pixel.
 */
import { spriteOf, type DiffArt } from './art';
import { drawOrder, IMG_W, type Item, type Scene } from './gen';

export interface Entry { item: Item; alpha?: number; scale?: number }

/** the blanket of the code (only when the scene has no picture of its own): a trapezoid with a check of two colours, with a soft shadow under it */
function drawBlanket(g: CanvasRenderingContext2D, k: number, b: Scene['blanket']): void {
  const [t0, ty, t1] = [b.top[0], b.top[1], b.top[2]];
  const [b0, by, b1] = [b.bottom[0], b.bottom[1], b.bottom[2]];
  g.save();
  g.scale(k, k);
  g.fillStyle = 'rgba(40,80,40,.22)';
  g.beginPath();
  g.moveTo(t0 - 8, ty + 10);
  g.lineTo(t1 + 8, ty + 10);
  g.lineTo(b1 + 14, by + 12);
  g.lineTo(b0 - 14, by + 12);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(t0, ty);
  g.lineTo(t1, ty);
  g.lineTo(b1, by);
  g.lineTo(b0, by);
  g.closePath();
  g.clip();
  g.fillStyle = b.colors[1];
  g.fillRect(0, ty, 1000, by - ty);
  g.fillStyle = b.colors[0];
  let y = ty;
  let row = 0;
  while (y < by) {
    const u = (y - ty) / (by - ty);
    const h = 22 + u * 30;
    const wRow = t1 - t0 + u * (b1 - b0 - (t1 - t0));
    const n = Math.round(wRow / 56);
    const cw = wRow / n;
    const x0 = t0 + (b0 - t0) * u;
    for (let i = row % 2; i < n; i += 2) g.fillRect(x0 + i * cw, y, cw, h);
    y += h;
    row++;
  }
  g.restore();
}

export function drawScene(g: CanvasRenderingContext2D, art: DiffArt, W: number, H: number, entries: Entry[]): void {
  const k = W / IMG_W;
  const s = art.scene;
  g.save();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#9ad98a';
  g.fillRect(0, 0, W, H);
  if (art.bg && art.dedicated) g.drawImage(art.bg, 0, 0, W, H);
  else {
    if (art.bg) {
      const [cx, cy, cw, ch] = s.bg.crop;
      g.drawImage(art.bg, cx, cy, cw, ch, 0, 0, W, H);
    }
    drawBlanket(g, k, s.blanket);
  }
  g.restore();
  // the things, from the back to the front
  const order = drawOrder(entries.map((e) => e.item));
  for (const it of order) {
    const e = entries.find((x) => x.item === it)!;
    const spr = spriteOf(art, it);
    if (!spr) continue;
    const sc = e.scale ?? 1;
    const w = it.w * k * sc, h = it.h * k * sc;
    const cx = (it.x + it.w / 2) * k, bottom = (it.y + it.h) * k;
    g.save();
    if (e.alpha !== undefined) g.globalAlpha = e.alpha;
    // a soft shadow where it stands (inside its own box, so that a change of the thing is the only change of the picture); what is in the sky has none
    if (s.slots.find((x) => x.id === it.slot)?.shadow !== false) {
      const ry = Math.min(h * 0.07, 9 * k);
      g.fillStyle = 'rgba(40,70,40,.26)';
      g.beginPath();
      g.ellipse(cx, bottom - ry, w * 0.4, ry, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.drawImage(spr, cx - w / 2, bottom - h, w, h);
    g.restore();
  }
}
