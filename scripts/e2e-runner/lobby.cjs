// usage: node lobby.cjs <out-prefix>   : the home screen with the 3D lobby open on the island of the chase, and the regular home (2D) with its card
const { chromium } = require('playwright');
const prefix = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const mode of ['3d', '2d']) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    await ctx.addInitScript(([mode]) => {
      if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
      localStorage.setItem('rani-games-v1', JSON.stringify({ version: 1, profile: { name: 'רני', avatar: '🦄' }, stars: 12, settings: { gateQuestions: 3, gateFrequency: 'every', mathLevel: 'auto', enabledTypes: ['count', 'add'], tts: true, sound: true, dailyLimitMin: null, ballSpeed: 'normal', lobby: mode, gateSubject: 'math' }, math: { currentLevel: 1, recent: [], answeredAtLevel: 0, log: [] }, games: {}, usage: { date: '', minutes: 0, extraMin: 0 } }));
      localStorage.setItem('rani-lobby-last', 'runner');
    }, [mode]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:' + (process.env.PORT || 5330) + '/');
    await p.waitForTimeout(mode === '3d' ? 9000 : 2500);
    await p.screenshot({ path: `${prefix}-${mode}.png` });
    console.log(mode, errs, await p.evaluate(() => document.body.className));
    await ctx.close();
  }
  await b.close();
})();
