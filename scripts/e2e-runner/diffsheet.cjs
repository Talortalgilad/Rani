// usage: node diffsheet.cjs <out-dir>   : 12 pairs of pictures from different seeds, for judging (the data to draw the circles is saved beside them)
const { chromium } = require('playwright'); const fs = require('fs');
const dir = process.argv[2]; fs.mkdirSync(dir, { recursive: true });
const seeds = [101, 202, 303, 404, 505, 606, 707, 808, 909, 1111, 1212, 1313];
// four pictures of each of the fineness 1, 2 and 3
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  // a shelf with two squishies of her own, so that the pictures show them
  await ctx.addInitScript(() => {
    if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    const mk = (id, shape, name, colors) => ({ id, shape, spoons: [], base: [255, 255, 255], colors, decor: [], finish: 'gloss', face: { eyes: 0, mouth: 0, cheeks: 1 }, name, food: 'cupcake', fav: 'mix', created: 1 });
    localStorage.setItem('rani-games-v1', JSON.stringify({ version: 1, profile: { name: 'רני', avatar: '🦄' }, stars: 0, settings: { gateQuestions: 3, gateFrequency: 'every', mathLevel: 'auto', enabledTypes: ['count', 'add'], tts: true, sound: true, dailyLimitMin: null, ballSpeed: 'normal', lobby: '2d', gateSubject: 'math' }, math: { currentLevel: 1, recent: [], answeredAtLevel: 0, log: [] }, games: { squishy: { shelf: [mk('s1', 'cat', 'מיצי', [[255, 214, 90], [120, 180, 255], [255, 120, 160], [255, 255, 255]]), mk('s2', 'rabbit', 'ארנבון', [[190, 150, 255], [255, 255, 255], [255, 150, 190], [255, 200, 90], [120, 200, 255]])] } }, usage: { date: '', minutes: 0, extraMin: 0 } }));
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:5330/?diff'); await p.waitForFunction(() => window.__diff && __diff.ready(), null, { timeout: 60000 }); await p.evaluate(() => document.querySelector('[data-go]')?.click());
  const meta = [];
  for (let i = 0; i < seeds.length; i++) {
    const lv = { count: 3 + (i % 3), fineness: 1 + Math.floor(i / 4) };
    await p.evaluate(([s, l]) => { __diff.level = l; __diff.next(s); }, [seeds[i], lv]); await p.waitForTimeout(500);
    const frames = await p.$$('.df-frame'); for (let k = 0; k < 2; k++) await frames[k].screenshot({ path: `${dir}/p${i}-${k}.png` });
    meta.push(await p.evaluate(() => ({ seed: __diff.pic.seed, level: __diff.pic.level, attempts: __diff.pic.attempts, diffs: __diff.pic.diffs.map((d) => ({ type: d.type, slot: d.slot, a: d.a && { kind: d.a.kind, x: d.a.x, y: d.a.y, w: d.a.w, h: d.a.h }, b: d.b && { kind: d.b.kind, x: d.b.x, y: d.b.y, w: d.b.w, h: d.b.h } })) })));
  }
  fs.writeFileSync(dir + '/meta.json', JSON.stringify(meta)); console.log('ok', errs); await b.close();
})();
