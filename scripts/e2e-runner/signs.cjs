// usage: node signs.cjs <out-prefix> [width]   : the carnival at the default view: is every sign of a game seen whole, and is any covered by a button?
const { chromium } = require('playwright');
const prefix = process.argv[2], width = Number(process.argv[3] || 360);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => { if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    localStorage.setItem('rani-games-v1', JSON.stringify({ version: 1, profile: { name: 'רני', avatar: '🦄' }, stars: 12, settings: { gateQuestions: 3, gateFrequency: 'every', mathLevel: 'auto', enabledTypes: ['count', 'add'], tts: true, sound: true, dailyLimitMin: null, ballSpeed: 'normal', lobby: '3d', gateSubject: 'math' }, math: { currentLevel: 1, recent: [], answeredAtLevel: 0, log: [] }, games: {}, usage: { date: '', minutes: 0, extraMin: 0 } })); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:' + (process.env.PORT || 5330) + '/'); await p.waitForTimeout(10000);
  const rep = await p.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0'; };
    const btns = [...document.querySelectorAll('button')].filter(vis).map((e) => ({ n: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 14) + '|' + e.className.toString().slice(0, 22), r: e.getBoundingClientRect() }));
    const signs = [...document.querySelectorAll('.cv-sign')].map((e) => ({ t: e.textContent.trim(), shown: vis(e), r: e.getBoundingClientRect() }));
    const hit = (a, c) => a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top;
    return signs.map((s) => ({ sign: s.t, shown: s.shown, left: Math.round(s.r.left), right: Math.round(s.r.right), top: Math.round(s.r.top), inScreen: s.r.left >= 0 && s.r.right <= innerWidth, coveredBy: btns.filter((x) => hit(s.r, x.r)).map((x) => x.n) }));
  });
  console.log(JSON.stringify(rep, null, 0).replace(/\},\{/g, '},\n{'));
  await p.screenshot({ path: prefix + '.png' });
  console.log(errs);
  await b.close();
})();
