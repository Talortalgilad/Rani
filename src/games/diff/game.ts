import './diff.css';
import { buzz } from '../../haptics';
import { getState } from '../../storage';
import { fillColors, loadStore, newSquishy, type SquishyData } from '../squishy/save';
import { originalColors, shapeInfo } from '../squishy/shapes';
import type { GameContext } from '../types';
import { loadArt, prepareSquishies, type DiffArt } from './art';
import { DIFF_PRESETS, SCENES, generate, hitDiff, IMG_H, IMG_W, maxDiffsOf, MIN_COUNT, sceneById, rectCenter, rectQuarter, ringOf, RING_MAX, type Diff, type Item, type Level, type Picture, type SquishyPick } from './gen';
import { drawScene, type Entry } from './render';

/** the scenes she can choose on the opening screen */
const SCENE_CHOICES: { id: string; label: string }[] = [
  { id: 'picnic', label: '🧺 פיקניק' },
  { id: 'cafe', label: '☕ בית הקפה' },
];
const DEFAULT_LEVEL: Level = { count: 3, fineness: 1 };
/** a tap that moves more than this is not a tap (px) */
const TAP_MOVE = 14;
/** SPEC 7: four taps on empty places in three seconds: the pictures breathe; 30 s with no find: a quarter glimmers; 30 s more: the area narrows */
const RAPID_TAPS = 4;
const RAPID_MS = 3000;
const AUTO1 = 30;
const AUTO2 = 60;

export interface DiffHandle { pause(): void; resume(): void; unmount(): void }

/** the squishies that can sit in the picture: the ones of her shelf (with their colours), and the ready ones, of other molds, to fill the places (a ready one has the colours of its mold) */
function squishyPool(): SquishyPick[] {
  const pool: SquishyPick[] = [];
  const molds = new Set<string>();
  const pickOf = (d: SquishyData): SquishyPick => {
    const colors = fillColors(d);
    const areas = shapeInfo(d.shape).areas;
    return { id: d.id, shape: d.shape, colors, main: colors[areas.indexOf(Math.max(...areas))] };
  };
  try {
    const g = (getState().games as Record<string, Record<string, unknown> | undefined>).squishy ?? {};
    for (const d of loadStore({ draft: null, shelf: g.shelf, orders: g.orders, carnival: g.carnival }).shelf.slice(0, 12)) {
      if (!molds.has(d.shape)) {
        molds.add(d.shape);
        pool.push(pickOf(d));
      }
    }
  } catch {
    /* no shelf: the ready ones */
  }
  for (const shape of ['cat', 'rabbit', 'dog', 'lion', 'cupcake', 'donut']) {
    if (pool.length >= 6) break;
    if (molds.has(shape)) continue;
    molds.add(shape);
    const d = { ...newSquishy(shape), id: `ready-${shape}`, colors: originalColors(shape) };
    pool.push(pickOf(d));
  }
  return pool;
}

class DiffGame {
  private root = document.createElement('div');
  private art: DiffArt | null = null;
  private arts = new Map<string, DiffArt>();
  private sceneId = 'picnic';
  private pool: SquishyPick[] = [];
  private level: Level;
  private pic!: Picture;
  private found = new Set<number>();
  private hints = 0;
  private state: 'loading' | 'ready' | 'play' | 'done' = 'loading';
  private dead = false;
  private paused = false;
  private raf = 0;
  private last = 0;
  private time = 0;
  private idleT = 0;
  /** the difference that the hint shows, and how far the hint that she asked for went: 1 a quarter of the picture, 2 a circle round it (the automatic hint is the same two steps, by the time) */
  private hintTarget = -1;
  private manual = 0;
  private frames: HTMLElement[] = [];
  private canvases: HTMLCanvasElement[] = [];
  private gs: CanvasRenderingContext2D[] = [];
  private bases: HTMLCanvasElement[] = [];
  /** the old second picture that fades out after a find (the thing goes back to its place) */
  private fadeB: { canvas: HTMLCanvasElement; t: number } | null = null;
  private px = 0;
  private dpr = 1;
  private rings: { diff: number; cx: number; cy: number; r: number; t: number }[] = [];
  private marks: { side: number; x: number; y: number; t: number }[] = [];
  private emptyTaps: number[] = [];
  private breatheT = 0;
  private reduced = false;
  private dots!: HTMLElement;
  private stageEl!: HTMLElement;
  private overlay!: HTMLElement;
  private panel!: HTMLElement;
  private lab = false;
  private seedInput!: HTMLInputElement;
  private cleanups: (() => void)[] = [];
  private touch: { id: number; x: number; y: number; side: number } | null = null;
  private starsGot = 0;
  private cheerEl!: HTMLElement;
  private roundReported = false;
  private ro: ResizeObserver | null = null;
  private needsDraw = true;

  constructor(private c: GameContext) {
    const savedScene = c.load<string | null>('scene', null);
    if (savedScene && SCENES.some((x) => x.id === savedScene)) this.sceneId = savedScene;
    const lv = c.load<Partial<Level> | null>('level', null);
    this.level = { count: Math.min(maxDiffsOf(sceneById(this.sceneId)), Math.max(MIN_COUNT, Math.round(Number(lv?.count) || DEFAULT_LEVEL.count))), fineness: Math.min(4, Math.max(1, Math.round(Number(lv?.fineness) || DEFAULT_LEVEL.fineness))) };
    this.reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    try {
      this.lab = sessionStorage.getItem('diff-lab') === '1';
    } catch {
      /* ignore */
    }
    this.build();
    this.show('loading');
    void this.loadAll();
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }

  // ---------------------------------------------------------------- the screen
  private build(): void {
    const r = this.root;
    r.className = 'df-root';
    r.innerHTML = `
      <div class="df-top"><button type="button" class="df-gear" aria-label="הגדרות" ${this.lab ? '' : 'hidden'}>⚙️</button><div class="df-dots" aria-label="כמה הבדלים נשארו"></div></div>
      <div class="df-cheer" aria-live="polite"></div><div class="df-stage"></div>
      <div class="df-bottom"><button type="button" class="df-btn hint" aria-label="רמז">💡</button><button type="button" class="df-btn x" aria-label="חזרה">✕</button></div>
      <div class="df-panel" hidden></div>
      <div class="df-overlay"></div>`;
    this.c.container.appendChild(r);
    this.dots = r.querySelector('.df-dots')!;
    this.cheerEl = r.querySelector('.df-cheer')!;
    this.stageEl = r.querySelector('.df-stage')!;
    this.overlay = r.querySelector('.df-overlay')!;
    this.panel = r.querySelector('.df-panel')!;
    // the two pictures, one over the other: the first, and the one that Shovi changed
    ['המקורית', 'שובי שינה'].forEach((name) => {
      const f = document.createElement('div');
      f.className = 'df-frame';
      const cv = document.createElement('canvas');
      const lb = document.createElement('span');
      lb.className = 'df-label';
      lb.textContent = name;
      const eye = document.createElement('div');
      eye.className = 'df-eye';
      eye.textContent = '👁️';
      f.append(cv, lb, eye);
      this.stageEl.appendChild(f);
      this.frames.push(f);
      this.canvases.push(cv);
      this.gs.push(cv.getContext('2d')!);
      this.bases.push(document.createElement('canvas'));
    });
    r.querySelector('.df-btn.x')!.addEventListener('click', () => this.exit());
    r.querySelector('.df-btn.hint')!.addEventListener('click', () => this.hint());
    r.querySelector('.df-gear')!.addEventListener('click', () => {
      this.panel.hidden = !this.panel.hidden;
      this.paused = !this.panel.hidden;
    });
    this.buildPanel();
    // a tap on either picture: down and up on the same place (a finger that moves more is not a tap)
    this.canvases.forEach((cv, side) => {
      const down = (e: PointerEvent): void => {
        if (this.touch) return;
        this.touch = { id: e.pointerId, x: e.clientX, y: e.clientY, side };
      };
      const up = (e: PointerEvent): void => {
        const t = this.touch;
        if (!t || t.id !== e.pointerId) return;
        this.touch = null;
        if (Math.hypot(e.clientX - t.x, e.clientY - t.y) <= TAP_MOVE) this.tapClient(side, e.clientX, e.clientY);
      };
      const cancel = (): void => void (this.touch = null);
      cv.addEventListener('pointerdown', down);
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', cancel);
      this.cleanups.push(() => (cv.removeEventListener('pointerdown', down), cv.removeEventListener('pointerup', up), cv.removeEventListener('pointercancel', cancel)));
    });
    this.ro = new ResizeObserver(() => this.layout());
    this.ro.observe(this.root);
  }

  private buildPanel(): void {
    const p = this.panel;
    p.innerHTML = `
      <label>מספר ההבדלים<b data-v="count"></b><input type="range" min="${MIN_COUNT}" max="${maxDiffsOf(sceneById(this.sceneId))}" step="1" data-k="count"></label>
      <label>דרגת העדינות<b data-v="fineness"></b><input type="range" min="1" max="4" step="1" data-k="fineness"></label>
      <label>הזרע של התמונה<input type="number" data-seed min="1" max="999999999" step="1"></label>
      <div class="df-note">עדינות 1: חסר והתחלף. 2 ומעלה: גם צבע. מ-3: חפצים קטנים יותר. המספרים חלים על התמונה הבאה.</div>
      <div class="df-row"><button type="button" data-copy>העתק זרע</button><button type="button" data-new>תמונה חדשה</button><button type="button" data-same>טען זרע</button></div>`;
    this.seedInput = p.querySelector('[data-seed]')!;
    const paint = (): void => {
      p.querySelectorAll<HTMLInputElement>('input[data-k]').forEach((i) => (i.value = String(this.level[i.dataset.k as keyof Level])));
      p.querySelectorAll<HTMLElement>('b[data-v]').forEach((b) => (b.textContent = String(this.level[b.dataset.v as keyof Level])));
    };
    paint();
    p.addEventListener('input', (e) => {
      const i = e.target as HTMLInputElement;
      if (!i.dataset.k) return;
      this.level[i.dataset.k as keyof Level] = Number(i.value);
      this.c.save('level', this.level);
      paint();
    });
    p.querySelector('[data-new]')!.addEventListener('click', () => ((this.panel.hidden = true), (this.paused = false), this.newPicture()));
    p.querySelector('[data-same]')!.addEventListener('click', () => {
      const s = Math.floor(Number(this.seedInput.value));
      if (Number.isFinite(s) && s > 0) (this.panel.hidden = true), (this.paused = false), this.newPicture(s);
    });
    p.querySelector('[data-copy]')!.addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      const text = String(this.pic?.seed ?? '');
      const done = (): void => {
        btn.textContent = 'הועתק ✓';
        window.setTimeout(() => (btn.textContent = 'העתק זרע'), 1400);
      };
      const fallback = (): void => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;opacity:0;top:0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
        } catch {
          /* ignore */
        }
        ta.remove();
        done();
      };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, fallback);
      else fallback();
    });
  }

  private show(s: 'loading' | 'ready' | 'play' | 'done'): void {
    this.state = s;
    const o = this.overlay;
    o.hidden = s === 'play';
    if (s === 'loading' || s === 'ready') {
      const presets = DIFF_PRESETS;
      o.innerHTML = `<div class="df-card"><h2>מה השתנה? 🔍</h2><p>שובי בלבל את התמונה!</p><p>מצאי מה השתנה.</p><div class="df-row" role="group" aria-label="בחירת תמונה">${SCENE_CHOICES.map((sc) => `<button type="button" class="df-chip${this.sceneId === sc.id ? ' on' : ''}" data-scene="${sc.id}">${sc.label}</button>`).join('')}</div><div class="df-row" role="group" aria-label="רמת קושי">${presets.map((p, i) => `<button type="button" class="df-chip${this.level.count === p.level.count && this.level.fineness === p.level.fineness ? ' on' : ''}" data-preset="${i}">${p.label}</button>`).join('')}</div><button type="button" class="df-go" data-go ${s === 'ready' ? '' : 'disabled'}>יאללה!</button>${s === 'loading' ? '<div class="df-note">טוענת…</div>' : ''}</div>`;
      o.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((b) => b.addEventListener('click', () => {
        this.level = presets[Number(b.dataset.preset)].level;
        this.c.save('level', this.level);
        this.c.sound.play('pop', 520);
        if (this.art) this.newPicture(undefined, false);
        this.show(s);
      }));
      o.querySelectorAll<HTMLButtonElement>('[data-scene]').forEach((b) => b.addEventListener('click', () => void this.chooseScene(b.dataset.scene!, s)));
      o.querySelector('[data-go]')!.addEventListener('click', () => s === 'ready' && this.begin());
    }
  }

  private async loadAll(): Promise<void> {
    try {
      this.pool = squishyPool();
      this.art = await this.artFor(this.sceneId);
    } catch {
      /* the scene is drawn with what there is */
    }
    if (this.dead || !this.art) return;
    this.newPicture(undefined, false);
    this.show('ready');
  }

  /** the pictures of a scene, loaded once and kept (the other scene is ready when she goes back to it) */
  private async artFor(sceneId: string): Promise<DiffArt> {
    let art = this.arts.get(sceneId);
    if (!art) {
      art = await loadArt(sceneId);
      this.arts.set(sceneId, art);
      await prepareSquishies(art, this.pool.map((p) => ({ sq: p.id, kind: `sq:${p.shape}` }) as Item));
    }
    return art;
  }

  /** she chose another picture on the opening screen: it is saved, its art is loaded, and a new picture of it is made */
  private async chooseScene(sceneId: string, back: 'loading' | 'ready'): Promise<void> {
    if (sceneId === this.sceneId && this.art) return;
    this.sceneId = sceneId;
    this.c.save('scene', sceneId);
    this.c.sound.play('pop', 580);
    this.level.count = Math.min(this.level.count, maxDiffsOf(sceneById(sceneId)));
    this.show('loading');
    try {
      this.art = await this.artFor(sceneId);
    } catch {
      /* the scene is drawn with what there is */
    }
    if (this.dead || !this.art) return;
    this.buildPanel();
    this.newPicture(undefined, false);
    this.show(back === 'loading' ? 'ready' : back);
  }

  private begin(): void {
    this.show('play');
    this.idleT = 0;
    this.needsDraw = true;
  }

  // ---------------------------------------------------------------- a picture
  private newPicture(seed?: number, play = true): void {
    if (!this.art) return;
    const s = seed ?? 1 + Math.floor(Math.random() * 999999);
    this.pic = generate(s, this.sceneId, this.level, this.pool);
    this.found = new Set();
    this.hints = 0;
    this.idleT = 0;
    this.hintTarget = -1;
    this.manual = 0;
    this.rings = [];
    this.marks = [];
    this.emptyTaps = [];
    this.fadeB = null;
    this.starsGot = 0;
    this.roundReported = false;
    if (this.cheerEl) this.cheerEl.textContent = '';
    if (this.seedInput) this.seedInput.value = String(s);
    this.dots.innerHTML = this.pic.diffs.map(() => '<i class="df-dot"></i>').join('');
    void prepareSquishies(this.art, [...this.pic.a, ...this.pic.b]).then(() => {
      this.renderBases();
    });
    this.layout();
    this.renderBases();
    if (play) this.show('play');
  }

  /** the things of the second picture now: a difference that was found shows the first picture's thing */
  private itemsB(): Item[] {
    const out: Item[] = [];
    for (const it of this.pic.a) {
      const d = this.pic.diffs.findIndex((x) => x.slot === it.slot);
      if (d >= 0 && !this.found.has(d)) {
        const b = this.pic.b.find((x) => x.slot === it.slot);
        if (b) out.push(b);
      } else out.push(it);
    }
    return out;
  }
  private renderBases(): void {
    if (!this.art || !this.pic) return;
    const W = this.canvases[0].width;
    const H = this.canvases[0].height;
    if (!W) return;
    const draw = (side: number, items: Item[]): void => {
      const b = this.bases[side];
      if (b.width !== W || b.height !== H) {
        b.width = W;
        b.height = H;
      }
      drawScene(b.getContext('2d')!, this.art!, W, H, items.map((item): Entry => ({ item })));
    };
    draw(0, this.pic.a);
    draw(1, this.itemsB());
    this.needsDraw = true;
  }

  /** the size of the two pictures: 4:3, the same size, as big as the screen allows (never wider than the screen less 32 px) */
  private layout(): void {
    const r = this.root.getBoundingClientRect();
    if (!r.width) return;
    const top = this.root.querySelector('.df-top')!.getBoundingClientRect().height;
    const bottom = this.root.querySelector('.df-bottom')!.getBoundingClientRect().height;
    const gap = 10;
    const availH = r.height - top - bottom - gap - 8;
    const w = Math.max(200, Math.floor(Math.min(r.width - 32, ((availH / 2) * 4) / 3)));
    const h = Math.round((w * IMG_H) / IMG_W);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.px = w;
    this.frames.forEach((f, i) => {
      f.style.width = `${w}px`;
      f.style.height = `${h}px`;
      const cv = this.canvases[i];
      const cw = Math.round(w * this.dpr), ch = Math.round(h * this.dpr);
      if (cv.width !== cw || cv.height !== ch) {
        cv.width = cw;
        cv.height = ch;
      }
    });
    this.renderBases();
  }

  // ---------------------------------------------------------------- the fingers
  private tapClient(side: number, cx: number, cy: number): void {
    const rect = this.canvases[side].getBoundingClientRect();
    this.tapUnits(side, ((cx - rect.left) / rect.width) * IMG_W, ((cy - rect.top) / rect.height) * IMG_H);
  }
  /** a tap at a place of the scene (units), on the first (0) or the second (1) picture */
  tapUnits(side: number, x: number, y: number): void {
    if (this.state !== 'play' || this.paused || !this.pic) return;
    const i = hitDiff(this.pic, x, y, this.found);
    if (i >= 0) return this.find(i);
    // an empty place: a small shake of the point, no sound that says "wrong", nothing taken away
    this.marks.push({ side, x, y, t: 0 });
    this.c.sound.play('nudge');
    const now = performance.now();
    this.emptyTaps = this.emptyTaps.filter((t) => now - t < RAPID_MS);
    this.emptyTaps.push(now);
    if (this.emptyTaps.length >= RAPID_TAPS) {
      // four taps in three seconds: the pictures breathe for a moment, with a small eye, to invite her to look
      this.emptyTaps = [];
      this.breatheT = 1;
      this.frames.forEach((f) => f.querySelector('.df-eye')!.classList.add('on'));
      window.setTimeout(() => this.frames.forEach((f) => f.querySelector('.df-eye')?.classList.remove('on')), 1100);
    }
    this.needsDraw = true;
  }

  private find(i: number): void {
    if (this.found.has(i)) return;
    const d: Diff = this.pic.diffs[i];
    this.found.add(i);
    // the second picture as it was: the old one fades out over the new one
    const old = document.createElement('canvas');
    old.width = this.bases[1].width;
    old.height = this.bases[1].height;
    old.getContext('2d')!.drawImage(this.bases[1], 0, 0);
    this.fadeB = { canvas: old, t: 0 };
    this.renderBases();
    // the circle: round the things that differ, as big as they are (never more than 40% of the width of the picture, never outside it), in both pictures, and it stays
    const rg = ringOf(d);
    this.rings.push({ diff: i, cx: rg.cx, cy: rg.cy, r: rg.r, t: 0 });
    this.dots.children[i]?.classList.add('on');
    this.c.sound.play('found');
    const left = this.pic.diffs.length - this.found.size;
    this.cheerEl.textContent = left === 0 ? 'מצאת את כולם!' : left === 1 ? 'מצאת! נשאר עוד אחד' : `מצאת! נשארו עוד ${left}`;
    this.cheerEl.classList.remove('pop'); void this.cheerEl.offsetWidth; this.cheerEl.classList.add('pop');
    buzz(10);
    // one star for each difference, to the counter at once (she keeps what she has found if she goes out)
    this.c.addStars(1);
    this.starsGot++;
    this.idleT = 0;
    if (this.hintTarget === i) {
      this.hintTarget = -1;
      this.manual = 0;
    }
    this.needsDraw = true;
    if (this.found.size === this.pic.diffs.length) window.setTimeout(() => !this.dead && this.finish(), 1100);
  }

  /** which step of the hint shows now: what she asked for, or what the time brought (30 s and 60 s with no find): 0 nothing, 1 a quarter of the picture, 2 a circle */
  private stage(): number {
    return Math.max(this.manual, this.idleT >= AUTO2 ? 2 : this.idleT >= AUTO1 ? 1 : 0);
  }
  /** the difference that the hint is about (one of the ones that are left; the same until it is found) */
  private ensureTarget(): number {
    const left = this.pic.diffs.map((_, i) => i).filter((i) => !this.found.has(i));
    if (!left.length) return -1;
    if (this.hintTarget < 0 || this.found.has(this.hintTarget)) this.hintTarget = left[Math.floor(Math.random() * left.length)];
    return this.hintTarget;
  }
  /** the hint button (free, always there): the first press lights the quarter of the picture where a difference is; a press on the same one narrows it to a circle round it */
  hint(): void {
    if (this.state !== 'play' || this.paused || !this.pic) return;
    if (this.found.size >= this.pic.diffs.length) return;
    if (this.stage() >= 1 && this.hintTarget >= 0 && !this.found.has(this.hintTarget)) this.manual = 2;
    else {
      this.ensureTarget();
      this.manual = 1;
    }
    this.hints++;
    this.c.sound.play('pop', 640);
    this.needsDraw = true;
  }

  private finish(): void {
    if (this.state !== 'play') return;
    // two more stars for a picture done with no hint
    const bonus = this.hints === 0 ? 2 : 0;
    if (bonus) this.c.addStars(bonus);
    this.starsGot += bonus;
    const o = this.overlay;
    this.state = 'done';
    o.hidden = false;
    o.innerHTML = `<div class="df-card"><h2>מצאת הכול! 🎉</h2><canvas></canvas><p>⭐ ${this.starsGot}</p><div class="df-row"><button type="button" class="df-go" data-next>עוד תמונה</button><button type="button" class="df-go alt" data-back>חזרה</button></div></div>`;
    const cv = o.querySelector('canvas')!;
    const w = 360;
    cv.width = Math.round(w * this.dpr);
    cv.height = Math.round(((w * IMG_H) / IMG_W) * this.dpr);
    if (this.art) drawScene(cv.getContext('2d')!, this.art, cv.width, cv.height, this.pic.a.map((item): Entry => ({ item })));
    // Shovi peeks from the corner, caught
    const sh = this.art?.extra.shovi;
    if (sh) {
      const im = document.createElement('img');
      im.className = 'df-shovi';
      im.src = sh.src;
      im.alt = '';
      o.querySelector('.df-card')!.appendChild(im);
    }
    this.c.sound.play('win');
    if (!this.roundReported) { this.roundReported = true; this.c.onRoundEnd({ won: true, stars: 0, score: this.pic.diffs.length }); }
    if (!this.reduced) {
      const card = o.querySelector('.df-card')!;
      for (let i = 0; i < 26; i++) {
        const s = document.createElement('i');
        s.className = 'df-confetti';
        s.style.setProperty('--x', `${(Math.random() - 0.5) * 320}px`);
        s.style.setProperty('--d', `${Math.random() * 0.35}s`);
        s.style.background = ['#ff6fb5', '#ffd23f', '#2bb3a3', '#7a5ab8', '#ff9a2e'][i % 5];
        card.appendChild(s);
      }
    }
    // another picture does not go through the gate again
    o.querySelector('[data-next]')!.addEventListener('click', () => this.newPicture());
    o.querySelector('[data-back]')!.addEventListener('click', () => this.exit());
  }

  // ---------------------------------------------------------------- the loop
  private loop(now: number): void {
    if (this.dead) return;
    this.raf = requestAnimationFrame((t) => this.loop(t));
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
    this.last = now;
    this.time += dt;
    if (this.state === 'play' && !this.paused && this.pic) {
      // the automatic hint: nothing shows a clock, and nothing is taken for it
      this.idleT += dt;
      if (this.stage() >= 1) this.ensureTarget();
    }
    if (!this.pic || !this.art) return;
    const animating = this.rings.some((r) => r.t < 1) || this.marks.length > 0 || !!this.fadeB || this.breatheT > 0 || (this.state === 'play' && this.stage() >= 1 && this.found.size < this.pic.diffs.length);
    if (!animating && !this.needsDraw) return;
    this.needsDraw = false;
    this.step(dt);
    this.drawSide(0);
    this.drawSide(1);
  }

  private step(dt: number): void {
    for (const r of this.rings) r.t = Math.min(1, r.t + dt / 0.4);
    for (const m of this.marks) m.t += dt / 0.5;
    this.marks = this.marks.filter((m) => m.t < 1);
    if (this.fadeB) {
      this.fadeB.t += dt / 0.55;
      if (this.fadeB.t >= 1) this.fadeB = null;
    }
    if (this.breatheT > 0) {
      this.breatheT = Math.max(0, this.breatheT - dt);
      const s = this.reduced ? 1 : 1 + 0.02 * Math.sin((1 - this.breatheT) * Math.PI);
      this.frames.forEach((f) => (f.style.transform = this.breatheT > 0 ? `scale(${s})` : ''));
    }
  }

  private drawSide(side: number): void {
    const g = this.gs[side];
    const cv = this.canvases[side];
    const W = cv.width, H = cv.height;
    const k = W / IMG_W;
    g.clearRect(0, 0, W, H);
    g.drawImage(this.bases[side], 0, 0);
    if (side === 1 && this.fadeB) {
      g.globalAlpha = 1 - this.fadeB.t;
      g.drawImage(this.fadeB.canvas, 0, 0);
      g.globalAlpha = 1;
    }
    g.save();
    g.scale(k, k);
    // the hint: a quarter of the picture glimmers, then a circle round the difference
    if (this.state === 'play' && this.pic && this.found.size < this.pic.diffs.length && this.stage() >= 1) {
      const t = this.ensureTarget();
      if (t >= 0) {
        const d = this.pic.diffs[t];
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 3.2);
        if (this.stage() === 1) {
          const q = rectQuarter(d.rect);
          g.fillStyle = `rgba(255,255,255,${0.14 + 0.2 * pulse})`;
          g.fillRect((q % 2) * (IMG_W / 2), Math.floor(q / 2) * (IMG_H / 2), IMG_W / 2, IMG_H / 2);
          g.strokeStyle = `rgba(255,224,102,${0.55 + 0.35 * pulse})`;
          g.lineWidth = 6;
          g.strokeRect((q % 2) * (IMG_W / 2) + 3, Math.floor(q / 2) * (IMG_H / 2) + 3, IMG_W / 2 - 6, IMG_H / 2 - 6);
        } else this.glow(g, d, pulse);
      }
    }
    // the circles of what was found (they stay)
    for (const r of this.rings) {
      const e = 1 - Math.pow(1 - r.t, 3);
      g.lineWidth = 7;
      g.strokeStyle = '#ff9a2e';
      g.beginPath();
      g.arc(r.cx, r.cy, r.r * (0.55 + 0.45 * e), 0, Math.PI * 2 * Math.max(0.02, e));
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(255,255,255,.9)';
      g.beginPath();
      g.arc(r.cx, r.cy, r.r * (0.55 + 0.45 * e) + 7, 0, Math.PI * 2 * Math.max(0.02, e));
      g.stroke();
    }
    // a tap on an empty place: the point shakes a little and goes
    for (const m of this.marks) {
      if (m.side !== side) continue;
      const wob = this.reduced ? 0 : Math.sin(m.t * 38) * 7 * (1 - m.t);
      g.globalAlpha = 1 - m.t;
      g.strokeStyle = 'rgba(255,255,255,.95)';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(m.x + wob, m.y, 22 + 10 * m.t, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }
    g.restore();
  }

  /** the area that the hint shows: a soft disc, bigger than the thing, that breathes */
  private glow(g: CanvasRenderingContext2D, d: Diff, pulse: number): void {
    const [cx, cy] = rectCenter(d.rect);
    const r = Math.min(RING_MAX / 2 - 9, Math.max(d.rect.w, d.rect.h) * 0.8 + 26);
    const gr = g.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
    gr.addColorStop(0, `rgba(255,224,102,${0.5 + 0.2 * pulse})`);
    gr.addColorStop(1, 'rgba(255,224,102,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = `rgba(255,255,255,${0.7 + 0.3 * pulse})`;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
    g.stroke();
  }

  // ---------------------------------------------------------------- the module's side
  pause(): void {
    this.paused = true;
  }
  resume(): void {
    this.paused = false;
    this.last = 0;
    this.needsDraw = true;
  }
  private exit(): void {
    if (this.dead) return;
    this.c.onExit();
  }
  unmount(): void {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    this.cleanups.forEach((f) => f());
    this.root.remove();
  }
  /** for the tests of the browser (dev only) */
  get api() {
    const self = this;
    return {
      get pic() { return self.pic; },
      get found() { return [...self.found]; },
      get hints() { return self.hints; },
      get target() { return self.hintTarget; },
      get stage() { return self.stage(); },
      get state() { return self.state; },
      get idleT() { return self.idleT; },
      set idleT(v: number) { self.idleT = v; },
      get level() { return self.level; },
      get scene() { return self.sceneId; },
      set level(v: Level) { self.level = v; },
      ready: () => self.state === 'ready' || self.state === 'play',
      begin: () => self.begin(),
      next: (seed?: number) => self.newPicture(seed),
      hint: () => self.hint(),
      tap: (side: number, x: number, y: number) => self.tapUnits(side, x, y),
      /** the middle of the tap area of every difference on the screen, for each of the two pictures (client pixels), and the size of a tap area in pixels */
      screen: () => self.pic.diffs.map((d) => [0, 1].map((side) => { const r = self.canvases[side].getBoundingClientRect(); const k = r.width / IMG_W; return { x: r.left + (d.rect.x + d.rect.w / 2) * k, y: r.top + (d.rect.y + d.rect.h / 2) * k, w: d.rect.w * k, h: d.rect.h * k, frame: { left: r.left, top: r.top, right: r.right, bottom: r.bottom } }; })),
      frames: () => self.canvases.map((c) => { const r = c.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height }; }),
      pixels: (side: number) => { const c = self.bases[side]; return Array.from(c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data); },
      get px() { return self.px; },
      empty: () => self.pic.diffs.map((d) => d.rect),
      found1: (i: number) => self.find(i),
      get bases() { return self.bases; },
      get rings() { return self.rings.length; },
      get marks() { return self.marks.length; },
      get breathing() { return self.breatheT > 0; },
      get stars() { return self.starsGot; },
    };
  }
}

export function mountDiff(c: GameContext): DiffHandle {
  const g = new DiffGame(c);
  if (import.meta.env.DEV) (window as unknown as { __diff?: unknown }).__diff = g.api;
  return { pause: () => g.pause(), resume: () => g.resume(), unmount: () => g.unmount() };
}
