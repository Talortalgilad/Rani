// usage: node stage1-play.cjs <mode: idle|wrong|good> [throttle]   : a whole run, from the shelf (all surprises on); what happened at the end
const { chromium } = require('playwright'); const fs = require('fs');
const mode = process.argv[2] || 'idle', throttle = Number(process.argv[3] || 1);
const mk = (id, shape, name, colors) => ({ id, shape, spoons: [], base: [255, 255, 255], colors, decor: [], finish: 'gloss', face: { eyes: 0, mouth: 0, cheeks: 1 }, name, food: 'cupcake', fav: 'mix', created: 1 });
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript((shelf) => { if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    localStorage.setItem('rani-games-v1', JSON.stringify({ version: 1, profile: { name: 'רני', avatar: '🦄' }, stars: 0, settings: { gateQuestions: 3, gateFrequency: 'every', mathLevel: 'auto', enabledTypes: ['count', 'add', 'sub'], tts: true, sound: true, dailyLimitMin: null, ballSpeed: 'normal', lobby: '2d', gateSubject: 'math' }, math: { currentLevel: 1, recent: [], answeredAtLevel: 0, log: [] }, games: { squishy: { shelf, carnival: ['s1'] } }, usage: { date: '', minutes: 0, extraMin: 0 } })); }, [mk('s1', 'cat', 'מיצי', [[255, 214, 90], [120, 180, 255], [255, 120, 160], [255, 255, 255]]), mk('s2', 'lion', 'אריה', [[120, 220, 140], [250, 190, 90], [150, 90, 60], [255, 140, 60]])]);
  const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await p.goto('http://localhost:' + (process.env.PORT || 5330) + '/?runner'); await p.waitForFunction(() => window.__runner);
  await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 90000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelector('[data-go]').click());
  await p.evaluate(fs.readFileSync(__dirname + '/botpage.js', 'utf8')); await p.evaluate((m) => window.__bot(m), mode);
  await p.waitForFunction(() => __runner.state() === 'run', null, { timeout: 30000 });
  // watch: the bonuses must never be taken in a slowing zone (the engine does not allow it: here it is looked at on the real screen), and the fps with the surprises on
  const seen = { pickups: new Set(), minFps: 999, samples: [], zoneBonus: 0, maxPlows: 0, n: 0 };
  const t0 = Date.now();
  while (Date.now() - t0 < 200000) {
    await p.waitForTimeout(500);
    // SURPRISE=1: every second and a half one of the surprises is put on (the lightning, the giant, the shield, the magnet, a balloon), all the time, to measure the worst case
    if (process.env.SURPRISE && (++seen.n % 3 === 0)) await p.evaluate((w) => { const r = __runner.run; if (r.phase === 'run') __runner.force(w); }, (['boost', 'giant', 'shield', 'magnet', 'balloon'].includes(process.env.SURPRISE) ? process.env.SURPRISE : ['boost', 'giant', 'shield', 'magnet', 'balloon'][(seen.n / 3) % 5 | 0]));
    const s = await p.evaluate(() => { const r = __runner.run; const g = r.nextGate; return { st: __runner.state(), got: r.pickups.map((x, i) => x.got ? i : -1).filter((x) => x >= 0), gap: g ? g.z - r.z : 999, slow: r.slowF, fps: __runner.fps(), tutSlow: r.tutSlow, light: r.lightT, giant: r.giantT, balloons: r.balloonsGot }; });
    s.got.forEach((i) => seen.pickups.add(i));
    if (s.fps > 0) { seen.samples.push(+s.fps.toFixed(1)); seen.minFps = Math.min(seen.minFps, s.fps); }
    if (s.st === 'end') break;
  }
  const sum = await p.evaluate(() => { const r = __runner.run; return { t: +r.t.toFixed(1), phase: r.phase, state: __runner.state(), stars: r.stars, hits: r.hits, correct: r.correct, wrong: r.wrong, gates: r.gates.length, caught: r.caught, pickups: r.pickups.map((x) => x.kind), took: r.pickups.filter((x) => x.got).length, balloons: r.balloons.length, balloonsGot: r.balloonsGot, bundles: r.bundles, pace: r.pace }; });
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('rani-games-v1')).games.runner);
  console.log(JSON.stringify({ mode, throttle, sum, minFps: +seen.minFps.toFixed(1), series: seen.samples.join(' '), drawMs: 0, avgFps: +(seen.samples.reduce((a, c) => a + c, 0) / Math.max(1, seen.samples.length)).toFixed(1), saved, errs }));
  await b.close();
})();
