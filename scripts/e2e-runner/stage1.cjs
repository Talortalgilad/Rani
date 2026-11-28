// usage: node stage1.cjs <out-prefix> <what: picker|magnet|shield|boost|giant|balloon|end|friends>
// seeds a shelf of squishies (colours of her own, accessories from the carnival), then looks at the chase
const { chromium } = require('playwright'); const fs = require('fs');
const [prefix, what] = [process.argv[2], process.argv[3]];
const mk = (id, shape, name, colors) => ({ id, shape, spoons: [], base: [255, 255, 255], colors, decor: [], finish: 'gloss', face: { eyes: 0, mouth: 0, cheeks: 1 }, name, food: 'cupcake', fav: 'mix', created: 1 });
const shelf = [
  mk('s1', 'cat', 'מיצי', [[255, 214, 90], [120, 180, 255], [255, 120, 160], [255, 255, 255]]),
  mk('s2', 'rabbit', 'ארנבון', [[190, 150, 255], [255, 255, 255], [255, 150, 190], [255, 200, 90], [120, 200, 255]]),
  mk('s3', 'lion', 'אריה', [[120, 220, 140], [250, 190, 90], [150, 90, 60], [255, 140, 60]]),
  mk('s4', 'donut', 'סופגנייה', [[255, 170, 200], [255, 230, 150]]),
  mk('s5', 'giraffe', 'ג׳ירפה', [[255, 214, 90], [200, 120, 60], [255, 255, 255]]),
  mk('s6', 'dog', 'כלבלב', [[255, 150, 90], [255, 220, 170], [90, 60, 40], [255, 255, 255]]),
];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.addInitScript(([shelf]) => {
    if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    localStorage.setItem('rani-games-v1', JSON.stringify({ version: 1, profile: { name: 'רני', avatar: '🦄' }, stars: 0, settings: { gateQuestions: 3, gateFrequency: 'every', mathLevel: 'auto', enabledTypes: ['count', 'add', 'sub', 'missing', 'compare', 'sequence', 'bonds10'], tts: true, sound: true, dailyLimitMin: null, ballSpeed: 'normal', lobby: '2d', gateSubject: 'math' }, math: { currentLevel: 1, recent: [], answeredAtLevel: 0, log: [] }, games: { squishy: { shelf, carnival: ['s1', 's2'] } }, usage: { date: '', minutes: 0, extraMin: 0 } }));
    localStorage.setItem('rani-carnival-v1', JSON.stringify({ v: 2, hearts: 0, answers: 0, last: null, retry: [], count: 0, extra: { friends: { worn: { sq_s1: ['crown', 'cape'], sq_s2: ['bow', 'glasses'] }, hearts: {}, owned: {}, job: {}, gifted: [] } } }));
  }, [shelf]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:' + (process.env.PORT || 5330) + '/?runner'); await p.waitForFunction(() => window.__runner);
  await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 60000 });
  await p.waitForTimeout(800);
  if (what === 'picker') { await p.screenshot({ path: prefix + '.png' }); console.log('picker', errs); await b.close(); return; }
  await p.evaluate(() => __runner.learned(false, false));
  // the first shown: choose the lion (to see a changed choice saved) unless asked otherwise
  if (process.env.CHOOSE) { await p.evaluate((id) => document.querySelector(`.rn-who[data-id="${id}"]`).click(), process.env.CHOOSE); await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 30000 }); await p.waitForTimeout(500); }
  await p.evaluate(() => document.querySelector('[data-go]').click());
  await p.evaluate(fs.readFileSync(__dirname + '/botpage.js', 'utf8')); await p.evaluate(() => window.__bot('good'));
  await p.waitForFunction(() => __runner.state() === 'run', null, { timeout: 20000 });
  const frames = []; const t1 = Date.now();
  const snap = async () => { const t = Date.now(); const buf = await p.screenshot({ type: 'jpeg', quality: 82 }); frames.push({ ms: t - t1, buf }); };
  if (['magnet', 'shield', 'boost', 'giant', 'balloon'].includes(what)) {
    // wait for a calm moment: no gate within 30 units and, for the lightning, an obstacle 6 to 14 ahead
    await p.waitForFunction((w) => { const r = __runner.run; const g = r.nextGate; if (r.phase !== 'run' || r.z < 25) return false; if (g && g.z - r.z < 34) return false; const ob = r.obstacles.find((o) => !o.done && o.z - r.z > 5); return w !== 'boost' && w !== 'shield' ? true : !!ob && ob.z - r.z < 14; }, what, { timeout: 90000, polling: 50 });
    await p.evaluate((w) => __runner.force(w), what);
    // the shield: no more dodging, and an obstacle comes in her lane, so that the bubble bursts
    if (what === 'shield') await p.evaluate(() => { __runner.act = () => {}; const r = __runner.run; r.obstacles.push({ z: r.z + 9, lane: r.target, kind: 'low', done: false, v: 1 }); r.obstacles.sort((a, b) => a.z - b.z); });
    const dur = what === 'giant' ? 3800 : what === 'balloon' ? 3600 : 3200; const t0 = Date.now();
    while (Date.now() - t0 < dur) await snap();
    if (what === 'giant') { await p.evaluate(() => { __runner.run.giantT = 0.01; }); const t2 = Date.now(); while (Date.now() - t2 < 1500) await snap(); }
  } else if (what === 'end') {
    await p.evaluate(() => { __runner.run.correct = 3; });
    await p.waitForFunction(() => __runner.state() === 'end', null, { timeout: 200000, polling: 200 }); await p.waitForTimeout(500); await p.screenshot({ path: prefix + '.png' });
  }
  if (frames.length) { const dir = prefix + '-frames'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); frames.forEach((f, i) => fs.writeFileSync(`${dir}/f${String(i).padStart(4, '0')}.jpg`, f.buf)); fs.writeFileSync(dir + '/times.json', JSON.stringify(frames.map((f) => f.ms))); }
  console.log(what, frames.length, 'frames', errs);
  await b.close();
})();
