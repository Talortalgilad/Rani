/**
 * Who runs: the squishies of the shelf of the workshop (what Rani made, with the colours that she chose), each with the accessories that it wears in the carnival; when the shelf is empty,
 * the ready-made cat. The last choice is saved. Also the friends who cheer at the side of the road: the residents of the carnival and squishies of the shelf (decoration only).
 */
import { getState } from '../../storage';
import { loadStore, type SquishyData } from '../squishy/save';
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
  return { d: readyRunner(), onShelf: false };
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
