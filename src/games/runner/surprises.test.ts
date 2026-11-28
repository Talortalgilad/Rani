import { describe, expect, it } from 'vitest';
import { createGenerator, type Question } from '../../math/generator';
import { NEEDED, BALLOON_STARS, CLEAR_T, GIANT_AFTER, GIANT_TIME, LIGHT, LIGHT_CALM, LIGHT_TIME, PACE_MAX, PACE_MIN, PACE_START, SLOW_T, createRun, grant, move, nextPace, step, type Run, type RunEvent } from './engine';
import { DEFAULT_TUNING } from './tuning';

const seeded = (s: number) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
function make(seed = 1, pace = 1, tutorial?: { jump: boolean; move: boolean }, plain = false) {
  const gen = createGenerator(seeded(seed + 99));
  return createRun({ tuning: { ...DEFAULT_TUNING }, tutorial, pace, plain, rng: seeded(seed), next: () => gen.next(2, ['count', 'add', 'sub', 'missing', 'compare', 'sequence', 'bonds10']), solved: (_q: Question, _a: number) => undefined });
}
/** where she is steered: to the right sign at every gate (or the wrong one), and `lane` otherwise (null: she does not touch the screen) */
const brain = (right: boolean | null, lane: number | null = null) => (r: Run): void => {
  const g = r.nextGate;
  let want: number | null = lane;
  if (right !== null && g && g.prepared && g.z - r.z < 14) want = right ? g.correct - 1 : [0, 1, 2].filter((i) => i !== g.correct)[0] - 1;
  if (want === null) return;
  if (r.target < want) move(r, 1);
  else if (r.target > want) move(r, -1);
};
function play(r: Run, b: (r: Run) => void, on?: (e: RunEvent, r: Run) => void, dt = 1 / 60): number {
  while (r.phase !== 'done' && r.t < 220) {
    b(r);
    step(r, dt);
    for (const e of r.events) on?.(e, r);
    r.events.length = 0;
  }
  return r.t;
}

describe('the bonuses on the road', () => {
  it('one or two in a run, never in front of a gate (its slowing and its clear road), never in a lesson, and the lightning has its road', () => {
    for (let seed = 1; seed <= 80; seed++) {
      for (const pace of [0.7, 1, 1.3]) {
        for (const tut of [undefined, { jump: true, move: true }]) {
          const r = make(seed, pace, tut);
          const v = r.tune.speed * pace;
          expect(r.pickups.length).toBeLessThanOrEqual(2);
          for (const p of r.pickups) {
            for (const g of r.gates) expect(p.z > g.z - v * (CLEAR_T + SLOW_T) && p.z < g.z + g.calm).toBe(false);
            if (tut) for (const o of r.obstacles.filter((x) => x.first)) expect(p.z).toBeGreaterThan(o.z + 12);
            if (p.kind === 'boost') {
              const from = p.z + v * LIGHT * LIGHT_TIME;
              const to = from + v * 1.25 * LIGHT_CALM;
              expect(r.obstacles.filter((o) => o.z > from && o.z < to)).toEqual([]);
              for (const g of r.gates) expect(g.z - v * (CLEAR_T + SLOW_T) > to - 1 || g.z < p.z).toBe(true);
            }
            // never on an obstacle
            expect(r.obstacles.some((o) => o.lane === p.lane && Math.abs(o.z - p.z) < 1.6)).toBe(false);
          }
        }
      }
    }
    // most runs have one or two
    const n = Array.from({ length: 80 }, (_, i) => make(i + 1).pickups.length);
    expect(n.filter((x) => x >= 1).length).toBeGreaterThan(70);
  });
  it('none is taken, and no balloon, while the run slows for a gate or for the lesson (a player who zig-zags all over the road, 60 runs)', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const r = make(seed, 1, seed % 2 ? { jump: true, move: true } : undefined);
      let lane = 0;
      let n = 0;
      play(r, (rr) => {
        if (++n % 25 === 0) lane = (lane + 2) % 3 - 1;
        brain(seed % 3 === 0 ? false : true, lane)(rr);
      }, (e, rr) => {
        if (e.t === 'pickup' || e.t === 'balloon') {
          expect(rr.tutSlow).toBe(false);
          expect(rr.tutShow).toBeNull();
          const g = rr.gates.find((x) => !x.resolved);
          if (g) expect(g.z - rr.z).toBeGreaterThan(rr.tune.speed * rr.pace * SLOW_T);
        }
      });
    }
  });
  it('a new bonus takes the place of the one that was on', () => {
    const r = make(3);
    grant(r, 'magnet');
    expect(r.magnetT).toBeGreaterThan(0);
    grant(r, 'shield');
    expect([r.magnetT, r.shieldT > 0, r.lightT]).toEqual([0, true, 0]);
    grant(r, 'boost');
    expect([r.magnetT, r.shieldT, r.lightT > 0]).toEqual([0, 0, true]);
    grant(r, 'magnet');
    expect([r.lightT, r.magnetT > 0]).toEqual([0, true]);
  });
  it('the lightning is fast, nothing hurts in it nor in the 2 seconds after it, and the obstacles fly aside', () => {
    const r = make(5, 1, undefined, true);
    // an obstacle right in front of her in her lane, and the lightning on
    r.obstacles.push({ z: 6, lane: 0, kind: 'high', done: false, v: 0 });
    r.obstacles.sort((a, b) => a.z - b.z);
    grant(r, 'boost');
    const plows: string[] = [];
    let top = 0;
    for (let i = 0; i < 60 * 6; i++) {
      step(r, 1 / 60);
      top = Math.max(top, r.speedNow);
      for (const e of r.events) if (e.t === 'plow') plows.push(e.kind);
      r.events.length = 0;
    }
    expect(plows).toContain('high');
    expect(r.hits).toBe(0);
    expect(top).toBeGreaterThan(r.tune.speed * 1.3);
    expect(r.lightT).toBe(0);
  });
});

describe('Shovi\'s balloon and the giant squishy', () => {
  it('a right gate lets one balloon go, on the calm road after the push; it is worth 5 stars and a miss costs nothing', () => {
    let got = 0;
    let dropped = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const r = make(seed);
      play(r, brain(true, 0), (e) => {
        if (e.t === 'drop') dropped++;
      });
      for (const b of r.balloons) {
        const nxt = r.gates.find((g) => g.z > b.z);
        if (nxt) expect(nxt.z - b.z).toBeGreaterThan(r.tune.speed * (CLEAR_T + SLOW_T));
        expect(r.gates.some((g) => b.z > g.z && b.z < g.z + g.calm)).toBe(false);
      }
      got += r.balloonsGot;
    }
    expect(dropped).toBeGreaterThan(40);
    // a player who stays in the middle takes about a third of them
    expect(got).toBeGreaterThan(0);
    // the five stars
    const r = make(2);
    r.balloons.push({ z: 3, lane: 0, got: false, born: 0 });
    const s0 = r.stars;
    for (let i = 0; i < 60; i++) {
      step(r, 1 / 60);
      r.events.length = 0;
    }
    expect(r.stars - s0).toBeGreaterThanOrEqual(BALLOON_STARS);
    // a wrong gate lets no balloon go
    const w = make(4);
    play(w, brain(false, null));
    expect(w.balloons).toEqual([]);
  });
  it('after three right gates in a row the giant: 1.6 for 6 seconds, and no obstacle hurts it; a wrong gate starts the count again', () => {
    const r = make(8, 1, undefined, true);
    let giants = 0;
    let giantStart = -1;
    let giantEnd = -1;
    play(r, brain(true, 0), (e, rr) => {
      if (e.t === 'giant' && e.on) {
        giants++;
        giantStart = rr.t;
        expect(rr.correct).toBe(GIANT_AFTER);
      }
      if (e.t === 'giant' && !e.on) giantEnd = rr.t;
    });
    expect(giants).toBe(1);
    expect(giantEnd - giantStart).toBeGreaterThan(GIANT_TIME - 0.1);
    expect(giantEnd - giantStart).toBeLessThan(GIANT_TIME + 0.1);
    // two right, one wrong, two right: no giant
    const r2 = make(8, 1, undefined, true);
    let n = 0;
    let g2 = 0;
    play(r2, (rr) => {
      const g = rr.nextGate;
      if (g && g.prepared && !g.resolved) {
        n = rr.gates.indexOf(g);
        const right = n !== 2;
        const want = right ? g.correct - 1 : [0, 1, 2].filter((i) => i !== g.correct)[0] - 1;
        if (rr.target < want) move(rr, 1);
        else if (rr.target > want) move(rr, -1);
      }
    }, (e) => {
      if (e.t === 'giant' && e.on) g2++;
    });
    expect(g2).toBe(0);
    // inside the giant an obstacle in her way is no hit
    const gi = make(9, 1, undefined, true);
    gi.giantT = GIANT_TIME;
    gi.obstacles.push({ z: 5, lane: 0, kind: 'low', done: false, v: 0 }, { z: 8, lane: 0, kind: 'high', done: false, v: 0 });
    gi.obstacles.sort((a, b) => a.z - b.z);
    for (let i = 0; i < 60 * 3; i++) {
      step(gi, 1 / 60);
      gi.events.length = 0;
    }
    expect(gi.hits).toBe(0);
  });
});

describe('the pace between the runs', () => {
  it('starts slow, goes up a little after 0-1 hits, down a little after 4 or more, and stays inside its limits', () => {
    expect(PACE_START).toBeLessThan(1);
    expect(nextPace(0.8, 0)).toBeCloseTo(0.84);
    expect(nextPace(0.8, 1)).toBeCloseTo(0.84);
    expect(nextPace(0.8, 2)).toBeCloseTo(0.8);
    expect(nextPace(0.8, 3)).toBeCloseTo(0.8);
    expect(nextPace(0.8, 4)).toBeCloseTo(0.76);
    expect(nextPace(0.8, 9)).toBeCloseTo(0.76);
    let p = PACE_START;
    for (let i = 0; i < 40; i++) p = nextPace(p, 0);
    expect(p).toBe(PACE_MAX);
    for (let i = 0; i < 40; i++) p = nextPace(p, 7);
    expect(p).toBe(PACE_MIN);
  });
  it('the faster the run, the more obstacles (the rows come closer in time), and a run at any pace reaches the line', () => {
    const count = (pace: number): number => Array.from({ length: 30 }, (_, i) => make(i + 1, pace).obstacles.length).reduce((a, b) => a + b, 0) / 30;
    expect(count(1.3)).toBeGreaterThan(count(0.7));
    for (const pace of [0.7, 1, 1.3]) {
      const r = make(3, pace);
      expect(play(r, () => undefined)).toBeLessThan(110);
      expect(r.phase).toBe('done');
    }
  });
});

describe('the rules stay', () => {
  it('a player who does not touch the screen and a player who is wrong at every gate reach the line, with all the surprises on', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const b of [brain(null, null), brain(false, null)]) {
        const r = make(seed, 0.8 + (seed % 5) * 0.1);
        const t = play(r, b);
        expect(r.phase).toBe('done');
        expect(t).toBeLessThan(120);
        expect(r.stars).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('the count of the gates', () => {
  /** a player who changes lane all the time (so that she meets the balloons, the bonuses and the giant on her way too) */
  const wander = (right: boolean | null) => {
    let n = 0;
    let lane = 0;
    return (r: Run): void => {
      if (++n % 40 === 0) lane = ((lane + 2) % 3) - 1;
      brain(right, lane)(r);
    };
  };
  it('the right gates are never more than the gates of the run, the two numbers are what happened (gate by gate), and Shovi is caught by the right count', () => {
    for (let seed = 1; seed <= 90; seed++) {
      for (const b of [brain(true, 0), brain(false, null), brain(null, null), wander(true), wander(false)]) {
        const r = make(seed, 0.7 + (seed % 7) * 0.1);
        let okEvents = 0;
        let badEvents = 0;
        let drops = 0;
        let balloons = 0;
        let giants = 0;
        const done: number[] = [];
        play(r, b, (e, rr) => {
          if (e.t === 'gate') {
            e.ok ? okEvents++ : badEvents++;
            // one event for each gate, in the order of the gates
            done.push(rr.gates.filter((g) => g.resolved).length);
          }
          if (e.t === 'drop') drops++;
          if (e.t === 'balloon') balloons++;
          if (e.t === 'giant' && e.on) giants++;
        });
        const n = r.gates.length;
        expect(r.correct).toBeLessThanOrEqual(n);
        expect(r.wrong).toBeLessThanOrEqual(n);
        // every gate was crossed once, and is counted as right or as wrong, never both and never twice
        expect(r.correct + r.wrong).toBe(n);
        expect(r.gatesDone).toBe(n);
        expect(done).toEqual(Array.from({ length: n }, (_, i) => i + 1));
        expect(okEvents).toBe(r.correct);
        expect(badEvents).toBe(r.wrong);
        expect(r.gates.filter((g) => g.ok).length).toBe(r.correct);
        expect(r.gates.every((g) => g.resolved)).toBe(true);
        // the balloons, the bonuses and the giant are not gates: they add stars, never a right gate
        expect(balloons).toBe(r.balloonsGot);
        expect(giants).toBeLessThanOrEqual(Math.floor(r.correct / 3));
        // Shovi is caught by the right gates, and only by them (and the bundle goes back only then)
        expect(r.caught).toBe(r.correct >= NEEDED);
        expect(r.bundles).toBe(r.correct >= NEEDED ? 1 : 0);
      }
    }
  });
  it('the exercise that comes back after a mistake is not another gate: a run of four gates has four, however many mistakes', () => {
    const r = make(11);
    play(r, brain(false, null));
    expect([r.gates.length, r.correct + r.wrong]).toEqual([4, 4]);
    expect(r.correct).toBe(0);
  });
});
