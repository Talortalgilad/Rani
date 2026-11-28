// usage: node difffps.cjs [throttle]  : frames a second while the animations run (finds, shakes, breathing, hint)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p); const th = Number(process.argv[2] || 1); if (th > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: th });
  await p.goto('http://localhost:5330/?diff'); await p.waitForFunction(() => window.__diff && __diff.ready(), null, { timeout: 90000 });
  await p.evaluate(() => { __diff.level = { count: 7, fineness: 2 }; __diff.next(31); document.querySelector('[data-go]')?.click(); });
  await p.waitForTimeout(500);
  const r = await p.evaluate(async () => { const ts = []; let on = true; const tick = (t) => { ts.push(t); if (on) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    const wait = (ms) => new Promise((o) => setTimeout(o, ms));
    for (let i = 0; i < 4; i++) { __diff.tap(i % 2, 5 + i, 5); await wait(60); } // empty taps: shakes, then the breathing
    __diff.hint(); await wait(800);
    for (let i = 0; i < __diff.pic.diffs.length; i++) { __diff.found1(i); await wait(450); }
    await wait(500); on = false; await wait(50);
    const gaps = ts.slice(1).map((x, i) => x - ts[i]); return { frames: ts.length, seconds: (ts[ts.length - 1] - ts[0]) / 1000, fps: +((ts.length - 1) / ((ts[ts.length - 1] - ts[0]) / 1000)).toFixed(1), worstMs: Math.round(Math.max(...gaps)) }; });
  console.log(JSON.stringify({ throttle: th, ...r })); await b.close();
})();
