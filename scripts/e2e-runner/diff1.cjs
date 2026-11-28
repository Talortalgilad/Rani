const { chromium } = require('playwright');
const out = process.argv[2];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:5330/?diff'); await p.waitForFunction(() => window.__diff && __diff.ready(), null, { timeout: 60000 });
  await p.waitForTimeout(500); await p.screenshot({ path: out + '-ready.png' });
  await p.evaluate(() => document.querySelector('[data-go]').click()); await p.waitForTimeout(600);
  await p.screenshot({ path: out + '-play.png' });
  console.log(JSON.stringify(await p.evaluate(() => ({ seed: __diff.pic.seed, diffs: __diff.pic.diffs.map((d) => d.type + ':' + d.slot), frames: __diff.frames() }))), errs);
  await b.close();
})();
