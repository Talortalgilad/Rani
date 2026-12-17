// בית הקפה של החיות — stage 2 (SPEC-cafe.md §7.2) on the lively stage-1 café:
// a counter with 6 items, 4 animal customers ordering two items by written
// word (partial niqqud, tap a word to hear it, a small picture as a hint),
// a tray to build and serve, gentle feedback, and stars at the end of the day.
// No journey, no till, no guest book yet — those are later stages.

import type { GameContext, GameModule } from '../types';
import { speak, stopSpeaking } from '../../speech';
import { buzz } from '../../haptics';
import { MENU, itemById, type MenuItemId } from './menu';
import { ANIMALS, WAITRESS } from './animals';
import {
  TRAY_MAX,
  checkTray,
  feedbackLine,
  makeDayFor,
  starsForDay,
  type Customer,
} from './orders';
import {
  PLAYABLE_DAYS,
  WEEK_TITLES,
  dayConfig,
  isUnlocked,
  nextDay,
  recordDay,
} from './journey';
import './cafe.css';

interface CafeSave {
  daysPlayed: number;
  bestStars: number;
  visits: Record<string, number>;
  introSeen?: boolean;
  starsByDay?: Record<number, number>;
}

const INTRO_VIDEO = '/cafe/cafe-intro.mp4';
const INTRO_POSTER = '/cafe/cafe-intro-poster.jpg';

const icon = `<svg viewBox="0 0 100 100" width="64" height="64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="100" height="100" rx="22" fill="#fbe8cd"/><path d="M22 40 L78 40 L72 78 Q71 84 64 84 L36 84 Q29 84 28 78 Z" fill="#ffffff" stroke="#5b3a29" stroke-width="4" stroke-linejoin="round"/><path d="M78 48 Q92 50 90 60 Q88 70 75 68" fill="none" stroke="#5b3a29" stroke-width="4"/><path d="M40 30 Q36 22 40 15 M56 30 Q52 22 56 15" fill="none" stroke="#e2543e" stroke-width="4" stroke-linecap="round"/><circle cx="43" cy="58" r="3" fill="#5b3a29"/><circle cx="57" cy="58" r="3" fill="#5b3a29"/><path d="M44 66 Q50 71 56 66" fill="none" stroke="#5b3a29" stroke-width="3" stroke-linecap="round"/></svg>`;

let ctx: GameContext | null = null;
let root: HTMLElement | null = null;
let timers: number[] = [];
let paused = false;
let screen: 'intro' | 'start' | 'map' | 'day' | 'summary' = 'start';
let currentDay = 1;

let customers: Customer[] = [];
let customerIndex = 0;
let tray: MenuItemId[] = [];
let corrections = 0;
let served = 0;
let busy = false; // while the animal reacts, the counter waits
let phase: 'entering' | 'ordering' | 'serving' = 'ordering';

function later(fn: () => void, ms: number): void {
  timers.push(window.setTimeout(fn, ms));
}

function clearTimers(): void {
  for (const t of timers) window.clearTimeout(t);
  timers = [];
}

const current = (): Customer => customers[customerIndex];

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
  else renderSummary();
}


/** The café room itself: window, lamps, menu board, floor. Pure decoration. */
function backdropHtml(): string {
  return `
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
  const scene = el('div', 'cafe-scene cafe-scene-full', backdropHtml());
  const others = ANIMALS.slice(0, 2);
  scene.innerHTML += sideTableHtml(others[0].art, 'start', '0s');
  scene.innerHTML += sideTableHtml(others[1].art, 'end', '-1.4s');
  root!.append(scene);
  const overlay = el('div', 'cafe-overlay cafe-overlay-soft');
  overlay.append(el('div', 'big-art', MENU[4].art));
  const title = el('h2', '', 'בית הקפה של החיות');
  const save = saveState();
  const day = nextDay(save.starsByDay ?? {});
  const sub = el('p', '', day <= 4 ? 'היום ההזמנות בתמונות. את המלצרית!' : 'היום ההזמנות כתובות במילים. את המלצרית!');
  const open = el('button', 'cafe-big-btn', `להמשיך ליום ${day}`);
  open.addEventListener('click', () => startDay(day));
  const map = el('button', 'cafe-big-btn secondary', 'מפת המסע');
  map.addEventListener('click', () => { screen = 'map'; render(); });
  const watch = el('button', 'cafe-big-btn secondary', '🎬 לצפות בסרטון שוב');
  watch.addEventListener('click', () => { screen = 'intro'; render(); });
  overlay.append(title, sub, open, map, watch);
  root!.append(overlay);
}

function renderMap(): void {
  const save = saveState();
  const stars = save.starsByDay ?? {};
  const scene = el('div', 'cafe-scene cafe-scene-full', backdropHtml());
  root!.append(scene);
  const overlay = el('div', 'cafe-overlay cafe-overlay-soft cafe-map-overlay');
  overlay.append(el('h2', '', 'מפת המסע'));
  for (let week = 1; week <= 4; week++) {
    overlay.append(el('div', 'cafe-week-title', `שבוע ${week}: ${WEEK_TITLES[week - 1]}${week > 2 ? ' · בקרוב' : ''}`));
    const row = el('div', 'cafe-map-row');
    for (let d = (week - 1) * 4 + 1; d <= week * 4; d++) {
      const unlocked = isUnlocked(d, stars);
      const btn = el('button', `cafe-day-btn${unlocked ? '' : ' locked'}${d % 4 === 0 ? ' party' : ''}`);
      const dayStars = stars[d] ?? 0;
      btn.innerHTML = d > PLAYABLE_DAYS
        ? `<span class="day-num">${d}</span><span class="day-lock">🔒</span>`
        : `<span class="day-num">${d}${d % 4 === 0 ? ' 🎉' : ''}</span><span class="day-stars">${'⭐'.repeat(dayStars)}${'☆'.repeat(3 - dayStars)}</span>`;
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

function startDay(day: number = currentDay): void {
  currentDay = day;
  customers = makeDayFor(day);
  customerIndex = 0;
  tray = [];
  corrections = 0;
  served = 0;
  busy = true;
  phase = 'entering';
  screen = 'day';
  render();
  enterCustomer();
}

function enterCustomer(): void {
  phase = 'entering';
  busy = true;
  const scene = root?.querySelector<HTMLElement>('.cafe-scene');
  scene?.classList.add('cam-enter');
  ctx!.sound.play('bell', 1318);
  later(() => ctx!.sound.play('bell', 1568), 160);
  for (let i = 0; i < 5; i++) later(() => ctx!.sound.play('step', 170), 350 + i * 230);
  later(() => {
    root?.querySelector('#cafe-door')?.classList.add('closed');
  }, 500);
  later(() => {
    if (screen !== 'day') return;
    busy = false;
    phase = 'ordering';
    scene?.classList.remove('cam-enter');
    root?.querySelector('#cafe-bubble')?.classList.add('shown');
    root?.querySelector('#cafe-speak')?.classList.add('shown');
    ctx!.sound.play('pop', 880);
    greet();
  }, 1750);
}

function greet(): void {
  const c = current();
  speak(`${c.animal.greeting}. אפשר ${c.order.map((id) => itemById(id).name).join(' ו')}?`);
}

function renderDay(): void {
  const c = current();

  const top = el('div', 'cafe-top');
  top.append(el('div', 'cafe-title', `בית הקפה של החיות · יום ${currentDay}`));
  const progress = el('div', 'cafe-progress');
  for (let i = 0; i < customers.length; i++) {
    progress.append(el('span', `dot${i < served ? ' done' : ''}`));
  }
  top.append(progress);

  const scene = el('div', `cafe-scene daypart-${Math.min(customerIndex, 2)}`, backdropHtml());
  scene.addEventListener('click', onSceneTap);
  const others = ANIMALS.filter((a) => a.id !== c.animal.id);
  scene.innerHTML += sideTableHtml(others[0].art, 'start', '-0.6s');
  scene.innerHTML += sideTableHtml(others[1].art, 'end', '-1.9s');

  const bubble = el('div', 'cafe-bubble');
  bubble.id = 'cafe-bubble';
  bubble.innerHTML = orderBubbleHtml(c);
  scene.append(bubble);

  const speakBtn = el('button', 'cafe-speak', '🔊');
  speakBtn.id = 'cafe-speak';
  speakBtn.setAttribute('aria-label', 'להקריא את ההזמנה');
  speakBtn.addEventListener('click', () => {
    if (!busy) greet();
  });
  scene.append(speakBtn);

  const seat = el('div', 'cafe-seat');
  seat.innerHTML = '<div class="cafe-chair" aria-hidden="true"></div>';
  const customer = el('div', 'cafe-customer entering');
  customer.id = 'cafe-customer';
  customer.append(el('div', 'animal', c.animal.art));
  const table = el('div', 'cafe-table');
  table.innerHTML =
    '<span class="table-cloth" aria-hidden="true"></span>' +
    '<span class="table-vase" aria-hidden="true"><i></i></span>' +
    '<span class="table-served" id="cafe-served"></span>';
  seat.append(customer, table);
  scene.append(seat);

  const counter = el('div', 'cafe-counter');
  const trayRow = el('div', 'cafe-tray-row');
  const trayBox = el('div', 'cafe-tray');
  trayBox.id = 'cafe-tray';
  renderTrayInto(trayBox);
  const serve = el('button', 'cafe-serve', 'להגיש');
  serve.addEventListener('click', serveTray);
  trayRow.append(trayBox, serve);

  const menu = el('div', 'cafe-menu');
  for (const item of MENU.slice(0, dayConfig(currentDay).menuSize)) {
    const btn = el(
      'button',
      '',
      `<span class="menu-art">${item.art}</span><span class="menu-name">${item.pointed}</span>`, 
    );
    btn.setAttribute('aria-label', item.name);
    btn.addEventListener('click', () => addToTray(item.id));
    menu.append(btn);
  }
  counter.append(trayRow, menu);

  root!.append(top, scene, counter);
}

function orderBubbleHtml(c: Customer): string {
  if (dayConfig(currentDay).orderStyle === 'picture') {
    const pics = c.order
      .map((id) => {
        const item = itemById(id);
        return `<button type="button" class="order-word order-pic" data-item="${id}" aria-label="להקריא: ${item.name}"><span class="order-hint big" aria-hidden="true">${item.art}</span></button>`;
      })
      .join('');
    return `<span class="order-lead">אֶפְשָׁר</span> ${pics} <span class="order-lead">?</span>`;
  }
  const words = c.order
    .map((id) => {
      const item = itemById(id);
      return `<button type="button" class="order-word" data-item="${id}" aria-label="להקריא: ${item.name}"><span class="order-word-text">${item.pointed}</span><span class="order-hint" aria-hidden="true">${item.art}</span></button>`;
    })
    .join('<span class="order-and">וְ</span>');
  return `<span class="order-lead">אֶפְשָׁר</span> ${words} <span class="order-lead">?</span>`;
}

function renderTrayInto(box: HTMLElement): void {
  box.innerHTML = '';
  if (tray.length === 0) {
    box.append(el('span', 'tray-empty', 'המגש ריק'));
    return;
  }
  tray.forEach((id, i) => {
    const btn = el('button', 'tray-item', itemById(id).art);
    btn.setAttribute('aria-label', `להוריד מהמגש: ${itemById(id).name}`);
    btn.addEventListener('click', () => {
      if (busy || paused) return;
      tray.splice(i, 1);
      ctx!.sound.play('pop', 520);
      renderTrayInto(box);
    });
    box.append(btn);
  });
}

function refreshTray(): void {
  const box = root?.querySelector<HTMLElement>('#cafe-tray');
  if (box) renderTrayInto(box);
}

function addToTray(id: MenuItemId): void {
  if (busy || paused || screen !== 'day') return;
  if (tray.length >= TRAY_MAX) return;
  tray.push(id);
  ctx!.sound.play('pop', 660);
  refreshTray();
}

function setBubble(html: string): void {
  const bubble = root?.querySelector<HTMLElement>('#cafe-bubble');
  if (bubble) bubble.innerHTML = html;
}

function serveTray(): void {
  if (busy || paused || screen !== 'day') return;
  const c = current();
  const check = checkTray(c.order, tray);
  if (!check.ok) {
    // Gentle correction: the animal asks again, the tray stays for fixing.
    corrections++;
    const line = feedbackLine(check);
    const asker = root?.querySelector<HTMLElement>('#cafe-customer');
    asker?.classList.remove('asking');
    void asker?.offsetWidth; // restart the head-tilt
    asker?.classList.add('asking');
    later(() => asker?.classList.remove('asking'), 1600);
    setBubble(`<span class="feedback-line">${line}</span>${orderBubbleHtml(c)}`);
    speak(line);
    ctx!.sound.play('gentle');
    return;
  }

  busy = true;
  phase = 'serving';
  served++;
  tray = [];
  refreshTray();
  setBubble('תודה! טעים מאוד');
  ctx!.sound.play('correct');
  buzz(20);

  const customerEl = root?.querySelector<HTMLElement>('#cafe-customer');
  customerEl?.classList.remove('asking');
  const scene = root?.querySelector<HTMLElement>('.cafe-scene');
  scene?.classList.add('cam-serve');
  if (scene) {
    const orderArt = c.order.map((id) => `<span class="fly-item">${itemById(id).art}</span>`).join('');
    const waitress = el('div', 'cafe-waitress', waitressHtml(orderArt));
    scene.append(waitress);
    for (let i = 0; i < 6; i++) later(() => ctx!.sound.play('step', 190), 120 + i * 170);
  }
  later(() => {
    const servedBox = root?.querySelector<HTMLElement>('#cafe-served');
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
    if (scene) {
      scene.insertAdjacentHTML('beforeend', confettiHtml());
      const hearts = el('div', 'cafe-hearts');
      hearts.innerHTML = '<span></span><span></span><span></span><span></span><span></span>';
      scene.append(hearts);
    }
    for (let i = 0; i < 4; i++) later(() => ctx!.sound.play('pop', 740 + i * 90), i * 180);
  }, 1150);

  const save = saveState();
  save.visits[c.animal.id] = (save.visits[c.animal.id] ?? 0) + 1;
  ctx!.save('cafe', save);

  later(() => {
    customerEl?.classList.remove('tasting');
    customerEl?.classList.add('leaving');
    root?.querySelector('#cafe-door')?.classList.remove('closed');
    root?.querySelector('#cafe-door')?.classList.add('open');
    setBubble('להתראות!');
    ctx!.sound.play('bell', 1568);
    for (let i = 0; i < 4; i++) later(() => ctx!.sound.play('step', 170), 200 + i * 220);
  }, 2500);

  later(() => {
    busy = false;
    customerIndex++;
    if (customerIndex >= customers.length) finishDay();
    else {
      render();
      enterCustomer();
    }
  }, 3600);
}

function onSceneTap(e: MouseEvent): void {
  if (paused || screen !== 'day') return;
  const t = e.target as HTMLElement;
  const word = t.closest<HTMLElement>('.order-word');
  if (word?.dataset.item) {
    word.classList.remove('read-pop');
    void word.offsetWidth;
    word.classList.add('read-pop');
    speak(itemById(word.dataset.item as MenuItemId).name);
    return;
  }
  const guest = t.closest('.cafe-side');
  const customerEl = root?.querySelector<HTMLElement>('#cafe-customer');
  if (t.closest('#cafe-customer') && customerEl) {
    customerEl.classList.remove('giggle');
    void customerEl.offsetWidth;
    customerEl.classList.add('giggle');
    ctx!.sound.play('boing');
    later(() => customerEl.classList.remove('giggle'), 700);
    return;
  }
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
  const stars = starsForDay(corrections);
  const save = saveState();
  save.daysPlayed++;
  save.bestStars = Math.max(save.bestStars, stars);
  save.starsByDay = recordDay(save.starsByDay ?? {}, currentDay, stars);
  ctx!.save('cafe', save);
  screen = 'summary';
  ctx!.sound.play('win');
  // The host adds these stars to the shared counter (see main.ts onRoundEnd).
  ctx!.onRoundEnd({ won: true, stars, score: served });
  render();
}

function renderSummary(): void {
  const stars = starsForDay(corrections);
  const scene = el('div', 'cafe-scene cafe-scene-full daypart-2', backdropHtml());
  scene.innerHTML += sideTableHtml(ANIMALS[0].art, 'start', '0s');
  scene.innerHTML += sideTableHtml(ANIMALS[2].art, 'end', '-0.8s');
  scene.querySelectorAll('.cafe-side').forEach((g) => g.classList.add('clapping'));
  scene.insertAdjacentHTML('beforeend', confettiHtml());
  const party = el('div', 'cafe-party');
  party.innerHTML = ANIMALS.map((a) => `<span class="party-animal">${a.art}</span>`).join('');
  scene.append(party);
  root!.append(scene);
  const overlay = el('div', 'cafe-overlay cafe-overlay-soft cafe-overlay-party');
  overlay.append(el('h2', '', 'סוף היום בבית הקפה'));
  const starRow = el(
    'div',
    'cafe-stars',
    [1, 2, 3].map((n) => `<span class="${n <= stars ? '' : 'off'}">⭐</span>`).join(''),
  );
  const sub = el('p', '', `${served} לקוחות שמחים היום · יום ${currentDay} במסע`);
  overlay.append(starRow, sub);
  if (dayConfig(currentDay).celebration) {
    overlay.append(el('div', 'cafe-sticker', `🎉 מדבקת שבוע ${dayConfig(currentDay).week} נפתחה!`));
  }
  const next = Math.min(currentDay + 1, PLAYABLE_DAYS);
  const again = el('button', 'cafe-big-btn', currentDay >= PLAYABLE_DAYS ? 'לשחק שוב את היום האחרון' : `ליום ${next}`);
  again.addEventListener('click', () => ctx!.requestRound(() => startDay(next)));
  const map = el('button', 'cafe-big-btn secondary', 'מפת המסע');
  map.addEventListener('click', () => { screen = 'map'; render(); });
  const home = el('button', 'cafe-big-btn secondary', 'הביתה');
  home.addEventListener('click', () => ctx!.onExit());
  overlay.append(again, map, home);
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
  canInterrupt: () => screen === 'intro' || screen !== 'day' || !busy,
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
    if (screen === 'day' && busy && phase === 'entering') {
      busy = false;
      phase = 'ordering';
      root?.querySelector('#cafe-bubble')?.classList.add('shown');
      root?.querySelector('#cafe-speak')?.classList.add('shown');
      root?.querySelector('#cafe-door')?.classList.add('closed');
    } else if (screen === 'day' && busy) {
      // If we were mid-reaction when paused, move on to the next customer.
      busy = false;
      customerIndex++;
      if (customerIndex >= customers.length) finishDay();
      else {
        render();
        greet();
      }
    }
  },
  unmount() {
    clearTimers();
    stopSpeaking();
    root?.remove();
    root = null;
    ctx = null;
    customers = [];
    tray = [];
    busy = false;
  },
};

export default cafe;
