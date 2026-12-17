// בית הקפה של החיות — stage 6 (SPEC-cafe.md §7.6), the last stage: the
// guest book (a card per animal, favourite order, visits, a sticker from
// the third visit) and decorations bought with tips — tablecloths, a plant,
// a sign, balloons, a rug and string lights that stay in the scene every
// day. Tips come from the till and from finishing a day (one per star).
// Earlier stages keep their flow: intro video, 16-day journey, two tables,
// memory bubbles and the till.

import type { GameContext, GameModule } from '../types';
import { speak, stopSpeaking } from '../../speech';
import { buzz } from '../../haptics';
import { MENU, itemById, type MenuItemId } from './menu';
import { ANIMALS, WAITRESS } from './animals';
import {
  BUBBLE_HIDE_MS,
  HELP_AFTER_MS,
  TRAY_MAX,
  checkTray,
  feedbackLine,
  makeDayFor,
  nextNeededItem,
  orderPhrase,
  quantityPhrase,
  starsForDay,
  type Customer,
} from './orders';
import {
  billTotal,
  changeIsRight,
  coinsPhrase,
  countingSteps,
  makePayment,
  maxBillForLevel,
  sumCoins,
  type Bill,
  type Coin,
} from './till';
import {
  PLAYABLE_DAYS,
  WEEK_TITLES,
  dayConfig,
  isUnlocked,
  nextDay,
  recordDay,
} from './journey';
import { DECOR, buyDecor, chooseDecor, dayTip, type DecorState } from './decor';
import { guestBook, recordVisit, stickerJustUnlocked } from './guestbook';
import './cafe.css';

interface CafeSave {
  daysPlayed: number;
  bestStars: number;
  visits: Record<string, number>;
  introSeen?: boolean;
  starsByDay?: Record<number, number>;
  /** Parent setting (SPEC §9): week 4 with or without payment. Default on. */
  tillOn?: boolean;
  /** Tips collected at the till and at day's end, for decorations (§4). */
  tips?: number;
  decorOwned?: string[];
  decorChosen?: string[];
}

const INTRO_VIDEO = '/cafe/cafe-intro.mp4';
const INTRO_POSTER = '/cafe/cafe-intro-poster.jpg';

const icon = `<svg viewBox="0 0 100 100" width="64" height="64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="100" height="100" rx="22" fill="#fbe8cd"/><path d="M22 40 L78 40 L72 78 Q71 84 64 84 L36 84 Q29 84 28 78 Z" fill="#ffffff" stroke="#5b3a29" stroke-width="4" stroke-linejoin="round"/><path d="M78 48 Q92 50 90 60 Q88 70 75 68" fill="none" stroke="#5b3a29" stroke-width="4"/><path d="M40 30 Q36 22 40 15 M56 30 Q52 22 56 15" fill="none" stroke="#e2543e" stroke-width="4" stroke-linecap="round"/><circle cx="43" cy="58" r="3" fill="#5b3a29"/><circle cx="57" cy="58" r="3" fill="#5b3a29"/><path d="M44 66 Q50 71 56 66" fill="none" stroke="#5b3a29" stroke-width="3" stroke-linecap="round"/></svg>`;

/** One table: who sits there, her tray, and where she is in the visit. */
interface Slot {
  customer: Customer | null;
  tray: MenuItemId[];
  state: 'empty' | 'entering' | 'ordering' | 'serving' | 'paying' | 'leaving';
  /** Week 4 payment, once the tray was served right. */
  bill: Bill | null;
  /** Change coins Rani has put in the bowl so far. */
  changeGiven: Coin[];
  /** Counting the bowl together after a wrong amount (teaching, §3.3). */
  counting: boolean;
  bubbleShown: boolean;
  feedback: string | null;
  /** The stuck-help glow already counted once for this customer (week 3+). */
  helpCounted: boolean;
}

let ctx: GameContext | null = null;
let root: HTMLElement | null = null;
let timers: number[] = [];
const namedTimers = new Map<string, number>();
let paused = false;
let screen: 'intro' | 'start' | 'map' | 'day' | 'summary' | 'guests' | 'decor' = 'start';
let currentDay = 1;

let customers: Customer[] = [];
let slots: Slot[] = [];
let nextCustomer = 0; // next index in `customers` to seat
let activeSlot = 0;
let corrections = 0;
let reshows = 0; // bubble re-shows + counted help, week 3 memory (SPEC §3.4)
let served = 0;
let dayStickers: string[] = []; // animals whose sticker opened today
let dayTipsEarned = 0;

function later(fn: () => void, ms: number): void {
  timers.push(window.setTimeout(fn, ms));
}

function laterNamed(key: string, fn: () => void, ms: number): void {
  clearNamed(key);
  namedTimers.set(key, window.setTimeout(fn, ms));
}

function clearNamed(key: string): void {
  const t = namedTimers.get(key);
  if (t !== undefined) window.clearTimeout(t);
  namedTimers.delete(key);
}

function clearTimers(): void {
  for (const t of timers) window.clearTimeout(t);
  timers = [];
  for (const t of namedTimers.values()) window.clearTimeout(t);
  namedTimers.clear();
}

const cfg = () => dayConfig(currentDay);
const slotEl = (i: number): HTMLElement | null =>
  root?.querySelector<HTMLElement>(`.cafe-slot[data-slot="${i}"]`) ?? null;
const anyBusy = (): boolean => slots.some((s) => s.state === 'entering' || s.state === 'serving' || s.state === 'paying' || s.state === 'leaving');
const tillActive = (): boolean => cfg().till && saveState().tillOn !== false;

function saveState(): CafeSave {
  return ctx!.load<CafeSave>('cafe', { daysPlayed: 0, bestStars: 0, visits: {}, starsByDay: {} });
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  html = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (html) node.innerHTML = html;
  return node;
}

function render(): void {
  if (!root) return;
  root.innerHTML = '';
  root.classList.toggle('paused', paused);
  if (screen === 'intro') renderIntro();
  else if (screen === 'start') renderStart();
  else if (screen === 'map') renderMap();
  else if (screen === 'day') renderDay();
  else if (screen === 'guests') renderGuests();
  else if (screen === 'decor') renderDecor();
  else renderSummary();
}

/** Chosen decorations (§4), as scene classes + extra elements. */
function decorState(): DecorState {
  const save = saveState();
  return { tips: save.tips ?? 0, decorOwned: save.decorOwned ?? [], decorChosen: save.decorChosen ?? [] };
}

function decorClasses(): string {
  return decorState().decorChosen.map((id) => ` decor-${id}`).join('');
}

function decorHtml(): string {
  const chosen = decorState().decorChosen;
  let html = '';
  if (chosen.includes('lights')) {
    html += `<div class="cafe-string-lights" aria-hidden="true">${'<span></span>'.repeat(9)}</div>`;
  }
  if (chosen.includes('sign')) {
    html += '<div class="cafe-wall-sign" aria-hidden="true"><span class="wall-sign-cup"></span>בית הקפה</div>';
  }
  if (chosen.includes('plant')) {
    html += '<div class="cafe-big-plant" aria-hidden="true"><span class="plant-leaves"><i></i><i></i><i></i></span><span class="plant-pot"></span></div>';
  }
  if (chosen.includes('balloons')) {
    html += '<div class="cafe-balloons" aria-hidden="true"><span class="balloon b1"></span><span class="balloon b2"></span><span class="balloon b3"></span></div>';
  }
  return html;
}

/** The café room itself: window, lamps, menu board, floor. Pure decoration. */
function backdropHtml(): string {
  return `${decorHtml()}
  <div class="cafe-wall"></div>
  <div class="cafe-bunting" aria-hidden="true">${'<span></span>'.repeat(9)}</div>
  <div class="cafe-window" aria-hidden="true">
    <div class="win-sky">
      <div class="win-sun"></div>
      <div class="win-cloud c1"></div>
      <div class="win-cloud c2"></div>
      <div class="win-hill h1"></div>
      <div class="win-hill h2"></div>
      <div class="win-tree"></div><div class="win-bird"><i></i></div><div class="win-butterfly"><i></i></div>
    </div>
    <div class="win-frame-v"></div>
    <div class="win-frame-h"></div>
    <div class="win-curtain start"></div>
    <div class="win-curtain end"></div>
    <div class="win-sill"><span class="win-pot"></span></div>
  </div>
  <div class="cafe-board" aria-hidden="true">
    <div class="board-title">תפריט</div>
    <div class="board-row"><span class="board-art">${MENU[0].art}</span><span class="board-line"></span></div>
    <div class="board-row"><span class="board-art">${MENU[1].art}</span><span class="board-line"></span></div>
    <div class="board-row"><span class="board-art">${MENU[2].art}</span><span class="board-line"></span></div>
  </div>
  <div class="cafe-lamp lamp-a" aria-hidden="true"><span class="lamp-cord"></span><span class="lamp-shade"></span><span class="lamp-glow"></span></div>
  <div class="cafe-lamp lamp-b" aria-hidden="true"><span class="lamp-cord"></span><span class="lamp-shade"></span><span class="lamp-glow"></span></div>
  <div class="cafe-shelf" aria-hidden="true"><span class="shelf-cup"></span><span class="shelf-cup pink"></span><span class="shelf-plant"></span></div>
  <div class="cafe-door" id="cafe-door" aria-hidden="true"><span class="door-panel"><span class="door-glass"></span><span class="door-sign">פתוח</span><span class="door-knob"></span><span class="door-bell"></span></span></div>
  <div class="cafe-floor" aria-hidden="true"></div>
  <div class="cafe-light" aria-hidden="true"></div>
  <div class="cafe-rug" aria-hidden="true"></div>`;
}

/** A background guest at a side table — atmosphere only, not interactive. */
function sideTableHtml(animalArt: string, side: 'start' | 'end', delay: string): string {
  const activity = side === 'start' ? 'reading' : 'chatting';
  return `
  <div class="cafe-side side-${side} ${activity}" data-tap="guest">
    <div class="side-bubble" aria-hidden="true"><span></span><span></span><span></span></div>
    <div class="side-animal" style="animation-delay:${delay}">${animalArt}</div>
    ${side === 'start' ? '<div class="side-paper" aria-hidden="true"><i></i><i></i><i></i></div>' : ''}
    <div class="side-table">
      <span class="side-cup"><span class="steam"><i></i><i></i></span></span>
    </div>
  </div>`;
}

function confettiHtml(): string {
  return `<div class="cafe-confetti" aria-hidden="true">${'<span></span>'.repeat(26)}</div>`;
}

function waitressHtml(orderArt: string): string {
  return `<div class="waitress-art">${WAITRESS}</div>
    <span class="waitress-tray"><span class="fly-items">${orderArt}</span></span>`;
}

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function finishIntro(): void {
  const save = saveState();
  save.introSeen = true;
  ctx!.save('cafe', save);
  screen = 'start';
  render();
}

function renderIntro(): void {
  const wrap = el('div', 'cafe-intro');
  const video = document.createElement('video');
  video.className = 'cafe-intro-video';
  video.src = INTRO_VIDEO;
  video.poster = INTRO_POSTER;
  video.autoplay = true;
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('aria-label', 'סרטון פתיחה: בית הקפה של החיות');
  video.addEventListener('ended', finishIntro);
  video.addEventListener('error', finishIntro);
  const skip = el('button', 'cafe-big-btn cafe-skip', 'דלג');
  skip.addEventListener('click', finishIntro);
  const sound = el('button', 'cafe-big-btn secondary cafe-intro-sound', '🔊 עם צליל');
  sound.addEventListener('click', () => {
    video.muted = false;
    void video.play().catch(() => undefined);
    sound.remove();
  });
  wrap.append(video, skip, sound);
  root!.append(wrap);
  void video.play().catch(() => undefined);
}

function renderStart(): void {
  const scene = el('div', `cafe-scene cafe-scene-full${decorClasses()}`, backdropHtml());
  const others = ANIMALS.slice(0, 2);
  scene.innerHTML += sideTableHtml(others[0].art, 'start', '0s');
  scene.innerHTML += sideTableHtml(others[1].art, 'end', '-1.4s');
  root!.append(scene);
  const overlay = el('div', 'cafe-overlay cafe-overlay-soft');
  overlay.append(el('div', 'big-art', MENU[4].art));
  const title = el('h2', '', 'בית הקפה של החיות');
  const save = saveState();
  const day = nextDay(save.starsByDay ?? {});
  const week = dayConfig(day).week;
  const sub = el(
    'p',
    '',
    week === 1
      ? 'היום ההזמנות בתמונות. את המלצרית!'
      : week === 2
        ? 'היום ההזמנות כתובות במילים. את המלצרית!'
        : week === 3
          ? 'שעת העומס: שני שולחנות, כמויות וזיכרון. את המלצרית!'
          : 'הקופה נפתחה: מחירים, תשלום ועודף. את המלצרית!',
  );
  const open = el('button', 'cafe-big-btn', `להמשיך ליום ${day}`);
  open.addEventListener('click', () => startDay(day));
  const map = el('button', 'cafe-big-btn secondary', 'מפת המסע');
  map.addEventListener('click', () => { screen = 'map'; render(); });
  const guests = el('button', 'cafe-big-btn secondary', '📖 ספר האורחים');
  guests.addEventListener('click', () => { screen = 'guests'; render(); });
  const decor = el('button', 'cafe-big-btn secondary', `🎨 לקשט · ${save.tips ?? 0} טיפים`);
  decor.addEventListener('click', () => { screen = 'decor'; render(); });
  const watch = el('button', 'cafe-big-btn secondary', '🎬 לצפות בסרטון שוב');
  watch.addEventListener('click', () => { screen = 'intro'; render(); });
  const tillToggle = el(
    'button',
    'cafe-big-btn secondary cafe-parent-toggle',
    `להורים: קופה ${save.tillOn === false ? 'כבויה' : 'דלוקה'}`,
  );
  tillToggle.setAttribute('aria-pressed', String(save.tillOn !== false));
  tillToggle.addEventListener('click', () => {
    const s = saveState();
    s.tillOn = s.tillOn === false ? true : false;
    ctx!.save('cafe', s);
    ctx!.sound.play('pop', 700);
    render();
  });
  overlay.append(title, sub, open, map, guests, decor, watch, tillToggle);
  root!.append(overlay);
}


/** The guest book (§4): a card per animal, silhouette until she first visits. */
function renderGuests(): void {
  const scene = el('div', `cafe-scene cafe-scene-full${decorClasses()}`, backdropHtml());
  root!.append(scene);
  const overlay = el('div', 'cafe-overlay cafe-overlay-soft cafe-scroll-overlay');
  overlay.append(el('h2', '', 'ספר האורחים'));
  const grid = el('div', 'cafe-guest-grid');
  for (const entry of guestBook(saveState().visits)) {
    const card = el('div', `cafe-guest-card${entry.met ? '' : ' unmet'}`);
    card.innerHTML = `
      <div class="guest-art" aria-hidden="true">${entry.animal.art}</div>
      <div class="guest-name">${entry.met ? entry.animal.name : 'עוד לא באה לבקר'}</div>
      ${entry.met
        ? `<div class="guest-fav">הכי אוהבת: ${entry.favouriteName}</div>
           <div class="guest-visits">ביקרה ${entry.visits} ${entry.visits === 1 ? 'פעם' : 'פעמים'}</div>
           ${entry.sticker ? '<div class="guest-sticker">⭐ מדבקה</div>' : `<div class="guest-sticker locked">מדבקה בביקור השלישי</div>`}`
        : '<div class="guest-fav">מי זו תהיה?</div>'}`;
    if (entry.met) {
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', entry.animal.name);
      card.addEventListener('click', () => {
        card.classList.remove('giggle');
        void card.offsetWidth;
        card.classList.add('giggle');
        speak(`${entry.animal.greeting}. הכי אוהבת ${entry.favouriteName}`);
        ctx!.sound.play('pop', 880);
      });
    }
    grid.append(card);
  }
  overlay.append(grid);
  const back = el('button', 'cafe-big-btn secondary', 'חזרה');
  back.addEventListener('click', () => { screen = 'start'; render(); });
  overlay.append(back);
  root!.append(overlay);
}

/** Decorating (§4): buy with tips, tap an owned one to put it up / take it down. */
function renderDecor(): void {
  const scene = el('div', `cafe-scene cafe-scene-full${decorClasses()}`, backdropHtml());
  scene.innerHTML += sideTableHtml(ANIMALS[0].art, 'start', '0s');
  scene.innerHTML += sideTableHtml(ANIMALS[1].art, 'end', '-1.4s');
  root!.append(scene);
  const state = decorState();
  const overlay = el('div', 'cafe-overlay cafe-overlay-soft cafe-scroll-overlay');
  overlay.append(el('h2', '', 'לקשט את בית הקפה'));
  overlay.append(el('p', 'cafe-tips-line', `יש לך ${state.tips} טיפים`));
  const grid = el('div', 'cafe-decor-grid');
  for (const item of DECOR) {
    const owned = state.decorOwned.includes(item.id);
    const chosen = state.decorChosen.includes(item.id);
    const afford = state.tips >= item.price;
    const card = el('button', `cafe-decor-card${chosen ? ' chosen' : ''}${owned ? ' owned' : ''}`);
    card.innerHTML = `
      <span class="decor-art" aria-hidden="true">${item.art}</span>
      <span class="decor-name">${item.name}</span>
      <span class="decor-price">${owned ? (chosen ? '✓ בבית הקפה' : 'בארון — ללחוץ לתלות') : `${item.price} טיפים${afford ? '' : ' · עוד קצת ויהיה שלך'}`}</span>`;
    card.setAttribute(
      'aria-label',
      owned ? `${item.name}, ${chosen ? 'תלוי בבית הקפה' : 'בארון'}` : `${item.name}, ${item.price} טיפים`,
    );
    card.addEventListener('click', () => {
      const current = decorState();
      if (current.decorOwned.includes(item.id)) {
        const next = chooseDecor(current, item.id);
        const save = saveState();
        save.decorChosen = next.decorChosen;
        ctx!.save('cafe', save);
        ctx!.sound.play('pop', 760);
        render();
        return;
      }
      const result = buyDecor(current, item.id);
      if (!result.ok) {
        // Not enough tips yet: a gentle wiggle, never a failure message.
        card.classList.remove('wiggle');
        void card.offsetWidth;
        card.classList.add('wiggle');
        speak(`עוד קצת טיפים ו${item.name} יהיה שלך`);
        ctx!.sound.play('gentle');
        return;
      }
      const save = saveState();
      save.tips = result.state.tips;
      save.decorOwned = result.state.decorOwned;
      save.decorChosen = result.state.decorChosen;
      ctx!.save('cafe', save);
      speak(`יש! ${item.name} בבית הקפה`);
      ctx!.sound.play('bonus');
      buzz(20);
      render();
    });
    grid.append(card);
  }
  overlay.append(grid);
  const back = el('button', 'cafe-big-btn secondary', 'חזרה');
  back.addEventListener('click', () => { screen = 'start'; render(); });
  overlay.append(back);
  root!.append(overlay);
}

function renderMap(): void {
  const save = saveState();
  const stars = save.starsByDay ?? {};
  const scene = el('div', `cafe-scene cafe-scene-full${decorClasses()}`, backdropHtml());
  root!.append(scene);
  const overlay = el('div', 'cafe-overlay cafe-overlay-soft cafe-map-overlay');
  overlay.append(el('h2', '', 'מפת המסע'));
  for (let week = 1; week <= 4; week++) {
    overlay.append(el('div', 'cafe-week-title', `שבוע ${week}: ${WEEK_TITLES[week - 1]}`));
    const row = el('div', 'cafe-map-row');
    for (let d = (week - 1) * 4 + 1; d <= week * 4; d++) {
      const unlocked = isUnlocked(d, stars);
      const btn = el('button', `cafe-day-btn${unlocked ? '' : ' locked'}${d % 4 === 0 ? ' party' : ''}`);
      const dayStars = stars[d] ?? 0;
      btn.innerHTML = `<span class="day-num">${d}${d % 4 === 0 ? ' 🎉' : ''}${unlocked ? '' : ' 🔒'}</span><span class="day-stars">${'⭐'.repeat(dayStars)}${'☆'.repeat(3 - dayStars)}</span>`;
      btn.disabled = !unlocked;
      btn.setAttribute('aria-label', unlocked ? `יום ${d}` : `יום ${d} נעול`);
      if (unlocked) btn.addEventListener('click', () => startDay(d));
      row.append(btn);
    }
    overlay.append(row);
  }
  const back = el('button', 'cafe-big-btn secondary', 'חזרה');
  back.addEventListener('click', () => { screen = 'start'; render(); });
  overlay.append(back);
  root!.append(overlay);
}

/* ---------- the day: one table (weeks 1–2) or two (week 3 rush) ---------- */

function emptySlot(): Slot {
  return { customer: null, tray: [], state: 'empty', bubbleShown: false, feedback: null, helpCounted: false, bill: null, changeGiven: [], counting: false };
}

function seatNext(i: number): void {
  const slot = slots[i];
  slot.tray = [];
  slot.feedback = null;
  slot.bubbleShown = false;
  slot.helpCounted = false;
  slot.bill = null;
  slot.changeGiven = [];
  slot.counting = false;
  if (nextCustomer < customers.length) {
    slot.customer = customers[nextCustomer++];
    slot.state = 'entering';
  } else {
    slot.customer = null;
    slot.state = 'empty';
  }
}

function startDay(day: number = currentDay): void {
  currentDay = day;
  customers = makeDayFor(day);
  slots = Array.from({ length: cfg().tables }, emptySlot);
  nextCustomer = 0;
  activeSlot = 0;
  corrections = 0;
  reshows = 0;
  served = 0;
  dayStickers = [];
  dayTipsEarned = 0;
  for (let i = 0; i < slots.length; i++) seatNext(i);
  screen = 'day';
  render();
  slots.forEach((slot, i) => {
    if (slot.state === 'entering') enterSlot(i, i * 650);
  });
}

function enterSlot(i: number, delay = 0): void {
  const slot = slots[i];
  if (!slot.customer) return;
  later(() => {
    if (screen !== 'day' || paused) return;
    const scene = root?.querySelector<HTMLElement>('.cafe-scene');
    scene?.classList.add('cam-enter');
    root?.querySelector('#cafe-door')?.classList.remove('closed');
    root?.querySelector('#cafe-door')?.classList.add('open');
    ctx!.sound.play('bell', 1318);
    later(() => ctx!.sound.play('bell', 1568), 160);
    for (let s = 0; s < 5; s++) later(() => ctx!.sound.play('step', 170), 350 + s * 230);
    later(() => root?.querySelector('#cafe-door')?.classList.add('closed'), 900);
    later(() => {
      if (screen !== 'day' || slots[i].state !== 'entering') return;
      slots[i].state = 'ordering';
      scene?.classList.remove('cam-enter');
      slotEl(i)?.querySelector('.cafe-customer')?.classList.remove('entering');
      showBubble(i, false);
      ctx!.sound.play('pop', 880);
      if (i === activeSlot) greet(i);
      activity();
    }, 1750);
  }, delay);
}

function orderSpeech(c: Customer): string {
  return cfg().quantities
    ? orderPhrase(c.lines)
    : c.order.map((id) => itemById(id).name).join(' ו');
}

function greet(i: number): void {
  const c = slots[i].customer;
  if (!c) return;
  speak(`${c.animal.greeting}. אפשר ${orderSpeech(c)}?`);
}

function speakOrder(i: number): void {
  const c = slots[i].customer;
  if (!c) return;
  speak(`אפשר ${orderSpeech(c)}?`);
}

/** Show a slot's order bubble; in week 3 it hides again after a few seconds. */
function showBubble(i: number, countReshow: boolean): void {
  const slot = slots[i];
  if (!slot.customer) return;
  if (countReshow && cfg().memory && !slot.bubbleShown) reshows++;
  slot.bubbleShown = true;
  const wrap = slotEl(i);
  wrap?.querySelector('.cafe-bubble')?.classList.add('shown');
  wrap?.querySelector('.cafe-speak')?.classList.add('shown');
  wrap?.querySelector('.cafe-bubble')?.classList.remove('hidden-away');
  if (cfg().memory) {
    laterNamed(`bubble-${i}`, () => {
      if (screen !== 'day' || slots[i].state !== 'ordering') return;
      slots[i].bubbleShown = false;
      const bubble = slotEl(i)?.querySelector<HTMLElement>('.cafe-bubble');
      bubble?.classList.add('hidden-away');
      // The speaker stays available even while the bubble is hidden.
      slotEl(i)?.querySelector('.cafe-speak')?.classList.add('shown');
    }, BUBBLE_HIDE_MS);
  }
}

/** Any action restarts the stuck-help countdown and clears the glow. */
function activity(): void {
  root?.querySelectorAll('.cafe-menu button.hint-glow').forEach((b) => b.classList.remove('hint-glow'));
  clearNamed('help');
  if (screen !== 'day' || paused) return;
  laterNamed('help', () => {
    if (screen !== 'day' || paused) return;
    const slot = slots[activeSlot];
    if (!slot.customer || slot.state !== 'ordering') return;
    const needed = nextNeededItem(slot.customer.order, slot.tray);
    if (!needed) return;
    root
      ?.querySelector<HTMLElement>(`.cafe-menu button[data-item="${needed}"]`)
      ?.classList.add('hint-glow');
    ctx!.sound.play('star', 1175);
    // Help is free in weeks 1–2; in week 3+ it counts like a re-show (§3.5).
    if (cfg().memory && !slot.helpCounted) {
      slot.helpCounted = true;
      reshows++;
    }
  }, HELP_AFTER_MS);
}

function renderDay(): void {
  const top = el('div', 'cafe-top');
  top.append(el('div', 'cafe-title', `בית הקפה של החיות · יום ${currentDay}`));
  const progress = el('div', 'cafe-progress');
  for (let i = 0; i < customers.length; i++) {
    progress.append(el('span', `dot${i < served ? ' done' : ''}`));
  }
  top.append(progress);

  const rush = cfg().tables === 2;
  const scene = el(
    'div',
    `cafe-scene daypart-${Math.min(served, 2)}${rush ? ' cafe-rush' : ''}${decorClasses()}`,
    backdropHtml(),
  );
  scene.addEventListener('click', onSceneTap);
  if (!rush) {
    const seated = slots[0].customer;
    const others = ANIMALS.filter((a) => a.id !== seated?.animal.id);
    scene.innerHTML += sideTableHtml(others[0].art, 'start', '-0.6s');
    scene.innerHTML += sideTableHtml(others[1].art, 'end', '-1.9s');
  }
  slots.forEach((slot, i) => scene.append(slotHtml(slot, i)));

  const counter = el('div', 'cafe-counter');
  const trayRow = el('div', 'cafe-tray-row');
  const trayBox = el('div', 'cafe-tray');
  trayBox.id = 'cafe-tray';
  const trayLabel = el('div', 'cafe-tray-label');
  trayLabel.id = 'cafe-tray-label';
  const serve = el('button', 'cafe-serve', 'להגיש');
  serve.id = 'cafe-serve';
  serve.addEventListener('click', serveTray);
  trayRow.append(trayLabel, trayBox, serve);

  const menu = el('div', `cafe-menu menu-${cfg().menuSize}`);
  for (const item of MENU.slice(0, cfg().menuSize)) {
    const price = tillActive()
      ? `<span class="menu-price" aria-hidden="true"><span class="coin coin-1">${item.price}</span></span>`
      : '';
    const btn = el(
      'button',
      '',
      `<span class="menu-art">${item.art}</span><span class="menu-name">${item.pointed}</span>${price}`,
    );
    btn.dataset.item = item.id;
    btn.setAttribute('aria-label', tillActive() ? `${item.name}, ${coinsPhrase(item.price)}` : item.name);
    btn.addEventListener('click', () => addToTray(item.id));
    menu.append(btn);
  }
  const paying = slots.findIndex((s) => s.state === 'paying');
  if (paying >= 0) counter.append(tillPanelHtml(paying));
  else counter.append(trayRow, menu);

  root!.append(top, scene, counter);
  refreshTray();
  refreshActive();
}

/** One table with its customer, bubble and speaker. */
function slotHtml(slot: Slot, i: number): HTMLElement {
  const rush = cfg().tables === 2;
  const wrap = el(
    'div',
    `cafe-slot${rush ? ` slot-${i}` : ' slot-single'}${i === activeSlot ? ' active' : ''}`,
  );
  wrap.dataset.slot = String(i);
  if (!slot.customer) {
    wrap.innerHTML = `
      <div class="cafe-seat">
        <div class="cafe-chair" aria-hidden="true"></div>
        <div class="cafe-table empty-table">
          <span class="table-cloth" aria-hidden="true"></span>
          <span class="table-vase" aria-hidden="true"><i></i></span>
        </div>
      </div>`;
    return wrap;
  }
  const c = slot.customer;
  const bubble = el('div', `cafe-bubble${slot.bubbleShown ? ' shown' : ''}`);
  bubble.innerHTML = bubbleHtml(slot, i);
  const speakBtn = el('button', `cafe-speak${slot.bubbleShown || cfg().memory ? ' shown' : ''}`, '🔊');
  speakBtn.setAttribute('aria-label', `להקריא את ההזמנה של ${c.animal.name}`);
  speakBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (paused || slots[i].state !== 'ordering') return;
    selectSlot(i, false);
    showBubble(i, true);
    speakOrder(i);
    activity();
  });
  const seat = el('div', 'cafe-seat');
  seat.innerHTML = '<div class="cafe-chair" aria-hidden="true"></div>';
  const customer = el(
    'div',
    `cafe-customer${slot.state === 'entering' ? ' entering' : ''}${slot.state === 'leaving' ? ' leaving' : ''}`,
  );
  customer.setAttribute('role', 'button');
  customer.setAttribute('aria-label', c.animal.name);
  if (slot.state === 'paying') customer.classList.add('happy');
  customer.append(el('div', 'animal', c.animal.art));
  const table = el('div', 'cafe-table');
  const servedFood =
    slot.state === 'paying' || slot.state === 'leaving'
      ? c.order.map((id) => `<span class="served-item">${itemById(id).art}</span>`).join('') +
        '<span class="steam big"><i></i><i></i><i></i></span>'
      : '';
  table.innerHTML =
    '<span class="table-cloth" aria-hidden="true"></span>' +
    '<span class="table-vase" aria-hidden="true"><i></i></span>' +
    `<span class="table-served${servedFood ? ' on' : ''}">${servedFood}</span>`;
  seat.append(customer, table);
  const nameTag = el('div', 'cafe-name-tag', c.animal.name);
  wrap.append(bubble, speakBtn, seat, nameTag);
  return wrap;
}

function bubbleHtml(slot: Slot, i: number): string {
  const c = slot.customer!;
  const feedback = slot.feedback ? `<span class="feedback-line">${slot.feedback}</span>` : '';
  return feedback + orderBubbleHtml(c, i);
}

function orderBubbleHtml(c: Customer, slotIndex: number): string {
  if (cfg().orderStyle === 'picture') {
    const pics = c.lines
      .map((line) => {
        const item = itemById(line.id);
        return `<button type="button" class="order-word order-pic" data-slot="${slotIndex}" data-item="${line.id}" aria-label="להקריא: ${item.name}"><span class="order-hint big" aria-hidden="true">${item.art}</span></button>`;
      })
      .join('');
    return `<span class="order-lead">אֶפְשָׁר</span> ${pics} <span class="order-lead">?</span>`;
  }
  const words = c.lines
    .map((line, li) => {
      const item = itemById(line.id);
      const text = cfg().quantities ? quantityPhrase(line, true) : item.pointed;
      const badge = line.count > 1 ? `<span class="order-count" aria-hidden="true">×${line.count}</span>` : '';
      return `<button type="button" class="order-word" data-slot="${slotIndex}" data-line="${li}" data-item="${line.id}" aria-label="להקריא: ${quantityPhrase(line)}"><span class="order-word-text">${text}</span>${badge}<span class="order-hint" aria-hidden="true">${item.art}</span></button>`;
    })
    .join('<span class="order-and">וְ</span>');
  return `<span class="order-lead">אֶפְשָׁר</span> ${words} <span class="order-lead">?</span>`;
}

function setBubble(i: number, html: string): void {
  const bubble = slotEl(i)?.querySelector<HTMLElement>('.cafe-bubble');
  if (bubble) bubble.innerHTML = html;
}

/** Mark the active table, its tray and the serve button. */
function refreshActive(): void {
  slots.forEach((_, i) => slotEl(i)?.classList.toggle('active', i === activeSlot));
  const label = root?.querySelector<HTMLElement>('#cafe-tray-label');
  const active = slots[activeSlot]?.customer;
  if (label) {
    label.textContent =
      cfg().tables === 2 && active ? `המגש של ${active.animal.name.split(' ')[0]}` : '';
    label.style.display = label.textContent ? '' : 'none';
  }
  const serve = root?.querySelector<HTMLButtonElement>('#cafe-serve');
  if (serve) {
    serve.textContent =
      cfg().tables === 2 && active ? `להגיש ל${active.animal.name.split(' ')[0]}` : 'להגיש';
  }
}

function selectSlot(i: number, giggle: boolean): void {
  if (!slots[i].customer) return;
  const changed = activeSlot !== i;
  activeSlot = i;
  refreshActive();
  refreshTray();
  if (changed) ctx!.sound.play('pop', 760);
  if (giggle) {
    const customerEl = slotEl(i)?.querySelector<HTMLElement>('.cafe-customer');
    customerEl?.classList.remove('giggle');
    void customerEl?.offsetWidth;
    customerEl?.classList.add('giggle');
    ctx!.sound.play('boing');
    later(() => customerEl?.classList.remove('giggle'), 700);
  }
  activity();
}

function renderTrayInto(box: HTMLElement): void {
  box.innerHTML = '';
  const tray = slots[activeSlot]?.tray ?? [];
  if (tray.length === 0) {
    box.append(el('span', 'tray-empty', 'המגש ריק'));
    return;
  }
  tray.forEach((id, i) => {
    const btn = el('button', 'tray-item', itemById(id).art);
    btn.setAttribute('aria-label', `להוריד מהמגש: ${itemById(id).name}`);
    btn.addEventListener('click', () => {
      const slot = slots[activeSlot];
      if (paused || slot.state !== 'ordering') return;
      slot.tray.splice(i, 1);
      ctx!.sound.play('pop', 520);
      renderTrayInto(box);
      activity();
    });
    box.append(btn);
  });
}

function refreshTray(): void {
  const box = root?.querySelector<HTMLElement>('#cafe-tray');
  if (box) renderTrayInto(box);
}

function addToTray(id: MenuItemId): void {
  const slot = slots[activeSlot];
  if (paused || screen !== 'day' || !slot || slot.state !== 'ordering') return;
  if (slot.tray.length >= TRAY_MAX) return;
  slot.tray.push(id);
  ctx!.sound.play('pop', 660);
  refreshTray();
  activity();
}


/* ---------- stage 5: the till (week 4) ---------- */

const coinHtml = (coin: Coin, extra = ''): string =>
  `<span class="coin coin-${coin} ${extra}" aria-hidden="true">${coin}</span>`;

/** The payment panel that replaces the counter while a customer pays. */
function tillPanelHtml(i: number): HTMLElement {
  const slot = slots[i];
  const c = slot.customer!;
  const bill = slot.bill!;
  const panel = el('div', 'cafe-till');
  const lines = c.lines
    .map((l) => {
      const item = itemById(l.id);
      return `<span class="till-line">${quantityPhrase(l)} · ${item.price * l.count}</span>`;
    })
    .join('');
  const given = sumCoins(slot.changeGiven);
  panel.innerHTML = `
    <div class="till-bill" role="status">
      <span class="till-title">החשבון של ${c.animal.name.split(' ')[0]}</span>
      ${lines}
      <span class="till-total">סך הכול: ${coinsPhrase(bill.total)}</span>
    </div>
    <div class="till-paid">
      <span class="till-label">${c.animal.name.split(' ')[0]} שילמה:</span>
      <span class="till-coins">${bill.paid.map((coin) => coinHtml(coin)).join('')}</span>
      <span class="till-paid-total">${bill.paidTotal}</span>
    </div>
    <div class="till-change">
      <span class="till-label">${bill.change === 0 ? 'תשלום מדויק! אין צורך בעודף' : 'כמה עודף להחזיר? שימי מטבעות בקערה:'}</span>
      <span class="till-bowl" id="till-bowl"></span>
      <span class="till-given" aria-live="polite">${given > 0 ? `בקערה: ${given}` : ''}</span>
    </div>`;
  const bowl = panel.querySelector<HTMLElement>('#till-bowl')!;
  slot.changeGiven.forEach((coin, ci) => {
    const btn = el('button', 'till-bowl-coin', coinHtml(coin));
    btn.setAttribute('aria-label', `להוציא מהקערה מטבע של ${coin}`);
    btn.disabled = slot.counting;
    btn.addEventListener('click', () => {
      if (paused || slots[i].counting) return;
      slots[i].changeGiven.splice(ci, 1);
      ctx!.sound.play('pop', 520);
      render();
    });
    bowl.append(btn);
  });
  if (slot.changeGiven.length === 0) bowl.append(el('span', 'till-bowl-empty', 'הקערה ריקה'));
  const actions = el('div', 'till-actions');
  for (const coin of [1, 5] as Coin[]) {
    const btn = el('button', 'cafe-coin-btn', `${coinHtml(coin)}<span>להוסיף ${coin}</span>`);
    btn.setAttribute('aria-label', `להוסיף לקערה מטבע של ${coin}`);
    btn.disabled = slot.counting;
    btn.addEventListener('click', () => {
      if (paused || slots[i].counting || slots[i].state !== 'paying') return;
      slots[i].changeGiven.push(coin);
      ctx!.sound.play('pop', coin === 5 ? 980 : 760);
      render();
    });
    actions.append(btn);
  }
  const submit = el(
    'button',
    'cafe-serve till-submit',
    bill.change === 0 ? 'תודה, אין עודף!' : 'לתת את העודף',
  );
  submit.disabled = slot.counting;
  submit.addEventListener('click', () => submitChange(i));
  actions.append(submit);
  panel.append(actions);
  return panel;
}

function startPayment(i: number): void {
  const slot = slots[i];
  if (!slot.customer || slot.state !== 'serving') return;
  const total = billTotal(slot.customer.lines);
  let bill = makePayment(total);
  // Maths-level cap (§3.3): at the gentlest level keep change under five.
  const level = ctx!.getSettings().mathLevel;
  if (maxBillForLevel(level) <= 10 && bill.change >= 5) {
    bill = makePayment(total, () => 0); // exact payment instead
  }
  slot.bill = bill;
  slot.changeGiven = [];
  slot.counting = false;
  slot.state = 'paying';
  activeSlot = i;
  setBubble(i, `החשבון ${coinsPhrase(bill.total)}`);
  showBubble(i, false);
  speak(
    bill.change === 0
      ? `החשבון ${coinsPhrase(bill.total)}. שילמתי בדיוק!`
      : `החשבון ${coinsPhrase(bill.total)}. הנה ${coinsPhrase(bill.paidTotal)}`,
  );
  ctx!.sound.play('bell', 1175);
  render();
  activity();
}

function submitChange(i: number): void {
  const slot = slots[i];
  if (paused || !slot.customer || slot.state !== 'paying' || !slot.bill || slot.counting) return;
  const bill = slot.bill;
  if (changeIsRight(bill, slot.changeGiven)) {
    slot.state = 'serving';
    const save = saveState();
    save.tips = (save.tips ?? 0) + 1;
    ctx!.save('cafe', save);
    setBubble(i, bill.change === 0 ? 'בדיוק! תודה רבה' : 'תודה על העודף!');
    showBubble(i, false);
    speak(bill.change === 0 ? 'בדיוק! תודה רבה' : 'תודה על העודף! והנה טיפ בשבילך');
    ctx!.sound.play('bonus');
    buzz(20);
    render();
    const scene = root?.querySelector<HTMLElement>('.cafe-scene');
    if (scene) {
      scene.insertAdjacentHTML('beforeend', confettiHtml());
      const hearts = el('div', `cafe-hearts${cfg().tables === 2 ? ` hearts-slot-${i}` : ''}`);
      hearts.innerHTML = '<span></span><span></span><span></span><span></span><span></span>';
      scene.append(hearts);
    }
    later(() => leaveSlot(i), 1500);
    return;
  }
  // Wrong bowl: count together, coin by coin — teaching, not a test (§3.3).
  slot.counting = true;
  const given = [...slot.changeGiven];
  const steps = countingSteps(given);
  speak('בואי נספור יחד');
  render();
  steps.forEach((step, si) => {
    later(() => {
      const coins = root?.querySelectorAll<HTMLElement>('.till-bowl-coin');
      coins?.forEach((coinEl, ci) => coinEl.classList.toggle('counting-now', ci === si));
      speak(String(step));
      ctx!.sound.play('pop', 660 + si * 70);
    }, 650 + si * 650);
  });
  later(() => {
    if (slots[i].state !== 'paying') return;
    slots[i].changeGiven = [];
    slots[i].counting = false;
    setBubble(i, `החשבון ${coinsPhrase(bill.total)}, שילמתי ${bill.paidTotal}. כמה עודף?`);
    showBubble(i, false);
    speak(`החשבון ${coinsPhrase(bill.total)}, שילמתי ${bill.paidTotal}. כמה עודף להחזיר?`);
    render();
    activity();
  }, 750 + steps.length * 650);
}

/** Wave goodbye and walk out through the door, then seat the next customer. */
function leaveSlot(i: number): void {
  const slot = slots[i];
  if (slot.state !== 'serving' && slot.state !== 'paying') return;
  slot.state = 'leaving';
  const customerEl = slotEl(i)?.querySelector<HTMLElement>('.cafe-customer');
  customerEl?.classList.remove('tasting');
  customerEl?.classList.add('leaving');
  root?.querySelector('#cafe-door')?.classList.remove('closed');
  root?.querySelector('#cafe-door')?.classList.add('open');
  setBubble(i, 'להתראות!');
  showBubble(i, false);
  ctx!.sound.play('bell', 1568);
  for (let s = 0; s < 4; s++) later(() => ctx!.sound.play('step', 170), 200 + s * 220);
  later(() => advanceSlot(i), 1150);
}

function serveTray(): void {
  const i = activeSlot;
  const slot = slots[i];
  if (paused || screen !== 'day' || !slot.customer || slot.state !== 'ordering') return;
  const c = slot.customer;
  const check = checkTray(c.order, slot.tray);
  activity();
  if (!check.ok) {
    // Gentle correction: the animal asks again, the tray stays for fixing.
    corrections++;
    const line = feedbackLine(check, c.order, slot.tray);
    slot.feedback = line;
    const asker = slotEl(i)?.querySelector<HTMLElement>('.cafe-customer');
    asker?.classList.remove('asking');
    void asker?.offsetWidth; // restart the head-tilt
    asker?.classList.add('asking');
    later(() => asker?.classList.remove('asking'), 1600);
    setBubble(i, bubbleHtml(slot, i));
    showBubble(i, false);
    speak(line);
    ctx!.sound.play('gentle');
    return;
  }

  slot.state = 'serving';
  slot.feedback = null;
  served++;
  slot.tray = [];
  refreshTray();
  setBubble(i, 'תודה! טעים מאוד');
  showBubble(i, false);
  clearNamed(`bubble-${i}`);
  ctx!.sound.play('correct');
  buzz(20);

  const wrap = slotEl(i);
  const customerEl = wrap?.querySelector<HTMLElement>('.cafe-customer');
  customerEl?.classList.remove('asking');
  const scene = root?.querySelector<HTMLElement>('.cafe-scene');
  scene?.classList.add('cam-serve');
  if (scene) {
    const orderArt = c.order.map((id) => `<span class="fly-item">${itemById(id).art}</span>`).join('');
    const waitress = el(
      'div',
      `cafe-waitress${cfg().tables === 2 ? ` to-slot-${i}` : ''}`,
      waitressHtml(orderArt),
    );
    scene.append(waitress);
    for (let s = 0; s < 6; s++) later(() => ctx!.sound.play('step', 190), 120 + s * 170);
  }
  later(() => {
    const servedBox = wrap?.querySelector<HTMLElement>('.table-served');
    if (servedBox) {
      servedBox.innerHTML =
        c.order.map((id) => `<span class="served-item">${itemById(id).art}</span>`).join('') +
        '<span class="steam big"><i></i><i></i><i></i></span>';
      servedBox.classList.add('on');
    }
    customerEl?.classList.add('happy', 'tasting');
    speak('תודה! טעים מאוד');
    ctx!.sound.play('bonus');
    scene?.querySelectorAll('.cafe-side').forEach((g) => g.classList.add('clapping'));
    // The other table applauds too — she is waiting patiently, not forgotten.
    slots.forEach((other, oi) => {
      if (oi !== i && other.state === 'ordering') {
        slotEl(oi)?.querySelector('.cafe-customer')?.classList.add('clapping-guest');
      }
    });
    if (scene) {
      scene.insertAdjacentHTML('beforeend', confettiHtml());
      const hearts = el('div', `cafe-hearts${cfg().tables === 2 ? ` hearts-slot-${i}` : ''}`);
      hearts.innerHTML = '<span></span><span></span><span></span><span></span><span></span>';
      scene.append(hearts);
    }
    for (let s = 0; s < 4; s++) later(() => ctx!.sound.play('pop', 740 + s * 90), s * 180);
  }, 1150);

  const save = saveState();
  if (stickerJustUnlocked(save.visits[c.animal.id] ?? 0)) dayStickers.push(c.animal.name);
  save.visits = recordVisit(save.visits, c.animal.id);
  ctx!.save('cafe', save);

  later(() => {
    if (slots[i].state !== 'serving') return;
    if (tillActive()) startPayment(i);
    else leaveSlot(i);
  }, 2500);
}

/** The served customer has left: seat the next one at this table, or finish. */
function advanceSlot(i: number): void {
  if (screen !== 'day') return;
  if (slots[i].state !== 'serving' && slots[i].state !== 'leaving') return;
  clearNamed(`bubble-${i}`);
  seatNext(i);
  const seatedState = ((): Slot['state'] => slots[i].state)();
  if (served >= customers.length) {
    finishDay();
    return;
  }
  // Keep the active table on someone who is actually ordering.
  if (slots[activeSlot].state !== 'ordering') {
    const other = slots.findIndex((s) => s.state === 'ordering');
    if (other >= 0) activeSlot = other;
    else if (seatedState === 'entering') activeSlot = i;
  }
  render();
  if (seatedState === 'entering') enterSlot(i);
  // The waiting customer's bubble may have hidden meanwhile; restore its state.
  slots.forEach((slot, oi) => {
    if (slot.state === 'ordering' && slot.bubbleShown) showBubble(oi, false);
  });
  activity();
}

function onSceneTap(e: MouseEvent): void {
  if (paused || screen !== 'day') return;
  const t = e.target as HTMLElement;
  const word = t.closest<HTMLElement>('.order-word');
  if (word?.dataset.item) {
    const i = Number(word.dataset.slot ?? activeSlot);
    const line = slots[i]?.customer?.lines[Number(word.dataset.line ?? 0)];
    word.classList.remove('read-pop');
    void word.offsetWidth;
    word.classList.add('read-pop');
    speak(line ? quantityPhrase(line) : itemById(word.dataset.item as MenuItemId).name);
    activity();
    return;
  }
  const slotWrap = t.closest<HTMLElement>('.cafe-slot');
  if (slotWrap) {
    const i = Number(slotWrap.dataset.slot ?? 0);
    const slot = slots[i];
    if (slot.customer && slot.state === 'ordering') {
      const wasHidden = cfg().memory && !slot.bubbleShown;
      selectSlot(i, !wasHidden);
      if (wasHidden) {
        // Tapping the animal re-shows her order — and counts for stars (§3.1).
        showBubble(i, true);
        speakOrder(i);
        ctx!.sound.play('pop', 880);
      }
      return;
    }
    if (slot.customer) {
      selectSlot(i, true);
      return;
    }
  }
  const guest = t.closest('.cafe-side');
  if (guest) {
    guest.classList.remove('giggle');
    void (guest as HTMLElement).offsetWidth;
    guest.classList.add('giggle');
    ctx!.sound.play('pop', 980);
    later(() => guest.classList.remove('giggle'), 700);
    return;
  }
  const lamp = t.closest('.cafe-lamp');
  if (lamp) {
    lamp.classList.remove('swing-big');
    void (lamp as HTMLElement).offsetWidth;
    lamp.classList.add('swing-big');
    ctx!.sound.play('bell', 1760);
    later(() => lamp.classList.remove('swing-big'), 1400);
    return;
  }
  if (t.closest('.cafe-window')) {
    const win = t.closest('.cafe-window');
    win?.classList.remove('bird-visit');
    void (win as HTMLElement).offsetWidth;
    win?.classList.add('bird-visit');
    ctx!.sound.play('star', 1320);
    later(() => win?.classList.remove('bird-visit'), 2600);
  }
}

function finishDay(): void {
  clearNamed('help');
  const stars = starsForDay(corrections, reshows);
  const save = saveState();
  save.daysPlayed++;
  save.bestStars = Math.max(save.bestStars, stars);
  save.starsByDay = recordDay(save.starsByDay ?? {}, currentDay, stars);
  dayTipsEarned = dayTip(stars);
  save.tips = (save.tips ?? 0) + dayTipsEarned;
  ctx!.save('cafe', save);
  screen = 'summary';
  ctx!.sound.play('win');
  // The host adds these stars to the shared counter (see main.ts onRoundEnd).
  ctx!.onRoundEnd({ won: true, stars, score: served });
  render();
}

function renderSummary(): void {
  const stars = starsForDay(corrections, reshows);
  const scene = el('div', `cafe-scene cafe-scene-full daypart-2${decorClasses()}`, backdropHtml());
  scene.innerHTML += sideTableHtml(ANIMALS[0].art, 'start', '0s');
  scene.innerHTML += sideTableHtml(ANIMALS[2].art, 'end', '-0.8s');
  scene.querySelectorAll('.cafe-side').forEach((g) => g.classList.add('clapping'));
  scene.insertAdjacentHTML('beforeend', confettiHtml());
  const party = el('div', 'cafe-party');
  party.innerHTML = ANIMALS.map((a) => `<span class="party-animal">${a.art}</span>`).join('');
  scene.append(party);
  root!.append(scene);
  const overlay = el('div', 'cafe-overlay cafe-overlay-soft cafe-overlay-party');
  overlay.append(el('h2', '', currentDay >= PLAYABLE_DAYS ? 'חגיגת סיום המסע!' : 'סוף היום בבית הקפה'));
  const starRow = el(
    'div',
    'cafe-stars',
    [1, 2, 3].map((n) => `<span class="${n <= stars ? '' : 'off'}">⭐</span>`).join(''),
  );
  const tips = saveState().tips ?? 0;
  const sub = el(
    'p',
    '',
    `${served} לקוחות שמחים היום · יום ${currentDay} במסע${reshows > 0 ? ` · ${reshows} הצצות חוזרות` : ''} · קיבלת ${dayTipsEarned} טיפים (יש לך ${tips})`,
  );
  overlay.append(starRow, sub);
  for (const name of dayStickers) {
    overlay.append(el('div', 'cafe-sticker', `⭐ מדבקה חדשה בספר האורחים: ${name}`));
  }
  if (dayConfig(currentDay).celebration) {
    overlay.append(el('div', 'cafe-sticker', `🎉 מדבקת שבוע ${dayConfig(currentDay).week} נפתחה!`));
  }
  const next = Math.min(currentDay + 1, PLAYABLE_DAYS);
  const again = el('button', 'cafe-big-btn', currentDay >= PLAYABLE_DAYS ? 'לשחק שוב את יום החגיגה' : `ליום ${next}`);
  again.addEventListener('click', () => ctx!.requestRound(() => startDay(next)));
  const map = el('button', 'cafe-big-btn secondary', 'מפת המסע');
  map.addEventListener('click', () => { screen = 'map'; render(); });
  const guestsBtn = el('button', 'cafe-big-btn secondary', '📖 ספר האורחים');
  guestsBtn.addEventListener('click', () => { screen = 'guests'; render(); });
  const decorBtn = el('button', 'cafe-big-btn secondary', '🎨 לקשט');
  decorBtn.addEventListener('click', () => { screen = 'decor'; render(); });
  const home = el('button', 'cafe-big-btn secondary', 'הביתה');
  home.addEventListener('click', () => ctx!.onExit());
  overlay.append(again, map, guestsBtn, decorBtn, home);
  root!.append(overlay);
}

const cafe: GameModule = {
  id: 'cafe',
  title: 'בית הקפה של החיות',
  icon,
  color: '#e8a87c',
  // The learning is inside the game itself (SPEC-cafe §1): no maths gate.
  noGate: true,
  resumeWithoutGate: true,
  mount(c: GameContext) {
    ctx = c;
    paused = false;
    screen = !saveState().introSeen && !reducedMotion() ? 'intro' : 'start';
    root = el('div', 'cafe');
    c.container.append(root);
    render();
  },
  canInterrupt: () => screen !== 'day' || !anyBusy(),
  pause() {
    paused = true;
    root?.querySelector('video')?.pause();
    clearTimers();
    stopSpeaking();
    root?.classList.add('paused');
  },
  resume() {
    paused = false;
    root?.classList.remove('paused');
    if (screen !== 'day') return;
    // Settle whatever was mid-animation when we paused.
    slots.forEach((slot, i) => {
      if (slot.state === 'entering') {
        slot.state = 'ordering';
        slotEl(i)?.querySelector('.cafe-customer')?.classList.remove('entering');
        showBubble(i, false);
      } else if (slot.state === 'paying') {
        slot.counting = false;
        render();
      } else if (slot.state === 'serving' || slot.state === 'leaving') {
        advanceSlot(i);
      } else if (slot.state === 'ordering' && slot.bubbleShown) {
        showBubble(i, false); // restart the memory countdown
      }
    });
    activity();
  },
  unmount() {
    clearTimers();
    stopSpeaking();
    root?.remove();
    root = null;
    ctx = null;
    customers = [];
    slots = [];
  },
};

export default cafe;
