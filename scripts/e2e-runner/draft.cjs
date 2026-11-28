// usage: node draft.cjs <out-prefix>   : from the chase, "make your own" with an unfinished draft (it goes on from its step), X in the middle (back to the chase, the draft kept), the end (back, the new one lit), and a squishy with accessories
const { chromium } = require('playwright');
const prefix = process.argv[2];
const mk = (id, shape, name, colors) => ({ id, shape, spoons: [], base: [255, 255, 255], colors, decor: [], finish: 'gloss', face: { eyes: 0, mouth: 0, cheeks: 1 }, name, food: 'cupcake', fav: 'mix', created: 1 });
const rabbit = mk('d1', 'rabbit', '', [[190, 150, 255], [255, 255, 255], [255, 150, 190], [255, 200, 90], [120, 200, 255]]);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript(([rabbit, cat]) => { if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    localStorage.setItem('rani-games-v1', JSON.stringify({ version: 1, profile: { name: 'רני', avatar: '🦄' }, stars: 0, settings: { gateQuestions: 3, gateFrequency: 'every', mathLevel: 'auto', enabledTypes: ['count', 'add'], tts: true, sound: true, dailyLimitMin: null, ballSpeed: 'normal', lobby: '2d', gateSubject: 'math' }, math: { currentLevel: 1, recent: [], answeredAtLevel: 0, log: [] }, games: { squishy: { shelf: [cat], draft: { step: 'paint', data: rabbit, poured: true, squeezes: 3 }, carnival: ['s1'] } }, usage: { date: '', minutes: 0, extraMin: 0 } }));
    localStorage.setItem('rani-carnival-v1', JSON.stringify({ v: 2, hearts: 0, answers: 0, last: null, retry: [], count: 0, extra: { friends: { worn: { sq_s1: ['crown', 'cape'] }, hearts: {}, owned: {}, job: {}, gifted: [] } } })); }, [rabbit, mk('s1', 'cat', 'מיצי', [[255, 214, 90], [120, 180, 255], [255, 120, 160], [255, 255, 255]])]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const out = {};
  const toRunner = async () => { await p.evaluate(() => __grantPass('runner')); await p.evaluate(() => (location.hash = '#/game/runner')); await p.waitForFunction(() => document.querySelector('.rn-make'), null, { timeout: 60000 }); await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 60000 }); await p.waitForTimeout(500); };
  const make = async () => { await p.evaluate(() => document.querySelector('.rn-make').click()); await p.waitForTimeout(500); out.gate = await p.evaluate(() => location.hash); await p.evaluate(() => __grantPass('squishy')); await p.evaluate(() => (location.hash = '#/game/squishy')); await p.waitForTimeout(1500); };
  const draftStep = () => p.evaluate(() => { const t = JSON.parse(localStorage.getItem('rani-games-v1')); const d = t.games.squishy?.draft; return d ? d.step : null; });
  await p.goto('http://localhost:5330/'); await p.waitForFunction(() => window.__grantPass);
  await toRunner();
  // 1. with a draft: it goes on from its step (not the tray of the molds), nothing is wiped
  await make();
  out.resumed = await p.evaluate(() => ({ molds: document.querySelectorAll('.sqg-mold').length, menu: !!document.querySelector('.sqg-menu'), draftInMemory: __sqgame.store.draft?.step, body: document.querySelector('.sqg-body')?.className }));
  out.draftAfterOpen = await draftStep();
  await p.screenshot({ path: prefix + '-resumed.png' });
  // 2. X in the middle: back in the chase, the draft kept
  await p.click('#sqx'); await p.waitForFunction(() => document.querySelector('.rn-make'), null, { timeout: 60000 }); await p.waitForTimeout(800);
  out.afterX = { hash: await p.evaluate(() => location.hash), draft: await draftStep(), cards: await p.evaluate(() => [...document.querySelectorAll('.rn-who')].map((e) => e.className.replace('rn-who', '').trim() + ':' + e.textContent.trim())) };
  // again: the same draft
  await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 60000 });
  await make(); out.resumedAgain = await p.evaluate(() => ({ molds: document.querySelectorAll('.sqg-mold').length, step: __sqgame.store.draft?.step }));
  // 3. the end: the draft goes on to the finish, is named, goes on the shelf, and back in the chase the new one is lit
  await p.evaluate(async () => { __sqgame.store.draft.step = 'finish'; __sqgame.stepFinish(); });
  await p.waitForSelector('#nok'); await p.click('#nok'); await p.waitForSelector('.sqg-foods button'); await p.click('.sqg-foods button'); await p.click('#fok'); await p.waitForSelector('#dback'); await p.click('#dback');
  await p.waitForFunction(() => document.querySelector('.rn-who'), null, { timeout: 60000 }); await p.waitForTimeout(1200);
  out.afterEnd = { hash: await p.evaluate(() => location.hash), draft: await draftStep(), cards: await p.evaluate(() => [...document.querySelectorAll('.rn-who')].map((e) => e.className.replace('rn-who', '').trim() + ':' + e.textContent.trim())) };
  // 4. with no draft the tray of the molds opens
  await make(); out.noDraft = await p.evaluate(() => ({ molds: document.querySelectorAll('.sqg-mold').length })); await p.click('#sqx'); await p.waitForFunction(() => document.querySelector('.rn-make'), null, { timeout: 60000 });
  // 5. back in the chase, the squishy with accessories (the cat with a crown and a cape): chosen, it runs with them
  await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 60000 }); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('.rn-who[data-id="s1"]').click());
  await p.waitForFunction(() => document.querySelector('[data-go]:not([disabled])'), null, { timeout: 60000 }); await p.waitForTimeout(500);
  await p.screenshot({ path: prefix + '-acc-pick.png' });
  await p.evaluate(() => document.querySelector('[data-go]').click()); await p.waitForFunction(() => __runner.state() === 'run', null, { timeout: 30000 }); await p.waitForTimeout(2500);
  await p.screenshot({ path: prefix + '-acc-run.png' });
  console.log(JSON.stringify(out, null, 1), errs);
  await b.close();
})();
