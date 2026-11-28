// usage: node diff2.cjs   : pixels (the two pictures the same outside the differences), a player who only uses the hint, a player who taps at random, and the touch at 360x740 and 320x640
const { chromium } = require('playwright');
const open = async (b, w, h) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:5330/?diff'); await p.waitForFunction(() => window.__diff && __diff.ready(), null, { timeout: 60000 }); await p.evaluate(() => document.querySelector('[data-go]')?.click()); await p.waitForTimeout(400); return { p, errs, ctx }; };
(async () => {
  const b = await chromium.launch(); const R = {};
  // 1. pixels
  { const { p, errs } = await open(b, 360, 740); let outside = 0, inside = 0, n = 0, worst = 0;
    for (let seed = 1; seed <= 40; seed++) {
      await p.evaluate(([s, i]) => { __diff.level = { count: 3 + (i % 5), fineness: 1 + (i % 4) }; __diff.next(s); }, [seed * 17, seed]); await p.waitForTimeout(120);
      const r = await p.evaluate(() => { const A = __diff.pixels(0), B = __diff.pixels(1); const W = __diff.bases[0].width, H = __diff.bases[0].height, k = W / 1000; const boxes = __diff.pic.diffs.map((d) => { const rs = [d.a, d.b].filter(Boolean); const x0 = Math.min(...rs.map((r) => r.x)), y0 = Math.min(...rs.map((r) => r.y)), x1 = Math.max(...rs.map((r) => r.x + r.w)), y1 = Math.max(...rs.map((r) => r.y + r.h)); return [x0 * k - 3, y0 * k - 3, x1 * k + 3, y1 * k + 3]; });
        let out = 0, ins = 0; for (let i = 0; i < A.length; i += 4) { if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2]) { const px = (i / 4) % W, py = Math.floor(i / 4 / W); if (boxes.some((q) => px >= q[0] && px <= q[2] && py >= q[1] && py <= q[3])) ins++; else out++; } } return { out, ins, diffs: __diff.pic.diffs.length }; });
      outside += r.out; inside += r.ins; n++; worst = Math.max(worst, r.out); }
    R.pixels = { pictures: n, pixelsDifferingOutsideTheDifferences: outside, worstPicture: worst, pixelsDifferingInside: inside, errs }; await p.context().close(); }
  // 2. a player who uses only the hint button and the area that it shows (taps alternately on the first and the second picture), on 12 pictures (3 to 7 differences)
  { const { p, errs } = await open(b, 360, 740); const res = []; 
    for (let k = 0; k < 12; k++) {
      await p.evaluate(([s, i]) => { __diff.level = { count: 3 + (i % 5), fineness: 1 + (i % 4) }; __diff.next(s); }, [1000 + k * 31, k]); await p.waitForTimeout(150);
      const total = await p.evaluate(() => __diff.pic.diffs.length); let guard = 0;
      while ((await p.evaluate(() => __diff.state)) === 'play' && guard++ < 40) {
        await p.click('.df-btn.hint'); await p.waitForTimeout(60);
        const t = await p.evaluate(() => __diff.target); const pos = await p.evaluate((t) => __diff.screen()[t], t);
        const side = guard % 2; await p.touchscreen.tap(pos[side].x, pos[side].y); await p.waitForTimeout(60);
        if ((await p.evaluate(() => __diff.found.length)) === total) await p.waitForTimeout(1300);
      }
      res.push({ total, state: await p.evaluate(() => __diff.state), found: await p.evaluate(() => __diff.found.length), hints: await p.evaluate(() => __diff.hints) });
      await p.evaluate(() => document.querySelector('[data-next]')?.click()); await p.waitForTimeout(100);
    }
    R.hintOnly = { pictures: res.length, allFinished: res.every((r) => r.state === 'done' && r.found === r.total), res, errs }; await p.context().close(); }
  // 3. a player who taps at random: nothing breaks, nothing is lost, the stars only go up
  { const { p, errs } = await open(b, 360, 740); const fr = await p.evaluate(() => __diff.frames()); let lastStars = 0, down = 0, taps = 0, breathed = 0, marks = 0;
    for (let i = 0; i < 300; i++) { const f = fr[i % 2]; const x = f.left + Math.random() * f.w, y = f.top + Math.random() * f.h; await p.touchscreen.tap(x, y); taps++; await p.waitForTimeout(25);
      const s = await p.evaluate(() => ({ st: JSON.parse(localStorage.getItem('rani-games-v1') || '{}').stars || 0, br: __diff.breathing, mk: __diff.marks, state: __diff.state })); if (s.st < lastStars) down++; lastStars = s.st; if (s.br) breathed++; if (s.mk) marks++; if (s.state === 'done') { await p.evaluate(() => document.querySelector('[data-next]')?.click()); await p.waitForTimeout(80); } }
    R.random = { finalStars: lastStars, taps, starsEverWentDown: down, breathedFrames: breathed, shakeFrames: marks, errs }; await p.context().close(); }
  // 4. the touch at 360x740 and 320x640: every tap area reachable (in both pictures), 56 px at least, nothing cut
  for (const [w, h] of [[360, 740], [320, 640]]) { const { p, errs } = await open(b, w, h); let ok = 0, tot = 0, minPx = 1e9, cut = 0; const info = [];
    for (let k = 0; k < 10; k++) {
      await p.evaluate(([s, i]) => { __diff.level = { count: 3 + (i % 5), fineness: 1 + (i % 4) }; __diff.next(s); }, [77 + k * 13, k]); await p.waitForTimeout(150);
      const fr = await p.evaluate(() => __diff.frames()); const bar = await p.evaluate(() => document.querySelector('.df-bottom').getBoundingClientRect().top); const top = await p.evaluate(() => document.querySelector('.df-top').getBoundingClientRect().bottom);
      for (const f of fr) if (f.left < 0 || f.right > w || f.top < top - 1 || f.bottom > bar + 1) cut++;
      if (k === 0) info.push({ frames: fr.map((f) => [Math.round(f.w), Math.round(f.h)]) });
      const scr = await p.evaluate(() => __diff.screen()); const total = scr.length;
      for (let i = 0; i < total; i++) for (const side of [0, 1]) { const s = scr[i][side]; minPx = Math.min(minPx, s.w, s.h); const inView = s.x >= 0 && s.x <= w && s.y >= 0 && s.y <= h;
        // the touch: after a find the next picture state is the same difference not found twice, so each (difference, picture) is tried on a fresh picture
        await p.evaluate(([s2, i2]) => { __diff.next(s2); }, [77 + k * 13, 0]); await p.waitForTimeout(40);
        const same = await p.evaluate(() => __diff.pic.diffs.length); void same; await p.touchscreen.tap(s.x, s.y); await p.waitForTimeout(40); const got = await p.evaluate((i2) => __diff.found.includes(i2), i); tot++; if (inView && got) ok++; }
    }
    R['touch' + w + 'x' + h] = { taps: tot, reached: ok, smallestTapAreaPx: Math.round(minPx), framesCut: cut, info, errs }; await p.context().close(); }
  console.log(JSON.stringify(R, null, 1)); await b.close();
})();
