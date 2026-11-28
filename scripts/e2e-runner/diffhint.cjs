// usage: node diffhint.cjs <out-prefix>   : the hint in its two steps (a quarter of the picture, then a circle round the difference)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:5330/?diff'); await p.waitForFunction(() => window.__diff && __diff.ready(), null, { timeout: 60000 });
  await p.evaluate(() => { __diff.level = { count: 4, fineness: 2 }; __diff.next(5050); document.querySelector('[data-go]')?.click(); }); await p.waitForTimeout(600);
  await p.click('.df-btn.hint'); await p.waitForTimeout(500); const s1 = await p.evaluate(() => ({ stage: __diff.stage, target: __diff.target })); await p.screenshot({ path: process.argv[2] + '-1.png' });
  await p.click('.df-btn.hint'); await p.waitForTimeout(500); const s2 = await p.evaluate(() => ({ stage: __diff.stage, target: __diff.target, hints: __diff.hints })); await p.screenshot({ path: process.argv[2] + '-2.png' });
  // the automatic hint: the same two steps by the time (the clock of the game is moved on: no wait of a minute)
  await p.evaluate(() => { __diff.next(5051); }); await p.waitForTimeout(300); await p.evaluate(() => { __diff.idleT = 29.9; }); await p.waitForTimeout(400); const a0 = await p.evaluate(() => __diff.stage); await p.waitForTimeout(400); const a1 = await p.evaluate(() => __diff.stage); await p.evaluate(() => { __diff.idleT = 59.9; }); await p.waitForTimeout(500); const a2 = await p.evaluate(() => __diff.stage);
  console.log(JSON.stringify({ button: [s1, s2], auto: { before30: a0, after30: a1, after60: a2 }, errs })); await b.close();
})();
