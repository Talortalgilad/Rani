const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); await p.goto('http://localhost:'+(process.env.PORT||5330)+'/?runner'); await p.waitForFunction(() => window.__runner);
  await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 60000 });
  await p.evaluate(() => __runner.learned(false, false)); await p.evaluate(() => document.querySelector('[data-go]').click());
  await p.waitForFunction(() => __runner.state() === 'run');
  const shots = [];
  for (let i = 0; i < 900 && shots.length < 3; i++) {
    await p.waitForTimeout(40);
    const d = await p.evaluate(() => { const r = __runner.run; const o = r.obstacles.find((x) => !x.done && x.kind === 'low' && x.z - r.z > 1 && x.z - r.z < 8 && Math.abs(x.lane - r.x) < 0.5); return o ? +(o.z - r.z).toFixed(1) : null; });
    if (d !== null && ((shots.length === 0 && d < 7 && d > 5.5) || (shots.length === 1 && d < 4 && d > 3) || (shots.length === 2 && d < 2.4))) shots.push(await p.screenshot({ clip: { x: 0, y: 280, width: 360, height: 400 } }));
  }
  shots.forEach((s, i) => fs.writeFileSync(process.argv[2] + `-${i}.png`, s)); console.log(shots.length); await b.close();
})();
