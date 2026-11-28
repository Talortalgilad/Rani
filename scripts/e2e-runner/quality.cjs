const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const go = async (secs, label) => {
    const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.argv[2] || 4) });
    await p.goto('http://localhost:'+(process.env.PORT||5330)+'/?runner'); await p.waitForFunction(() => window.__runner);
    await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 60000 });
    await p.evaluate(() => __runner.learned(false, false));
    await p.evaluate(() => { window.__sc = []; let last = __runner.scale(); const f = () => { const s = __runner.scale(); if (s !== last) { const r = __runner.run; window.__sc.push({ from: last, to: s, t: +r.t.toFixed(2), jt: r.jt, gate: !!(r.nextGate && r.nextGate.prepared) }); last = s; } requestAnimationFrame(f); }; f(); });
    const startScale = await p.evaluate(() => __runner.scale());
    await p.evaluate(() => document.querySelector('[data-go]').click());
    await p.evaluate(require('fs').readFileSync(__dirname + '/botpage.js', 'utf8')); await p.evaluate(() => window.__bot('good'));
    await p.waitForTimeout(secs * 1000);
    const changes = await p.evaluate(() => window.__sc); const fpsNow = Math.round(await p.evaluate(() => __runner.fps()));
    const saved = await p.evaluate(() => { const m = /"quality":"(\w*)"/.exec(localStorage.getItem('rani-games-v1') || ''); return m ? m[1] : null; });
    console.log(label, JSON.stringify({ startScale, changes, fpsNow, saved }));
    await p.close();
  };
  await go(Number(process.argv[3] || 40), 'run 1:'); await go(10, 'run 2 (a new visit):'); await b.close();
})();
