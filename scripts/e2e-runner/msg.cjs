// usage: node msg.cjs <out-prefix>   : the message of a surprise (a white bubble under the star counter, 2 s), and no message while the bubble of the exercise is on
const { chromium } = require('playwright'); const fs = require('fs');
const prefix = process.argv[2];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:' + (process.env.PORT || 5330) + '/?runner'); await p.waitForFunction(() => window.__runner);
  await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 60000 });
  await p.evaluate(() => __runner.learned(false, false));
  await p.evaluate(() => document.querySelector('[data-go]').click());
  await p.evaluate(fs.readFileSync(__dirname + '/botpage.js', 'utf8')); await p.evaluate(() => window.__bot('good'));
  await p.waitForFunction(() => __runner.state() === 'run', null, { timeout: 30000 });
  const probe = () => p.evaluate(() => { const m = document.querySelector('.rn-msg'), q = document.querySelector('.rn-q'); return { on: m.classList.contains('on'), text: m.textContent, q: q.classList.contains('on'), t: performance.now() }; });
  // 1. on a calm road: the message shows for 2 seconds
  await p.waitForFunction(() => { const r = __runner.run, g = r.nextGate; return r.phase === 'run' && r.z > 12 && (!g || g.z - r.z > 40); }, null, { timeout: 90000, polling: 50 });
  await p.evaluate(() => __runner.force('shield'));
  const s1 = []; const t0 = Date.now(); let shot = false;
  while (Date.now() - t0 < 3000) { const s = await probe(); s1.push({ ms: Date.now() - t0, on: s.on, text: s.text, q: s.q }); if (!shot && s.on) { shot = true; await p.screenshot({ path: prefix + '-msg.png' }); } await p.waitForTimeout(60); }
  const onMs = s1.filter((x) => x.on); const dur = onMs.length ? onMs[onMs.length - 1].ms - onMs[0].ms : 0;
  // 2. with the exercise on the screen: no message
  await p.waitForFunction(() => document.querySelector('.rn-q').classList.contains('on'), null, { timeout: 90000, polling: 50 });
  await p.evaluate(() => __runner.force('magnet'));
  const s2 = []; const t1 = Date.now();
  while (Date.now() - t1 < 1500) { const s = await probe(); s2.push(s); await p.waitForTimeout(50); }
  const bothAtOnce = s2.filter((x) => x.on && x.q).length;
  console.log(JSON.stringify({ calm: { text: onMs[0]?.text, shownMs: dur, frames: onMs.length }, withExercise: { samples: s2.length, bubbleOn: s2.filter((x) => x.q).length, messageOn: s2.filter((x) => x.on).length, bothAtOnce }, errs }));
  await b.close();
})();
