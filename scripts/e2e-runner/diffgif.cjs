// usage: node diffgif.cjs <out-prefix>   : one picture from the start to the end (frames for a GIF), the hint, and the end screen
const { chromium } = require('playwright'); const fs = require('fs');
const prefix = process.argv[2];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => {
    if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    const mk = (id, shape, name, colors) => ({ id, shape, spoons: [], base: [255, 255, 255], colors, decor: [], finish: 'gloss', face: { eyes: 0, mouth: 0, cheeks: 1 }, name, food: 'cupcake', fav: 'mix', created: 1 });
    localStorage.setItem('rani-games-v1', JSON.stringify({ version: 1, profile: { name: 'רני', avatar: '🦄' }, stars: 0, settings: { gateQuestions: 3, gateFrequency: 'every', mathLevel: 'auto', enabledTypes: ['count', 'add'], tts: true, sound: true, dailyLimitMin: null, ballSpeed: 'normal', lobby: '2d', gateSubject: 'math' }, math: { currentLevel: 1, recent: [], answeredAtLevel: 0, log: [] }, games: { squishy: { shelf: [mk('s1', 'cat', 'מיצי', [[255, 214, 90], [120, 180, 255], [255, 120, 160], [255, 255, 255]])] } }, usage: { date: '', minutes: 0, extraMin: 0 } }));
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:5330/?diff'); await p.waitForFunction(() => window.__diff && __diff.ready(), null, { timeout: 60000 });
  await p.evaluate(() => { __diff.level = { count: 3, fineness: 2 }; __diff.next(404); document.querySelector('[data-go]')?.click(); });
  await p.waitForTimeout(500);
  const frames = []; const t0 = Date.now();
  const snap = async () => { const t = Date.now(); const buf = await p.screenshot({ type: 'jpeg', quality: 85 }); frames.push({ ms: t - t0, buf }); };
  const hold = async (ms) => { const e = Date.now() + ms; while (Date.now() < e) await snap(); };
  const scr = await p.evaluate(() => __diff.screen());
  const fr = await p.evaluate(() => __diff.frames());
  await hold(900);
  // a tap on an empty place of the second picture (the sky): it shakes a little
  await p.touchscreen.tap(fr[1].left + 40, fr[1].top + 30); await hold(700);
  // the hint
  await p.click('.df-btn.hint'); await hold(600); await p.screenshot({ path: prefix + '-hint.png' }); await hold(1000);
  const target = await p.evaluate(() => __diff.target);
  await p.touchscreen.tap(scr[target][1].x, scr[target][1].y); await hold(1100);
  for (let i = 0; i < scr.length; i++) { if (i === target) continue; await p.touchscreen.tap(scr[i][i % 2].x, scr[i][i % 2].y); await hold(1000); }
  await p.waitForFunction(() => __diff.state === 'done', null, { timeout: 10000 }); await hold(1200); await p.screenshot({ path: prefix + '-end.png' }); await hold(500);
  const dir = prefix + '-frames'; fs.mkdirSync(dir, { recursive: true });
  frames.forEach((f, i) => fs.writeFileSync(`${dir}/f${String(i).padStart(4, '0')}.jpg`, f.buf));
  fs.writeFileSync(dir + '/times.json', JSON.stringify(frames.map((f) => f.ms)));
  console.log(frames.length, 'frames', errs); await b.close();
})();
