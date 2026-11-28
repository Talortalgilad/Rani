// usage: node molds.cjs <out-prefix> [how: regular|guest|both]  : the tray of the molds at 320, 360 and 412 wide: are all three columns whole, entering the workshop the usual way and from the chase?
const { chromium } = require('playwright');
const prefix = process.argv[2], how = process.argv[3] || 'both';
(async () => {
  const b = await chromium.launch(); const res = [];
  for (const width of [320, 360, 412]) for (const via of how === 'both' ? ['regular', 'guest'] : [how]) {
    const ctx = await b.newContext({ viewport: { width, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:5330/'); await p.waitForFunction(() => window.__grantPass);
    if (via === 'regular') { await p.evaluate(() => __grantPass('squishy')); await p.evaluate(() => (location.hash = '#/game/squishy')); await p.waitForSelector('#mnew'); await p.click('#mnew'); }
    else { await p.evaluate(() => __grantPass('runner')); await p.evaluate(() => (location.hash = '#/game/runner')); await p.waitForFunction(() => document.querySelector('.rn-make'), null, { timeout: 60000 }); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('.rn-make').click()); await p.waitForTimeout(500); await p.evaluate(() => __grantPass('squishy')); await p.evaluate(() => (location.hash = '#/game/squishy')); }
    await p.waitForSelector('.sqg-mold'); await p.waitForTimeout(1200);
    const m = await p.evaluate(() => { const t = document.querySelector('.sqg-tray'); const rs = [...document.querySelectorAll('.sqg-mold')].map((e) => e.getBoundingClientRect()); const cols = [...new Set(rs.map((r) => Math.round(r.left)))].sort((a, c) => a - c); return { tray: { w: Math.round(t.getBoundingClientRect().width), left: Math.round(t.getBoundingClientRect().left), right: Math.round(t.getBoundingClientRect().right), scrollW: t.scrollWidth, clientW: t.clientWidth }, molds: rs.length, columns: cols.length, minLeft: Math.round(Math.min(...rs.map((r) => r.left))), maxRight: Math.round(Math.max(...rs.map((r) => r.right))), innerWidth, cut: rs.filter((r) => r.left < 0 || r.right > innerWidth).length }; });
    res.push({ width, via, ...m, errs });
    await p.screenshot({ path: `${prefix}-${width}-${via}.png` });
    await ctx.close();
  }
  console.log(res.map((r) => JSON.stringify(r)).join('\n'));
  await b.close();
})();
