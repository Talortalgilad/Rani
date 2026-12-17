// The guest book (SPEC-cafe §4, stage 6): one card per animal, her favourite
// order, how many times she visited, and a sticker from the third visit on.
// Pure logic; the scene renders it.

import { ANIMALS, type Animal } from './animals';
import { itemById } from './menu';

export const STICKER_VISITS = 3;

export interface GuestEntry {
  animal: Animal;
  visits: number;
  /** She has not come yet: shown as a silhouette, "עוד לא באה לבקר". */
  met: boolean;
  sticker: boolean;
  favouriteName: string;
}

export function guestBook(visits: Record<string, number>): GuestEntry[] {
  return ANIMALS.map((animal) => {
    const count = Math.max(0, visits[animal.id] ?? 0);
    return {
      animal,
      visits: count,
      met: count > 0,
      sticker: count >= STICKER_VISITS,
      favouriteName: itemById(animal.favourite).name,
    };
  });
}

/** Record one served visit; returns the new visits map (input untouched). */
export function recordVisit(
  visits: Record<string, number>,
  animalId: string,
): Record<string, number> {
  return { ...visits, [animalId]: (visits[animalId] ?? 0) + 1 };
}

/** True when this visit is the one that unlocks her sticker. */
export function stickerJustUnlocked(visitsBefore: number): boolean {
  return visitsBefore + 1 === STICKER_VISITS;
}
