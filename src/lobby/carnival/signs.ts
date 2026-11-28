/**
 * Where the sign of a game stands: right above its plot, but never behind a button of the screen (the hammer, the school, the home button...) and never outside the screen.
 * A sign that would be covered is moved the shortest way (to the side of the button, or above it); when it cannot be placed anywhere it is hidden, as before.
 */
export interface Box { left: number; top: number; right: number; bottom: number }
export interface Frame { w: number; h: number; top: number; bottom: number }

const hit = (a: Box, b: Box, gap = 3): boolean => a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;

/**
 * `x`, `y`: the middle of the bottom of the sign over the plot; `sw`, `sh`: the size of the sign; `frame`: the size of the screen and the bands at the top and the bottom that are not used.
 * Returns the middle of the bottom edge where the sign stands, or null when there is no place.
 */
export function placeSign(x: number, y: number, sw: number, sh: number, frame: Frame, buttons: Box[]): { x: number; y: number } | null {
  const hw = sw / 2;
  const box = (cx: number, cy: number): Box => ({ left: cx - hw, right: cx + hw, top: cy - sh, bottom: cy });
  const inside = (b: Box): boolean => b.left >= 2 && b.right <= frame.w - 2 && b.top >= frame.top && b.bottom <= frame.h - frame.bottom;
  const free = (cx: number, cy: number): boolean => inside(box(cx, cy)) && !buttons.some((b) => hit(box(cx, cy), b));
  // a sign that is a little off the side of the screen is pulled in (it stays near its plot) before anything else
  const cx0 = Math.min(frame.w - 2 - hw, Math.max(2 + hw, x));
  if (free(cx0, y)) return { x: cx0, y };
  const cands: { x: number; y: number }[] = [];
  for (const b of buttons) {
    if (!hit(box(cx0, y), b)) continue;
    cands.push({ x: b.right + 4 + hw, y }, { x: b.left - 4 - hw, y }, { x: cx0, y: b.top - 4 }, { x: cx0, y: b.bottom + 4 + sh });
  }
  const ok = cands.filter((c) => free(c.x, c.y)).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  return ok[0] ?? null;
}
