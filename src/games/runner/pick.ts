/**
 * Who runs: the squishies of the shelf of the workshop (what Rani made, with the colours that she chose), each with the accessories that it wears in the carnival; when the shelf is empty,
 * the ready-made cat. The last choice is saved. Also the friends who cheer at the side of the road: the residents of the carnival and squishies of the shelf (decoration only).
 */
import { getState } from '../../storage';
import { loadStore, MAX_SHELF, type SquishyData } from '../squishy/save';
import { readyRunner } from './character';

/** the saved squishies of the workshop, cleaned (the newest last) */
export function shelfOf(): SquishyData[] {
  const g = (getState().games as Record<string, Record<string, unknown> | undefined>).squishy ?? {};
  return loadStore({ draft: null, shelf: g.shelf, orders: g.orders, carnival: g.carnival }).shelf;
}

/** the one who runs: the saved choice if it is still on the shelf, else the newest on the shelf, else the ready cat */
export function chooseRunner(shelf: SquishyData[], savedId: string | null): { d: SquishyData; onShelf: boolean } {
  const kept = savedId ? shelf.find((s) => s.id === savedId) : undefined;
  if (kept) return { d: kept, onShelf: true };
  if (shelf.length) return { d: shelf[shelf.length - 1], onShelf: true };
  return { d: readyCat(), onShelf: false };
}

/** the ready-made cat has an id of its own (so that it can be a card, and a choice that is saved) */
export const READY_ID = 'ready-cat';
export const readyCat = (): SquishyData => ({ ...readyRunner(), id: READY_ID });
/** the cards of "who runs today": the shelf (the ready cat when it is empty), and at the end "make your own" while the shelf is not full */
export function whoCards(shelf: SquishyData[]): { who: SquishyData[]; make: boolean } {
  return { who: shelf.length ? shelf : [readyCat()], make: shelf.length < MAX_SHELF };
}
/** when she comes back from making a squishy: the newest one that was not on the shelf before (null when she made none) */
export function madeSince(before: string[] | null, shelf: SquishyData[]): SquishyData | null {
  if (!before) return null;
  const fresh = shelf.filter((d) => !before.includes(d.id));
  return fresh.length ? fresh[fresh.length - 1] : null;
}

/** what he wears in the carnival (the same list, from the save of the carnival); nothing for the ready cat */
export async function accessoriesOf(d: SquishyData): Promise<string[]> {
  try {
    const [{ loadSave }, { wearing }] = await Promise.all([import('../../lobby/carnival/save'), import('../../lobby/carnival/friends')]);
    return wearing(loadSave(), `sq_${d.id}`).slice(0, 4);
  } catch {
    return [];
  }
}

/** the pictures of the residents of the carnival that she has met (urls), for the side of the road */
export async function residentPictures(): Promise<string[]> {
  try {
    const [{ loadSave }, { residents }] = await Promise.all([import('../../lobby/carnival/save'), import('../../lobby/carnival/residents')]);
    const save = loadSave();
    return residents(null, null, save.arrived).map((r) => r.img).filter((u) => !!u);
  } catch {
    return [];
  }
}

/** "you brought back N bundles of balloons" (Hebrew: one bundle, two or more bundles) */
export const bundlesText = (n: number): string => (n === 1 ? 'החזרת צרור בלונים אחד' : `החזרת ${n} צרורות בלונים`);
