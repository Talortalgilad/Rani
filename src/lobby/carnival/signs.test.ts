import { describe, expect, it } from 'vitest';
import { placeSign, type Box } from './signs';

const frame = { w: 360, h: 740, top: 120, bottom: 104 };
const hammer: Box = { left: 9, top: 275, right: 61, bottom: 327 };
const covered = (cx: number, cy: number, sw: number, sh: number, b: Box): boolean => cx - sw / 2 < b.right && cx + sw / 2 > b.left && cy - sh < b.bottom && cy > b.top;

describe('the signs of the games in the carnival', () => {
  it('a sign that is free stays where it is, right above its plot', () => {
    expect(placeSign(200, 300, 110, 24, frame, [hammer])).toEqual({ x: 200, y: 300 });
  });
  it('the sign of the chase, which stood behind the hammer, moves to the side of it and is seen whole', () => {
    // the plot is at x=76 and the sign is 124 wide (what it was at the default view of a 360 px phone)
    const p = placeSign(76, 304, 124, 24, frame, [hammer])!;
    expect(p).not.toBeNull();
    expect(covered(p.x, p.y, 124, 24, hammer)).toBe(false);
    expect(p.x - 62).toBeGreaterThanOrEqual(2);
    expect(p.x + 62).toBeLessThanOrEqual(358);
    // and it did not go far from its plot
    expect(Math.hypot(p.x - 76, p.y - 304)).toBeLessThan(80);
  });
  it('a sign that is a little off the edge is pulled in, and one with no place at all is hidden', () => {
    expect(placeSign(20, 400, 140, 24, frame, [])).toEqual({ x: 72, y: 400 });
    expect(placeSign(180, 300, 340, 24, frame, [{ left: 0, top: 0, right: 360, bottom: 740 }])).toBeNull();
    // above the band at the top there is no place either
    expect(placeSign(180, 100, 100, 24, frame, [])).toBeNull();
  });
  it('no sign is ever left under a button, whatever the places of the plots and of the buttons', () => {
    const buttons: Box[] = [hammer, { left: 8, top: 500, right: 62, bottom: 560 }, { left: 300, top: 200, right: 352, bottom: 252 }];
    for (let x = 0; x <= 360; x += 12) {
      for (let y = 100; y <= 640; y += 14) {
        for (const sw of [72, 110, 140]) {
          const p = placeSign(x, y, sw, 24, frame, buttons);
          if (p) for (const b of buttons) expect(covered(p.x, p.y, sw, 24, b)).toBe(false);
        }
      }
    }
  });
});
