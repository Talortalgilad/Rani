const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
  await p.goto('http://localhost:'+(process.env.PORT||5330)+'/?runner'); await p.waitForFunction(() => window.__runner);
  await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 60000 });
  await p.evaluate(() => __runner.learned(false, false)); await p.evaluate(() => document.querySelector('[data-go]').click()); await p.waitForFunction(() => __runner.state() === 'run');
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const ensure = async () => { if ((await p.evaluate(() => __runner.state())) === 'end') { await p.evaluate(() => document.querySelector('[data-again]').click()); await p.waitForFunction(() => __runner.state() === 'run', null, { timeout: 20000 }); } };
  const rnd = (a, c) => a + Math.random() * (c - a);
  const R = { taps: { n: 0, jump: 0, move: 0, none: 0, latencyMs: [] }, longHolds: { n: 0, jump: 0, other: 0 }, swipes: { n: 0, right: 0, wrong: 0, none: 0, extraJump: 0 }, hesitant: { n: 0, right: 0, none: 0, extraJump: 0 }, up: { n: 0, jump: 0, double: 0, none: 0 } };
  const run = async (kind, fn) => { await ensure(); const before = await p.evaluate(() => __runner.gestures.length); const t0 = await p.evaluate(() => performance.now()); await fn(); await p.waitForTimeout(250); const g = await p.evaluate((n) => __runner.gestures.slice(n), before); await p.waitForTimeout(rnd(120, 250)); return { g, t0 }; };
  for (let i = 0; i < 40; i++) { // taps: jitter up to 20 px, hold 30-950 ms
    const hold = rnd(30, 950), sl = rnd(0, 20), a = rnd(0, 6.28), x0 = rnd(80, 280), y0 = rnd(300, 650);
    const { g, t0 } = await run('tap', async () => { await touch('touchStart', x0, y0); await p.waitForTimeout(hold / 2); await touch('touchMove', x0 + Math.cos(a) * sl, y0 + Math.sin(a) * sl); await p.waitForTimeout(hold / 2); await touch('touchEnd'); });
    R.taps.n++; if (!g.length) R.taps.none++; else if (g[0].kind === 'jump') { R.taps.jump++; R.taps.latencyMs.push(Math.round(g[0].t - t0)); } else R.taps.move++;
  }
  for (let i = 0; i < 12; i++) { // long holds: 1.2-3 s, hardly moving
    const hold = rnd(1200, 3000), x0 = rnd(80, 280), y0 = rnd(300, 650);
    const { g } = await run('long', async () => { await touch('touchStart', x0, y0); await p.waitForTimeout(hold); await touch('touchMove', x0 + 3, y0 + 2); await touch('touchEnd'); });
    R.longHolds.n++; if (g.length === 1 && g[0].kind === 'jump') R.longHolds.jump++; else R.longHolds.other++;
  }
  for (let i = 0; i < 40; i++) { // quick swipes to the right, 26-70 px, 5 steps of 25 ms
    const len = rnd(26, 70), x0 = rnd(80, 200), y0 = rnd(380, 600), dy = rnd(-12, 12);
    const { g } = await run('swipe', async () => { await touch('touchStart', x0, y0); for (let k = 1; k <= 5; k++) { await p.waitForTimeout(25); await touch('touchMove', x0 + (len * k) / 5, y0 + (dy * k) / 5); } await touch('touchEnd'); });
    R.swipes.n++; const mv = g.filter((e) => e.kind === 'move'), jp = g.filter((e) => e.kind === 'jump');
    if (!g.length) R.swipes.none++; else if (mv.length === 1 && mv[0].dir === 1) R.swipes.right++; else R.swipes.wrong++; R.swipes.extraJump += jp.length;
  }
  for (let i = 0; i < 30; i++) { // hesitant swipes: the finger waits 100-300 ms, then goes
    const wait = rnd(100, 300), len = rnd(30, 70), x0 = rnd(80, 200), y0 = rnd(380, 600);
    const { g } = await run('hes', async () => { await touch('touchStart', x0, y0); await p.waitForTimeout(wait); for (let k = 1; k <= 5; k++) { await p.waitForTimeout(25); await touch('touchMove', x0 + (len * k) / 5, y0); } await touch('touchEnd'); });
    R.hesitant.n++; const mv = g.filter((e) => e.kind === 'move'), jp = g.filter((e) => e.kind === 'jump');
    if (!mv.length) R.hesitant.none++; else R.hesitant.right++; R.hesitant.extraJump += jp.length;
  }
  for (let i = 0; i < 20; i++) { // swipes up, quick
    const len = rnd(40, 100), x0 = rnd(100, 260), y0 = rnd(450, 650);
    const { g } = await run('up', async () => { await touch('touchStart', x0, y0); for (let k = 1; k <= 5; k++) { await p.waitForTimeout(25); await touch('touchMove', x0 + rnd(-6, 6), y0 - (len * k) / 5); } await touch('touchEnd'); });
    R.up.n++; const jp = g.filter((e) => e.kind === 'jump'); if (!g.length) R.up.none++; else if (jp.length === 1) R.up.jump++; else R.up.double += jp.length > 1 ? 1 : 0;
  }
  R.taps.latencyMs.sort((a, c) => a - c); const L = R.taps.latencyMs; R.taps.latencyMs = L.length ? { min: L[0], median: L[L.length >> 1], max: L[L.length - 1] } : null;
  console.log(JSON.stringify(R)); await b.close();
})();
