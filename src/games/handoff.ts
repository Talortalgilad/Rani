/**
 * A game that sends her to another one for a moment ("make your own squishy" in the chase): where she goes, in which mode, and where she comes back to. Held in memory only (a reload forgets it,
 * like the pass of the gate), and cleared when she is back at the home screen. The other game takes it when it opens (`take`); when it ends it gives the way back (`back`).
 */
export interface Handoff { from: string; to: string; mode: 'free' }
let pending: Handoff | null = null;
export const setHandoff = (h: Handoff): void => void (pending = h);
export const clearHandoff = (): void => void (pending = null);
/** the game `to` is opening: it gets the handoff that is for it (once) */
export function takeHandoff(to: string): Handoff | null {
  if (!pending || pending.to !== to) return null;
  const h = pending;
  pending = null;
  return h;
}
