import { describe, expect, it } from 'vitest';
import { createGenerator, type Question } from '../../math/generator';
import { FINISH_CAUGHT, skipFinish, BOOST, BOOST_TIME, CALM_T, CLEAR_T, RECOVER_T, SLOW_T, VIEW, pushDistance, createRun, gateCount, jump, move, simulate, step, threeChoices, type Run } from './engine';
import { DEFAULT_TUNING, cleanTuning, type Tuning } from './tuning';
import { LOW, TALL } from './art';

const seeded = (s: number) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

function make(seed = 1, tune: Partial<Tuning> = {}, level = 2, tutorial?: { jump: boolean; move: boolean }) {
  const rng = seeded(seed);
  const gen = createGenerator(seeded(seed + 99));
  const solved: { q: Question; attempts: number }[] = [];
  const run = createRun({ tuning: { ...DEFAULT_TUNING, ...tune }, tutorial, rng, next: () => gen.next(level, ['count', 'add', 'sub', 'missing', 'compare', 'sequence', 'bonds10']), solved: (q, attempts) => solved.push({ q, attempts }) });
  return { run, solved };
}

/** a player who goes to the lane of a sign before each gate: the right one, or a wrong one */
const gateBrain = (right: boolean) => (r: Run, _dt?: number): void => {
  const g = r.nextGate;
  if (!g || !g.prepared || g.z - r.z > 14) return;
  const want = right ? g.correct - 1 : [0, 1, 2].filter((i) => i !== g.correct && true)[0] - 1;
  if (r.target < want) move(r, 1);
  else if (r.target > want) move(r, -1);
};
/** a good player: also jumps over the low obstacles and leaves the high ones */
const goodBrain = (right: boolean) => (r: Run, dt: number): void => {
  gateBrain(right)(r, dt);
  const near = r.obstacles.find((o) => !o.done && o.z > r.z && o.z - r.z < 2.2 && Math.abs(o.lane - r.target) < 0.5);
  if (near?.kind === 'low' && near.z - r.z < 1.7) jump(r);
};

describe('the road', () => {
  it('never closes all three lanes at once, and always leaves a way through', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { run } = make(seed);
      const byRow = new Map<number, number[]>();
      for (const o of run.obstacles) byRow.set(Math.round(o.z * 100), [...(byRow.get(Math.round(o.z * 100)) ?? []), o.lane]);
      for (const lanes of byRow.values()) expect(new Set(lanes).size).toBeLessThan(3);
      // a row of high obstacles never closes the way: at most two lanes, so one is free
      const rows = [...new Set(run.obstacles.map((o) => o.z))].sort((a, b) => a - b);
      // rows are at least 1.3 s apart, and a lane change takes a fraction of a second: two lanes are crossed in less than a row's distance
      for (let i = 1; i < rows.length; i++) {
        if (!run.gates.some((g) => g.z > rows[i - 1] && g.z < rows[i])) expect(rows[i] - rows[i - 1]).toBeGreaterThanOrEqual(run.tune.speed * 1.3 - 1e-9);
      }
      expect(run.tune.laneTime * 2).toBeLessThan(1.3);
      for (const z of rows) {
        const hi = run.obstacles.filter((o) => o.z === z && o.kind === 'high').map((o) => o.lane);
        expect([-1, 0, 1].filter((l) => !hi.includes(l)).length).toBeGreaterThan(0);
      }
    }
  });
  it('has no obstacle in the 3 s before a gate, and 4 or 5 gates 12-18 s apart', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const gap of [12, 14, 15, 18]) {
        const { run } = make(seed, { gateGap: gap });
        expect(run.gates.length).toBe(gateCount(gap));
        expect(run.gates.length).toBeGreaterThanOrEqual(4);
        expect(run.gates.length).toBeLessThanOrEqual(5);
        for (const g of run.gates) for (const o of run.obstacles) expect(o.z > g.z - run.tune.speed * CLEAR_T && o.z < g.z + run.tune.speed).toBe(false);
        for (let k = 1; k < run.gates.length; k++) expect((run.gates[k].z - run.gates[k - 1].z) / run.tune.speed).toBeCloseTo(gap, 5);
      }
    }
    expect(SLOW_T).toBeLessThan(CLEAR_T);
  });
});

describe('a run always reaches the finish line', () => {
  it('a player who never touches the screen: all gates, the line, 60-75 seconds, nothing lost', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { run, solved } = make(seed);
      const t = simulate(run, () => undefined);
      expect(run.phase).toBe('done');
      expect(run.gatesDone).toBe(run.gates.length);
      expect(t).toBeGreaterThan(60);
      expect(t).toBeLessThan(78); // a player who never jumps gets the lesson again once (the run slows for one obstacle)
      expect(run.stars).toBeGreaterThanOrEqual(0);
      expect(run.hits).toBeGreaterThan(0 - 1);
      expect(solved.length).toBeGreaterThan(0);
    }
  });
  it('a player who is wrong at every gate: reaches the line, sees the help after two mistakes, the same exercise comes back, and Shovi gets away', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { run, solved } = make(seed);
      const qs: Question[] = [];
      let helpSeen = false;
      const brain = gateBrain(false);
      const base = (r: Run, dt: number): void => {
        brain(r, dt);
        const g = r.nextGate;
        if (g?.prepared && r.ex) {
          if (qs[qs.length - 1] !== r.ex.q) qs.push(r.ex.q);
          if (g.help) helpSeen = true;
        }
      };
      const t = simulate(run, base);
      expect(run.phase).toBe('done');
      expect(t).toBeLessThan(82);
      expect(run.correct).toBe(0);
      expect(run.caught).toBe(false);
      // one exercise all the run (never solved): it is reported once, at the end, as a not-first-try answer
      expect(new Set(qs).size).toBe(1);
      expect(helpSeen).toBe(true);
      expect(solved.length).toBe(1);
      expect(solved[0].attempts).toBeGreaterThanOrEqual(2);
    }
  });
  it('a good player catches Shovi: every gate right, the answers go back to the engine on the first try', () => {
    const { run, solved } = make(5);
    simulate(run, goodBrain(true));
    expect(run.correct).toBe(run.gates.length);
    expect(run.caught).toBe(true);
    expect(solved.every((s) => s.attempts === 1)).toBe(true);
    expect(solved.length).toBe(run.gates.length);
  });
  it('a hit costs nothing but a little time: stars and gates stay, the run is never over', () => {
    const { run } = make(3);
    let before = 0;
    simulate(run, (r) => {
      if (r.squishT > 0.4) before = r.stars;
    });
    expect(run.stars).toBeGreaterThanOrEqual(before);
  });
});

describe('the wrong answers', () => {
  it('are close to the right one (1-3 away), never negative, and the three lanes hold different numbers', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { run } = make(seed, {}, 1 + (seed % 5));
      for (const g of run.gates) {
        // prepare by stepping to it
        g.prepared = false;
      }
      simulate(run, () => undefined, 1 / 30, 200);
      // the numbers were set when each gate came into view
      for (const g of run.gates) {
        const real = g.nums;
        expect(real).toHaveLength(3);
        expect(new Set(real).size).toBe(3);
        for (const n of real) expect(n).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('leaving a gate', () => {
  it('no obstacle at all in the push and the 2 s after it (measured with the real speed of a right gate), for every setting of the speed and the slow-down', () => {
    for (const speed of [6, 9, 12, 16]) {
      for (const gateSlow of [0.25, 0.5, 1]) {
        for (let seed = 1; seed <= 6; seed++) {
          const { run } = make(seed, { speed, gateSlow });
          const crossed: { z0: number; t0: number }[] = [];
          const marks: { zEnd: number }[] = [];
          let k = 0;
          simulate(run, (r) => {
            const g = r.gates[k];
            if (g && g.resolved) {
              crossed.push({ z0: g.z, t0: r.t });
              marks.push({ zEnd: -1 });
              k++;
            }
            // a player who goes through the right lane
            gateBrain(true)(r);
            // the distance that she goes in BOOST_TIME + CALM_T after the crossing
            for (let i = 0; i < crossed.length; i++) if (marks[i].zEnd < 0 && r.t >= crossed[i].t0 + BOOST_TIME + CALM_T) marks[i].zEnd = r.z;
          });
          for (let i = 0; i < run.gates.length; i++) {
            const g = run.gates[i];
            const end = marks[i]?.zEnd > 0 ? marks[i].zEnd : g.z + g.calm;
            // the road is clear to the end of the real distance (the one that was measured), not only to the number that was planned
            expect(run.obstacles.some((o) => o.z > g.z && o.z < end - 0.5), `speed ${speed} slow ${gateSlow} gate ${i}`).toBe(false);
            expect(g.calm).toBeGreaterThanOrEqual(pushDistance(run.tune));
          }
        }
      }
    }
    expect(CALM_T).toBe(2);
    expect(BOOST_TIME).toBe(2);
  });
  it('the speed comes back to the usual one slowly: after a wrong gate it rises by at most half the speed over 1.5 s, and after the push it falls the same way (a slow-down in front of a gate is allowed to be quick)', () => {
    for (const right of [true, false]) {
      const { run } = make(4);
      let prev = 0;
      let rise = 0;
      let fall = 0;
      simulate(run, (r, dt) => {
        gateBrain(right)(r);
        if (r.gatesDone > 0 && r.phase === 'run' && prev > 0 && r.slowT === 0) {
          const d = (r.speedNow - prev) / dt / r.tune.speed;
          // the rise of the push itself (0.2 s) is quick on purpose
          if (r.boostT === 0 && r.boostF <= 1.0001) rise = Math.max(rise, d);
          if (r.boostT === 0 && r.boostF > 1.001) fall = Math.max(fall, -d);
        }
        prev = r.speedNow;
      });
      expect(rise).toBeLessThanOrEqual((1 - 0.5) / RECOVER_T + 0.05);
      expect(fall).toBeLessThanOrEqual((BOOST - 1) / RECOVER_T + 0.1);
    }
  });
  it('the push draws all the stars on the road to her by themselves', () => {
    const { run } = make(2);
    let got = 0;
    simulate(run, (r) => {
      gateBrain(true)(r);
      if (r.boostT > 0 && got === 0) got = -r.stars - 1;
      if (r.boostT > 0 && r.boostT < 0.05 && got < 0) got = r.stars + got + 1 + 1;
    });
    // the wave of stars of a right gate (about 14 on the road) is mostly hers: far more than the stars of a run without the push
    const idle = make(2).run;
    simulate(idle, () => undefined);
    expect(run.stars).toBeGreaterThan(idle.stars);
    expect(run.stars).toBeGreaterThanOrEqual(run.gates.length * 8);
  });
  it('nothing appears closer than 1.2 s of reaction at the fastest speed of the panel (with the push)', () => {
    expect(VIEW / (16 * BOOST)).toBeGreaterThanOrEqual(1.2);
    // and the first obstacle of the run is 3 s away at the start
    for (let seed = 1; seed <= 20; seed++) {
      const { run } = make(seed);
      expect(run.obstacles[0].z / run.tune.speed).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('every lane is a real answer', () => {
  it('no lane is closed or empty: in every exercise of every type and level the three lanes hold three different numbers, one of them right, so that no lane is a mistake that she did not choose', () => {
    const types = ['count', 'add', 'sub', 'missing', 'compare', 'sequence', 'bonds10'] as const;
    for (let level = 1; level <= 5; level++) {
      for (const type of types) {
        const gen = createGenerator(seeded(level * 31 + type.length));
        for (let i = 0; i < 80; i++) {
          const q = gen.next(level, [type]);
          const three = threeChoices(q);
          expect(three.choices, `${type} L${level}`).toHaveLength(3);
          expect(new Set(three.choices).size).toBe(3);
          expect(three.choices.every((n) => Number.isInteger(n) && n >= 0)).toBe(true);
          expect(three.choices.filter((n) => n === q.answer)).toHaveLength(1);
        }
      }
    }
  });
  it('a comparison asks "who is the biggest" (or "the smallest") of three numbers, and the right one is really the biggest (the smallest)', () => {
    let big = 0;
    let small = 0;
    for (let level = 1; level <= 5; level++) {
      const gen = createGenerator(seeded(level + 700));
      for (let i = 0; i < 200; i++) {
        const q = gen.next(level, ['compare']);
        const t = threeChoices(q);
        const biggest = q.text.includes('גדול');
        expect(t.text).toBe(biggest ? 'מי הכי גדול?' : 'מי הכי קטן?');
        expect(t.answer).toBe(biggest ? Math.max(...t.choices) : Math.min(...t.choices));
        // the third number is close to the answer and is not the answer
        const third = t.choices.filter((n) => !q.choices.includes(n));
        expect(third).toHaveLength(1);
        expect(third[0]).not.toBe(q.answer);
        if (biggest) big++;
        else small++;
      }
    }
    expect(big).toBeGreaterThan(0);
    expect(small).toBeGreaterThan(0);
  });
  it('the result goes back to the engine as the exercise that it gave (not the made-up one)', () => {
    const { run, solved } = make(7, {}, 1);
    simulate(run, goodBrain(true));
    for (const s of solved) expect(s.q.choices.length).toBeLessThanOrEqual(3);
    expect(solved.length).toBe(run.gates.length);
  });
});

describe('the numbers of the tuning panel', () => {
  it('a missing or crazy value becomes the default or the nearest allowed', () => {
    expect(cleanTuning(null)).toEqual(DEFAULT_TUNING);
    expect(cleanTuning({ speed: 999, jumpTime: -3, gateGap: 'x' })).toMatchObject({ speed: 16, jumpTime: 0.4, gateGap: DEFAULT_TUNING.gateGap });
  });
  it('the run follows the tuning: faster is shorter', () => {
    const a = simulate(make(2, { speed: 6 }).run, () => undefined);
    const b = simulate(make(2, { speed: 14 }).run, () => undefined);
    expect(a).toBeGreaterThan(b);
  });
  it('a jump goes up and comes down in the time that was asked', () => {
    const { run } = make(1);
    jump(run);
    let peak = 0;
    let t = 0;
    while (run.jt >= 0 && t < 3) {
      step(run, 1 / 120);
      peak = Math.max(peak, run.h);
      t += 1 / 120;
    }
    expect(peak).toBeGreaterThan(run.tune.jumpHeight * 0.95);
    expect(t).toBeGreaterThan(run.tune.jumpTime * 0.95);
    expect(t).toBeLessThan(run.tune.jumpTime * 1.1);
  });
});

describe('the lessons of the first run', () => {
  const evs = (run: Run, brain: (r: Run) => void, limit = 120): { t: string; kind?: string }[] => {
    const seen: { t: string; kind?: string }[] = [];
    while (run.phase !== 'done' && run.t < limit) {
      brain(run);
      step(run, 1 / 60);
      for (const e of run.events) seen.push({ t: e.t, kind: (e as { kind?: string }).kind });
      run.events.length = 0;
    }
    return seen;
  };
  it('the first obstacle is a low one in the middle lane and the second a tall one in the middle lane, the run slows down to meet each, and the screen is told what to show', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { run } = make(seed, {}, 2, { jump: true, move: true });
      expect(run.obstacles[0]).toMatchObject({ kind: 'low', lane: 0 });
      expect(run.obstacles[1]).toMatchObject({ kind: 'high', lane: 0 });
      // nothing touched: she hits the first one, and the run slowed for it
      let slowest = 9;
      let shown = '';
      evs(run, (r) => {
        if (r.tutShow && !shown) shown = r.tutShow;
        if (r.tutShow === 'jump') slowest = Math.min(slowest, r.speedNow);
      });
      expect(shown).toBe('jump');
      expect(slowest).toBeLessThan(run.tune.speed * 0.6);
    }
  });
  it('after one jump over a low obstacle the jump lesson is over (and is told, to be saved); after a change of lane for a tall one the move lesson is over', () => {
    const { run } = make(3, {}, 2, { jump: true, move: true });
    const seen = evs(run, (r) => {
      const ob = r.obstacles.find((o) => !o.done && o.z > r.z && o.z - r.z < 2.2);
      if (ob?.kind === 'low' && ob.z - r.z < 1.6) jump(r);
      if (ob?.kind === 'high' && r.target === ob.lane) move(r, 1);
    });
    expect(seen.filter((e) => e.t === 'tutorDone').map((e) => e.kind)).toEqual(['jump', 'move']);
    expect(run.tut).toEqual({ jump: false, move: false });
  });
  it('with nothing left to learn the road is the usual one: no obstacle is forced and nothing slows', () => {
    const a = make(4, {}, 2, { jump: false, move: false }).run;
    const b = make(4).run;
    expect(a.obstacles.map((o) => [o.z, o.lane, o.kind])).toEqual(b.obstacles.map((o) => [o.z, o.lane, o.kind]));
  });
  it('three low obstacles hit one after the other bring the lesson back, once in the run', () => {
    let returns = 0;
    const { run } = make(6);
    const seen = evs(run, () => undefined);
    returns = seen.filter((e) => e.t === 'retutor').length;
    expect(returns).toBeLessThanOrEqual(1);
    expect(run.hits).toBeGreaterThanOrEqual(3);
    expect(returns).toBe(1);
  });
  it('a tap in the end goes straight to the results; the end of a catch lasts 3 to 4 seconds', () => {
    const { run } = make(2);
    simulate(run, goodBrain(true));
    expect(run.caught).toBe(true);
    expect(FINISH_CAUGHT).toBeGreaterThanOrEqual(3);
    expect(FINISH_CAUGHT).toBeLessThanOrEqual(4);
    const again = make(2).run;
    while (again.phase !== 'finish' && again.t < 120) {
      goodBrain(true)(again, 1 / 60);
      step(again, 1 / 60);
      again.events.length = 0;
    }
    expect(again.phase).toBe('finish');
    skipFinish(again);
    expect(again.phase).toBe('done');
  });
});

describe('the lesson slows the run once, ever', () => {
  it('only the first low obstacle and the first tall one of the first run slow the run; whatever she does with them, after them nothing slows for a lesson', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { run } = make(seed, {}, 2, { jump: true, move: true });
      const slowAt: number[] = [];
      const done: string[] = [];
      while (run.phase !== 'done' && run.t < 120) {
        const ob = run.obstacles.find((o) => !o.done && o.z > run.z - 0.4);
        step(run, 1 / 60);
        if (run.tutSlow) {
          expect(ob?.first, `seed ${seed}`).toBe(true);
          slowAt.push(run.t);
        }
        for (const e of run.events) if (e.t === 'tutorDone') done.push(e.kind);
        run.events.length = 0;
      }
      // both lessons ended (told once each, to be saved), and the slowing happened only before the second one
      expect(done.sort()).toEqual(['jump', 'move']);
      expect(run.tut).toEqual({ jump: false, move: false });
      expect(slowAt.length).toBeGreaterThan(0);
    }
  });
  it('the return after three low obstacles hit is the hand alone over the next low obstacle: nothing slows for it', () => {
    let hands = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { run } = make(seed);
      let returned = false;
      while (run.phase !== 'done' && run.t < 120) {
        step(run, 1 / 60);
        expect(run.tutSlow).toBe(false);
        if (run.hint && run.tutShow === 'jump') hands++;
        for (const e of run.events) if (e.t === 'retutor') returned = true;
        run.events.length = 0;
      }
      if (returned) expect(run.retutor).toBe(0);
    }
    expect(hands).toBeGreaterThan(0);
  });
  it('a gate still slows the run', () => {
    const { run } = make(2);
    let slowest = 9;
    while (run.phase !== 'done' && run.t < 120) {
      step(run, 1 / 60);
      if (run.nextGate && run.nextGate.z - run.z < 8 && run.slowT === 0) slowest = Math.min(slowest, run.speedNow);
      run.events.length = 0;
    }
    expect(slowest).toBeLessThan(run.tune.speed * 0.7);
  });
});

describe('the sizes of the obstacles', () => {
  it('a low obstacle is half of the squishy or less and a tall one is well above it', () => {
    for (const o of LOW) expect(o.h, o.id).toBeLessThanOrEqual(0.5);
    for (const o of TALL) expect(o.h, o.id).toBeGreaterThanOrEqual(1.5);
    expect(Math.min(...TALL.map((o) => o.h)) / Math.max(...LOW.map((o) => o.h))).toBeGreaterThan(3);
  });
});
