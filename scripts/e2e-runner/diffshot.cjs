// usage: node diffshot.cjs <out.png> [seed]  : one phone-size screenshot (360 x 740), and the sizes of the things in pixels at that width
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:5330/?diff'); await p.waitForFunction(() => window.__diff && __diff.ready(), null, { timeout: 60000 });
  await p.evaluate((s) => { __diff.level = { count: 4, fineness: 3 }; __diff.next(s); document.querySelector('[data-go]')?.click(); }, Number(process.argv[3] || 8080)); await p.waitForTimeout(700);
  await p.screenshot({ path: process.argv[2] });
  const m = await p.evaluate(() => { const fr = __diff.frames()[0]; const k = fr.w / 1000; const a = __diff.pic.a; const seated = a.filter((i) => i.slot.startsWith('sit')); const mean = seated.reduce((x, i) => x + i.h, 0) / seated.length; return { frameWidthPx: Math.round(fr.w), seatedHeightPx: Math.round(mean * k), foodHeightsPx: a.filter((i) => /^food|^toy/.test(i.slot)).map((i) => i.slot + ':' + Math.round(i.h * k)), shareOfSeated: a.filter((i) => /^food|^toy/.test(i.slot)).map((i) => +(i.h / mean).toFixed(2)) }; });
  console.log(JSON.stringify(m), errs); await b.close();
})();
