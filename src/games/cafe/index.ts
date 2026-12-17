// בית הקפה של החיות — stage 1 (SPEC-cafe.md §7.1):
// a scene, a counter with 4 items, 3 animal customers ordering by picture,
// a tray to build and serve, gentle feedback, and stars at the end of the day.
// No journey, no till, no guest book yet — those are later stages.

import type { GameContext, GameModule } from '../types';
import { speak, stopSpeaking } from '../../speech';
import { buzz } from '../../haptics';
import { MENU, itemById, type MenuItemId } from './menu';
import { ANIMALS } from './animals';
import {
  CUSTOMERS_PER_DAY,
  TRAY_MAX,
  checkTray,
  feedbackLine,
  makeDay,
  starsForDay,
  type Customer,
} from './orders';
import './cafe.css';

interface CafeSave {
  daysPlayed: number;
  bestStars: number;
  visits: Record<string, number>;
}

const icon = `<svg viewBox="0 0 100 100" width="64" height="64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="100" height="100" rx="22" fill="#fbe8cd"/><path d="M22 40 L78 40 L72 78 Q71 84 64 84 L36 84 Q29 84 28 78 Z" fill="#ffffff" stroke="#5b3a29" stroke-width="4" stroke-linejoin="round"/><path d="M78 48 Q92 50 90 60 Q88 70 75 68" fill="none" stroke="#5b3a29" stroke-width="4"/><path d="M40 30 Q36 22 40 15 M56 30 Q52 22 56 15" fill="none" stroke="#e2543e" stroke-width="4" stroke-linecap="round"/><circle cx="43" cy="58" r="3" fill="#5b3a29"/><circle cx="57" cy="58" r="3" fill="#5b3a29"/><path d="M44 66 Q50 71 56 66" fill="none" stroke="#5b3a29" stroke-width="3" stroke-linecap="round"/></svg>`;

let ctx: GameContext | null = null;
let root: HTMLElement | null = null;
let timers: number[] = [];
let paused = false;
let screen: 'start' | 'day' | 'summary' = 'start';

let customers: Customer[] = [];
let customerIndex = 0;
let tray: MenuItemId[] = [];
let corrections = 0;
let served = 0;
let busy = false; // while the animal reacts, the counter waits

function later(fn: () => void, ms: number): void {
  timers.push(window.setTimeout(fn, ms));
}

function clearTimers(): void {
  for (const t of timers) window.clearTimeout(t);
  timers = [];
}

const current = (): Customer => customers[customerIndex];

function saveState(): CafeSave {
  return ctx!.load<CafeSave>('cafe', { daysPlayed: 0, bestStars: 0, visits: {} });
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
  if (screen === 'start') renderStart();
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
      <div class="win-tree"></div>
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
  <div class="cafe-floor" aria-hidden="true"></div>
  <div class="cafe-rug" aria-hidden="true"></div>`;
}

/** A background guest at a side table — atmosphere only, not interactive. */
function sideTableHtml(animalArt: string, side: 'start' | 'end', delay: string): string {
  return `
  <div class="cafe-side side-${side}" aria-hidden="true">
    <div class="side-animal" style="animation-delay:${delay}">${animalArt}</div>
    <div class="side-table">
      <span class="side-cup"><span class="steam"><i></i><i></i></span></span>
    </div>
  </div>`;
}

function renderStart(): void {
  const scene = el('div', 'cafe-scene cafe-scene-full', backdropHtml());
  const others = ANIMALS.slice(0, 2);
  scene.innerHTML += sideTableHtml(others[0].art, 'start', '0s');
  scene.innerHTML += sideTableHtml(others[1].art, 'end', '-1.4s');
  root!.append(scene);
  const overlay = el('div', 'cafe-overlay cafe-overlay-soft');
  overlay.append(el('div', 'big-art', MENU[0].art));
  const title = el('h2', '', 'בית הקפה של החיות');
  const sub = el('p', '', 'החיות באות לאכול ולשתות. את המלצרית!');
  const open = el('button', 'cafe-big-btn', 'לפתוח את בית הקפה');
  open.addEventListener('click', () => startDay());
  overlay.append(title, sub, open);
  root!.append(overlay);
}

function startDay(): void {
  customers = makeDay();
  customerIndex = 0;
  tray = [];
  corrections = 0;
  served = 0;
  busy = false;
  screen = 'day';
  render();
  greet();
}

function greet(): void {
  const c = current();
  speak(`${c.animal.greeting}. אפשר ${c.order.map((id) => itemById(id).name).join(' ו')}?`);
}

function renderDay(): void {
  const c = current();

  const top = el('div', 'cafe-top');
  top.append(el('div', 'cafe-title', 'בית הקפה של החיות'));
  const progress = el('div', 'cafe-progress');
  for (let i = 0; i < CUSTOMERS_PER_DAY; i++) {
    progress.append(el('span', `dot${i < served ? ' done' : ''}`));
  }
  top.append(progress);

  const scene = el('div', 'cafe-scene', backdropHtml());
  const others = ANIMALS.filter((a) => a.id !== c.animal.id);
  scene.innerHTML += sideTableHtml(others[0].art, 'start', '-0.6s');
  scene.innerHTML += sideTableHtml(others[1].art, 'end', '-1.9s');

  const bubble = el('div', 'cafe-bubble');
  bubble.id = 'cafe-bubble';
  bubble.innerHTML = orderBubbleHtml(c);
  scene.append(bubble);

  const speakBtn = el('button', 'cafe-speak', '🔊');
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
  for (const item of MENU) {
    const btn = el(
      'button',
      '',
      `<span class="menu-art">${item.art}</span><span class="menu-name">${item.name}</span>`,
    );
    btn.setAttribute('aria-label', item.name);
    btn.addEventListener('click', () => addToTray(item.id));
    menu.append(btn);
  }
  counter.append(trayRow, menu);

  root!.append(top, scene, counter);
}

function orderBubbleHtml(c: Customer): string {
  const pics = c.order.map((id) => `<span class="order-art">${itemById(id).art}</span>`).join('');
  return `אפשר ${pics} ?`;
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
    setBubble(line);
    speak(line);
    ctx!.sound.play('gentle');
    return;
  }

  busy = true;
  served++;
  tray = [];
  refreshTray();
  setBubble('תודה! טעים מאוד');
  speak('תודה! טעים מאוד');
  ctx!.sound.play('correct');
  buzz(20);

  const customerEl = root?.querySelector<HTMLElement>('#cafe-customer');
  customerEl?.classList.remove('asking');
  customerEl?.classList.add('happy');
  const scene = root?.querySelector<HTMLElement>('.cafe-scene');
  if (scene) {
    const orderArt = c.order.map((id) => `<span class="fly-item">${itemById(id).art}</span>`).join('');
    scene.append(el('div', 'cafe-flying-tray', `<span class="fly-items">${orderArt}</span>`));
    const hearts = el('div', 'cafe-hearts');
    hearts.innerHTML = '<span></span><span></span><span></span><span></span><span></span>';
    scene.append(hearts);
  }
  later(() => {
    const servedBox = root?.querySelector<HTMLElement>('#cafe-served');
    if (servedBox) {
      servedBox.innerHTML =
        c.order.map((id) => `<span class="served-item">${itemById(id).art}</span>`).join('') +
        '<span class="steam big"><i></i><i></i><i></i></span>';
      servedBox.classList.add('on');
    }
  }, 650);

  const save = saveState();
  save.visits[c.animal.id] = (save.visits[c.animal.id] ?? 0) + 1;
  ctx!.save('cafe', save);

  later(() => {
    busy = false;
    customerIndex++;
    if (customerIndex >= customers.length) finishDay();
    else {
      render();
      greet();
    }
  }, 1900);
}

function finishDay(): void {
  const stars = starsForDay(corrections);
  const save = saveState();
  save.daysPlayed++;
  save.bestStars = Math.max(save.bestStars, stars);
  ctx!.save('cafe', save);
  screen = 'summary';
  ctx!.sound.play('win');
  // The host adds these stars to the shared counter (see main.ts onRoundEnd).
  ctx!.onRoundEnd({ won: true, stars, score: served });
  render();
}

function renderSummary(): void {
  const stars = starsForDay(corrections);
  const scene = el('div', 'cafe-scene cafe-scene-full', backdropHtml());
  root!.append(scene);
  const overlay = el('div', 'cafe-overlay cafe-overlay-soft');
  overlay.append(el('h2', '', 'סוף היום בבית הקפה'));
  const starRow = el(
    'div',
    'cafe-stars',
    [1, 2, 3].map((n) => `<span class="${n <= stars ? '' : 'off'}">⭐</span>`).join(''),
  );
  const sub = el('p', '', `${served} לקוחות שמחים היום`);
  const again = el('button', 'cafe-big-btn', 'עוד יום בבית הקפה');
  again.addEventListener('click', () => ctx!.requestRound(startDay));
  const home = el('button', 'cafe-big-btn secondary', 'הביתה');
  home.addEventListener('click', () => ctx!.onExit());
  overlay.append(starRow, sub, again, home);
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
    screen = 'start';
    root = el('div', 'cafe');
    c.container.append(root);
    render();
  },
  canInterrupt: () => screen !== 'day' || !busy,
  pause() {
    paused = true;
    clearTimers();
    stopSpeaking();
    root?.classList.add('paused');
  },
  resume() {
    paused = false;
    root?.classList.remove('paused');
    // If we were mid-reaction when paused, move on to the next customer.
    if (screen === 'day' && busy) {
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
