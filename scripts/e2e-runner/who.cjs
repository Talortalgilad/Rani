// usage: node who.cjs <out-prefix>
// 1. the shelf is kept by the address of the site (the origin): the same browser, two addresses  2. the screen of the choice with an empty shelf (first entry) and with three squishies,
// through the regular route (a pass, not ?runner)  3. "make your own": the gate, the workshop in free creation, the way back, and the new squishy lit
const { chromium } = require('playwright');
const prefix = process.argv[2]; const A = 'http://localhost:5330', B = 'http://127.0.0.1:5330';
const mk = (id, shape, name, colors) => ({ id, shape, spoons: [], base: [255, 255, 255], colors, decor: [], finish: 'gloss', face: { eyes: 0, mouth: 0, cheeks: 1 }, name, food: 'cupcake', fav: 'mix', created: 1 });
const state = (shelf) => ({ version: 1, profile: { name: 'רני', avatar: '🦄' }, stars: 0, settings: { gateQuestions: 3, gateFrequency: 'every', mathLevel: 'auto', enabledTypes: ['count', 'add'], tts: true, sound: true, dailyLimitMin: null, ballSpeed: 'normal', lobby: '2d', gateSubject: 'math' }, math: { currentLevel: 1, recent: [], answeredAtLevel: 0, log: [] }, games: shelf ? { squishy: { shelf } } : {}, usage: { date: '', minutes: 0, extraMin: 0 } });
const shelf3 = [mk('s1', 'cat', 'מיצי', [[255, 214, 90], [120, 180, 255], [255, 120, 160], [255, 255, 255]]), mk('s2', 'rabbit', 'ארנבון', [[190, 150, 255], [255, 255, 255], [255, 150, 190], [255, 200, 90], [120, 200, 255]]), mk('s3', 'lion', 'אריה', [[120, 220, 140], [250, 190, 90], [150, 90, 60], [255, 140, 60]])];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const out = {};
  // 1. origins
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(A + '/'); await p.evaluate((s) => localStorage.setItem('rani-games-v1', JSON.stringify(s)), state(shelf3));
  await p.goto(A + '/'); out.shelfAtA = await p.evaluate(() => JSON.parse(localStorage.getItem('rani-games-v1')).games.squishy?.shelf?.length ?? 0);
  await p.goto(B + '/'); await p.waitForTimeout(800); out.shelfAtB = await p.evaluate(() => { const t = localStorage.getItem('rani-games-v1'); return t ? (JSON.parse(t).games.squishy?.shelf?.length ?? 0) : 'no data at all'; });
  out.keysOfStorage = await p.evaluate(() => Object.keys(localStorage));
  // 2a. an empty shelf (origin B), the regular route
  const open = async (page, origin) => { await page.goto(origin + '/'); await page.waitForFunction(() => window.__grantPass); await page.evaluate(() => __grantPass('runner')); await page.evaluate(() => (location.hash = '#/game/runner')); await page.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 60000 }); await page.waitForTimeout(900); };
  await open(p, B); out.emptyFirst = await p.evaluate(() => [...document.querySelectorAll('.rn-who')].map((e) => e.className.replace('rn-who', '').trim() + ':' + e.textContent.trim())); out.pickSeenSaved = await p.evaluate(() => JSON.parse(localStorage.getItem('rani-games-v1')).games.runner?.pickSeen);
  await p.screenshot({ path: prefix + '-empty.png' });
  // the next entry, still with an empty shelf: no screen of the choice
  await p.evaluate(() => (location.hash = '#/')); await p.waitForTimeout(500); await open(p, B);
  out.emptySecondEntry = await p.evaluate(() => ({ cards: document.querySelectorAll('.rn-who').length, title: document.querySelector('.rn-card h2')?.textContent }));
  // 2b. three squishies (origin A), the regular route
  await open(p, A); out.three = await p.evaluate(() => [...document.querySelectorAll('.rn-who')].map((e) => e.className.replace('rn-who', '').trim() + ':' + e.textContent.trim()));
  await p.waitForTimeout(800); await p.screenshot({ path: prefix + '-three.png' });
  // 3. make your own (from the empty-shelf origin)
  await p.evaluate(() => (location.hash = '#/')); await p.waitForTimeout(500);
  await p.goto(B + '/'); await p.evaluate(() => localStorage.removeItem('rani-games-v1')); await p.goto(B + '/'); await p.waitForFunction(() => window.__grantPass);
  await p.evaluate(() => __grantPass('runner')); await p.evaluate(() => (location.hash = '#/game/runner')); await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 60000 }); await p.waitForTimeout(600);
  await p.evaluate(() => document.querySelector('.rn-make').click()); await p.waitForTimeout(800);
  out.afterTapHash = await p.evaluate(() => location.hash); out.gateShown = await p.evaluate(() => !!document.querySelector('.gate, .screen.gate, [class*=gate]'));
  await p.screenshot({ path: prefix + '-gate.png' });
  await p.evaluate(() => __grantPass('squishy')); await p.evaluate(() => (location.hash = '#/game/squishy')); await p.waitForTimeout(1500);
  out.workshop = await p.evaluate(() => ({ molds: document.querySelectorAll('.sqg-mold').length, menu: !!document.querySelector('.sqg-menu') }));
  await p.screenshot({ path: prefix + '-workshop.png' });
  // finish a squishy: straight to the last step with a draft
  await p.evaluate(async () => { const m = await import('/src/games/squishy/save.ts'); const d = m.newSquishy('rabbit'); d.colors = [[190, 150, 255], [255, 255, 255], [255, 150, 190], [255, 200, 90], [120, 200, 255]]; __sqgame.store.draft = { step: 'finish', data: d, poured: true, squeezes: 3 }; __sqgame.stepFinish(); });
  await p.waitForSelector('#nok'); await p.click('#nok'); await p.waitForSelector('.sqg-foods button'); await p.click('.sqg-foods button'); await p.click('#fok'); await p.waitForSelector('#dback');
  out.doneButtons = await p.evaluate(() => [...document.querySelectorAll('.sqg-actions button')].map((e) => e.textContent.trim()));
  await p.click('#dback'); await p.waitForFunction(() => document.querySelector('.rn-who'), null, { timeout: 60000 }); await p.waitForTimeout(1200);
  out.backHash = await p.evaluate(() => location.hash);
  out.afterReturn = await p.evaluate(() => [...document.querySelectorAll('.rn-who')].map((e) => e.className.replace('rn-who', '').trim() + ':' + e.textContent.trim()));
  await p.screenshot({ path: prefix + '-back.png' });
  console.log(JSON.stringify(out, null, 1), errs);
  await b.close();
})();
