// taps with a little slide and holds of different lengths: which are a jump, which are taken for a swipe, which do nothing (and what the old rule, 14 px / 0.45 s, did with the same ones)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
  await p.goto('http://localhost:'+(process.env.PORT||5330)+'/?runner'); await p.waitForFunction(() => window.__runner);
  await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 60000 });
  await p.evaluate(() => __runner.learned(false, false));
  await p.evaluate(() => document.querySelector('[data-go]').click()); await p.waitForFunction(() => __runner.state() === 'run');
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const rnd = (a, c) => a + Math.random() * (c - a); const res = { tap: { jump: 0, move: 0, none: 0, oldJump: 0 }, swipe: { move: 0, jump: 0, none: 0 } };
  const ensure = async () => { const st = await p.evaluate(() => __runner.state()); if (st === 'end') { await p.evaluate(() => document.querySelector('[data-again]').click()); await p.waitForFunction(() => __runner.state() === 'run', null, { timeout: 20000 }); } };
  for (let i = 0; i < 80; i++) {
    await ensure();
    const hold = rnd(30, 950), slide = rnd(0, 20), ang = rnd(0, 6.28); const dx = Math.cos(ang) * slide, dy = Math.sin(ang) * slide;
    const x0 = rnd(80, 280), y0 = rnd(300, 650); const before = await p.evaluate(() => __runner.gestures.length);
    await touch('touchStart', x0, y0); await p.waitForTimeout(hold / 2); await touch('touchMove', x0 + dx, y0 + dy); await p.waitForTimeout(hold / 2); await touch('touchEnd');
    await p.waitForTimeout(40);
    const g = await p.evaluate((n) => __runner.gestures.slice(n).map((x) => x.kind), before);
    res.tap[g.length === 0 ? 'none' : g[0]]++; if (slide <= 14 && hold <= 450) res.tap.oldJump++;
    await p.waitForTimeout(rnd(120, 260));
  }
  for (let i = 0; i < 60; i++) {
    await ensure();
    const len = rnd(26, 70), ang = rnd(0, 6.28); const dx = Math.cos(ang) * len, dy = Math.sin(ang) * len; const x0 = rnd(120, 240), y0 = rnd(380, 600);
    const before = await p.evaluate(() => __runner.gestures.length);
    await touch('touchStart', x0, y0); for (let k = 1; k <= 5; k++) { await p.waitForTimeout(25); await touch('touchMove', x0 + (dx * k) / 5, y0 + (dy * k) / 5); } await touch('touchEnd'); await p.waitForTimeout(40);
    const g = await p.evaluate((n) => __runner.gestures.slice(n).map((x) => x.kind + (x.dir || '')), before);
    const exp = Math.abs(dx) >= Math.abs(dy) ? 'move' : (dy < 0 ? 'jump' : 'none');
    const got = g.length === 0 ? 'none' : g[0].startsWith('move') ? 'move' : 'jump';
    const key = got === exp ? exp : got === 'none' ? 'none' : 'wrong'; res.swipe[key] = (res.swipe[key] || 0) + 1;
    await p.waitForTimeout(rnd(120, 260));
  }
  console.log(JSON.stringify(res)); await b.close();
})();
