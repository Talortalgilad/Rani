// usage: node frames.cjs <out-prefix> <what: feet-cat|feet-donut|tutorial|marks|catch> 
const { chromium } = require('playwright'); const fs = require('fs');
const [prefix, what] = [process.argv[2], process.argv[3]];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: what === 'tutorial' || what === 'catch' ? 1 : 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:'+(process.env.PORT||5330)+'/?runner'); await p.waitForFunction(() => window.__runner);
  await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 60000 });
  if (what.startsWith('feet')) { await p.evaluate(async (s) => { await __runner.useShape(s); __runner.learned(false, false); }, what === 'feet-donut' ? 'donut' : 'cat'); }
  if (what === 'catch' || what.startsWith('marks')) await p.evaluate(() => __runner.learned(false, false));
  await p.evaluate(() => document.querySelector('[data-go]').click());
  await p.evaluate(fs.readFileSync(__dirname + '/botpage.js', 'utf8'));
  if (what !== 'tutorial') await p.evaluate(() => window.__bot('good'));
  await p.waitForFunction(() => __runner.state() === 'run', null, { timeout: 20000 });
  const frames = []; const t0 = Date.now();
  const clip = what.startsWith('feet') ? { x: 80, y: 430, width: 200, height: 240 } : undefined;
  const dur = { 'feet-cat': 2200, 'feet-donut': 2200, tutorial: 12000, marks: 0, catch: 0 }[what];
  if (what.startsWith('marks')) {
    for (let i = 0; i < 600; i++) { await p.waitForTimeout(60); const d = await p.evaluate((what0) => { const r = __runner; const run = r.run; const lo = run.obstacles.find((o) => !o.done && o.kind === 'low' && o.z - run.z > 6 && o.z - run.z < 9); const hi = run.obstacles.find((o) => !o.done && o.kind === 'high' && o.z - run.z > 6 && o.z - run.z < 9); return what0 === 'marks-tall' ? !!hi : !!lo; }, what); if (d) { await p.screenshot({ path: prefix + '.png' }); break; } }
  } else if (what === 'catch') {
    await p.waitForFunction(() => __runner.run.phase === 'finish', null, { timeout: 120000, polling: 100 });
    const t1 = Date.now();
    while (Date.now() - t1 < 4300) { const t = Date.now(); const buf = await p.screenshot({ type: 'jpeg', quality: 80 }); frames.push({ ms: t - t1, buf }); }
  } else if (what === 'tutorial') {
    const t1 = Date.now(); let jumped = false, moved = false;
    while (Date.now() - t1 < 13500) {
      const t = Date.now();
      const act = await p.evaluate(() => { const run = __runner.run; const ob = run.obstacles.find((o) => !o.done && o.z > run.z - 0.2 && o.z - run.z < 2.6); if (!ob) return null; if (ob.kind === 'low' && run.tutShow === 'jump' && ob.z - run.z < 1.7) return 'jump'; if (ob.kind === 'high' && run.tutShow === 'move' && ob.z - run.z < 2.4 && Math.abs(run.target - ob.lane) < 0.5) return 'move'; return null; });
      if (act === 'jump' && !jumped) { await p.evaluate(() => __runner.act({ kind: 'jump', via: 'tap' })); jumped = true; }
      if (act === 'move' && !moved) { await p.evaluate(() => __runner.act({ kind: 'move', dir: 1, via: 'swipe' })); moved = true; }
      const buf = await p.screenshot({ type: 'jpeg', quality: 80 }); frames.push({ ms: t - t1, buf });
    }
  } else {
    const t1 = Date.now();
    while (Date.now() - t1 < dur) { const t = Date.now(); const buf = await p.screenshot({ type: 'jpeg', quality: 85, clip }); frames.push({ ms: t - t1, buf }); }
  }
  const dir = prefix + '-frames'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  frames.forEach((f, i) => fs.writeFileSync(`${dir}/f${String(i).padStart(4, '0')}.jpg`, f.buf));
  fs.writeFileSync(dir + '/times.json', JSON.stringify(frames.map((f) => f.ms)));
  console.log(what, frames.length, 'frames', errs);
  await b.close();
})();
