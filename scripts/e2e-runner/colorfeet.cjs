const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); await p.goto('http://localhost:'+(process.env.PORT||5330)+'/?runner'); await p.waitForFunction(() => window.__runner);
  await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 60000 });
  const sets = [['cat', [[120, 60, 190], [255, 150, 200], [90, 40, 150], [240, 240, 240]]], ['donut', [[80, 190, 110], [255, 200, 80]]], ['dog', [[240, 150, 50], [255, 235, 190], [200, 100, 30], [220, 60, 60]]]];
  const out = [];
  for (const [shape, cols] of sets) {
    await p.evaluate(async ([s, c]) => { await __runner.useShape(s, c); __runner.learned(false, false); }, [shape, cols]);
    await p.evaluate(() => { const b = document.querySelector('[data-go]'); if (b) b.click(); });
    await p.waitForFunction(() => __runner.state() === 'run'); await p.waitForTimeout(700);
    // wait for a moment when a foot is down and the body is low (a frame with the feet well seen): take a few and keep them all
    for (let i = 0; i < 3; i++) { out.push(await p.screenshot({ clip: { x: 80, y: 430, width: 200, height: 240 } })); await p.waitForTimeout(90); }
    await p.evaluate(() => { __runner.again(); });
  }
  out.forEach((buf, i) => fs.writeFileSync(process.argv[2] + `-${i}.png`, buf)); await b.close();
})();
