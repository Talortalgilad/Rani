/**
 * The carnival lobby (SPEC-carnival.md): the home screen of the app. Like the lobby before it, the regular home shows at once and the 3D carnival is
 * loaded in the background and fades in over it. Without WebGL (tier 2d) the regular home stays, with a strip of the residents. The old lobby is
 * still here, behind `#lobby:old` (it sticks until `#lobby:new`).
 */
import { comingSoon, games } from '../../games/registry';
import { sayLineQ } from './talk/speak';
import { voice } from './voice';
import { go } from '../../router';
import { sound } from '../../sound';
import { getState, update } from '../../storage';
import { renderHome } from '../../ui/home';
import { pinnedTier, sessionTier, setTier } from '../../lobby3d/quality';
import { renderHomeAuto as renderOldLobby } from '../../lobby3d/entry';
import '../../lobby3d/lobby.css';
import './ui/carnival.css';
import './ui/world.css';
import { type Resident } from './residents';
import { Talks, type TalkHost } from './talk/ui';
import { CarnivalWorld } from './world';
import { WorldUI } from './ui/worldUi';
import { loadSave, writeSave } from './save';
import { hasNewLesson } from '../../games/english/tutor/badge';
import { dayNumber } from '../../games/english/engine/progress';
import { lessonsByUnit, progressFromEnglish } from './unlocks';
import { LESSONS } from '../../games/english/tutor/lessons';
import { NEST, plots } from './layout';
import { takeParadeRequest } from './testTools';
import { placeSign, type Box } from './signs';
import { flatPicture, mineOf, mineResident, readMine, toyHolders, workshopState, type MineData } from './mine';

const OLD_KEY = 'rani-lobby-old';
const SHOWN_KEY = 'rani-jar-shown';
const FADE_MS = 300;

/** `#lobby:old` brings back the old lobby (and keeps it), `#lobby:new` the carnival. */
export function wantsOldLobby(hash = typeof location === 'undefined' ? '' : location.hash, store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): boolean {
  try {
    if (/lobby:old/.test(hash)) store?.setItem(OLD_KEY, '1');
    else if (/lobby:new/.test(hash)) store?.removeItem(OLD_KEY);
    return store?.getItem(OLD_KEY) === '1';
  } catch {
    return /lobby:old/.test(hash);
  }
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
function readShown(total: number): number {
  try {
    const v = localStorage.getItem(SHOWN_KEY);
    return v === null ? total : Math.min(Number(v) || 0, total);
  } catch {
    return total;
  }
}
const writeShown = (n: number): void => {
  try {
    localStorage.setItem(SHOWN_KEY, String(n));
  } catch {
    /* ignore */
  }
};

/** The world of the carnival (stage 2) for this visit: the save (one object, shared with the talks), the stars, what she finished in the learning games, and where the games' plots are. */
/** the school of Lolly and her round button: straight to her lessons (the English game opens on them) */
function goTutor(): void {
  try {
    sessionStorage.setItem('rani-open-tutor', '1');
  } catch {
    /* ignore */
  }
  go({ name: 'gate', gameId: 'english' });
}
/** is there a new lesson of Lolly today? (light: read from the saved state) */
function newLesson(): boolean {
  try {
    return hasNewLesson(dayNumber());
  } catch {
    return false;
  }
}

const DAILY_EVENTS: string[] = ['welcomeBack', 'egg', 'hatch', 'guest', 'greet', 'mailWaiting', 'giftWaiting', 'paradeDay'];
function makeWorld(): { world: CarnivalWorld; save: ReturnType<typeof loadSave>; visit: number; mineData: MineData } {
  const save = loadSave();
  let t = 0;
  const persist = (): void => {
    const now = Date.now();
    if (now - t > 1500) {
      t = now;
      writeSave(save);
    }
  };
  const ps = plots(games.length + comingSoon.length);
  const en = getState().games.english as { buddy?: string | null; companion?: { name?: string } } | undefined;
  const mineData = readMine();
  const world = new CarnivalWorld({
    save,
    persist,
    stars: () => getState().stars,
    spend: (n) => update((s) => void (s.stars = Math.max(0, s.stars - n))),
    give: (n) => update((s) => void (s.stars += n)),
    progress: () => progressFromEnglish(getState().games.english, lessonsByUnit(LESSONS)),
    games: games.map((g) => g.id),
    plotCount: games.length + comingSoon.length,
    // the front of a plot: on the ring path in front of it
    plotFronts: Object.fromEntries(games.map((g, i) => [g.id, { x: ps[i].x * 0.72, z: ps[i].z * 0.72 }])),
    companion: { name: en?.companion?.name ?? null, buddy: en?.buddy ?? null },
    // what she did in Lolly's lessons and in the workshop (for the quests)
    external: () => {
      const g = getState().games as Record<string, { tutor?: { done?: unknown[] }; shelf?: unknown[]; orders?: { done?: unknown[] } } | undefined>;
      return { lolly: g.english?.tutor?.done?.length ?? 0, workshop: g.squishy?.shelf?.length ?? 0, orders: g.squishy?.orders?.done?.length ?? 0 };
    },
    // the squishies that she made and sent to live here (the picture is drawn before the scene starts)
    mine: () => mineOf(mineData).map(mineResident),
  });
  // a visit: the ones who were waiting for the rounds that she played, and who is "at home" this time
  let visit = 0;
  try {
    visit = Number(localStorage.getItem('rani-carnival-visit') ?? 0) + 1;
    localStorage.setItem('rani-carnival-visit', String(visit));
  } catch {
    /* ignore */
  }
  return Object.assign({ world, save }, { visit, mineData });
}

/** The games row at the bottom: a round icon for each game, one tap goes in. */
function gamesBar(): HTMLElement {
  const bar = document.createElement('nav');
  bar.className = 'carnival-bar';
  bar.setAttribute('aria-label', 'המשחקים');
  for (const g of games) {
    const b = document.createElement('button');
    b.className = 'cv-game';
    b.style.background = g.color;
    b.setAttribute('aria-label', g.title);
    b.innerHTML = g.icon;
    b.addEventListener('click', () => go({ name: 'gate', gameId: g.id }));
    bar.appendChild(b);
  }
  for (const c of comingSoon) {
    const b = document.createElement('button');
    b.className = 'cv-game locked';
    b.setAttribute('aria-disabled', 'true');
    b.setAttribute('aria-label', `${c.title} (נעול)`);
    b.textContent = '🔒';
    bar.appendChild(b);
  }
  return bar;
}

/** The strip of the residents for the regular home (tier 2d): a tap says the name. It scrolls sideways when there are many. */
function stripButton(r: Resident): HTMLButtonElement {
  const b = document.createElement('button');
  b.className = 'cv-res';
  b.setAttribute('aria-label', r.name);
  b.innerHTML = `<img src="${esc(r.img)}" alt="" draggable="false"><span>${esc(r.name)}</span>`;
  return b;
}
function strip(list: Resident[]): HTMLElement {
  const s = document.createElement('div');
  s.className = 'cv-strip';
  for (const r of list) s.appendChild(stripButton(r));
  return s;
}

/** The talks of the plain home (the strip): they stop when the 3D carnival takes over, so that two do not run at once. */
let plainStop: (() => void) | null = null;
/** the world of the visit that is on the screen (for the tests and the screenshots) */
const expose = (o: Record<string, unknown>): void => void Object.assign(window as unknown as Record<string, unknown>, o);

export function renderHomeCarnival(root: HTMLElement): () => void {
  if (wantsOldLobby()) return renderOldLobby(root);
  const pref = getState().settings.lobby;
  const { world, save, visit, mineData } = makeWorld();
  // the entry: the one voice of the carnival starts its quiet window (5 s: only the banner of the entry speaks, no squishy)
  voice.begin();
  const tierGuess = sessionTier(pref);
  // the first minute of the visit (SPEC 4.8): welcomed back, the egg that slept hatches, the gift and the mail wait, the guest comes in; the baby and the guest are always out
  const visitEv = world.beginVisit();
  const keepOut = visitEv.flatMap((e) => (e.type === 'hatch' || e.type === 'guest' ? [e.index] : []));
  world.chooseHome(CarnivalWorld.visibleLimit(tierGuess === 'high' ? 'high' : tierGuess === 'medium' ? 'medium' : '2d'), visit, keepOut);
  // the rounds that were played while she was away: the ones who waited for them give their hearts now
  const settled = [...visitEv.filter((e) => e.type === 'welcomeBack'), ...world.settleRounds(), ...visitEv.filter((e) => e.type !== 'welcomeBack')];
  const hatchIndex = visitEv.find((e): e is Extract<typeof e, { type: 'hatch' }> => e.type === 'hatch')?.index;
  const guestIndex = world.guestIndex();
  expose({ __world: world });

  const plain = (): (() => void) => {
    const c = renderHome(root);
    const sc = root.querySelector('.screen.home');
    const st = strip(world.residents);
    sc?.insertBefore(st, sc.querySelector('.grid'));
    // the residents talk here too: the same bubbles, from the strip
    const layer = document.createElement('div');
    layer.className = 'cv-layer cv-2d';
    (sc ?? root).appendChild(layer);
    const btns = [...st.querySelectorAll<HTMLElement>('.cv-res')];
    const host: TalkHost = {
      layer,
      residents: world.residents,
      pos: (i) => {
        const r = btns[i]?.getBoundingClientRect();
        return r ? { x: r.left + r.width / 2, y: r.top } : null;
      },
      alertDy: 16,
      focus: () => void 0,
      hold: () => void 0,
      wave: (i) => {
        btns[i]?.classList.remove('hop');
        void btns[i]?.offsetWidth;
        btns[i]?.classList.add('hop');
      },
    };
    const talks = new Talks(host, undefined, save);
    expose({ __talks: talks });
    const ui = new WorldUI({
      layer,
      world,
      mode: '2d',
      pos: (i) => host.pos(i),
      takeMe: (i) => host.wave(i),
      trick: (i) => host.wave(i),
      goTutor,
      newLesson,
      addResident: (r) => {
        const b = stripButton(r);
        st.appendChild(b);
        btns.push(b);
        b.addEventListener('click', () => void talks.tapResident(btns.length - 1));
      },
      goWorld: (kind) => go(kind === 'world' ? { name: 'gate', gameId: 'english' } : { name: 'gate', gameId: 'english' }),
      heartsEl: () => layer.querySelector('.cv-hearts'),
      gamesBar: () => root.querySelector('.grid'),
      alerts: () => talks.save.alerts.alerts.map((a) => a.r),
    });
    // (the reasons to come back are shown by the 3D carnival: this plain page is only the stand-in while it loads)
    ui.handle(settled.filter((e) => !DAILY_EVENTS.includes(e.type)));
    btns.forEach((b, i) =>
      b.addEventListener('click', () => {
        b.classList.remove('hop');
        void b.offsetWidth;
        b.classList.add('hop');
        if (!talks.tapResident(i)) {
          // the name that Rani gave to a squishy of hers has no recording: it is only written, never said
          if (!world.residents[i].mine) void sayLineQ('carnival_name', { prio: 'tap' }, world.residents[i].name);
          ui.residentTapped(i);
        }
      }),
    );
    // the number of the ones who wait for a game, on its card
    const cards = [...(sc?.querySelectorAll<HTMLElement>('.grid .card:not(.locked)') ?? [])];
    cards.forEach((card) => (card.style.position = 'relative'));
    const badge = (): void =>
      cards.forEach((card, i) => {
        const n = games[i] ? world.sim.waitingFor(games[i].id) : 0;
        let el = card.querySelector<HTMLElement>('.cv-wait');
        if (!n) return el?.remove();
        if (!el) {
          el = document.createElement('span');
          el.className = 'cv-wait';
          card.appendChild(el);
        }
        el.textContent = String(n);
      });
    let raf = 0;
    let last = performance.now();
    let hearts = save.hearts;
    const loop = (t: number): void => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      ui.handle(world.tick(dt));
      talks.tick(dt);
      ui.tick(dt);
      if (save.hearts !== hearts) {
        hearts = save.hearts;
        talks.refreshHearts();
      }
      badge();
    };
    raf = requestAnimationFrame(loop);
    const stop = (): void => {
      cancelAnimationFrame(raf);
      talks.dispose();
      ui.dispose();
      writeSave(save);
      layer.remove();
    };
    plainStop = stop;
    return () => {
      stop();
      c();
    };
  };
  if (tierGuess === '2d') return plain();

  let cleanup2d: (() => void) | null = plain();
  let dead = false;
  let lobby: { dispose(): void } | null = null;
  let ui3: WorldUI | null = null;
  const fallback = (): void => {
    if (dead) return;
    (window as unknown as { __talks?: Talks }).__talks?.dispose();
    ui3?.dispose();
    ui3 = null;
    lobby?.dispose();
    lobby = null;
    document.querySelectorAll('.cv-sign, .cvw-slot').forEach((e) => e.remove());
    document.body.classList.remove('lobby3d-on', 'carnival-on');
    setTier('2d');
    cleanup2d?.();
    cleanup2d = plain();
  };
  performance.mark?.('carnival-start');
  void (async () => {
    try {
      const mod = await import('./scene');
      if (dead) return;
      // the squishies that Rani made: each is drawn ONCE from its saved data (a flat picture, no squeeze mesh), before the scene starts; the toys the same
      const byId = new Map(mineData.shelf.map((d) => [`sq_${d.id}`, d]));
      await Promise.all(world.residents.filter((r) => r.mine).map(async (r) => { const d = byId.get(r.id); if (d) r.img = await flatPicture(d); }));
      const holders = toyHolders(world.residents, mineData.toys);
      const toys = await Promise.all([...holders].map(async ([index, t]) => ({ index, img: await flatPicture(t.data, 128) })));
      const workshop = workshopState();
      if (dead) return;
      const label = document.createElement('div');
      label.className = 'cv-label';
      let hideTimer = 0;
      const signs: HTMLElement[] = [];
      let buttonBoxes: Box[] = [];
      let buttonsAt = -1000;
      let talks: Talks | null = null;
      let hearts = save.hearts;
      const l = await mod.startCarnival({
        world,
        plots: [
          ...games.map((g) => ({ id: g.id, kind: 'game' as const, title: g.title, icon: g.icon, color: g.color, lobbyIsland: g.lobbyIsland })),
          ...comingSoon.map((c) => ({ kind: 'locked' as const, title: c.title, color: c.color })),
        ],
        residents: [...world.residents],
        hatch: hatchIndex,
        onHatched: (i) => {
          ui3?.daily.hatched(i);
          window.setTimeout(() => l.home(), 3200);
        },
        toys,
        workshop,
        autoDowngrade: pref === 'auto' && !pinnedTier(),
        onEnter: (i) => {
          if (!games[i]) return;
          sound.play('bell');
          go({ name: 'gate', gameId: games[i].id });
        },
        onFallback: fallback,
        stars: getState().stars,
        shownStars: readShown(getState().stars),
        onJarShown: writeShown,
        onStarLand: (n) => sound.play('pop', 660 + (n % 10) * 55),
        onJarTap: () => sound.play('bonus'),
        onResident: (r, again) => {
          label.textContent = r.name;
          label.classList.add('on');
          window.clearTimeout(hideTimer);
          hideTimer = window.setTimeout(() => label.classList.remove('on'), 3200);
          sound.play(again ? 'bonus' : 'pop', again ? 900 : 700);
          // a baby chirps
          if (world.isBaby(world.residents.indexOf(r))) (sound.play('pop', 1150), window.setTimeout(() => sound.play('pop', 1300), 140));
          if (!again) {
            if (!r.mine) void sayLineQ('carnival_name', { prio: 'tap' }, r.name);
            ui3?.residentTapped(world.residents.indexOf(r));
          }
        },
        onTick: (dt) => {
          const ev = world.tick(dt);
          ui3?.handle(ev);
          talks?.tick(dt);
          ui3?.tick(dt);
          if (save.hearts !== hearts) {
            hearts = save.hearts;
            talks?.refreshHearts();
          }
        },
        onResidentTap: (i) => talks?.tapResident(i) ?? false,
        onResidentLong: (i) => ui3?.friends.openCard(i),
        onBoardTap: () => ui3?.openBoard(),
        onSlots: (list) => ui3?.onSlots(list),
        safeTop: 150,
        safeBottom: 104,
        onSigns: (list) => {
          // one small sign for each game (not for the locked tents), right above its plot; a sign that is outside the screen is hidden
          if (!signs.length) {
            games.forEach((g) => {
              const el = document.createElement('div');
              el.className = 'cv-sign';
              el.style.setProperty('--c', g.color);
              el.innerHTML = `<i>${g.icon}</i><b>${esc(g.title)}</b>`;
              (root.querySelector('.screen.home') ?? root).appendChild(el);
              signs.push(el);
            });
          }
          // the buttons of the screen (the hammer, the school, the home button...): a sign is never put behind one (the markers of the plots and the bar of the games are not in the way)
          const now = performance.now();
          if (now - buttonsAt > 400) {
            buttonsAt = now;
            buttonBoxes = [...document.querySelectorAll<HTMLElement>('button')]
              .filter((e) => !e.closest('.cvw-slot, .cv-game, .cv-strip') && getComputedStyle(e).visibility !== 'hidden')
              .map((e) => e.getBoundingClientRect())
              .filter((r) => r.width > 0 && r.height > 0 && r.bottom > 100 && r.top < window.innerHeight - 100)
              .map((r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom }));
          }
          // the signs that are already placed are in the way of the next ones too (two signs are never one over the other)
          const taken: Box[] = [...buttonBoxes];
          list.forEach((p, i) => {
            const el = signs[i];
            if (!el) return;
            const sw = el.offsetWidth || 90;
            const sh = el.offsetHeight || 24;
            const at = p.behind ? null : placeSign(p.x, p.y, sw, sh, { w: window.innerWidth, h: window.innerHeight, top: 120, bottom: 104 }, taken);
            el.style.visibility = at ? 'visible' : 'hidden';
            if (at) taken.push({ left: at.x - sw / 2, right: at.x + sw / 2, top: at.y - sh, bottom: at.y });
            if (at) el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`;
          });
        },
        onLabelMove: (p) => {
          if (!p) {
            label.classList.remove('on');
            return;
          }
          const half = (label.offsetWidth || 120) / 2 + 8;
          label.style.transform = `translate(${Math.min(window.innerWidth - half, Math.max(half, p.x))}px, ${Math.max(60, p.y)}px) translate(-50%, -100%)`;
        },
      });
      if (dead) {
        l.dispose();
        return;
      }
      lobby = l;
      const screen = root.querySelector<HTMLElement>('.screen.home');
      const grid = screen?.querySelector<HTMLElement>('.grid') ?? null;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      const ms = reduced ? 0 : FADE_MS;
      if (grid && ms) {
        grid.style.transition = `opacity ${ms}ms ease`;
        grid.style.opacity = '0';
      }
      l.fadeIn(ms);
      window.setTimeout(() => {
        if (dead || lobby !== l || !screen) return;
        grid?.remove();
        screen.querySelector('.cv-strip')?.remove();
        screen.classList.add('lobby-screen', 'carnival-screen');
        screen.querySelector('.stars')?.classList.add('lobby-stars');
        const avatar = screen.querySelector<HTMLElement>('.avatar');
        avatar?.addEventListener('click', () => {
          avatar.classList.remove('wave');
          void avatar.offsetWidth;
          avatar.classList.add('wave');
        });
        const homeBtn = document.createElement('button');
        homeBtn.className = 'cv-home';
        homeBtn.setAttribute('aria-label', 'חזרה למרכז');
        homeBtn.textContent = '🏠';
        homeBtn.addEventListener('click', () => l.home());
        const bar = gamesBar();
        screen.append(bar, homeBtn, label);
        const layer = document.createElement('div');
        layer.className = 'cv-layer';
        screen.appendChild(layer);
        const host: TalkHost = { layer, residents: world.residents, pos: (i) => l.residentScreen(i), focus: (i) => l.focus(i), hold: (i, on) => l.hold(i, on), wave: (i) => l.wave(i), onAnswered: (r) => ui3?.daily.guestTalked(r), alertCap: () => Math.max(0, 2 - (ui3?.daily.shownCalls() ?? 0)) };
        // the talks of the strip stop, the carnival's own begin
        plainStop?.();
        plainStop = null;
        talks = new Talks(host, undefined, save);
        // the guest of the day: his "!" bubble (a talk with him; after one answer he asks if he can stay)
        if (guestIndex >= 0) {
          const al = talks.save.alerts.alerts;
          if (!al.some((a) => a.r === guestIndex)) al.push({ r: guestIndex, seed: 777 + guestIndex });
          while (al.length > 2) al.shift();
        }
        expose({ __talks: talks });
        ui3 = new WorldUI({
          layer,
          world,
          mode: '3d',
          pos: (i) => l.residentScreen(i),
          focusSlot: (id) => {
            const p = world.slot(id);
            if (p) l.lookAt(p.x, p.z, 17);
          },
          trick: (i, k) => l.trick(i, k),
          residentAt: (x, y) => l.residentAt(x, y),
          goTutor,
          workshopCount: () => workshopState().waiting,
          newLesson,
          takeMe: (i) => {
            l.focus(i);
            l.wave(i);
            window.setTimeout(() => l.focus(null), 3500);
          },
          addResident: (r) => void l.addResident(r),
          goWorld: () => go({ name: 'gate', gameId: 'english' }),
          heartsEl: () => layer.querySelector('.cv-hearts'),
          gamesBar: () => bar,
          alerts: () => talks?.save.alerts.alerts.map((a) => a.r) ?? [],
        });
        // the carnival is up: the quiet window of 5 seconds starts now (only the banner of the entry speaks)
        voice.begin();
        ui3.handle(settled.filter((e) => !DAILY_EVENTS.includes(e.type)));
        ui3.daily.visit(settled.filter((e) => DAILY_EVENTS.includes(e.type)));
        // the egg that hatches: the camera comes to the nest to see it, and goes back after
        if (hatchIndex !== undefined) l.lookAt(NEST.x, NEST.z, 7);
        // the parade, when the parents' area asked for it (for testing)
        if (takeParadeRequest()) window.setTimeout(() => ui3?.daily.startParade(), 1200);
        document.body.classList.add('lobby3d-on', 'carnival-on');
        performance.mark?.('carnival-ready');
        expose({ __carnivalHandle: l, __ui: ui3 });
      }, ms);
    } catch {
      fallback();
    }
  })();
  return () => {
    dead = true;
    (window as unknown as { __talks?: Talks }).__talks?.dispose();
    ui3?.dispose();
    writeSave(save);
    lobby?.dispose();
    cleanup2d?.();
    document.querySelectorAll('.cv-sign, .cvw-slot').forEach((e) => e.remove());
    document.body.classList.remove('lobby3d-on', 'carnival-on');
  };
}
