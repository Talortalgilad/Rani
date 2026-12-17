// The café journey (SPEC-cafe §2.3, build stage 3): 16 days in 4 weeks.
// Weeks 1–2 are playable now; weeks 3–4 (quantities/memory, money) are
// later build stages and show on the map as locked "coming soon" days.

export const TOTAL_DAYS = 16;
export const PLAYABLE_DAYS = 8;

export interface DayConfig {
  day: number;
  week: 1 | 2 | 3 | 4;
  customers: number;
  /** How many menu items are on the counter that day. */
  menuSize: number;
  itemsPerOrder: number;
  /** Week 1 orders by picture; week 2 by written word. */
  orderStyle: 'picture' | 'word';
  celebration: boolean;
  playable: boolean;
}

export function dayConfig(day: number): DayConfig {
  const d = Math.min(Math.max(1, Math.floor(day)), TOTAL_DAYS);
  const week = (Math.ceil(d / 4) as 1 | 2 | 3 | 4);
  const base = { day: d, week, celebration: d % 4 === 0, playable: d <= PLAYABLE_DAYS };
  if (week === 1) return { ...base, customers: 3, menuSize: 4, itemsPerOrder: 1, orderStyle: 'picture' };
  if (week === 2) return { ...base, customers: 4, menuSize: 6, itemsPerOrder: 2, orderStyle: 'word' };
  if (week === 3) return { ...base, customers: 5, menuSize: 8, itemsPerOrder: 2, orderStyle: 'word' };
  return { ...base, customers: 6, menuSize: 10, itemsPerOrder: 2, orderStyle: 'word' };
}

export const WEEK_TITLES = ['הפתיחה', 'התפריט נפתח', 'שעת העומס', 'הקופה'] as const;

/** A day is unlocked when it is playable and every day before it is done. */
export function isUnlocked(day: number, starsByDay: Readonly<Record<number, number>>): boolean {
  if (day < 1 || day > PLAYABLE_DAYS) return false;
  if (day === 1) return true;
  return (starsByDay[day - 1] ?? 0) > 0;
}

/** The next day to play: first playable day without stars, else replay day 8. */
export function nextDay(starsByDay: Readonly<Record<number, number>>): number {
  for (let d = 1; d <= PLAYABLE_DAYS; d++) if (!(starsByDay[d] > 0)) return d;
  return PLAYABLE_DAYS;
}

/** Record a finished day's stars, keeping the best result per day. */
export function recordDay(
  starsByDay: Readonly<Record<number, number>>,
  day: number,
  stars: number,
): Record<number, number> {
  return { ...starsByDay, [day]: Math.max(starsByDay[day] ?? 0, stars) };
}
