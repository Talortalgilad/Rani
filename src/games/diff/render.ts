/**
 * Draws one picture of "What changed?" on a canvas: the background of the scene (the picture that was made for it, with the blanket in it; without that file, a part of the background of the
 * chase and a blanket drawn by the code), and the things from the back to the front, each with a small shadow where it stands. The scene is 1000 x 750 units and the canvas is any size of the same
 * shape. The two pictures are drawn by this same function from two lists of things, so that outside the differences they are the same, pixel by pixel.
 */
import { spriteOf, type DiffArt } from './art';
import { drawOrder, IMG_W, type Item, type Scene } from './gen';

export interface Entry { item: Item; alpha?: number; scale?: number }

/** the blanket of the code (only when the scene has no picture of its own): a trapezoid with a check of two colours, with a soft shadow under it */
function drawBlanket(g: CanvasRenderingContext2D, k: number, b: NonNullable<Scene['blanket']>): void {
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


/** the cafe background, drawn by the code: a warm wall, two arched windows (the hanging decorations are in front of them), a menu board in the middle (the sign is on it), bunting, a display case on the left and a plant pot on the right (their things stand there), a counter behind the ones who sit, a wooden floor, and the long table with a checked cloth that the food and the toy stand on */
function drawCafe(g: CanvasRenderingContext2D, k: number): void {
  g.save();
  g.scale(k, k);
  const rr = (x: number, y: number, w: number, h: number, r: number): void => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  };
  // wall and floor
  g.fillStyle = '#f7e3c3';
  g.fillRect(0, 0, 1000, 560);
  g.fillStyle = '#efd3ac';
  for (let x = 0; x < 1000; x += 90) g.fillRect(x, 0, 3, 560);
  g.fillStyle = '#c98d5a';
  g.fillRect(0, 560, 1000, 190);
  g.strokeStyle = 'rgba(120,70,35,.35)';
  g.lineWidth = 3;
  for (let x = -200; x < 1100; x += 130) {
    g.beginPath();
    g.moveTo(x, 750);
    g.lineTo(x + 90, 560);
    g.stroke();
  }
  g.fillStyle = '#a86f42';
  g.fillRect(0, 548, 1000, 14);
  // arched windows, left and right
  for (const cx of [140, 860]) {
    g.fillStyle = '#8a5a33';
    g.beginPath();
    g.moveTo(cx - 95, 330);
    g.lineTo(cx - 95, 150);
    g.arc(cx, 150, 95, Math.PI, 0);
    g.lineTo(cx + 95, 330);
    g.closePath();
    g.fill();
    g.fillStyle = '#bfe8ff';
    g.beginPath();
    g.moveTo(cx - 82, 318);
    g.lineTo(cx - 82, 150);
    g.arc(cx, 150, 82, Math.PI, 0);
    g.lineTo(cx + 82, 318);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.arc(cx - 38, 130, 24, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.beginPath();
    g.ellipse(cx + 34, 165, 36, 14, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#7ed491';
    g.fillRect(cx - 82, 272, 164, 46);
    g.strokeStyle = '#8a5a33';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(cx, 72);
    g.lineTo(cx, 318);
    g.moveTo(cx - 82, 215);
    g.lineTo(cx + 82, 215);
    g.stroke();
    // curtains
    g.fillStyle = '#ff7a8a';
    g.beginPath();
    g.moveTo(cx - 95, 70);
    g.quadraticCurveTo(cx - 55, 190, cx - 88, 330);
    g.lineTo(cx - 60, 330);
    g.quadraticCurveTo(cx - 38, 190, cx - 58, 78);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(cx + 95, 70);
    g.quadraticCurveTo(cx + 55, 190, cx + 88, 330);
    g.lineTo(cx + 60, 330);
    g.quadraticCurveTo(cx + 38, 190, cx + 58, 78);
    g.closePath();
    g.fill();
    // the cord of the hanging decoration
    g.strokeStyle = 'rgba(90,60,30,.6)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx, 0);
    g.lineTo(cx, 82);
    g.stroke();
  }
  // menu board in the middle
  g.fillStyle = '#6b4a2b';
  rr(375, 38, 250, 215, 18);
  g.fill();
  g.fillStyle = '#3f5a4a';
  rr(390, 53, 220, 185, 12);
  g.fill();
  g.fillStyle = 'rgba(255,246,220,.85)';
  g.font = '800 30px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText('בית הקפה', 500, 92);
  // bunting under the board
  const cols = ['#ff6fb5', '#ffd23f', '#2bb3a3', '#ff9a2e', '#7a5ab8'];
  g.strokeStyle = 'rgba(90,60,30,.55)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(250, 262);
  g.quadraticCurveTo(500, 312, 750, 262);
  g.stroke();
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const x = 250 + 500 * t;
    const y = 262 + 50 * 2 * t * (1 - t) * 2 - 6;
    g.fillStyle = cols[i % cols.length];
    g.beginPath();
    g.moveTo(x - 20, y);
    g.lineTo(x + 20, y);
    g.lineTo(x, y + 38);
    g.closePath();
    g.fill();
  }
  // display case (left) and plant pot (right): the shelf and the plant stand in them
  g.fillStyle = '#8a5a33';
  rr(48, 405, 184, 130, 12);
  g.fill();
  g.fillStyle = 'rgba(210,240,255,.55)';
  rr(60, 252, 160, 158, 14);
  g.fill();
  g.strokeStyle = '#8a5a33';
  g.lineWidth = 7;
  rr(60, 252, 160, 158, 14);
  g.stroke();
  g.fillStyle = '#b5793f';
  g.beginPath();
  g.moveTo(782, 405);
  g.lineTo(938, 405);
  g.lineTo(918, 535);
  g.lineTo(802, 535);
  g.closePath();
  g.fill();
  g.fillStyle = '#96622f';
  g.fillRect(772, 388, 176, 24);
  // counter behind the ones who sit
  g.fillStyle = '#a86f42';
  rr(238, 452, 524, 108, 10);
  g.fill();
  g.fillStyle = '#c98d5a';
  rr(226, 438, 548, 26, 10);
  g.fill();
  g.fillStyle = 'rgba(255,246,220,.5)';
  for (let x = 268; x < 730; x += 58) g.fillRect(x, 482, 34, 58);
  // the long table with a checked cloth, in front
  g.fillStyle = '#fff6e8';
  g.beginPath();
  g.moveTo(70, 612);
  g.lineTo(930, 612);
  g.lineTo(962, 736);
  g.lineTo(38, 736);
  g.closePath();
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = '#ff7a8a';
  const cw = 62;
  for (let row = 0; row < 3; row++) for (let i = row % 2; i < 16; i += 2) g.fillRect(38 + i * cw, 612 + row * 44, cw, 44);
  g.restore();
  g.fillStyle = 'rgba(120,60,40,.25)';
  g.fillRect(38, 728, 924, 10);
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
  if (s.bg.painted === 'cafe') drawCafe(g, k);
  else if (art.bg && art.dedicated) g.drawImage(art.bg, 0, 0, W, H);
  else {
    if (art.bg && s.bg.crop) {
      const [cx, cy, cw, ch] = s.bg.crop;
      g.drawImage(art.bg, cx, cy, cw, ch, 0, 0, W, H);
    }
    if (s.blanket) drawBlanket(g, k, s.blanket);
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
      g.fillStyle = s.bg.painted === 'cafe' ? 'rgba(110,65,35,.28)' : 'rgba(40,70,40,.26)';
      g.beginPath();
      g.ellipse(cx, bottom - ry, w * 0.4, ry, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.drawImage(spr, cx - w / 2, bottom - h, w, h);
    g.restore();
  }
}
