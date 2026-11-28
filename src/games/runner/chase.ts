import './runner.css';
import { buzz } from '../../haptics';
import { activeLevel, recordAnswer } from '../../math/adaptive';
import { createGenerator, type Question } from '../../math/generator';
import { getState } from '../../storage';
import type { GameContext } from '../types';
import { loadArt, trimmed, WORLDS } from './art';
import { drawRunner } from './character';
import { createRun, gateCount, GIANT_TIME, grant, jump, move, nextPace, PACE_MAX, PACE_MIN, PACE_START, skipFinish, step, type Run } from './engine';
import { accessoriesOf, bundlesText, chooseRunner, madeSince, READY_ID, residentPictures, shelfOf, whoCards } from './pick';
import { sayLine, hush, textOf } from './voice';
import type { SquishyData } from '../squishy/save';
import type { Prio } from '../../lobby/carnival/voice';
import { Painter, makeSprites } from './render';
import { DEFAULT_TUNING, SLIDERS, cleanTuning, type Tuning } from './tuning';

/** how far a finger goes before it is a swipe (px), and how still a tap is */
const SWIPE = 24;
/**
 * A touch that is lifted without a real movement (within 22 px; a swipe begins at 24) is a jump, however long it was held (a child of seven sometimes presses long).
 * (A jump at the moment of the touch was tried and left out: a finger that rests a moment before a swipe made a jump and a lane change, in 30 of 30 such swipes.)
 */
const TAP_MOVE = 22;

const generator = createGenerator();

export interface Gesture { kind: 'move' | 'jump'; dir?: -1 | 1; via: 'swipe' | 'tap' | 'swipe-up' | 'key'; /** when (for the tests) */ t?: number }

function exerciseHtml(q: Question): string {
  const v = q.visual;
  if (q.text) return q.ltr ? `<span dir="ltr">${q.text}</span>` : q.text;
  if (v?.kind === 'emoji') return `<span dir="ltr">${v.emoji.repeat(Math.min(10, v.n))}</span><small>כמה?</small>`;
  if (v?.kind === 'tenframe') return `<span dir="ltr">${'●'.repeat(v.filled)}${'○'.repeat(10 - v.filled)}</span><small>כמה ●?</small>`;
  return '?';
}

class Chase {
  private root = document.createElement('div');
  private canvas = document.createElement('canvas');
  private g: CanvasRenderingContext2D;
  private painter: Painter;
  private run: Run;
  private tuning: Tuning;
  private ro: ResizeObserver | null = null;
  private raf = 0;
  private last = 0;
  private time = 0;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private dprSet = false;
  private slowFrames = 0;
  private stableT = 0;
  /** the picture went up to 1.25x in this run (once) */
  private raised = false;
  /** the quality that this device holds, saved: 'low' (it went back, or never started: never tries to go up), 'high' (it held 1.25x), or not yet known */
  private quality: 'low' | 'high' | '' = '';
  /** after the rise: the time and the frames of the second that is being watched, and how long the watch lasts */
  private watch = { t: 0, n: 0, total: 0 };
  private state: 'ready' | 'count' | 'run' | 'end' = 'ready';
  /** the pictures are loaded and decoded: only then the button of the start works */
  private ready = false;
  /** what is still to be learned (saved: once she has jumped over an obstacle and changed lane for another, the lessons do not come back), and the runs that she has done (the arrows over the obstacles go after ten) */
  private learned: { jump: boolean; move: boolean };
  private runs: number;
  /** the pace of the next run (it goes up a little after a clear run and down after a bad one), and the bundles of balloons that she has brought back (both saved) */
  private pace: number;
  private bundles: number;
  /** the squishies of the shelf, the one who runs (and whether she is from the shelf), what she wears, the last choice (saved), and which load of a runner is the latest */
  private shelf: SquishyData[] = [];
  private pick!: { d: SquishyData; onShelf: boolean };
  private acc: string[] = [];
  private pickedId: string | null;
  private loadTok = 0;
  /** the ⚙️ panel is for the parents' door (and ?runner) only */
  private lab = false;
  /** the screen of the choice: shown when there are squishies on the shelf; with an empty shelf only at the very first entry (saved), and after that through "who runs?" at the end of a run */
  private wantPicker = false;
  private forcePicker = false;
  /** the cards that are on the screen of the choice (the shelf, or the ready cat) */
  private cards: SquishyData[] = [];
  /** the first run of this visit says the opening; the lines of the run that wait to be shown as text */
  private firstRun = true;
  private texts: string[] = [];
  private textUntil = 0;
  private lastBump = -99;
  private sorrySaid = false;
  private handEl!: HTMLElement;
  private handKind = '';
  private countT = 0;
  private countEl!: HTMLElement;
  private shownCount = -1;
  private disp = 0;
  private paused = false;
  private dead = false;
  private banked = 0;
  private qEl!: HTMLElement;
  private starsEl!: HTMLElement;
  private msgEl!: HTMLElement;
  private overlay!: HTMLElement;
  private panel!: HTMLElement;
  private reduced = false;
  private shownGate = -1;
  /** when the run itself began (after the 3, 2, 1), for the measure of the first second */
  private runFrom = 0;
  /** the time of `draw` (ms, a running average): for measuring on a slow device */
  private drawMsAvg = 0;
  private qOn = false;
  /** for the tests of the browser (dev only): what the screen recognised, how fast it drew, a player who plays by itself */
  gestures: Gesture[] = [];
  frames: number[] = [];
  brain: ((r: Run, dt: number) => void) | null = null;
  private finger: { id: number; x: number; y: number; t: number; fired: boolean; jumped: boolean; timer: number; lx: number; ly: number } | null = null;
  private cleanups: (() => void)[] = [];

  constructor(private c: GameContext) {
    this.tuning = cleanTuning(c.load<unknown>('tuning', null));
    const lr = c.load<{ jump?: boolean; move?: boolean } | null>('learned', null);
    this.learned = { jump: lr?.jump !== false, move: lr?.move !== false };
    this.runs = Math.max(0, Number(c.load<number>('runs', 0)) || 0);
    const pc = Number(c.load<number>('pace', PACE_START));
    this.pace = Number.isFinite(pc) ? Math.min(PACE_MAX, Math.max(PACE_MIN, pc)) : PACE_START;
    this.bundles = Math.max(0, Math.floor(Number(c.load<number>('bundles', 0)) || 0));
    const pk = c.load<string | null>('pick', null);
    this.pickedId = typeof pk === 'string' ? pk : null;
    this.pick = chooseRunner([], null);
    try {
      this.lab = sessionStorage.getItem('runner-lab') === '1';
    } catch {
      /* ignore */
    }
    const q = c.load<string>('quality', '');
    this.quality = q === 'low' || q === 'high' ? q : '';
    this.g = this.canvas.getContext('2d', { alpha: false })!;
    this.painter = new Painter(this.g, makeSprites());
    this.run = this.newRun();
    this.painter.marks = this.runs < 10;
    this.reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.build();
    // everything is loaded and decoded while the start screen shows (a small mark turns); the button works only when it is all ready
    void this.loadAll();
    this.size();
    this.ro = new ResizeObserver(() => this.size());
    this.ro.observe(this.root);
    // a star that has flown to the counter is counted there, and the counter jumps
    // a quiet thump at each landing of the hop (the hop is drawn by the painter)
    this.painter.onHop = () => this.c.sound.play('step', 140 + (Math.floor(this.time * 3.5) % 2) * 25);
    this.painter.onArrive = (n) => {
      this.disp += n;
      this.starsEl.textContent = String(this.disp);
      const pill = this.starsEl.parentElement!;
      pill.classList.remove('bump');
      void pill.offsetWidth;
      if (!this.reduced) pill.classList.add('bump');
    };
    this.show('ready');
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }

  /** the one who runs is drawn once (the picture from behind, the picture from the front, the two pictures of a run), sharp, 512 px times the pixel ratio of the screen; what she wears is on all of them */
  private async loadRunner(): Promise<void> {
    const tok = ++this.loadTok;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const p = await drawRunner(this.pick.d, this.acc, scale);
    if (this.dead || tok !== this.loadTok) return;
    this.painter.sp.back = p.back;
    this.painter.sp.front = p.front;
    this.painter.setRunFrames(p.run, p.runScale);
  }
  private async loadAll(): Promise<void> {
    try {
      this.shelf = shelfOf();
    } catch {
      this.shelf = [];
    }
    // she comes back from making a squishy of her own: it is the one that is lit (if she made none, nothing changes)
    const before = this.c.load<string[] | null>('making', null);
    if (before) {
      this.c.save('making', null);
      const made = madeSince(Array.isArray(before) ? before : null, this.shelf);
      if (made) {
        this.pickedId = made.id;
        this.c.save('pick', made.id);
        this.wantPicker = true;
      }
    }
    this.pick = chooseRunner(this.shelf, this.pickedId);
    this.wantPicker = this.wantPicker || this.shelf.length > 0 || !this.c.load<boolean>('pickSeen', false);
    this.acc = this.pick.onShelf ? await accessoriesOf(this.pick.d) : [];
    if (this.dead) return;
    // the screen of the choice (with the squishies of the shelf) is made now that they are known
    if (this.state === 'ready') this.show('ready');
    await Promise.all([
      this.loadRunner().catch(() => undefined),
      loadArt(WORLDS[0]).then((a) => {
        if (!this.dead) this.painter.art = a;
      }).catch(() => undefined),
    ]);
    await this.painter.warm().catch(() => undefined);
    if (this.dead) return;
    this.ready = true;
    this.markReady();
    void this.loadFriends();
  }
  /** the friends at the side of the road: residents of the carnival that she has met, and squishies of her shelf (a decoration, small, off the road) */
  private async loadFriends(): Promise<void> {
    try {
      const urls = (await residentPictures()).sort(() => Math.random() - 0.5).slice(0, 6);
      const { flatPicture } = await import('../../lobby/carnival/mine');
      const mine = await Promise.all(this.shelf.filter((d) => d.id !== this.pick.d.id).slice(-3).map((d) => flatPicture(d, 192)));
      const load = (u: string): Promise<HTMLImageElement | null> => new Promise((ok) => {
        const im = new Image();
        im.onload = () => ok(im);
        im.onerror = () => ok(null);
        im.src = u;
      });
      const ims = (await Promise.all([...urls, ...mine].map(load))).filter((i): i is HTMLImageElement => !!i);
      if (!this.dead) this.painter.friends = ims.map((im) => trimmed(im, 192));
    } catch {
      /* the friends are a decoration: the road is empty at the sides without them */
    }
  }

  private newRun(): Run {
    return createRun({
      tuning: this.tuning,
      rng: Math.random,
      next: () => generator.next(activeLevel(), getState().settings.enabledTypes),
      solved: (q, attempts) => recordAnswer(q.type, attempts),
      // what she has not yet learned: the first low obstacle and the first tall one come slowly with a hand that shows what to do
      tutorial: { ...this.learned },
      pace: this.pace,
    });
  }

  private build(): void {
    const r = this.root;
    r.className = 'rn-root';
    r.innerHTML = `
      <div class="rn-hud">
        <button type="button" class="rn-x" aria-label="חזרה">✕</button>
        <div class="rn-stars">⭐ <b>0</b></div>
        <button type="button" class="rn-gear" aria-label="הגדרות">⚙️</button>
      </div>
      <div class="rn-q"></div>
      <div class="rn-msg"></div>
      <div class="rn-count"></div>
      <div class="rn-hand" hidden><div class="rn-hand-arrow"></div><div class="rn-hand-hand">👆</div><i class="rn-hand-ring"></i><p class="rn-hand-label"></p></div>
      <div class="rn-panel" hidden></div>
      <div class="rn-overlay"></div>`;
    r.insertBefore(this.canvas, r.firstChild);
    this.canvas.className = 'rn-canvas';
    this.c.container.appendChild(r);
    this.qEl = r.querySelector('.rn-q')!;
    this.starsEl = r.querySelector('.rn-stars b')!;
    this.msgEl = r.querySelector('.rn-msg')!;
    this.countEl = r.querySelector('.rn-count')!;
    this.handEl = r.querySelector('.rn-hand')!;
    this.overlay = r.querySelector('.rn-overlay')!;
    this.panel = r.querySelector('.rn-panel')!;
    r.querySelector('.rn-x')!.addEventListener('click', () => this.exit());
    r.querySelector('.rn-gear')!.addEventListener('click', () => this.togglePanel());
    if (!this.lab) r.querySelector<HTMLElement>('.rn-gear')!.style.display = 'none';
    this.buildPanel();
    // the fingers: a swipe sideways changes lane, a swipe up or a tap jumps
    const on = <K extends keyof HTMLElementEventMap>(t: K, f: (e: HTMLElementEventMap[K]) => void): void => {
      r.addEventListener(t, f as EventListener);
      this.cleanups.push(() => r.removeEventListener(t, f as EventListener));
    };
    const free = (e: Event): boolean => !(e.target as HTMLElement).closest('button, .rn-panel, .rn-overlay');
    on('pointerdown', (e) => {
      if (!free(e) || this.finger) return;
      const f = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), fired: false, jumped: false, timer: 0, lx: e.clientX, ly: e.clientY };
      this.finger = f;
    });
    on('pointermove', (e) => {
      const f = this.finger;
      if (!f || f.id !== e.pointerId) return;
      f.lx = e.clientX;
      f.ly = e.clientY;
      if (f.fired) return;
      const dx = e.clientX - f.x;
      const dy = e.clientY - f.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
      f.fired = true;
      if (Math.abs(dx) >= Math.abs(dy)) this.act({ kind: 'move', dir: dx > 0 ? 1 : -1, via: 'swipe' });
      else if (dy < 0 && !f.jumped) this.act({ kind: 'jump', via: 'swipe-up' });
    });
    const end = (e: PointerEvent): void => {
      const f = this.finger;
      if (!f || f.id !== e.pointerId) return;
      this.finger = null;
      window.clearTimeout(f.timer);
      if (f.fired || f.jumped) return;
      const moved = Math.hypot(e.clientX - f.x, e.clientY - f.y);
      if (moved <= TAP_MOVE) this.act({ kind: 'jump', via: 'tap' });
    };
    on('pointerup', end);
    on('pointercancel', () => {
      if (this.finger) window.clearTimeout(this.finger.timer);
      this.finger = null;
    });
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'ArrowLeft') this.act({ kind: 'move', dir: -1, via: 'key' });
      else if (e.key === 'ArrowRight') this.act({ kind: 'move', dir: 1, via: 'key' });
      else if (e.key === 'ArrowUp' || e.key === ' ') this.act({ kind: 'jump', via: 'key' });
    };
    window.addEventListener('keydown', key);
    this.cleanups.push(() => window.removeEventListener('keydown', key));
  }

  private act(gst: Gesture): void {
    this.gestures.push({ ...gst, t: performance.now() });
    if (this.state !== 'run' || this.paused) return;
    // a tap in the end goes straight to the results
    if (this.run.phase === 'finish') {
      skipFinish(this.run);
      return;
    }
    if (gst.kind === 'move') move(this.run, gst.dir!);
    else jump(this.run);
  }

  // ---------------------------------------------------------------- the ⚙️ panel
  private buildPanel(): void {
    const p = this.panel;
    p.innerHTML = `${SLIDERS.map((s) => `<label>${s.label}<b data-v="${s.key}"></b><input type="range" min="${s.min}" max="${s.max}" step="${s.step}" data-k="${s.key}"></label>`).join('')}
      <div class="rn-note">מהירות, קפיצה, מעבר מסלול והאטה משפיעים מיד. מרחק בין שערים בריצה הבאה.</div>
      <div class="rn-row"><button type="button" class="rn-btn" data-copy>העתק ערכים</button><button type="button" class="rn-btn alt" data-reset>ברירת מחדל</button><button type="button" class="rn-btn alt" data-reset-tut>אפס הדרכה</button></div>`;
    const paint = (): void => {
      p.querySelectorAll<HTMLInputElement>('input[data-k]').forEach((i) => (i.value = String(this.tuning[i.dataset.k as keyof Tuning])));
      p.querySelectorAll<HTMLElement>('b[data-v]').forEach((b) => (b.textContent = String(this.tuning[b.dataset.v as keyof Tuning])));
    };
    paint();
    p.addEventListener('input', (e) => {
      const i = e.target as HTMLInputElement;
      if (!i.dataset.k) return;
      (this.tuning as unknown as Record<string, number>)[i.dataset.k] = Number(i.value);
      this.c.save('tuning', this.tuning);
      paint();
    });
    p.querySelector('[data-reset]')!.addEventListener('click', () => {
      Object.assign(this.tuning, DEFAULT_TUNING);
      this.c.save('tuning', this.tuning);
      paint();
    });
    // the lessons of the first run come back (and the little arrows over the obstacles: ten runs again), to try them again
    p.querySelector('[data-reset-tut]')!.addEventListener('click', (e) => {
      this.learned = { jump: true, move: true };
      this.c.save('learned', this.learned);
      this.runs = 0;
      this.c.save('runs', 0);
      this.painter.marks = true;
      const btn = e.currentTarget as HTMLButtonElement;
      btn.textContent = 'אופס ✓';
      window.setTimeout(() => (btn.textContent = 'אפס הדרכה'), 1400);
      // the next run is made new (the one in front of her stays as it is)
      this.run = this.newRun();
      this.shownGate = -1;
    });
    p.querySelector('[data-copy]')!.addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      const text = JSON.stringify(this.tuning, null, 1);
      const done = (): void => {
        btn.textContent = 'הועתק ✓';
        window.setTimeout(() => (btn.textContent = 'העתק ערכים'), 1400);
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
  private togglePanel(): void {
    this.panel.hidden = !this.panel.hidden;
    // while the panel is open the road waits
    this.paused = !this.panel.hidden;
  }

  // ---------------------------------------------------------------- the screens
  private show(s: 'ready' | 'count' | 'run' | 'end'): void {
    this.state = s;
    if (s === 'run') this.runFrom = performance.now();
    const o = this.overlay;
    o.hidden = s === 'run' || s === 'count';
    // no message stays over a screen (the end, the choice)
    if (s === 'end' || s === 'ready') {
      this.texts.length = 0;
      this.msgEl?.classList.remove('on');
      this.textUntil = 0;
    }
    if (s === 'ready') this.pickScreen();
    else if (s === 'end') {
      const r = this.run;
      const n = r.gates.length;
      const sq = '<button type="button" class="rn-btn alt" data-who>מי רץ?</button>';
      o.innerHTML = `<div class="rn-card"><h2>${r.caught ? 'תפסת את שובי! 🎈' : 'שובי ברח הפעם'}</h2><p>⭐ ${r.stars}</p><p>שערים נכונים: ${r.correct} מתוך ${n}</p>${this.bundles > 0 ? `<p class="rn-bundles">🎈 ${bundlesText(this.bundles)}</p>` : ''}<div class="rn-row"><button type="button" class="rn-btn" data-again>עוד ריצה</button>${sq}<button type="button" class="rn-btn alt" data-back>חזרה</button></div></div>`;
      // another run does not go through the gate again
      o.querySelector('[data-again]')!.addEventListener('click', () => this.again());
      o.querySelector('[data-who]')?.addEventListener('click', () => ((this.forcePicker = true), this.show('ready')));
      o.querySelector('[data-back]')!.addEventListener('click', () => this.exit());
    }
  }

  /** "Who runs today?": the squishies of the shelf (the last choice is lit), and the start button; with an empty shelf, the ready cat runs and there is only the start */
  private pickScreen(): void {
    const o = this.overlay;
    const showPicker = this.wantPicker || this.forcePicker;
    const card = document.createElement('div');
    card.className = 'rn-card' + (showPicker ? ' rn-pick' : '');
    const h = document.createElement('h2');
    h.textContent = showPicker ? textOf('rn_pick') : 'מרדף הבלונים';
    card.appendChild(h);
    if (showPicker) {
      const { who, make } = whoCards(this.shelf);
      this.cards = who;
      if (!this.c.load<boolean>('pickSeen', false)) this.c.save('pickSeen', true);
      const row = document.createElement('div');
      row.className = 'rn-shelf';
      for (const d of who) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rn-who' + (d.id === this.pick.d.id ? ' on' : '');
        b.dataset.id = d.id;
        const im = document.createElement('img');
        im.alt = '';
        im.draggable = false;
        const nm = document.createElement('span');
        nm.textContent = d.name || 'סקווישי';
        b.append(im, nm);
        row.appendChild(b);
        void import('../../lobby/carnival/mine').then((m) => m.flatPicture(d, 160)).then((u) => (im.src = u)).catch(() => undefined);
      }
      if (make) {
        // "make your own": the bowl of the workshop with a plus; it opens the workshop in free creation (through the gate, like any other game), and brings her back here
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rn-who rn-make';
        b.dataset.make = '1';
        const im = document.createElement('img');
        im.alt = '';
        im.draggable = false;
        im.src = `${import.meta.env.BASE_URL}squishy/props/bowl.webp`;
        const plus = document.createElement('i');
        plus.textContent = '+';
        plus.setAttribute('aria-hidden', 'true');
        const nm = document.createElement('span');
        nm.textContent = 'הכיני סקווישי משלך';
        b.append(plus, im, nm);
        row.appendChild(b);
      }
      row.addEventListener('click', (e) => {
        const t = e.target as HTMLElement;
        if (t.closest('.rn-make')) return this.makeOwn();
        const b = t.closest<HTMLElement>('.rn-who');
        if (b?.dataset.id) this.choose(b.dataset.id);
      });
      card.appendChild(row);
    } else {
      const p = document.createElement('p');
      p.textContent = 'שובי העורב חטף את הבלונים!';
      const p2 = document.createElement('p');
      p2.textContent = 'החליקי ימינה ושמאלה, הקישי כדי לקפוץ.';
      card.append(p, p2);
    }
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'rn-btn';
    go.dataset.go = '';
    go.textContent = 'יאללה!';
    go.disabled = !this.ready;
    go.addEventListener('click', () => this.ready && (this.run.phase === 'done' ? this.again() : this.begin()));
    const ld = document.createElement('div');
    ld.className = 'rn-load';
    ld.hidden = this.ready;
    ld.innerHTML = '<i class="rn-spin"></i> טוענת…';
    card.append(go, ld);
    o.replaceChildren(card);
  }

  /** "make your own squishy": the shelf as it is now is remembered (to light the new one when she is back), and the workshop opens in free creation through the usual way between games */
  private makeOwn(): void {
    this.c.save('making', this.shelf.map((d) => d.id));
    this.c.openGame?.('squishy', { mode: 'free' });
  }

  /** a squishy of the shelf is chosen: it is saved, and drawn anew (the button waits for it) */
  private choose(id: string): void {
    const d = this.cards.find((x) => x.id === id);
    if (!d || d.id === this.pick.d.id) return;
    this.pick = { d, onShelf: id !== READY_ID };
    this.pickedId = id;
    this.c.save('pick', id);
    this.ready = false;
    this.overlay.querySelectorAll('.rn-who').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.id === id));
    const go = this.overlay.querySelector<HTMLButtonElement>('[data-go]');
    if (go) go.disabled = true;
    this.overlay.querySelector('.rn-load')?.removeAttribute('hidden');
    const tok = this.loadTok + 1;
    void (id === READY_ID ? Promise.resolve([] as string[]) : accessoriesOf(d))
      .then((a) => {
        if (this.pick.d.id === id) this.acc = a;
        return this.pick.d.id === id ? this.loadRunner() : undefined;
      })
      .catch(() => undefined)
      .then(() => {
        if (this.dead || this.pick.d.id !== id || this.loadTok < tok) return;
        this.ready = true;
        this.markReady();
      });
  }

  /** "3, 2, 1" while the squishy warms up, then the run */
  /** the loading is over: the button works, the mark goes */
  private markReady(): void {
    const b = this.overlay.querySelector<HTMLButtonElement>('[data-go]');
    if (b) b.disabled = false;
    this.overlay.querySelector<HTMLElement>('.rn-load')?.setAttribute('hidden', '');
    // "who runs today?": said once, when the screen of the choice is there (the squishies of the shelf)
    if ((this.wantPicker || this.forcePicker) && this.state === 'ready' && !this.pickSaid) {
      this.pickSaid = true;
      void sayLine('rn_pick', 'entry');
    }
  }
  private pickSaid = false;

  private begin(): void {
    if (!this.ready) return;
    // with an empty shelf the screen of the choice is not shown again in this visit (it comes back through "who runs?" at the end of a run)
    if (!this.shelf.length) this.wantPicker = false;
    this.forcePicker = false;
    this.show('count');
    // the first run of the visit: the opening (and then the count), the others: "Ready, set, go!"
    if (this.firstRun) {
      this.firstRun = false;
      this.line('rn_intro', 'entry');
    } else this.line('rn_go', 'banner', false);
    this.sorrySaid = false;
    this.paused = false;
    this.last = 0;
    this.countT = 0;
    this.shownCount = -1;
  }
  private again(): void {
    this.bank();
    this.raised = false;
    this.stableT = 0;
    this.run = this.newRun();
    this.banked = 0;
    this.disp = 0;
    this.starsEl.textContent = '0';
    this.painter.fx.clear();
    this.shownGate = -1;
    this.qEl.classList.remove('on');
    this.begin();
  }
  private bank(): void {
    const n = this.run.stars - this.banked;
    if (n > 0) this.c.addStars(n);
    this.banked = this.run.stars;
  }
  private exit(): void {
    if (this.dead) return;
    this.bank();
    this.c.onExit();
  }

  // ---------------------------------------------------------------- the loop
  private size(): void {
    const rect = this.root.getBoundingClientRect();
    // the sharpness starts at 1x and goes up, once, to 1.25x after two steady seconds above 55 frames a second (see `adapt`): it never starts high and comes down
    if (!this.dprSet) this.dpr = this.quality === 'high' ? Math.min(window.devicePixelRatio || 1, 1.25) : 1;
    this.W = Math.max(1, Math.round(rect.width));
    this.H = Math.max(1, Math.round(rect.height));
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
  }

  private loop(now: number): void {
    if (this.dead) return;
    this.raf = requestAnimationFrame((t) => this.loop(t));
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
    this.last = now;
    this.frames.push(now);
    if (this.frames.length > 400) this.frames.shift();
    this.time += dt;
    const r = this.run;
    if (this.state === 'count' && !this.paused) {
      this.countT += dt;
      const n = 3 - Math.floor(this.countT / 0.75);
      if (n !== this.shownCount) {
        this.shownCount = n;
        this.countEl.textContent = n > 0 ? String(n) : '';
        this.countEl.classList.remove('on');
        void this.countEl.offsetWidth;
        if (n > 0) this.countEl.classList.add('on');
      }
      if (n <= 0) {
        this.countEl.textContent = '';
        this.show('run');
      }
    }
    if (this.state === 'run' && !this.paused) {
      this.brain?.(r, dt);
      step(r, dt);
      this.events();
      if (r.phase === 'done') {
        this.runs++;
        this.c.save('runs', this.runs);
        // the pace of the next run, and the bundle that went back to the carnival
        this.pace = nextPace(this.pace, r.hits);
        this.c.save('pace', this.pace);
        if (r.bundles > 0) {
          this.bundles += r.bundles;
          this.c.save('bundles', this.bundles);
        }
        this.painter.marks = this.runs < 10;
        this.bank();
        this.show('end');
      }
    }
    this.adapt(dt);
    this.hud();
    this.nextText(performance.now());
    // Shovi gives one balloon back: "sorry"
    if (this.state === 'run' && r.phase === 'finish' && r.caught && r.finishT >= 2.5 && !this.sorrySaid) {
      this.sorrySaid = true;
      this.line('rn_sorry', 'banner');
    }
    this.painter.flash = Math.max(0, this.painter.flash - dt * 2.5);
    this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const t0 = performance.now();
    this.painter.draw(r, this.W, this.H, this.time, this.reduced, dt, this.state === 'count');
    this.drawMsAvg += (performance.now() - t0 - this.drawMsAvg) * 0.05;
  }

  /**
   * The picture starts at 1x. After two seconds of the run in which every frame was faster than 55 a second it goes up, once in the run, to 1.25x (the screen's pixel ratio permitting), and only
   * between frames, never while a gate shows or a jump is on. A slow phone loses its particles first (1, half, none), and its picture never grows.
   */
  private adapt(dt: number): void {
    if (dt <= 0 || this.state !== 'run') return;
    const r = this.run;
    this.slowFrames = dt > 0.019 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 1);
    if (this.slowFrames >= 15) {
      this.slowFrames = 0;
      if (this.painter.fx.q > 0) this.painter.fx.q = this.painter.fx.q > 0.5 ? 0.5 : 0;
    }
    if (dt > 1 / 55) this.stableT = 0;
    else this.stableT += dt;
    const target = Math.min(window.devicePixelRatio || 1, 1.25);
    const busy = r.jt >= 0 || !!(r.nextGate && r.nextGate.prepared) || r.phase !== 'run';
    if (!this.raised && this.quality === '' && this.stableT >= 2 && this.dpr < target && !busy) {
      this.raised = true;
      this.dprSet = true;
      this.dpr = target;
      this.watch = { t: 0, n: 0, total: 0 };
      this.size();
    } else if (this.raised && this.dpr > 1 && this.quality === '') {
      // the rise is watched for four seconds, a second at a time: below 40 frames a second in one of them, and it goes back to 1x for good (saved for this device)
      this.watch.t += dt;
      this.watch.n++;
      this.watch.total += dt;
      if (this.watch.t >= 1) {
        const fps = this.watch.n / this.watch.t;
        if (fps < 40) {
          this.dpr = 1;
          this.quality = 'low';
          this.c.save('quality', 'low');
          this.size();
        } else if (this.watch.total >= 4) {
          this.quality = 'high';
          this.c.save('quality', 'high');
        }
        this.watch.t = 0;
        this.watch.n = 0;
      }
    }
  }

  private events(): void {
    const r = this.run;
    const s = this.c.sound;
    for (const e of r.events) {
      this.painter.event(e, r, this.reduced);
      switch (e.t) {
        case 'jump': s.play('jump'); break;
        case 'land': s.play('land'); break;
        case 'star': s.play('star', 760 + (r.stars % 8) * 55); break;
        case 'hit':
          s.play('squash');
          if (!e.shielded) {
            buzz(10);
            // "oops!": once in a while, not at every hit
            if (r.t - this.lastBump > 7) {
              this.lastBump = r.t;
              this.line('rn_bump', 'banner');
            }
          }
          break;
        case 'gate':
          if (e.ok) {
            s.play('gate');
            buzz(10);
            this.painter.flash = 0.5;
            // the right gate that brings her close to Shovi says so; the others cheer, one line and the other in turn
            this.line(r.correct === 2 ? 'rn_close' : `rn_right.${(r.correct - 1) % 2}`, 'tap');
            if (e.bonus) {
              s.play(e.bonus === 'magnet' ? 'magnet' : 'shield');
              this.line(e.bonus === 'magnet' ? 'rn_magnet' : 'rn_shield', 'banner');
            }
          } else {
            s.play('oops');
            this.line('rn_wrong', 'tap');
          }
          break;
        case 'pickup':
          s.play(e.kind === 'boost' ? 'zap' : e.kind);
          buzz(10);
          this.line(e.kind === 'magnet' ? 'rn_magnet' : e.kind === 'shield' ? 'rn_shield' : 'rn_boost', 'tap');
          break;
        case 'plow': s.play('whoosh'); break;
        case 'giant':
          if (e.on) {
            s.play('giant');
            this.line('rn_giant', 'tap');
          }
          break;
        case 'drop':
          s.play('drop');
          this.line('rn_balloon', 'banner');
          break;
        case 'balloon':
          s.play('pluck');
          buzz(10);
          this.line('rn_great', 'banner', false);
          break;
        case 'finish':
          s.play(e.caught ? 'win' : 'gentle');
          if (e.caught) this.line('rn_caught', 'tap');
          else {
            this.line('rn_escaped', 'tap');
            this.line('rn_finish', 'banner');
          }
          break;
        case 'tutorDone':
          this.learned[e.kind] = false;
          this.c.save('learned', this.learned);
          break;
        case 'light':
        case 'cleared':
        case 'retutor':
        case 'lane': break;
      }
    }
    r.events.length = 0;
  }

  /** a line of the list: its text on the screen (the one after another, never two at once) and, when it has a recording, its voice (through the one voice: a clip at a time) */
  private line(id: string, prio: Prio = 'banner', show = true): void {
    // a message never shows while the bubble of the exercise is on (the two are in the same place)
    if (show && !this.exerciseOn()) {
      const t = textOf(id);
      if (t) {
        this.texts.push(t);
        if (this.texts.length > 2) this.texts.shift();
      }
    }
    void sayLine(id, prio);
  }
  /** the bubble of the exercise is on (the gate is in view and not crossed yet): the same test as the one that shows it, on the run as it is now */
  private exerciseOn(): boolean {
    const r = this.run;
    const g = r.nextGate;
    return !!g && g.prepared && !!r.ex && r.phase === 'run';
  }
  /** the message is a white bubble under the counter of the stars, 2 seconds; with the exercise on the screen there is no message (and one that is on goes) */
  private nextText(now: number): void {
    if (this.exerciseOn()) {
      this.texts.length = 0;
      this.msgEl.classList.remove('on');
      this.textUntil = 0;
      return;
    }
    if (this.msgEl.classList.contains('on') && now >= this.textUntil - 150) this.msgEl.classList.remove('on');
    if (!this.texts.length || now < this.textUntil) return;
    this.msgEl.textContent = this.texts.shift()!;
    this.textUntil = now + 2150;
    this.msgEl.classList.add('on');
  }

  /** the exercise on the top of the screen: from the moment the gate comes into view until a moment after it */
  private hud(): void {
    const r = this.run;
    const g = r.nextGate;
    const idx = g ? r.gates.indexOf(g) : -1;
    const show = !!g && g.prepared && !!r.ex;
    if (show && idx !== this.shownGate) {
      this.qEl.innerHTML = exerciseHtml(r.ex!.q);
      this.shownGate = idx;
      // the first gate of a run: "a maths gate!"
      if (idx === 0) this.line('rn_gate', 'banner');
    } else if (show && r.ex && this.qEl.dataset.q !== r.ex.q.key) {
      this.qEl.innerHTML = exerciseHtml(r.ex.q);
    }
    if (r.ex && this.qEl.dataset.q !== r.ex.q.key) this.qEl.dataset.q = r.ex.q.key;
    const on = show && r.phase === 'run';
    if (on !== this.qOn) {
      this.qOn = on;
      this.qEl.classList.toggle('on', on);
    }
    // the hand of the lesson: a tap with an arrow up for a low obstacle, a slide to the side for a tall one
    const k = r.phase === 'run' && this.state === 'run' ? (r.tutShow ?? '') : '';
    if (k !== this.handKind) {
      this.handKind = k;
      this.handEl.hidden = !k;
      this.handEl.className = `rn-hand ${k}`;
      this.handEl.querySelector('.rn-hand-arrow')!.textContent = k === 'jump' ? '⬆' : k === 'move' ? '⬅  ➡' : '';
      this.handEl.querySelector('.rn-hand-label')!.textContent = k === 'jump' ? textOf('rn_how_jump') : k === 'move' ? textOf('rn_how_move') : '';
      if (k === 'jump') {
        this.line('rn_how_jump', 'banner', false);
        this.line('rn_jump', 'banner', false);
      } else if (k === 'move') this.line('rn_how_move', 'banner', false);
    }
  }

  // ---------------------------------------------------------------- the module's side
  pause(): void {
    if (this.state === 'run' || this.state === 'count') {
      this.state = 'ready';
      this.show('ready');
      this.overlay.querySelector('h2')!.textContent = 'מחכים לך';
    }
  }
  unmount(): void {
    this.dead = true;
    hush();
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    this.cleanups.forEach((f) => f());
    this.bank();
    this.root.remove();
  }
  /** for the browser tests */
  get api(): { run: Run; tuning: Tuning; gestures: Gesture[]; fps(): number; worst(): number; begin(): void; again(): void; setBrain(f: ((r: Run, dt: number) => void) | null): void; act(g: Gesture): void; ready(): boolean; state(): string; gates: number; drawMs(): number; useShape(id: string, colors?: [number, number, number][]): Promise<void>; learned(j: boolean, m: boolean): void; force(what: 'magnet' | 'shield' | 'boost' | 'giant' | 'balloon'): void; first(): { t: number[]; from: number }; particles(q: number): void; scale(): number } {
    const self = this;
    return {
      get run() { return self.run; },
      tuning: this.tuning,
      gestures: this.gestures,
      fps: () => {
        // the last 120 frames (two seconds)
        const f = self.frames.slice(-120);
        return f.length > 30 ? ((f.length - 1) * 1000) / (f[f.length - 1] - f[0]) : 0;
      },
      worst: () => {
        const f = self.frames.slice(-120);
        let w = 0;
        for (let i = 1; i < f.length; i++) w = Math.max(w, f[i] - f[i - 1]);
        return w;
      },
      begin: () => self.begin(),
      act: (g) => self.act(g),
      ready: () => self.ready,
      drawMs: () => self.drawMsAvg,
      useShape: async (id, colors) => {
        const { newSquishy } = await import('../squishy/save');
        const { originalColors } = await import('../squishy/shapes');
        const p = await drawRunner({ ...newSquishy(id), colors: colors ?? originalColors(id) }, [], Math.min(window.devicePixelRatio || 1, 2));
        self.painter.sp.back = p.back;
        self.painter.sp.front = p.front;
        self.painter.setRunFrames(p.run, p.runScale);
      },
      learned: (j, m) => {
        self.learned = { jump: j, move: m };
        self.run = self.newRun();
      },
      // dev only: a surprise now (for the pictures and the measures)
      force: (what) => {
        const r = self.run;
        if (what === 'giant') {
          r.giantT = GIANT_TIME;
          r.events.push({ t: 'giant', on: true });
        } else if (what === 'balloon') {
          r.balloons.push({ z: r.z + 14, lane: r.target, got: false, born: r.t });
          r.events.push({ t: 'drop' });
        } else {
          grant(r, what);
          r.events.push({ t: 'pickup', kind: what });
        }
      },
      first: () => ({ t: self.frames.slice(), from: self.runFrom }),
      particles: (q) => (self.painter.fx.q = q),
      scale: () => self.dpr,
      again: () => self.again(),
      setBrain: (b) => (self.brain = b),
      state: () => self.state,
      gates: gateCount(self.tuning.gateGap),
    };
  }
}

/** the chase of the balloons, built on a game's context (the module in index.ts loads this file when the game opens, so that the home screen does not carry it) */
export interface ChaseHandle { pause(): void; unmount(): void }
export function mountChase(c: GameContext): ChaseHandle {
  const chase = new Chase(c);
  if (import.meta.env.DEV) (window as unknown as { __runner?: unknown }).__runner = chase.api;
  return { pause: () => chase.pause(), unmount: () => chase.unmount() };
}
