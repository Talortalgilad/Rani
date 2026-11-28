/**
 * The chase of the balloons: the rules, with no screen. A run is built once (the road: obstacles, stars, gates, the finish line), then `step(run, dt)` moves it.
 * Nothing here can take anything from Rani: a hit only slows her, a wrong gate only gives no bonus, and every run reaches the finish line.
 */
import type { Question } from '../../math/generator';
import type { Tuning } from './tuning';

export type Rng = () => number;
export const LANES = [-1, 0, 1] as const;
/** how far ahead things are drawn and prepared (units) */
export const VIEW = 46;
/** a low obstacle is this high; a jump must be above CLEAR to pass it */
export const LOW_H = 0.55;
export const CLEAR = 0.45;
/** seconds (at the clear speed) of the slowing zone in front of a gate, and of the road without obstacles before it */
export const SLOW_T = 1.6;
export const CLEAR_T = 3;
const HIT_SLOW = 0.45;
const HIT_TIME = 1.0;
const SQUISH_TIME = 0.45;
const BOOST_TIME = 2;
const BOOST = 1.6;
/** the speed comes back to the usual one over this many seconds (after a gate, right or wrong, and after a hit): never all at once */
export const RECOVER_T = 1.5;
/** after a right gate: the push, then this many seconds more with no obstacle at all */
export const CALM_T = 2;
export { BOOST, BOOST_TIME };
/** magnet: seconds; shield: until the next hit, or this many seconds; lightning: the fast run that breaks through, and the road with no obstacle after it */
export const MAGNET_TIME = 8;
export const SHIELD_TIME = 12;
export const LIGHT_TIME = 4;
export const LIGHT_CALM = 2;
/** the speed of the lightning (the push of a right gate is 1.6, short) */
export const LIGHT = 1.45;
/** the giant squishy: after this many right gates one after the other, for this many seconds, this big */
export const GIANT_AFTER = 3;
export const GIANT_TIME = 6;
export const GIANT_SIZE = 1.6;
/** a balloon that Shovi lets go of is worth this many stars */
export const BALLOON_STARS = 5;
/** the pace of a run (a share of the speed): it starts slow, goes up a little after a run with 0-1 hits and down a little after 4 hits or more */
export const PACE_START = 0.8;
export const PACE_MIN = 0.7;
export const PACE_MAX = 1.3;
export const PACE_STEP = 0.04;
export function nextPace(pace: number, hits: number): number {
  const p = hits <= 1 ? pace + PACE_STEP : hits >= 4 ? pace - PACE_STEP : pace;
  return Math.round(Math.min(PACE_MAX, Math.max(PACE_MIN, p)) * 100) / 100;
}
/** the end when Shovi is caught: surprised, sorry, the balloons fly over, the joy, one balloon back (3 to 4 seconds) */
export const FINISH_CAUGHT = 3.8;
/** a tap in the end goes straight to the screen of the results */
export function skipFinish(r: Run): void {
  if (r.phase === 'finish') r.phase = 'done';
}
/** correct gates that are enough to catch Shovi */
export const NEEDED = 3;

export type Kind = 'low' | 'high';
/** `v`: which picture of its kind (6 low ones, 3 tall ones) */
export interface Obstacle { z: number; lane: number; kind: Kind; done: boolean; v: number; /** she jumped over it */ jumped?: boolean; /** the first obstacle of its kind in the very first run: the one that the run slows down for */ first?: boolean }
/** `pull` (0..1): how far the star has flown to her, when the push (or the magnet) draws it */
export type PickKind = 'magnet' | 'shield' | 'boost';
/** a bonus that lies on the road (one or two in a run) */
export interface Pickup { z: number; lane: number; kind: PickKind; got: boolean }
/** a balloon that Shovi lets go of after a right gate: it floats on one lane (5 stars to whoever takes it, nothing lost to whoever does not) */
export interface Balloon { z: number; lane: number; got: boolean; /** where it was let go from (for the drawing) */ born: number }
export interface Star { z: number; lane: number; air: boolean; got: boolean; pull: number }
export interface Gate {
  z: number;
  /** the number on each lane: three different real answers, one of them right */
  nums: number[];
  correct: number;
  prepared: boolean;
  /** the correct lane shines from far (two mistakes on this exercise) */
  help: boolean;
  resolved: boolean;
  /** which lane she went through, and the seconds that the right sign stays lit after a mistake */
  choice: number;
  reveal: number;
  ok: boolean;
  /** the road after the gate with no obstacle (units) */
  calm: number;
}
/** `q` is what the gate shows (a comparison gets a third number and "who is the biggest"); `orig` is what the engine of the gate gave, and what goes back to it */
export interface Exercise { q: Question; orig: Question; attempts: number }
export type RunEvent =
  | { t: 'cleared'; kind: Kind; jumped: boolean } | { t: 'tutorDone'; kind: 'jump' | 'move' } | { t: 'retutor' }
  | { t: 'pickup'; kind: PickKind } | { t: 'balloon' } | { t: 'drop' } | { t: 'plow'; lane: number; kind: Kind; v: number } | { t: 'giant'; on: boolean } | { t: 'light'; on: boolean }
  | { t: 'jump' } | { t: 'land' } | { t: 'lane' } | { t: 'star' } | { t: 'hit'; shielded: boolean }
  | { t: 'gate'; ok: boolean; bonus: 'magnet' | 'shield' | null } | { t: 'finish'; caught: boolean };

export interface RunOpts {
  tuning: Tuning;
  rng: Rng;
  /** a new exercise from the adaptive engine (the same level as the gate of the lobby) */
  next(): Question;
  /** an exercise was solved (or the run ended with it unsolved: attempts then counts the mistakes + 1): the answer goes back to the engine of the gate */
  solved(q: Question, attempts: number): void;
  /** the first run of the first time: what she has not yet learned (jumping over a low obstacle, changing lane for a tall one). The road is made for it, and the run slows when it comes. */
  tutorial?: { jump: boolean; move: boolean };
  /** the pace of this run (a share of the speed; see `nextPace`); 1 when it is not given */
  pace?: number;
  /** no bonuses on the road and no balloon (the tests of the plain road) */
  plain?: boolean;
}

export interface Run {
  o: RunOpts;
  tune: Tuning;
  t: number;
  z: number;
  /** where the lane is now (-1..1, between lanes while moving) and the lane that she goes to */
  x: number;
  target: number;
  /** the height above the ground, the time in the jump (-1: on the ground), and a jump asked a moment too early */
  h: number;
  jt: number;
  jumpBuffer: number;
  pace: number;
  pickups: Pickup[];
  balloons: Balloon[];
  balloonsGot: number;
  lightT: number;
  /** after the lightning: seconds in which nothing hurts either (the road in front of it is made empty) */
  calmT: number;
  giantT: number;
  /** the right gates in a row (the giant comes at three) */
  streak: number;
  /** a bundle of balloons goes back to the carnival: 1 when Shovi was caught */
  bundles: number;
  slowT: number;
  squishT: number;
  boostT: number;
  magnetT: number;
  shieldT: number;
  speedNow: number;
  /** the two parts of the speed, each eased: the slow one (a gate in front, a hit) and the push; the speed is speed x slowF x boostF */
  slowF: number;
  boostF: number;
  stars: number;
  hits: number;
  correct: number;
  wrong: number;
  gatesDone: number;
  obstacles: Obstacle[];
  starsList: Star[];
  gates: Gate[];
  finishZ: number;
  /** 'run' until the line, then 'finish' while she celebrates, then 'done' */
  phase: 'run' | 'finish' | 'done';
  finishT: number;
  caught: boolean;
  ex: Exercise | null;
  /** what is still to be learned, which of the two is shown now (the next obstacle of that kind is near), the low obstacles hit one after the other, and the returns that are left (one in a run) */
  tut: { jump: boolean; move: boolean };
  /** which hand is shown now (the next obstacle of that kind is near), whether the run slows for it (only the lesson of the very first run slows; the return after three hits is the hand alone), and whether the hand alone is asked for */
  tutShow: 'jump' | 'move' | null;
  tutSlow: boolean;
  hint: boolean;
  lowStreak: number;
  retutor: number;
  /** events of this step (the screen reads them for sounds and effects, then clears) */
  events: RunEvent[];
  /** the nearest gate that is not yet crossed */
  nextGate: Gate | null;
}

const pick = <T>(rng: Rng, a: T[]): T => a[Math.floor(rng() * a.length)];

/** the number of gates of a run: 4 for a gap of 13 s or more, else 5 */
export const gateCount = (gap: number): number => (gap >= 13 ? 4 : 5);

interface Row { z: number; blocks: { lane: number; kind: Kind }[] }

/** does a row leave a way through, from the free lanes of the row before? (only a high obstacle closes a lane) */
function connected(prev: number[], row: Row): boolean {
  const free = [-1, 0, 1].filter((l) => !row.blocks.some((b) => b.lane === l && b.kind === 'high'));
  return free.length > 0 && prev.some((a) => free.some((b) => Math.abs(a - b) <= 1));
}

/**
 * How far she goes after a right gate in the push and the 2 s after it, with the real speed (the slow part comes back over RECOVER_T, the push goes down over RECOVER_T):
 * the obstacles of the road start after it, so that nothing comes at her while she is fast.
 */
export function pushDistance(t: Tuning, pace = 1): number {
  let slow = t.gateSlow;
  let boost = 1;
  let z = 0;
  const dt = 1 / 120;
  for (let time = 0; time < BOOST_TIME + CALM_T; time += dt) {
    const boostOn = time < BOOST_TIME;
    slow = Math.min(1, slow + dt * easeRate(t));
    boost = boostOn ? Math.min(BOOST, boost + dt * 3) : Math.max(1, boost - (dt * (BOOST - 1)) / RECOVER_T);
    z += t.speed * pace * slow * boost * dt;
  }
  return z;
}
/** how fast the slow part comes back: from the speed in front of a gate to the full one in RECOVER_T */
const easeRate = (t: Tuning): number => (1 - Math.min(t.gateSlow, HIT_SLOW)) / RECOVER_T;

export function createRun(o: RunOpts): Run {
  // the panel moves these live (the gap between the gates is read here, once)
  const tune = o.tuning;
  const pace = o.pace ?? 1;
  const v = tune.speed * pace;
  const n = gateCount(tune.gateGap);
  const gates: Gate[] = [];
  for (let k = 0; k < n; k++) gates.push({ z: v * tune.gateGap * (k + 0.75), nums: [0, 0, 0], correct: 1, prepared: false, help: false, resolved: false, choice: 1, reveal: 0, ok: false, calm: 0 });
  const finishZ = gates[n - 1].z + v * 2.5;
  // after a gate: the push and 2 s more with no obstacle at all (and a trail of stars as the prize)
  const calm = pushDistance(tune, pace) * 1.05;
  for (const gt of gates) gt.calm = calm;
  const obstacles: Obstacle[] = [];
  const starsList: Star[] = [];
  // the road between the gates: rows of obstacles, never all three lanes, always a way through; none for 3 s in front of a gate
  let prevFree = [-1, 0, 1];
  let z = v * 3.2;
  let sinceStars = 0;
  // the first rows of a run in which she has not yet learned: a low obstacle in the middle lane (to jump), then a tall one (to change lane)
  const forced: Kind[] = [];
  if (o.tutorial?.jump) forced.push('low');
  if (o.tutorial?.move) forced.push('high');
  let rowNo = 0;
  let lastForcedZ = 0;
  while (z < finishZ - v * 1.5) {
    const gate = gates.find((g) => z > g.z - v * CLEAR_T && z < g.z + g.calm);
    if (gate) {
      z = gate.z + gate.calm;
      prevFree = [-1, 0, 1]; // after a gate she can be on any lane
      continue;
    }
    const r = o.rng();
    let row: Row = { z, blocks: [] };
    const must = forced[rowNo++];
    for (let tries = 0; tries < 8 && !must; tries++) {
      row = { z, blocks: [] };
      const lanes = [-1, 0, 1].sort(() => o.rng() - 0.5);
      if (r < 0.55) row.blocks.push({ lane: lanes[0], kind: 'low' });
      else if (r < 0.75) row.blocks.push({ lane: lanes[0], kind: 'high' });
      else if (r < 0.9) {
        row.blocks.push({ lane: lanes[0], kind: pick(o.rng, ['low', 'high'] as Kind[]) });
        row.blocks.push({ lane: lanes[1], kind: pick(o.rng, ['low', 'high'] as Kind[]) });
      }
      if (connected(prevFree, row)) break;
      row = { z, blocks: [] };
    }
    if (must) {
      row.blocks.push({ lane: 0, kind: must });
      lastForcedZ = z;
    }
    for (const b of row.blocks) {
      obstacles.push({ z, lane: b.lane, kind: b.kind, done: false, v: Math.floor(o.rng() * (b.kind === 'low' ? 6 : 3)), ...(must ? { first: true } : {}) });
      // an arc of stars over a low obstacle
      if (b.kind === 'low' && o.rng() < 0.6) for (let i = -1; i <= 1; i++) starsList.push({ z: z + i * 0.9, lane: b.lane, air: true, got: false, pull: 0 });
    }
    prevFree = [-1, 0, 1].filter((l) => !row.blocks.some((b) => b.lane === l && b.kind === 'high'));
    sinceStars++;
    if (sinceStars >= 3 && o.rng() < 0.5) {
      // a line of stars on the ground in a free lane
      const free = [-1, 0, 1].filter((l) => !row.blocks.some((b) => b.lane === l));
      if (free.length) {
        const lane = pick(o.rng, free);
        for (let i = 0; i < 5; i++) starsList.push({ z: z + 2 + i * 1.1, lane, air: false, got: false, pull: 0 });
        sinceStars = 0;
      }
    }
    // the faster the run, the closer the rows (the same distance as at the first pace, so less time between them)
    z += (v * (1.3 + o.rng() * 0.9)) / pace;
  }
  // the prize of a right gate: a wave of stars over the calm road (the push draws them in by itself)
  for (const gt of gates) {
    for (let d = 2; d < gt.calm - 1; d += 2.2) starsList.push({ z: gt.z + d, lane: Math.round(Math.sin(d * 0.45)), air: false, got: false, pull: 0 });
  }
  // one or two bonuses on the road, never in front of a gate (its slowing zone and its clear road), never where the lesson is, and lightning only where its road is long enough
  const pickups: Pickup[] = [];
  if (!o.plain) {
    const segs: { a: number; b: number }[] = [];
    for (let k = 0; k < n; k++) {
      const a = k === 0 ? Math.max(v * 3.2, lastForcedZ ? lastForcedZ + 14 : 0) + 3 : gates[k - 1].z + gates[k - 1].calm + 3;
      const b = gates[k].z - v * (CLEAR_T + SLOW_T + 0.6);
      if (b - a > 6) segs.push({ a, b });
    }
    const want = o.rng() < 0.45 ? 1 : 2;
    const order = segs.map((sg, i) => ({ sg, i, k: o.rng() })).sort((p, q) => p.k - q.k).map((x) => x.sg);
    // the length of the road that the lightning needs: the run (4 s) and the calm after it (2 s), at about the real speed
    const lightLen = v * (LIGHT * LIGHT_TIME + 1.25 * LIGHT_CALM);
    for (const sg of order) {
      if (pickups.length >= want) break;
      const kinds: PickKind[] = ['magnet', 'shield', 'boost'];
      const kind = pick(o.rng, kinds);
      const need = kind === 'boost' ? lightLen + 4 : 2;
      if (sg.b - sg.a < need) continue;
      const z0 = sg.a + o.rng() * (sg.b - need - sg.a);
      const lanes = [-1, 0, 1].filter((l) => !obstacles.some((ob) => ob.lane === l && Math.abs(ob.z - z0) < 1.6));
      if (!lanes.length) continue;
      pickups.push({ z: z0, lane: pick(o.rng, lanes), kind, got: false });
      if (kind === 'boost') {
        // the 2 seconds without obstacles after the lightning (and no stars on the ground that she would not take at that speed)
        const from = z0 + v * LIGHT * LIGHT_TIME;
        const to = from + v * 1.25 * LIGHT_CALM;
        for (let i = obstacles.length - 1; i >= 0; i--) if (!obstacles[i].first && obstacles[i].z > from && obstacles[i].z < to) obstacles.splice(i, 1);
      }
    }
    pickups.sort((p, q) => p.z - q.z);
  }
  obstacles.sort((a, b) => a.z - b.z);
  starsList.sort((a, b) => a.z - b.z);
  return {
    o, tune, pace, pickups, balloons: [], balloonsGot: 0, lightT: 0, calmT: 0, giantT: 0, streak: 0, bundles: 0, t: 0, z: 0, x: 0, target: 0, h: 0, jt: -1, jumpBuffer: 0, slowT: 0, squishT: 0, boostT: 0, magnetT: 0, shieldT: 0, speedNow: 0, slowF: 1, boostF: 1,
    stars: 0, hits: 0, correct: 0, wrong: 0, gatesDone: 0, obstacles, starsList, gates, finishZ, phase: 'run', finishT: 0, caught: false, ex: null, tut: { jump: !!o.tutorial?.jump, move: !!o.tutorial?.move }, tutShow: null, tutSlow: false, hint: false, lowStreak: 0, retutor: 1, events: [], nextGate: gates[0],
  };
}

export function move(r: Run, dir: -1 | 1): void {
  if (r.phase !== 'run') return;
  const t = Math.max(-1, Math.min(1, r.target + dir));
  if (t !== r.target) {
    r.target = t;
    r.events.push({ t: 'lane' });
  }
}

export function jump(r: Run): void {
  if (r.phase !== 'run') return;
  if (r.jt < 0) {
    r.jt = 0;
    r.events.push({ t: 'jump' });
  } else r.jumpBuffer = 0.12;
}

/**
 * Every lane of a gate holds a real answer, so that no lane is a mistake that she did not choose. The engine of the gate may give two numbers (a comparison) or fewer than three
 * different ones: the exercise is made into one with three. A comparison "which is bigger" becomes "who is the biggest" (or "the smallest") and gets a third number that is not the answer
 * (smaller than it for "biggest", bigger than it for "smallest", close to it, and not the other number).
 */
export function threeChoices(q: Question): Question {
  const have = [...new Set(q.choices)];
  if (have.length >= 3) return q.choices.length === 3 ? q : { ...q, choices: have.slice(0, 3) };
  const out = [...have];
  let text = q.text;
  if (q.type === 'compare') {
    const biggest = q.text.includes('גדול');
    text = biggest ? 'מי הכי גדול?' : 'מי הכי קטן?';
    for (let k = 1; k <= 12 && out.length < 3; k++) {
      const c = q.answer + (biggest ? -k : k);
      if (c >= 0 && !out.includes(c)) out.push(c);
    }
  }
  for (const k of [1, -1, 2, -2, 3, -3, 4, 5]) {
    if (out.length >= 3) break;
    const c = q.answer + k;
    if (c >= 0 && !out.includes(c)) out.push(c);
  }
  return { ...q, text, choices: out };
}

/** the numbers on the three lanes: the answer and its close wrong answers in a new order (two choices: the third lane is closed) */
function prepare(r: Run, g: Gate): void {
  g.prepared = true;
  if (!r.ex) {
    const orig = r.o.next();
    r.ex = { q: threeChoices(orig), orig, attempts: 0 };
  }
  const q = r.ex.q;
  const nums: number[] = [...q.choices];
  // a new order each time (the same exercise comes back after a mistake, but not on the same lane)
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(r.o.rng() * (i + 1));
    [nums[i], nums[j]] = [nums[j], nums[i]];
  }
  g.nums = nums;
  g.correct = nums.indexOf(q.answer);
  g.help = r.ex.attempts >= 2;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function step(r: Run, dt: number): void {
  if (r.phase === 'done') return;
  r.t += dt;
  const T = r.tune;
  // the lane: a steady slide to the target
  const dx = r.target - r.x;
  const stepX = dt / T.laneTime;
  r.x = Math.abs(dx) <= stepX ? r.target : r.x + Math.sign(dx) * stepX;
  // the jump: a parabola
  if (r.jt >= 0) {
    r.jt += dt;
    const u = r.jt / T.jumpTime;
    if (u >= 1) {
      r.jt = -1;
      r.h = 0;
      r.events.push({ t: 'land' });
      if (r.jumpBuffer > 0) {
        r.jumpBuffer = 0;
        jump(r);
      }
    } else r.h = T.jumpHeight * 4 * u * (1 - u);
  }
  r.jumpBuffer = Math.max(0, r.jumpBuffer - dt);
  r.slowT = Math.max(0, r.slowT - dt);
  r.squishT = Math.max(0, r.squishT - dt);
  r.boostT = Math.max(0, r.boostT - dt);
  r.magnetT = Math.max(0, r.magnetT - dt);
  r.shieldT = Math.max(0, r.shieldT - dt);
  r.calmT = Math.max(0, r.calmT - dt);
  if (r.lightT > 0) {
    r.lightT = Math.max(0, r.lightT - dt);
    if (r.lightT === 0) {
      r.calmT = LIGHT_CALM;
      r.events.push({ t: 'light', on: false });
    }
  }
  if (r.giantT > 0) {
    r.giantT = Math.max(0, r.giantT - dt);
    if (r.giantT === 0) r.events.push({ t: 'giant', on: false });
  }

  // the speed: slower in front of a gate and after a hit (down at once, up over RECOVER_T), faster in the push (up quickly, down over RECOVER_T)
  const g = r.nextGate;
  let zone = 1;
  if (r.phase === 'run' && g) {
    const len = T.speed * r.pace * SLOW_T;
    const into = (r.z - (g.z - len)) / len;
    if (into > 0 && into < 1.15) zone = lerp(1, T.gateSlow, Math.min(1, into * 2));
  }
  // learning: in the very first run of all, the first low obstacle and the first tall one come slowly, with a hand. That is the only time that the run slows for a lesson.
  // The return after three hits is the hand alone over the next low obstacle: nothing slows, nothing stops.
  r.tutShow = null;
  r.tutSlow = false;
  if (r.phase === 'run' && (r.tut.jump || r.tut.move || r.hint)) {
    for (const ob of r.obstacles) {
      if (ob.done || ob.z < r.z - 0.4) continue;
      if (ob.z - r.z > 12) break;
      if (ob.first && ((ob.kind === 'low' && r.tut.jump) || (ob.kind === 'high' && r.tut.move))) {
        r.tutShow = ob.kind === 'low' ? 'jump' : 'move';
        r.tutSlow = true;
        break;
      }
      if (ob.kind === 'low' && r.hint) {
        r.tutShow = 'jump';
        break;
      }
    }
  }
  const slowTarget = Math.min(zone, r.slowT > 0 ? HIT_SLOW : 1, r.tutSlow ? 0.45 : 1);
  r.slowF = slowTarget < r.slowF ? slowTarget : Math.min(slowTarget, r.slowF + dt * easeRate(T));
  // the lightning stops before the road of a gate begins (the clear road and the slowing in front of it)
  if (r.lightT > 0 && g && g.z - r.z < T.speed * r.pace * (CLEAR_T + SLOW_T)) {
    r.lightT = 0;
    r.calmT = LIGHT_CALM;
    r.events.push({ t: 'light', on: false });
  }
  const boostTarget = r.boostT > 0 ? BOOST : r.lightT > 0 ? LIGHT : 1;
  r.boostF = boostTarget > r.boostF ? Math.min(boostTarget, r.boostF + dt * 3) : Math.max(boostTarget, r.boostF - (dt * (BOOST - 1)) / RECOVER_T);
  let f = r.slowF * r.boostF;
  if (r.phase === 'finish') f = Math.max(0, 1 - r.finishT / 2.6) * 0.8;
  r.speedNow = T.speed * r.pace * f;
  r.z += r.speedNow * dt;

  if (r.phase === 'finish') {
    r.finishT += dt;
    if (r.finishT >= (r.caught ? FINISH_CAUGHT : 3.6)) r.phase = 'done';
    return;
  }

  // a gate comes into view: its numbers are set
  if (g && !g.prepared && g.z - r.z < VIEW) prepare(r, g);
  if (g && g.prepared && !g.resolved && r.z >= g.z) cross(r, g);
  if (g) g.reveal = Math.max(0, g.reveal - dt);
  for (const gg of r.gates) if (gg.resolved) gg.reveal = Math.max(0, gg.reveal - dt);

  // obstacles and stars at her feet
  const lesson = (ob: Obstacle): void => {
    // the obstacle of the lesson is over (hit or passed): the first-run lesson of its kind is done for ever (told, to be saved); the hand of the return goes
    if (ob.first) {
      const k = ob.kind === 'low' ? 'jump' : 'move';
      if (r.tut[k]) {
        r.tut[k] = false;
        r.events.push({ t: 'tutorDone', kind: k });
      }
    }
    if (ob.kind === 'low' && r.hint && r.tutShow === 'jump') r.hint = false;
  };
  for (const ob of r.obstacles) {
    if (ob.z > r.z + 1) break;
    if (!ob.done && ob.z < r.z - 0.35) {
      // she went by it with nothing hit
      ob.done = true;
      lesson(ob);
      r.events.push({ t: 'cleared', kind: ob.kind, jumped: !!ob.jumped });
      if (ob.kind === 'low' && ob.jumped) r.lowStreak = 0;
      continue;
    }
    if (ob.done || ob.z < r.z - 0.35) continue;
    if (Math.abs(ob.lane - r.x) < 0.55 && Math.abs(ob.z - r.z) < 0.35) {
      if (ob.kind === 'low' && r.h > CLEAR) {
        ob.jumped = true;
        continue;
      }
      ob.done = true;
      lesson(ob);
      if (r.lightT > 0 || r.calmT > 0 || r.giantT > 0) {
        // the lightning and the giant break through: the obstacle flies aside, nothing is hit, nothing slows
        r.events.push({ t: 'plow', lane: ob.lane, kind: ob.kind, v: ob.v });
        continue;
      }
      if (ob.kind === 'low' && !r.tut.jump && ++r.lowStreak >= 3 && r.retutor > 0) {
        // three low obstacles hit one after the other, never jumped: the lesson comes back (once in the run)
        r.retutor--;
        r.lowStreak = 0;
        r.hint = true;
        r.events.push({ t: 'retutor' });
      }
      if (r.shieldT > 0) {
        r.shieldT = 0;
        r.events.push({ t: 'hit', shielded: true });
      } else {
        r.hits++;
        r.squishT = SQUISH_TIME;
        r.slowT = HIT_TIME;
        r.z -= 1.0;
        r.events.push({ t: 'hit', shielded: false });
      }
    }
  }
  // the push (and the magnet) draw the stars in by themselves: they fly to her and are hers when they arrive
  const reach = r.boostT > 0 ? 24 : r.magnetT > 0 || r.lightT > 0 ? 9 : 0;
  for (const s of r.starsList) {
    if (s.got) continue;
    if (s.z > r.z + (reach || 3)) break;
    if (s.z < r.z - 0.6 && s.pull === 0) continue;
    if (reach && s.z > r.z - 0.6) {
      s.pull = Math.min(1, s.pull + dt * (r.boostT > 0 ? 2.4 : 3));
      if (s.pull >= 1) {
        s.got = true;
        r.stars++;
        r.events.push({ t: 'star' });
      }
      continue;
    }
    if (s.pull > 0) {
      // the push is over: it still arrives
      s.pull = Math.min(1, s.pull + dt * 3);
      if (s.pull >= 1) {
        s.got = true;
        r.stars++;
        r.events.push({ t: 'star' });
      }
      continue;
    }
    const near = Math.abs(s.z - r.z) < 0.5 && Math.abs(s.lane - r.x) < 0.6 && (s.air ? r.h > 0.3 : r.h < 0.7);
    if (near) {
      s.got = true;
      r.stars++;
      r.events.push({ t: 'star' });
    }
  }
  // the bonuses on the road and the balloon of Shovi: never taken while the run slows for a gate or for a lesson (they are not put there either)
  const calmRoad = zone >= 1 && !r.tutSlow && !r.tutShow;
  if (calmRoad) {
    for (const p of r.pickups) {
      if (p.got) continue;
      if (p.z > r.z + 1) break;
      if (Math.abs(p.z - r.z) < 0.55 && Math.abs(p.lane - r.x) < 0.6) {
        p.got = true;
        grant(r, p.kind);
        r.events.push({ t: 'pickup', kind: p.kind });
      }
    }
    for (const b of r.balloons) {
      if (b.got) continue;
      if (Math.abs(b.z - r.z) < 0.6 && Math.abs(b.lane - r.x) < 0.65) {
        b.got = true;
        r.stars += BALLOON_STARS;
        r.balloonsGot++;
        r.events.push({ t: 'balloon' });
      }
    }
  }
  if (r.z >= r.finishZ) {
    r.phase = 'finish';
    r.finishT = 0;
    r.caught = r.correct >= NEEDED;
    r.bundles = r.caught ? 1 : 0;
    // an exercise that was never solved still tells the engine what happened
    if (r.ex) {
      r.o.solved(r.ex.orig, Math.max(2, r.ex.attempts + 1));
      r.ex = null;
    }
    r.events.push({ t: 'finish', caught: r.caught });
  }
}

function cross(r: Run, g: Gate): void {
  g.resolved = true;
  r.gatesDone++;
  g.choice = Math.max(-1, Math.min(1, Math.round(r.x))) + 1;
  g.ok = g.choice === g.correct;
  const ex = r.ex!;
  let bonus: 'magnet' | 'shield' | null = null;
  if (g.ok) {
    r.correct++;
    ex.attempts++;
    r.o.solved(ex.orig, ex.attempts);
    r.ex = null;
    r.boostT = BOOST_TIME;
    if (!r.o.plain && r.o.rng() < 0.4) {
      bonus = r.o.rng() < 0.5 ? 'magnet' : 'shield';
      grant(r, bonus);
    }
    // Shovi lets one balloon go: it floats on a lane after the push, where the road is calm (never in front of the next gate, and not after the last one)
    const nxt = r.gates.find((x) => !x.resolved && x !== g);
    const bz = g.z + g.calm + 8;
    if (!r.o.plain && bz < r.finishZ - 8 && (!nxt || bz < nxt.z - r.tune.speed * r.pace * (CLEAR_T + SLOW_T + 1))) {
      r.balloons.push({ z: bz, lane: Math.floor(r.o.rng() * 3) - 1, got: false, born: r.z });
      r.events.push({ t: 'drop' });
    }
    // three right gates in a row: the giant squishy
    if (++r.streak >= GIANT_AFTER) {
      r.streak = 0;
      r.giantT = GIANT_TIME;
      r.events.push({ t: 'giant', on: true });
    }
  } else {
    r.streak = 0;
    r.wrong++;
    ex.attempts++;
    g.reveal = 1.4;
  }
  r.events.push({ t: 'gate', ok: g.ok, bonus });
  r.nextGate = r.gates.find((x) => !x.resolved) ?? null;
}

/** a bonus on: the new one takes the place of the one that was on (two are never on together) */
export function grant(r: Run, kind: PickKind): void {
  r.magnetT = 0;
  r.shieldT = 0;
  if (r.lightT > 0) r.events.push({ t: 'light', on: false });
  r.lightT = 0;
  r.calmT = 0;
  if (kind === 'magnet') r.magnetT = MAGNET_TIME;
  else if (kind === 'shield') r.shieldT = SHIELD_TIME;
  else {
    r.lightT = LIGHT_TIME;
    r.events.push({ t: 'light', on: true });
  }
}

/** the seconds of a clear run (no hits), for the tests: the same steps as the screen */
export function simulate(r: Run, brain: (r: Run, dt: number) => void, dt = 1 / 60, limit = 200): number {
  while (r.phase !== 'done' && r.t < limit) {
    brain(r, dt);
    step(r, dt);
    r.events.length = 0;
  }
  return r.t;
}
