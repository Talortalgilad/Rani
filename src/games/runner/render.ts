/**
 * The picture of the chase: Canvas 2D with a made-up perspective. The road is a trapezoid, and every thing is a sprite (made once, in `makeSprites`) whose size comes from its distance.
 * Nothing is made in a frame: the lists, the sprites and the colours are all made before.
 */
import { GIANT_SIZE, LOW_H, VIEW, type Gate, type Kind, type Run, type RunEvent } from './engine';
import { Fx, K } from './fx';
import { DECOR, LOW, TALL, WORLDS, type Art, type World } from './art';

/** the camera: the focal length (units), where the horizon is, and where her feet stand (shares of the height) */
const F = 6.5;
const HORIZON = 0.34;
const FEET = 0.8;
const LANE_FRAC = 0.3;

export interface Sprites {
  crate: HTMLCanvasElement;
  pillar: HTMLCanvasElement;
  star: HTMLCanvasElement;
  shovi: HTMLCanvasElement;
  bunch: HTMLCanvasElement;
  /** Shovi looking back over his shoulder (a plain shape for now) */
  shoviLook: HTMLCanvasElement;
  /** the things that pass by the side of the road: places that are ready for the drawings of the side decorations (stage 1) */
  decor: HTMLCanvasElement[];
  /** the cat from behind (no face) and from the front */
  back: HTMLCanvasElement | null;
  front: HTMLCanvasElement | null;
}

const mk = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
};
const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
};

/** the simple shapes: no drawings yet (stage 0), only colours */
export function makeSprites(): Sprites {
  const [crate, c] = mk(128, 96);
  c.fillStyle = '#ff9a3c';
  rr(c, 4, 6, 120, 86, 12);
  c.fill();
  c.fillStyle = '#ffd23f';
  for (let i = 0; i < 4; i++) c.fillRect(14 + i * 28, 6, 12, 86);
  c.strokeStyle = '#c4621a';
  c.lineWidth = 5;
  rr(c, 4, 6, 120, 86, 12);
  c.stroke();

  const [pillar, p] = mk(96, 256);
  p.fillStyle = '#9b5de5';
  rr(p, 6, 4, 84, 248, 22);
  p.fill();
  p.fillStyle = '#f15bb5';
  for (let i = 0; i < 5; i++) p.fillRect(6, 30 + i * 46, 84, 16);
  p.fillStyle = '#4cc9f0';
  p.beginPath();
  p.arc(48, 22, 20, 0, 7);
  p.fill();
  p.strokeStyle = '#5a2a8a';
  p.lineWidth = 5;
  rr(p, 6, 4, 84, 248, 22);
  p.stroke();

  const [star, s] = mk(64, 64);
  s.fillStyle = '#ffd23f';
  s.strokeStyle = '#e09a00';
  s.lineWidth = 4;
  s.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 13 : 29;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    s.lineTo(32 + Math.cos(a) * r, 33 + Math.sin(a) * r);
  }
  s.closePath();
  s.fill();
  s.stroke();

  // Shovi, a plain shape: a dark purple blob with an orange beak and a red scarf
  const [shovi, v] = mk(128, 128);
  v.fillStyle = '#4b3a8c';
  v.beginPath();
  v.ellipse(64, 78, 36, 38, 0, 0, 7);
  v.fill();
  v.beginPath();
  v.arc(64, 42, 24, 0, 7);
  v.fill();
  v.fillStyle = '#ff8a1f';
  v.beginPath();
  v.moveTo(48, 42);
  v.lineTo(64, 56);
  v.lineTo(80, 42);
  v.closePath();
  v.fill();
  v.fillStyle = '#e63946';
  v.fillRect(42, 64, 44, 9);
  v.fillStyle = '#ff8a1f';
  v.fillRect(46, 112, 12, 10);
  v.fillRect(70, 112, 12, 10);

  const [bunch, b] = mk(128, 128);
  const cols = ['#ff4d6d', '#ffd23f', '#4cc9f0', '#80ed99', '#c77dff'];
  b.strokeStyle = '#444';
  b.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const x = 24 + i * 20;
    const y = 30 + (i % 2) * 18;
    b.beginPath();
    b.moveTo(64, 126);
    b.lineTo(x, y + 18);
    b.stroke();
    b.fillStyle = cols[i];
    b.beginPath();
    b.ellipse(x, y, 17, 21, 0, 0, 7);
    b.fill();
  }
  // Shovi looking back: the head turned, one big eye and the beak to the side
  const [shoviLook, w2] = mk(128, 128);
  w2.drawImage(shovi, 0, 0);
  w2.fillStyle = '#4b3a8c';
  w2.beginPath();
  w2.arc(70, 42, 25, 0, 7);
  w2.fill();
  w2.fillStyle = '#ff8a1f';
  w2.beginPath();
  w2.moveTo(88, 36);
  w2.lineTo(112, 46);
  w2.lineTo(88, 54);
  w2.closePath();
  w2.fill();
  w2.fillStyle = '#fff';
  w2.beginPath();
  w2.arc(80, 38, 8, 0, 7);
  w2.fill();
  w2.fillStyle = '#222';
  w2.beginPath();
  w2.arc(83, 38, 4, 0, 7);
  w2.fill();

  // three places for decorations: a round bush, a lollipop tree and a lamp (plain shapes)
  const [bush, d1] = mk(96, 96);
  d1.fillStyle = '#3fae5a';
  d1.beginPath();
  d1.ellipse(48, 62, 40, 30, 0, 0, 7);
  d1.fill();
  d1.fillStyle = '#ff7aa8';
  for (const [x, y] of [[30, 56], [52, 44], [66, 66]]) {
    d1.beginPath();
    d1.arc(x, y, 7, 0, 7);
    d1.fill();
  }
  const [tree, d2] = mk(96, 160);
  d2.fillStyle = '#b5703a';
  d2.fillRect(42, 70, 12, 86);
  d2.fillStyle = '#f15bb5';
  d2.beginPath();
  d2.arc(48, 50, 40, 0, 7);
  d2.fill();
  d2.fillStyle = '#ffd23f';
  d2.beginPath();
  d2.arc(48, 50, 22, 0, 7);
  d2.fill();
  const [lamp, d3] = mk(64, 160);
  d3.fillStyle = '#7b4fc9';
  d3.fillRect(28, 30, 8, 126);
  d3.fillStyle = '#ffe66d';
  d3.beginPath();
  d3.arc(32, 22, 18, 0, 7);
  d3.fill();
  return { crate, pillar, star, shovi, bunch, shoviLook, decor: [bush, tree, lamp], back: null, front: null };
}

/** the sky and the far hills: made again when the size changes */
export function makeBackground(w: number, h: number): HTMLCanvasElement {
  const [c, g] = mk(w, h);
  const hz = h * HORIZON;
  g.fillStyle = '#8fd3ff';
  g.fillRect(0, 0, w, hz);
  g.fillStyle = '#c9ecff';
  g.fillRect(0, hz * 0.55, w, hz * 0.45);
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.ellipse(((i * 0.29 + 0.1) % 1) * w, hz * (0.2 + (i % 2) * 0.22), w * 0.1, hz * 0.07, 0, 0, 7);
    g.fill();
  }
  g.fillStyle = '#9ad98a';
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.ellipse(w * (0.1 + i * 0.3), hz + 2, w * 0.22, hz * 0.2, 0, Math.PI, 0);
    g.fill();
  }
  g.fillStyle = '#7ccf6d';
  g.fillRect(0, hz, w, h - hz);
  return c;
}

/** a light fog on the horizon: it hides the far end of the road, drawn over the road (before the things near her) */
export function makeFog(w: number, h: number): HTMLCanvasElement {
  const bh = Math.round(h * 0.1);
  const [c, g] = mk(w, bh);
  const grad = g.createLinearGradient(0, 0, 0, bh);
  grad.addColorStop(0, 'rgba(235,248,255,0)');
  grad.addColorStop(0.45, 'rgba(235,248,255,.32)');
  grad.addColorStop(1, 'rgba(235,248,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, bh);
  return c;
}

interface Item { z: number; kind: 0 | 1 | 2 | 3 | 4 | 5; i: number }
/** an obstacle that the lightning or the giant broke through: it flies aside, turning, for 0.7 s */
interface Flung { lane: number; z: number; kind: Kind; v: number; t: number; dir: number }

export class Painter {
  readonly sp: Sprites;
  private bg: HTMLCanvasElement | null = null;
  private bgKey = '';
  /** the pictures (null until they are loaded: the plain shapes are drawn) and the world that is drawn */
  art: Art | null = null;
  world: World = WORLDS[0];
  private hzPx = 0;
  /** Shovi's face for a moment after a gate: laughs at a mistake, surprised at a right one */
  private react: { kind: 'laugh' | 'surprised'; t: number } | null = null;
  private fog: HTMLCanvasElement | null = null;
  private items: Item[] = [];
  private nItems = 0;
  /** shake and flash of the last events, set by the screen */
  flash = 0;
  /** the particles; their quality is set by the screen */
  readonly fx = new Fx();
  /** a callback when a star that flew to the counter arrives */
  onArrive: ((n: number) => void) | null = null;
  private W = 360;
  private H = 740;
  /** the hop (its phase 0..1), the two pictures of a run if there are (set by `setRunFrames`), the last sign of the step of those, a call at each landing (for the sound), where the squishy's hand is on the screen, where Shovi is */
  private hopU = 0;
  private runFrames: [HTMLCanvasElement, HTMLCanvasElement] | null = null;
  private runScale = 1;
  private runIdx = 0;
  onHop: (() => void) | null = null;
  private catHand = { x: 0, y: 0 };
  private shoviPos: { x: number; y: number; h: number; w: number } | null = null;
  /** the little arrows over the obstacles (the first ten runs) */
  marks = false;
  private seqConfetti = 0;
  /** the obstacles that fly aside, the giant's size (a spring that overshoots and settles) and its speed, the little balloon that rises from Shovi, and the friends at the side of the road */
  private flung: Flung[] = [];
  private giantK = 1;
  private giantV = 0;
  private dropT = 0;
  friends: HTMLCanvasElement[] = [];
  /** the glow of the lightning and the bubble of the shield are drawn once (a gradient made in every frame costs more than a picture) */
  private glow: HTMLCanvasElement | null = null;
  private bubble: HTMLCanvasElement | null = null;
  private dizzy = 0;
  private landSquash = 0;
  private runPhase = 0;
  private trailT = 0;
  private lean = 0;
  private cam = 0;
  private camT = 0;
  constructor(private g: CanvasRenderingContext2D, sprites: Sprites) {
    this.sp = sprites;
  }

  /** the depth scale: 1 at her feet, 0 at the horizon */
  private p(d: number): number {
    return F / (F + Math.max(-F * 0.8, d));
  }

  /**
   * Every picture is drawn once (tiny, to a canvas that is not shown) before the run: the first time that a picture is drawn the browser uploads it to the graphics card, and that
   * is a hitch in the first seconds. A few pictures a frame, while the start screen is showing.
   */
  async warm(): Promise<void> {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d')!;
    const all: HTMLCanvasElement[] = [...Object.values(this.art?.items ?? {}), ...Object.values(this.sp).flat().filter((x): x is HTMLCanvasElement => x instanceof HTMLCanvasElement)];
    for (let i = 0; i < all.length; i += 3) {
      for (const im of all.slice(i, i + 3)) g.drawImage(im, 0, 0, 32, 32);
      g.getImageData(0, 0, 1, 1); // makes the browser really do it now
      await new Promise<void>((ok) => requestAnimationFrame(() => ok()));
    }
    for (const bgIm of Object.values(this.art?.bg ?? {})) g.drawImage(bgIm, 0, 0, 32, 32);
  }

  /** what happened in a step of the run, for the effects (the screen calls it before `draw`) */
  event(e: RunEvent, r: Run, reduced: boolean): void {
    const x = this.W / 2 + (r.x - this.cam) * this.W * LANE_FRAC;
    const yF = this.H * FEET;
    const hC = this.H * 0.18;
    if (e.t === 'land') {
      this.landSquash = 0.18;
      if (!reduced) for (let i = this.fx.amount(7); i > 0; i--) this.fx.spawn(K.dust, x + (Math.random() - 0.5) * hC * 0.5, yF, (Math.random() - 0.5) * 140, -20 - Math.random() * 30, 0.45, 7 + Math.random() * 5);
    } else if (e.t === 'star') {
      if (reduced || !this.onArrive) this.onArrive?.(1);
      else this.fx.spawn(K.fly, x, yF - hC * 0.6, 0, 0, 0.55, 30, 0, this.W / 2, 36);
    } else if (e.t === 'gate') {
      this.react = { kind: e.ok ? 'surprised' : 'laugh', t: 1.1 };
      if (e.ok && !reduced) this.fx.celebrate(this.W / 2, this.H * 0.46, Math.random);
    }
    else if (e.t === 'hit' && !e.shielded && !reduced) this.dizzy = 1;
    else if (e.t === 'hit' && e.shielded && !reduced) {
      // the bubble bursts in sparks
      const R = hC * 0.75;
      for (let i = this.fx.amount(16); i > 0; i--) {
        const a = Math.random() * 6.2832;
        this.fx.spawn(K.spark, x + Math.cos(a) * R * 0.6, yF - hC * 0.55 + Math.sin(a) * R * 0.6, Math.cos(a) * 230, Math.sin(a) * 230 - 40, 0.55, 4 + Math.random() * 4, 1);
      }
    } else if (e.t === 'plow') {
      if (this.flung.length < 8) this.flung.push({ lane: e.lane, z: r.z + 0.2, kind: e.kind, v: e.v, t: 0, dir: e.lane === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(e.lane) });
    } else if (e.t === 'pickup' || e.t === 'giant') {
      if (!reduced && (e.t === 'pickup' || e.on)) {
        this.flash = Math.max(this.flash, 0.25);
        for (let i = this.fx.amount(12); i > 0; i--) {
          const a = Math.random() * 6.2832;
          this.fx.spawn(K.spark, x, yF - hC * 0.6, Math.cos(a) * 200, Math.sin(a) * 200 - 60, 0.6, 4 + Math.random() * 4, Math.random() < 0.5 ? 1 : 0);
        }
      }
    } else if (e.t === 'drop') {
      this.dropT = 1.6;
    } else if (e.t === 'balloon') {
      // five stars fly to the counter, and a little confetti
      for (let i = 0; i < 5; i++) {
        if (reduced || !this.onArrive) this.onArrive?.(1);
        else this.fx.spawn(K.fly, x + (i - 2) * 8, yF - hC * (0.7 + i * 0.12), 0, 0, 0.5 + i * 0.07, 30, 0, this.W / 2, 36);
      }
      if (!reduced) this.fx.celebrate(x, yF - hC, Math.random);
    }
  }

  draw(r: Run, W: number, H: number, time: number, reduced: boolean, dt = 0, warm = false): void {
    const g = this.g;
    this.W = W;
    this.H = H;
    // every picture is drawn with the best resampling (a big picture drawn small stays sharp)
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    const bgIm = this.art?.bg[this.world.id];
    const key = `${W}x${H}${bgIm ? 'a' : ''}`;
    if (key !== this.bgKey || !this.bg) {
      if (bgIm) {
        // the picture of the world, covering the screen: its horizon is the horizon of the road
        const s = Math.max(W / bgIm.naturalWidth, H / bgIm.naturalHeight);
        const dw = bgIm.naturalWidth * s, dh = bgIm.naturalHeight * s;
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const cg = c.getContext('2d', { alpha: false })!;
        cg.fillStyle = this.world.ground;
        cg.fillRect(0, 0, W, H);
        const y0 = -(dh - H) / 2;
        cg.drawImage(bgIm, (W - dw) / 2, y0, dw, dh);
        this.bg = c;
        this.hzPx = y0 + this.world.hz * dh;
      } else {
        this.bg = makeBackground(W, H);
        this.hzPx = H * HORIZON;
      }
      this.fog = makeFog(W, H);
      this.bgKey = key;
      this.W = W;
      this.H = H;
    }
    g.drawImage(this.bg, 0, 0);
    const yH = this.hzPx || H * HORIZON;
    const art = this.art;
    const yF = H * FEET;
    const cx = W / 2;
    const laneW = W * LANE_FRAC;
    // the camera follows her a little; while a gate shows its answers it settles in the middle, so that every lane (and its label) is whole on the screen
    const gateOn = !!r.nextGate && r.nextGate.prepared && r.phase === 'run';
    const dtc = Math.min(0.1, Math.max(0, time - this.camT));
    this.camT = time;
    this.cam += ((gateOn ? 0 : r.x * 0.45) - this.cam) * Math.min(1, dtc * 6);
    const camX = this.cam;
    const yAt = (d: number): number => yH + (yF - yH) * this.p(d);
    const xAt = (lane: number, d: number): number => cx + (lane - camX) * laneW * this.p(d);

    // the road in bands that run toward her: the road and the grass are drawn once in their light colour, and only the dark bands are drawn on top
    const FAR = 400;
    g.fillStyle = art ? this.world.road[0] : '#f0cb78';
    g.beginPath();
    g.moveTo(xAt(-1.5, FAR), yAt(FAR));
    g.lineTo(xAt(1.5, FAR), yAt(FAR));
    g.lineTo(xAt(1.5, -F * 0.8), yAt(-F * 0.8));
    g.lineTo(xAt(-1.5, -F * 0.8), yAt(-F * 0.8));
    g.closePath();
    g.fill();
    const band = 2;
    const off = r.z % (band * 2);
    for (let k = -1; k * band - off < VIEW; k++) {
      if ((Math.floor((r.z + k * band) / band) & 1) === 0) continue;
      const d0 = k * band - off;
      const d1 = d0 + band;
      const y0 = yAt(Math.min(d1, VIEW));
      const y1 = yAt(Math.max(d0, -F * 0.8));
      if (y1 <= y0) continue;
      if (!art) {
        g.fillStyle = '#74c866';
        g.fillRect(0, y0, W, y1 - y0 + 1);
      }
      g.fillStyle = art ? this.world.road[1] : '#f4d58d';
      g.beginPath();
      g.moveTo(xAt(-1.5, d1), y0);
      g.lineTo(xAt(1.5, d1), y0);
      g.lineTo(xAt(1.5, d0), y1);
      g.lineTo(xAt(-1.5, d0), y1);
      g.closePath();
      g.fill();
    }
    if (art) {
      const wd = this.world;
      // the kerbs: a stripe of colour on each side of the road, in stripes that run toward her, with a darker edge in and a light edge out
      const KERB = 0.3;
      for (const side of [-1, 1]) {
        const xin = 1.5 * side, xout = (1.5 + KERB) * side;
        g.fillStyle = wd.curb[1];
        g.beginPath();
        g.moveTo(xAt(xin, FAR), yAt(FAR));
        g.lineTo(xAt(xout, FAR), yAt(FAR));
        g.lineTo(xAt(xout, -F * 0.8), yAt(-F * 0.8));
        g.lineTo(xAt(xin, -F * 0.8), yAt(-F * 0.8));
        g.closePath();
        g.fill();
        g.fillStyle = wd.curb[0];
        const per = 3;
        const o2 = r.z % per;
        for (let k = -1; k * per - o2 < VIEW; k++) {
          const d0 = k * per - o2, d1 = d0 + per / 2;
          if (d1 < -F * 0.8) continue;
          const a0 = Math.max(d0, -F * 0.8), a1 = Math.min(d1, VIEW);
          if (a1 <= a0) continue;
          g.beginPath();
          g.moveTo(xAt(xin, a1), yAt(a1));
          g.lineTo(xAt(xout, a1), yAt(a1));
          g.lineTo(xAt(xout, a0), yAt(a0));
          g.lineTo(xAt(xin, a0), yAt(a0));
          g.closePath();
          g.fill();
        }
        // the inside edge of the kerb is a little darker, the outside a little lighter: it has a height
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(0,0,0,.16)';
        g.beginPath();
        g.moveTo(xAt(xin, FAR), yAt(FAR));
        g.lineTo(xAt(xin, -F * 0.8), yAt(-F * 0.8));
        g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.35)';
        g.beginPath();
        g.moveTo(xAt(xout, FAR), yAt(FAR));
        g.lineTo(xAt(xout, -F * 0.8), yAt(-F * 0.8));
        g.stroke();
        // a soft shade on the road next to the kerb
        g.fillStyle = 'rgba(0,0,0,.05)';
        g.beginPath();
        g.moveTo(xAt(xin, VIEW), yAt(VIEW));
        g.lineTo(xAt(xin - 0.25 * side, VIEW), yAt(VIEW));
        g.lineTo(xAt(xin - 0.25 * side, -F * 0.8), yAt(-F * 0.8));
        g.lineTo(xAt(xin, -F * 0.8), yAt(-F * 0.8));
        g.closePath();
        g.fill();
      }
      // a fine texture: little things scattered on the road (the same places every time, they come toward her with the road)
      const cell = 0.9;
      const c0 = Math.floor(r.z / cell);
      for (let k = 0; k < Math.ceil(VIEW / cell) + 1; k++) {
        const n = c0 + k;
        const d = n * cell - r.z;
        if (d < -F * 0.7 || d > VIEW) continue;
        const sc = this.p(d);
        for (let j = 0; j < 2; j++) {
          // a stable hash of the cell: where across the road, how big, which colour
          const h = Math.imul(n * 2 + j + 1, 2654435761) >>> 0;
          const lane = ((h & 255) / 255) * 2.8 - 1.4;
          const sz = (1 + ((h >> 8) & 7) / 3) * 2.2 * sc;
          g.fillStyle = wd.speck[(h >> 11) % wd.speck.length];
          g.globalAlpha = 0.55;
          g.beginPath();
          g.ellipse(xAt(lane, d), yAt(d), sz * 1.6, sz * 0.7, 0, 0, 7);
          g.fill();
        }
      }
      g.globalAlpha = 1;
      // the lines between the lanes: dashes that run toward her
      g.fillStyle = wd.line;
      const dash = 1.3, gap2 = 1.3;
      const od = r.z % (dash + gap2);
      for (const l of [-0.5, 0.5]) {
        for (let k = -1; k * (dash + gap2) - od < VIEW; k++) {
          const d0 = Math.max(k * (dash + gap2) - od, -F * 0.8), d1 = Math.min(k * (dash + gap2) - od + dash, VIEW);
          if (d1 <= d0) continue;
          g.beginPath();
          g.moveTo(xAt(l - 0.03, d1), yAt(d1));
          g.lineTo(xAt(l + 0.03, d1), yAt(d1));
          g.lineTo(xAt(l + 0.03, d0), yAt(d0));
          g.lineTo(xAt(l - 0.03, d0), yAt(d0));
          g.closePath();
          g.fill();
        }
      }
    } else {
      // the lines between the lanes
      g.strokeStyle = 'rgba(255,255,255,.7)';
      g.lineWidth = 3;
      for (const l of [-0.5, 0.5]) {
        g.beginPath();
        g.moveTo(xAt(l, FAR), yAt(FAR));
        g.lineTo(xAt(l, -F * 0.8), yAt(-F * 0.8));
        g.stroke();
      }
    }
    // places for the decorations of the side of the road (plain shapes now), going by
    for (let k = 0; k * 6 - (r.z % 6) < VIEW; k++) {
      const d = k * 6 - (r.z % 6);
      if (d < -F * 0.5) continue;
      const n = Math.floor((r.z + d) / 6 + 0.5);
      const side = n % 2 === 0 ? -1 : 1;
      const k9 = (((n * 5) % 9) + 9) % 9;
      const sc = this.p(d);
      const sprite = (art && art.items[DECOR[k9].id]) || this.sp.decor[((n % 3) + 3) % 3];
      // the pictures are as tall as a thing of the side of the road should be (in lanes); the plain shapes are small
      const h = art ? DECOR[k9].h * laneW * sc : (laneW * 0.75 * sc * sprite.height) / sprite.width;
      const w = (h * sprite.width) / sprite.height;
      g.drawImage(sprite, xAt(side * (2.7 + (((n * 7) % 3) * 0.3)), d) - w / 2, yAt(d) - h, w, h);
    }
    // the friends at the side of the road: they stand, and cheer (hop and wave) when she is near; a decoration only, off the road
    if (this.friends.length && r.phase === 'run') {
      for (let k = 0; k * 9 - (r.z % 9) < VIEW; k++) {
        const d = k * 9 - (r.z % 9) + 3;
        if (d < -F * 0.5) continue;
        const n = Math.floor((r.z + d) / 9 + 0.5);
        const side = n % 2 === 0 ? 1 : -1;
        const pic = this.friends[(((n * 5) % this.friends.length) + this.friends.length) % this.friends.length];
        const sc = this.p(d);
        const h = H * 0.18 * 0.62 * sc;
        const w = (h * pic.width) / pic.height;
        const near = d < 14;
        const hopF = !reduced && near ? Math.abs(Math.sin(time * 6 + n * 1.7)) * h * 0.28 : 0;
        const squash = !reduced && near ? 1 - 0.06 * Math.cos(time * 12 + n) : 1;
        g.drawImage(pic, xAt(side * (2.2 + (n % 3) * 0.12), d) - w / 2, yAt(d) - h * squash - hopF, w, h * squash);
      }
    }
    // the edges: a pole every few units (the plain look)
    if (!art) for (let k = 0; k * 4 - (r.z % 4) < VIEW; k++) {
      const d = k * 4 - (r.z % 4);
      for (const s of [-1.8, 1.8]) {
        const x = xAt(s, d);
        const y = yAt(d);
        const sc = this.p(d);
        g.fillStyle = (Math.floor((r.z + d) / 4) & 1) === 0 ? '#ff5d8f' : '#ffd23f';
        g.fillRect(x - 5 * sc, y - 50 * sc, 10 * sc, 50 * sc);
      }
    }

    // the finish line
    const fd = r.finishZ - r.z;
    if (fd < VIEW && fd > -F * 0.8) this.finish(fd, xAt, yAt, W);

    // things, far to near
    const hC = H * 0.18;
    const reduced0 = reduced;
    this.nItems = 0;
    const it = this.items;
    const push = (z: number, kind: 0 | 1 | 2 | 3 | 4 | 5, i: number): void => {
      let o = it[this.nItems];
      if (!o) o = it[this.nItems] = { z: 0, kind: 0, i: 0 };
      o.z = z;
      o.kind = kind;
      o.i = i;
      this.nItems++;
    };
    for (let i = 0; i < r.obstacles.length; i++) {
      const o = r.obstacles[i];
      const d = o.z - r.z;
      if (d > VIEW) break;
      if (d > -F * 0.7 && !o.done) push(d, o.kind === 'low' ? 0 : 1, i);
    }
    for (let i = 0; i < r.starsList.length; i++) {
      const s = r.starsList[i];
      const d = s.z - r.z;
      if (d > VIEW) break;
      if (d > -F * 0.7 && !s.got) push(d, 2, i);
    }
    for (let i = 0; i < r.gates.length; i++) {
      const d = r.gates[i].z - r.z;
      if (d < VIEW && d > -F * 0.7) push(d, 3, i);
    }
    for (let i = 0; i < r.pickups.length; i++) {
      const pk = r.pickups[i];
      const d = pk.z - r.z;
      if (d > VIEW) break;
      if (d > -F * 0.7 && !pk.got) push(d, 4, i);
    }
    for (let i = 0; i < r.balloons.length; i++) {
      const b = r.balloons[i];
      const d = b.z - r.z;
      if (d < VIEW && d > -F * 0.7 && !b.got) push(d, 5, i);
    }
    // Shovi, far in front
    const gap = Math.max(0.1, 1 - 0.3 * r.correct);
    const caught = r.phase !== 'run' && r.caught;
    // when he is caught he stops in front of her (3.4 units away) and stays there for the whole end
    const sd = caught ? 5 + gap * 26 + (3.4 - (5 + gap * 26)) * Math.min(1, r.finishT / 0.6) : r.phase === 'finish' ? 40 + r.finishT * 20 : 5 + gap * 26;
    push(sd, 3 as 3, -1);
    it.length = Math.max(it.length, this.nItems);
    const arr = it;
    const n = this.nItems;
    // insertion sort, far first (the list is short and nearly sorted from frame to frame)
    for (let a = 1; a < n; a++) {
      const x = arr[a];
      let b = a - 1;
      while (b >= 0 && arr[b].z < x.z) {
        arr[b + 1] = arr[b];
        b--;
      }
      arr[b + 1] = x;
    }
    for (let a = 0; a < n; a++) {
      const x = arr[a];
      const d = x.z;
      const sc = this.p(d);
      const y = yAt(d);
      if (x.kind === 0) {
        const o = r.obstacles[x.i];
        const cfg = LOW[o.v % LOW.length];
        const pic = art && art.items[cfg.id];
        // a low obstacle comes up to half of the squishy at the most (and never wider than a lane)
        let h = pic ? hC * cfg.h * sc : laneW * 0.8 * sc * (LOW_H / 0.8) * 1.05;
        let w = pic ? (h * pic.width) / pic.height : laneW * 0.8 * sc;
        if (w > laneW * 1.0 * sc) {
          h *= (laneW * sc) / w;
          w = laneW * sc;
        }
        g.drawImage(pic || this.sp.crate, xAt(o.lane, d) - w / 2, y - h, w, h);
        if (this.marks && d > 0.8 && d < 20) {
          // over the obstacle, and never lower than above the head of the squishy: when they are in the same lane she would hide it
          const head = yF - hC * 1.25 - 16;
          const ay = Math.abs(o.lane - r.x) < 0.7 ? Math.min(y - h - 10 * sc, head) : y - h - 10 * sc;
          this.arrow(xAt(o.lane, d), ay, 0, sc, reduced0 ? 0 : time);
        }
      } else if (x.kind === 1) {
        const o = r.obstacles[x.i];
        const cfg = TALL[o.v % TALL.length];
        const pic = art && art.items[cfg.id];
        // a tall one is clearly taller than the squishy
        let h = pic ? hC * cfg.h * sc : laneW * 0.7 * sc * (256 / 96);
        let w = pic ? (h * pic.width) / pic.height : laneW * 0.7 * sc;
        if (w > laneW * 1.0 * sc) {
          h *= (laneW * sc) / w;
          w = laneW * sc;
        }
        g.drawImage(pic || this.sp.pillar, xAt(o.lane, d) - w / 2, y - h, w, h);
        if (this.marks && d > 0.8 && d < 20) {
          this.arrow(xAt(o.lane, d) - w * 0.62, y - h * 0.55, -1, sc, reduced0 ? 0 : time);
          this.arrow(xAt(o.lane, d) + w * 0.62, y - h * 0.55, 1, sc, reduced0 ? 0 : time);
        }
      } else if (x.kind === 2) {
        const s = r.starsList[x.i];
        const w = laneW * 0.4 * sc;
        const lift = (s.air ? 0.95 : 0.3) * laneW * 0.55 * sc;
        const bob = reduced ? 0 : Math.sin(time * 5 + s.z) * 3 * sc;
        const sprite = (art && art.items.star) || this.sp.star;
        g.drawImage(sprite, xAt(s.lane, d) - w / 2, y - lift - w / 2 + bob, w, w * (sprite.height / sprite.width));
      } else if (x.kind === 4) {
        // a bonus on the road: its picture, bobbing, with a soft glow under it
        const pk = r.pickups[x.i];
        const id = pk.kind;
        const pic = art?.items[id];
        const w = laneW * 0.62 * sc;
        const bob = reduced ? 0 : Math.sin(time * 4 + pk.z) * 4 * sc;
        const cx0 = xAt(pk.lane, d);
        const cy0 = y - laneW * 0.4 * sc + bob;
        g.fillStyle = 'rgba(255,255,255,.35)';
        g.beginPath();
        g.ellipse(cx0, y - 2 * sc, w * 0.5, w * 0.14, 0, 0, 7);
        g.fill();
        if (pic) g.drawImage(pic, cx0 - w / 2, cy0 - (w * pic.height) / pic.width / 2, w, (w * pic.height) / pic.width);
        else {
          g.fillStyle = id === 'magnet' ? '#e63946' : id === 'shield' ? '#4cc9f0' : '#ffd23f';
          g.beginPath();
          g.arc(cx0, cy0, w * 0.4, 0, 7);
          g.fill();
        }
      } else if (x.kind === 5) {
        // the balloon of Shovi: it floats high on its lane, swaying
        const b = r.balloons[x.i];
        const pic = art?.items.oneballoon;
        const w = laneW * 0.55 * sc;
        const sway = reduced ? 0 : Math.sin(time * 1.7 + b.z) * 0.12;
        const bx = xAt(b.lane + sway, d);
        const by2 = y - laneW * (0.95 + (reduced ? 0 : 0.08 * Math.sin(time * 2.3 + b.z))) * sc;
        g.strokeStyle = 'rgba(255,255,255,.7)';
        g.lineWidth = Math.max(1, 1.5 * sc);
        g.beginPath();
        g.moveTo(bx, by2 + w * 0.5);
        g.lineTo(bx, y - 2 * sc);
        g.stroke();
        g.fillStyle = 'rgba(0,0,0,.18)';
        g.beginPath();
        g.ellipse(bx, y - sc, w * 0.3, w * 0.08, 0, 0, 7);
        g.fill();
        if (pic) g.drawImage(pic, bx - w / 2, by2 - (w * pic.height) / pic.width / 2, w, (w * pic.height) / pic.width);
        else {
          g.fillStyle = '#ff4d6d';
          g.beginPath();
          g.ellipse(bx, by2, w * 0.4, w * 0.5, 0, 0, 7);
          g.fill();
        }
      } else if (x.i < 0) {
        this.shovi(xAt(caught ? 0 : Math.sin(time * 2) * 0.35, d), y, sc, time, caught, r);
      } else {
        this.gate(r.gates[x.i], d, sc, xAt, yAt, laneW, time, r);
      }
    }

    this.drawFlung(r, dt, xAt, yAt, laneW, hC, reduced);
    // a balloon that rises from Shovi when he lets one go
    if (this.dropT > 0) {
      this.dropT = Math.max(0, this.dropT - dt);
      const pic = art?.items.oneballoon;
      if (pic && this.shoviPos) {
        const u = 1 - this.dropT / 1.6;
        const w = hC * 0.34;
        g.globalAlpha = Math.min(1, this.dropT * 2);
        g.drawImage(pic, this.shoviPos.x + Math.sin(u * 6) * 10 - w / 2, this.shoviPos.y - this.shoviPos.h * 0.9 - u * hC * 1.2, w, (w * pic.height) / pic.width);
        g.globalAlpha = 1;
      }
    }
    // a light fog on the horizon, over the far end of the road
    if (this.fog) g.drawImage(this.fog, 0, yAt(VIEW) - this.fog.height * 0.5);
    // the lines of speed in the push: they come out of the horizon toward the edges of the screen
    if ((r.boostT > 0 || r.lightT > 0) && !reduced) {
      g.strokeStyle = r.lightT > 0 ? 'rgba(255,230,90,.75)' : 'rgba(255,255,255,.55)';
      g.lineWidth = 3;
      g.beginPath();
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.2832 + 0.2;
        const u = (time * 2.6 + i * 0.37) % 1;
        const r0 = W * (0.2 + u * 0.55);
        g.moveTo(cx + Math.cos(a) * r0, yH * 1.45 + Math.sin(a) * r0 * 1.3);
        g.lineTo(cx + Math.cos(a) * (r0 + W * 0.16), yH * 1.45 + Math.sin(a) * (r0 + W * 0.16) * 1.3);
      }
      g.stroke();
    }
    this.player(r, W, H, laneW, yF, camX, time, reduced, dt, warm);
    this.finishBalloons(r, H * 0.18, time, reduced);
    // the confetti of the joy: when she has the balloons, and again a moment later
    if (r.phase === 'finish' && r.caught && !reduced) {
      if (this.seqConfetti === 0 && r.finishT >= 2.0) {
        this.seqConfetti = 1;
        this.fx.celebrate(this.catHand.x, this.catHand.y - H * 0.1, Math.random);
      } else if (this.seqConfetti === 1 && r.finishT >= 2.5) {
        this.seqConfetti = 2;
        this.fx.celebrate(this.W / 2, H * 0.55, Math.random);
      }
    } else if (r.phase === 'run') this.seqConfetti = 0;
    this.labels(r, W, H, laneW, camX, time);
    if (this.react) this.react.t -= dt;
    this.fx.update(dt);
    this.fx.draw(g, this.sp.star);
    const arrived = this.fx.takeArrivals();
    if (arrived > 0) this.onArrive?.(arrived);
    if (this.flash > 0) {
      g.fillStyle = `rgba(255,255,255,${Math.min(0.55, this.flash)})`;
      g.fillRect(0, 0, W, H);
    }
    // the power-ups that are on, near her
    if (r.magnetT > 0 || r.shieldT > 0) {
      const ic = Math.round(W * 0.12);
      let ix = 12;
      for (const [on, id, emoji] of [[r.magnetT > 0, 'magnet', '🧲'], [r.shieldT > 0, 'shield', '🛡️']] as const) {
        if (!on) continue;
        const pic = art?.items[id];
        if (pic) g.drawImage(pic, ix, H - ic - 10, ic, ic * (pic.height / pic.width));
        else {
          g.font = `${Math.round(W * 0.07)}px system-ui, sans-serif`;
          g.textAlign = 'left';
          g.fillText(emoji, ix, H - 14);
        }
        ix += ic + 8;
      }
    }
  }

  /**
   * The three answers again, big, over their lanes, at one fixed height above the cat: from the moment that the exercise shows until the gate is crossed
   * (the numbers on the gate itself stay, small when it is far). The number is 44 px high at the least, on a 360 px wide screen too.
   */
  private labels(r: Run, W: number, H: number, laneW: number, camX: number, time: number): void {
    const gt = r.nextGate;
    if (!gt || !gt.prepared || gt.resolved || r.phase !== 'run') return;
    const g = this.g;
    const w = Math.min(laneW * 0.88, 100);
    const h = 64;
    const y = H * 0.46;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '800 44px Rubik, system-ui, sans-serif';
    for (let i = 0; i < 3; i++) {
      const x = W / 2 + (i - 1 - camX) * laneW;
      const glow = gt.help && i === gt.correct;
      const pulse = glow ? 0.5 + 0.5 * Math.sin(time * 8) : 0;
      g.fillStyle = glow ? `rgb(255,${220 - Math.round(pulse * 40)},70)` : 'rgba(255,255,255,.95)';
      g.strokeStyle = glow ? '#ff8a1f' : '#7b4fc9';
      g.lineWidth = 4;
      rr(g, x - w / 2, y - h / 2, w, h, 18);
      g.fill();
      g.stroke();
      g.fillStyle = '#4a2a8a';
      g.fillText(String(gt.nums[i]), x, y + 2);
    }
  }

  /** a little arrow over an obstacle (dir 0: up, for a jump; -1 and 1: to the side, for a change of lane): white with a dark edge, breathing a little */
  private arrow(x: number, y: number, dir: number, sc: number, time: number): void {
    const g = this.g;
    const k = Math.max(1.2, sc * 1.4) * (1 + (time ? 0.12 * Math.sin(time * 5) : 0));
    const s = 15 * k;
    g.save();
    g.translate(x, y - (dir === 0 && time ? Math.abs(Math.sin(time * 5)) * 4 * k : 0));
    if (dir !== 0) g.rotate(dir * Math.PI / 2);
    g.beginPath();
    g.moveTo(0, -s);
    g.lineTo(s * 0.85, s * 0.45);
    g.lineTo(0, s * 0.1);
    g.lineTo(-s * 0.85, s * 0.45);
    g.closePath();
    g.fillStyle = 'rgba(255,255,255,.92)';
    g.strokeStyle = 'rgba(90,50,150,.85)';
    g.lineWidth = Math.max(2, 3 * k);
    g.lineJoin = 'round';
    g.stroke();
    g.fill();
    g.restore();
  }

  private finish(d: number, xAt: (l: number, d: number) => number, yAt: (d: number) => number, W: number): void {
    const g = this.g;
    const d0 = d;
    const d1 = d + 1.2;
    const y0 = yAt(d1);
    const y1 = yAt(d0);
    if (y1 <= y0) return;
    const n = 12;
    for (let i = 0; i < n; i++) {
      const xa = xAt(-1.5 + (3 * i) / n, d0);
      const xb = xAt(-1.5 + (3 * (i + 1)) / n, d0);
      const xc = xAt(-1.5 + (3 * i) / n, d1);
      const xd = xAt(-1.5 + (3 * (i + 1)) / n, d1);
      g.fillStyle = i % 2 ? '#222' : '#fff';
      g.beginPath();
      g.moveTo(xc, y0);
      g.lineTo(xd, y0);
      g.lineTo(xb, y1);
      g.lineTo(xa, y1);
      g.closePath();
      g.fill();
    }
    // two posts and a bar of balloons
    const sc = this.p(d0);
    const arch = this.art?.items.finish;
    if (arch) {
      const w = (xAt(1.5, d0) - xAt(-1.5, d0)) * 1.12;
      const h = (w * arch.height) / arch.width;
      g.drawImage(arch, (xAt(0, d0)) - w / 2, y1 - h * 0.96, w, h);
      return;
    }
    g.fillStyle = '#e63946';
    for (const s of [-1.5, 1.5]) g.fillRect(xAt(s, d0) - 6 * sc, y1 - 160 * sc, 12 * sc, 160 * sc);
    g.fillStyle = '#ffd23f';
    g.fillRect(xAt(-1.5, d0), y1 - 160 * sc, xAt(1.5, d0) - xAt(-1.5, d0), 16 * sc);
    void W;
  }

  private gate(gt: Gate, d: number, sc: number, xAt: (l: number, d: number) => number, yAt: (d: number) => number, laneW: number, time: number, r: Run): void {
    const g = this.g;
    const y = yAt(d);
    const pic = this.art?.items.gate;
    if (pic) {
      // one arch over each lane (the picture), the number on its round sign; the glow of the right one is drawn here, round the plain arch
      const w = laneW * 0.92 * sc;
      const h = (w * pic.height) / pic.width;
      const sg = this.art!.sign;
      for (let i = 0; i < 3; i++) {
        const x = xAt(i - 1, d);
        const glow = gt.prepared && ((gt.help && !gt.resolved && i === gt.correct) || (gt.reveal > 0 && i === gt.correct) || (gt.resolved && gt.ok && i === gt.choice));
        if (glow) {
          const pulse = 0.55 + 0.45 * Math.sin(time * 8);
          g.fillStyle = `rgba(110,255,150,${(0.28 + 0.22 * pulse).toFixed(2)})`;
          g.beginPath();
          g.ellipse(x, y - h * 0.5, w * 0.78, h * 0.62, 0, 0, 7);
          g.fill();
        }
        g.drawImage(pic, x - w / 2, y - h, w, h);
        if (gt.prepared) {
          const cx = x - w / 2 + sg.cx * w;
          const cy = y - h + sg.cy * h;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.font = `800 ${Math.max(6, Math.round(sg.r * w * 1.45))}px Rubik, system-ui, sans-serif`;
          g.fillStyle = '#4a2a8a';
          g.fillText(String(gt.nums[i]), cx, cy + 1);
        }
      }
      return;
    }
    const top = y - laneW * 0.95 * sc * 1.9;
    const xl = xAt(-1.5, d);
    const xr = xAt(1.5, d);
    g.fillStyle = '#7b4fc9';
    g.fillRect(xl - 7 * sc, top, 14 * sc, y - top);
    g.fillRect(xr - 7 * sc, top, 14 * sc, y - top);
    g.fillRect(xl, top, xr - xl, 12 * sc);
    if (!gt.prepared) return;
    const w = laneW * 0.86 * sc;
    const h = w * 0.62;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 ${Math.max(6, Math.round(h * 0.7))}px Rubik, system-ui, sans-serif`;
    for (let i = 0; i < 3; i++) {
      const n = gt.nums[i];
      const x = xAt(i - 1, d);
      const glow = (gt.help && !gt.resolved && i === gt.correct) || (gt.reveal > 0 && i === gt.correct);
      const pulse = glow ? 0.65 + 0.35 * Math.sin(time * 8) : 0;
      g.fillStyle = glow ? `rgb(${255},${210 - Math.round(pulse * 30)},${63})` : '#ffffff';
      g.strokeStyle = glow ? '#ff8a1f' : '#7b4fc9';
      g.lineWidth = Math.max(2, 5 * sc);
      rr(g, x - w / 2, top + 12 * sc + 6 * sc, w, h, 12 * sc);
      g.fill();
      g.stroke();
      g.fillStyle = '#4a2a8a';
      g.fillText(String(n), x, top + 12 * sc + 6 * sc + h / 2 + 1);
    }
    // a gate that she went through in the right lane is lit
    if (gt.resolved && gt.ok) {
      g.fillStyle = 'rgba(128,237,153,.45)';
      g.fillRect(xl, top, xr - xl, y - top);
    }
    void r;
  }

  private shovi(x: number, y: number, sc: number, time: number, caught: boolean, r: Run): void {
    const g = this.g;
    const art = this.art;
    if (art && art.items.run1 && art.items.run2) {
      // Shovi from behind with his balloons: two frames of the run, a laugh at a mistake, surprise at a right gate; at the end he gives the balloons back (sorry) or flies away
      const bob = Math.sin(time * 9) * 4 * sc;
      let pic = Math.floor(time * 5) & 1 ? art.items.run1 : art.items.run2;
      // when he is caught he stands near her: about one and a fifth of the squishy high (his picture has the balloons in it); far away he is by the distance
      const hh = caught && r.phase !== 'run' ? this.H * 0.18 * 1.2 : 420 * sc;
      let h = hh;
      let dy = bob;
      let dx = 0;
      if (r.phase !== 'run') {
        if (caught) {
          // stopped; surprised; holds out the balloons (sorry); the bunch goes (he changes to the pose with no balloons); at the end he smiles with the red balloon
          const t = r.finishT;
          const name = t < 0.6 ? 'surprised' : t < 1.25 ? 'sorry' : t < 3.55 ? 'wave' : 'oneballoon';
          pic = art.items[name] || pic;
          dy = 0;
          const w0 = (h * pic.width) / pic.height;
          this.shoviPos = { x, y, h, w: w0 };
        } else {
          pic = art.items.flyaway || pic;
          dy = -r.finishT * 150 * sc - 30 * sc;
          dx = r.finishT * 60 * sc;
          h *= Math.max(0.35, 1 - r.finishT * 0.25);
        }
      } else if (this.react && this.react.t > 0) {
        const k = art.items[this.react.kind];
        if (k) pic = k;
      }
      const w = (h * pic.width) / pic.height;
      g.drawImage(pic, x - w / 2 + dx, y - h + dy, w, h);
      return;
    }
    const w = 150 * sc * 1.2;
    const bob = Math.sin(time * 9) * 4 * sc;
    if (caught && r.finishT > 1.2) {
      // sorry: he gives the balloons back (still a plain shape: the bunch comes down to her)
      g.drawImage(this.sp.shovi, x - w / 2, y - w + bob, w, w);
      g.drawImage(this.sp.bunch, x + w * 0.25, y - w * 1.3 + (r.finishT - 1.2) * 20 * sc, w * 0.8, w * 0.8);
      return;
    }
    // he sways as he runs, and every few seconds he looks back over his shoulder; the balloons sway more, and a little behind
    const peek = r.phase === 'run' && time % 4.4 > 3.7;
    g.save();
    g.translate(x, y + bob);
    g.rotate(Math.sin(time * 4.5) * 0.07);
    g.drawImage(peek ? this.sp.shoviLook : this.sp.shovi, -w / 2, -w, w, w);
    g.restore();
    g.save();
    g.translate(x, y - w * 0.95 + bob);
    g.rotate(Math.sin(time * 3.1 - 0.8) * 0.16);
    g.drawImage(this.sp.bunch, -w * 0.4, -w * 0.6, w * 0.8, w * 0.8);
    g.restore();
  }

  /**
   * The runner hops, like a toy on a spring (there are no legs): about 2.5 hops a second at the usual speed (9 units a second), more when it is faster. In the air it is stretched tall (more going up), at the
   * landing it is squashed wide and springs back a little (a damped spring), and it leans forward a little all the time. A puff of dust at each landing; the shadow shrinks in the air.
   * When the pictures of a run (two frames of an animal from behind, optional: `setRunFrames`) are there, they are shown one after the other at the pace of the steps instead.
   */
  /** the obstacles that the lightning and the giant broke through: they fly to the side, up and turning, and fade */
  private drawFlung(r: Run, dt: number, xAt: (l: number, d: number) => number, yAt: (d: number) => number, laneW: number, hC: number, reduced: boolean): void {
    if (!this.flung.length) return;
    const g = this.g;
    const art = this.art;
    for (let i = this.flung.length - 1; i >= 0; i--) {
      const f = this.flung[i];
      f.t += reduced ? dt * 2 : dt;
      if (f.t >= 0.7) {
        this.flung.splice(i, 1);
        continue;
      }
      const d = f.z - r.z;
      const sc = this.p(d);
      const cfg = f.kind === 'low' ? LOW[f.v % LOW.length] : TALL[f.v % TALL.length];
      const pic = art?.items[cfg.id] ?? (f.kind === 'low' ? this.sp.crate : this.sp.pillar);
      const h = (art ? hC * cfg.h : laneW * 0.7) * sc;
      const w = (h * pic.width) / pic.height;
      const u = f.t / 0.7;
      const cx = xAt(f.lane + f.dir * u * 3.2, d);
      const cy = yAt(d) - h / 2 - Math.sin(u * Math.PI) * hC * 0.9 * sc;
      g.save();
      g.globalAlpha = 1 - u * u;
      g.translate(cx, cy);
      g.rotate(f.dir * u * 5);
      g.drawImage(pic, -w / 2, -h / 2, w, h);
      g.restore();
    }
  }

  setRunFrames(frames: [HTMLCanvasElement, HTMLCanvasElement] | null, scale = 1): void {
    this.runFrames = frames;
    this.runScale = scale;
    this.runIdx = 0;
  }

  private player(r: Run, W: number, H: number, laneW: number, yF: number, camX: number, time: number, reduced: boolean, dt: number, warm: boolean): void {
    const g = this.g;
    const hC = H * 0.18;
    const x = W / 2 + (r.x - camX) * laneW;
    const celebrating = r.phase !== 'run';
    const t = r.finishT;
    const seq = celebrating && r.caught;
    // when she turns round: at the line she turns at once; when Shovi is caught, after the balloons have flown to her
    const turned = celebrating && (seq ? t >= 2.0 : t > 0.9);
    const T = r.tune;
    this.dizzy = Math.max(0, this.dizzy - dt);
    this.landSquash = Math.max(0, this.landSquash - dt);
    const moving = !warm && r.phase === 'run' && r.speedNow > 0.1;
    // with the two pictures of a run (an animal), they replace the hop; the countdown and the joy use the standing picture and the front one
    const useFrames = !!this.runFrames && !!this.sp.back && !turned && !warm && r.phase === 'run';
    // the hop: the phase of a hop goes round faster with the speed (2.5 a second at the usual one); the first 68% of it is the air, then the landing and the spring
    const HOP_AIR = 0.68;
    let landed = false;
    let hopU = 0;
    let hopH = 0;
    let springS = 0;
    const rate = warm ? 3.2 : Math.max(1.2, Math.min(4.6, 2.5 * (r.speedNow / 9)));
    if (!reduced && (moving || warm) && r.jt < 0 && !useFrames) {
      const before = this.hopU;
      this.hopU += dt * rate;
      if (before < HOP_AIR && this.hopU >= HOP_AIR) landed = true;
      if (this.hopU >= 1) this.hopU -= Math.floor(this.hopU);
    } else if (reduced || !(moving || warm)) {
      this.hopU = 0;
    }
    hopU = this.hopU;
    if (hopU < HOP_AIR) hopH = 4 * (hopU / HOP_AIR) * (1 - hopU / HOP_AIR);
    else {
      // the spring after the landing: a damped cosine, in seconds
      const tau = ((hopU - HOP_AIR) / rate);
      springS = Math.exp(-9 * tau) * Math.cos(18 * tau);
    }
    let sx = 1, sy = 1, hop = 0, tilt = 0, forward = 0;
    if (!reduced) {
      const want = warm ? 0 : (r.target - r.x) * 0.24;
      this.lean += (want - this.lean) * Math.min(1, dt * 14);
      tilt = this.lean;
      if (r.squishT > 0) {
        // a squash after a hit: wide and flat, then back
        const u = r.squishT / 0.45;
        sy = 1 - 0.45 * Math.sin(u * Math.PI);
        sx = 1 + 0.35 * Math.sin(u * Math.PI);
      } else if (r.jt >= 0) {
        // the real jump over an obstacle: stretched tall (more going up)
        const rising = r.jt / T.jumpTime < 0.5;
        sy = rising ? 1.2 : 1.08;
        sx = 1 / Math.sqrt(sy);
      } else if (this.landSquash > 0) {
        const k = this.landSquash / 0.18;
        sy = 1 - 0.24 * k;
        sx = 1 + 0.2 * k;
      } else if (useFrames && moving) {
        // between the steps: a small hop of the body and a light squash at each landing, so that the change of picture does not look like a flicker
        const bb = Math.abs(Math.sin(this.runPhase));
        hop = bb * hC * 0.075;
        sy = 0.94 + 0.06 * bb;
        sx = 1.05 - 0.05 * bb;
      } else if ((moving || warm) && !useFrames) {
        if (hopU < HOP_AIR) {
          // stretched in the air, most on the way up
          const e = Math.sin((Math.PI * hopU) / HOP_AIR);
          const up = hopU < HOP_AIR / 2 ? 1 : 0.55;
          sy = 1 + 0.17 * e * up;
          sx = 1 / Math.sqrt(sy);
          hop = hopH * hC * (warm ? 0.3 : 0.26);
        } else {
          // squashed wide at the landing, and back with a small overshoot
          sy = 1 - 0.2 * springS;
          sx = 1 / Math.sqrt(sy);
        }
        forward = 0.05;
      }
    } else if (r.squishT > 0) {
      sy = 0.7;
      sx = 1.15;
    }
    // the joy at the end
    if (celebrating && !reduced) {
      if (seq) {
        if (t >= 2.0 && t < 3.0) hop = Math.abs(Math.sin((t - 2.0) * 7.5)) * hC * 0.42;
        else if (t >= 3.0) hop = Math.abs(Math.sin((t - 3.0) * 6)) * hC * 0.12 * Math.max(0, 1 - (t - 3.0) * 1.5);
      } else if (t > 1) hop = Math.abs(Math.sin(time * 6)) * hC * 0.25;
      if (hop > 0.1 * hC) {
        sy = 1.04;
        sx = 0.97;
      }
    }
    // the picture: the front one in the joy; from behind otherwise. With the two pictures of a run: one after the other at the pace of the steps (faster with the speed); in a jump over an obstacle
    // and at the landing the picture that is there stays, stretched and squashed like the others
    let img: HTMLCanvasElement | null = turned ? this.sp.front : this.sp.back;
    let frameK = 1;
    if (useFrames && this.runFrames && this.sp.back) {
      if (moving && r.jt < 0 && !reduced) {
        const before = Math.sin(this.runPhase) >= 0;
        this.runPhase += dt * Math.max(3, r.speedNow * 1.2);
        const after = Math.sin(this.runPhase) >= 0;
        this.runIdx = after ? 0 : 1;
        landed = before !== after;
      }
      img = this.runFrames[this.runIdx];
      frameK = (img.height / this.sp.back.height) * this.runScale;
    }
    // the giant squishy: 1.6 times, grown with a springy overshoot and shrunk back with a spring
    const gTarget = r.giantT > 0 ? GIANT_SIZE : 1;
    if (reduced || warm) {
      this.giantK = gTarget;
      this.giantV = 0;
    } else {
      const acc = (gTarget - this.giantK) * 260 - this.giantV * 11;
      this.giantV += acc * Math.min(dt, 0.033);
      this.giantK += this.giantV * Math.min(dt, 0.033);
    }
    const gk = this.giantK;
    const lift = r.h * hC * 1.25;
    // the shadow: smaller and paler the higher she is (in a jump, or in a hop)
    const air = Math.min(1, Math.max(r.h / Math.max(0.1, T.jumpHeight), hop / (0.26 * hC)));
    g.fillStyle = `rgba(0,0,0,${(0.27 - 0.14 * air).toFixed(3)})`;
    g.beginPath();
    g.ellipse(x, yF + 4, hC * 0.38 * gk * (1 - 0.38 * air), hC * 0.09 * gk * (1 - 0.38 * air), 0, 0, 7);
    g.fill();
    if (!img) {
      g.fillStyle = '#ff9a3c';
      rr(g, x - hC * 0.3, yF - lift - hC, hC * 0.6, hC, 16);
      g.fill();
      return;
    }
    const asp = img.width / img.height;
    const h = hC * gk * sy * frameK * (1 - forward * 0.6);
    const w = hC * gk * frameK * asp * sx * (this.runFrames && img !== this.sp.back && img !== this.sp.front ? 1 : 1);
    const by = yF - lift - hop; // where the body stands now
    // the glow of the lightning behind her, and the magnet's ring
    if (r.lightT > 0 || r.calmT > 0) {
      if (!this.glow) {
        const [c, cg] = mk(128, 128);
        const gr = cg.createRadialGradient(64, 64, 8, 64, 64, 62);
        gr.addColorStop(0, 'rgba(255,236,120,1)');
        gr.addColorStop(1, 'rgba(255,236,120,0)');
        cg.fillStyle = gr;
        cg.fillRect(0, 0, 128, 128);
        this.glow = c;
      }
      g.globalAlpha = r.lightT > 0 ? 0.55 : 0.25;
      g.drawImage(this.glow, x - h * 0.95, by - h * 0.5 - h * 0.95, h * 1.9, h * 1.9);
      g.globalAlpha = 1;
    }
    if (r.magnetT > 0 && !reduced) {
      for (let k = 0; k < 2; k++) {
        const u = ((time * 1.4 + k * 0.5) % 1);
        g.strokeStyle = `rgba(230,57,70,${0.5 * (1 - u)})`;
        g.lineWidth = 3;
        g.beginPath();
        g.ellipse(x, by - h * 0.45, h * (0.45 + u * 0.55), h * (0.45 + u * 0.55) * 0.9, 0, 0, 7);
        g.stroke();
      }
    }
    g.save();
    g.translate(x, by);
    // a forward lean seen from behind: a little narrower at the top (the head goes away from us)
    if (tilt) g.rotate(tilt);
    g.drawImage(img, -w / 2, -h, w, h);
    g.restore();
    // the bubble of the shield, round her, shining a little and breathing
    if (r.shieldT > 0) {
      const R = Math.max(w, h) * 0.62 * (1 + (reduced ? 0 : 0.03 * Math.sin(time * 5)));
      const cyb = by - h * 0.5;
      if (!this.bubble) {
        const [c, cg] = mk(160, 160);
        const bub = cg.createRadialGradient(80 - 24, 80 - 28, 8, 80, 80, 76);
        bub.addColorStop(0, 'rgba(255,255,255,.35)');
        bub.addColorStop(0.75, 'rgba(120,210,255,.18)');
        bub.addColorStop(1, 'rgba(120,210,255,.55)');
        cg.fillStyle = bub;
        cg.beginPath();
        cg.arc(80, 80, 76, 0, 7);
        cg.fill();
        cg.strokeStyle = 'rgba(255,255,255,.75)';
        cg.lineWidth = 3;
        cg.stroke();
        this.bubble = c;
      }
      g.drawImage(this.bubble, x - R, cyb - R, R * 2, R * 2);
    }
    this.catHand.x = x + w * 0.3;
    this.catHand.y = by - h * 0.42;
    // a puff of dust at each landing
    if (landed && !reduced) {
      this.onHop?.();
      if (this.fx.q > 0) for (let n = this.fx.amount(5); n > 0; n--) this.fx.spawn(K.dust, x + (Math.random() - 0.5) * hC * 0.6, yF + 2, (Math.random() - 0.5) * 140, 15 + Math.random() * 35, 0.45, 5 + Math.random() * 5);
    }
    // the sparks behind her, one after the other
    if (!reduced && moving && this.fx.q > 0) {
      this.trailT -= dt;
      if (this.trailT <= 0) {
        this.trailT = 0.05;
        for (let i = this.fx.amount(2); i > 0; i--) this.fx.spawn(K.spark, x + (Math.random() - 0.5) * hC * 0.5, by - hC * 0.15, (Math.random() - 0.5) * 40, 70 + Math.random() * 60, 0.5, 3 + Math.random() * 2.5, Math.random() < 0.3 ? 1 : 0);
      }
    }
    // stars that turn above her head after a hit
    if (this.dizzy > 0) {
      const cy = by - h - 2;
      for (let i = 0; i < 3; i++) {
        const a = time * 8 + i * 2.094;
        const sz = 20;
        g.drawImage(this.sp.star, x + Math.cos(a) * hC * 0.3 - sz / 2, cy + Math.sin(a) * hC * 0.07 - sz / 2, sz, sz);
      }
    }
  }

  /**
   * The end when Shovi is caught (3.8 s): he stops surprised, holds out the balloons (sorry), the bunch flies over in an arc to the squishy, who has turned round, catches it and holds it over
   * the head, jumps for joy with confetti; then the squishy gives him one red balloon back and he smiles. The bunch is drawn here and not in his picture: the moment that it leaves his hand he
   * changes to the pose with no balloons, so that there are never two bunches.
   */
  private finishBalloons(r: Run, hC: number, time: number, reduced: boolean): void {
    if (!r.caught || r.phase === 'run') return;
    const g = this.g;
    const t = r.finishT;
    const art = this.art;
    const pic = art?.items.balloons;
    const sp = this.shoviPos;
    if (!sp || !pic) return;
    const ph = (a: number, b: number): number => Math.max(0, Math.min(1, (t - a) / (b - a)));
    const bh = hC * 1.05;
    const bw = (bh * pic.width) / pic.height;
    const hand = this.catHand;
    // the bunch: in his hand, then in the air, then over her head (the strings end in her hand)
    if (t >= 1.25) {
      const u = ph(1.25, 1.95);
      const x0 = sp.x + sp.w * 0.28, y0 = sp.y - sp.h * 0.76;
      let bx: number, by: number, rot = 0;
      if (u < 1) {
        const e = u * u * (3 - 2 * u);
        const mx = (x0 + hand.x) / 2, my = Math.min(y0, hand.y) - hC * 0.9;
        bx = (1 - e) * (1 - e) * x0 + 2 * (1 - e) * e * mx + e * e * hand.x;
        by = (1 - e) * (1 - e) * y0 + 2 * (1 - e) * e * my + e * e * hand.y;
        rot = Math.sin(e * Math.PI * 2) * 0.25;
      } else {
        bx = hand.x;
        by = hand.y;
        rot = reduced ? 0 : Math.sin(time * 3) * 0.1;
      }
      g.save();
      g.translate(bx, by);
      g.rotate(rot);
      g.drawImage(pic, -bw / 2, -bh, bw, bh);
      g.restore();
      // a string from her hand to the knot, so that they are tied together (before she has them: nothing)
      if (u >= 1) {
        g.strokeStyle = 'rgba(70,70,90,.7)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(hand.x, hand.y);
        g.lineTo(bx, by);
        g.stroke();
      }
    }
    // the one red balloon back to Shovi
    if (t >= 3.0 && t < 3.55) {
      const u = ph(3.0, 3.55);
      const e = u * u * (3 - 2 * u);
      const x0 = hand.x, y0 = hand.y - hC * 0.1;
      const x1 = sp.x + sp.w * 0.2, y1 = sp.y - sp.h * 0.75;
      const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - hC * 0.6;
      const bx = (1 - e) * (1 - e) * x0 + 2 * (1 - e) * e * mx + e * e * x1;
      const by = (1 - e) * (1 - e) * y0 + 2 * (1 - e) * e * my + e * e * y1;
      const rr0 = hC * 0.16;
      g.strokeStyle = 'rgba(70,70,90,.7)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(bx, by + rr0);
      g.lineTo(bx - 4, by + rr0 * 3);
      g.stroke();
      g.fillStyle = '#e63946';
      g.beginPath();
      g.ellipse(bx, by, rr0 * 0.85, rr0, 0, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.beginPath();
      g.ellipse(bx - rr0 * 0.3, by - rr0 * 0.35, rr0 * 0.2, rr0 * 0.32, -0.4, 0, 7);
      g.fill();
    }
  }
}
