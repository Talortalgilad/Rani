// The café menu. Stage 1 opens with four items; later stages add more here
// (data only — the game logic reads this list, it does not hard-code items).
// Art is inline SVG drawn in code, like the other games: no emoji, no images.

export type MenuItemId = 'orange-juice' | 'cookie' | 'chocolate-cake' | 'milk';

export interface MenuItem {
  id: MenuItemId;
  /** Hebrew name, shown under the picture and read aloud. */
  name: string;
  /** Price in coins. Not shown in stage 1; the till arrives in stage 5. */
  price: number;
  category: 'drink' | 'food' | 'sweet';
  /** Inline SVG, viewBox 0 0 100 100. */
  art: string;
}

const INK = '#5b3a29';

const orangeJuice = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M30 22 L36 86 Q37 92 44 92 L58 92 Q65 92 66 86 L72 22 Z" fill="#fff4e0" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M33 40 L37.5 84 Q38 88 43 88 L59 88 Q64 88 64.5 84 L69 40 Q51 34 33 40 Z" fill="#ff9f2e"/>
  <path d="M58 34 L74 8" stroke="#e2543e" stroke-width="7" stroke-linecap="round"/>
  <circle cx="34" cy="30" r="11" fill="#ffb84d" stroke="${INK}" stroke-width="4"/>
  <path d="M34 19 Q40 10 48 13 Q44 21 34 19 Z" fill="#58b368" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
</svg>`;

const cookie = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <circle cx="50" cy="52" r="36" fill="#e8b06a" stroke="${INK}" stroke-width="4"/>
  <circle cx="38" cy="40" r="6" fill="#6b4226"/>
  <circle cx="60" cy="34" r="5" fill="#6b4226"/>
  <circle cx="66" cy="56" r="6" fill="#6b4226"/>
  <circle cx="46" cy="62" r="5" fill="#6b4226"/>
  <circle cx="32" cy="58" r="4" fill="#6b4226"/>
  <path d="M78 30 Q86 40 80 50 Q74 40 78 30 Z" fill="#fff4e0" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
</svg>`;

const chocolateCake = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M18 78 L82 78 L74 44 L26 44 Z" fill="#8a5a33" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M22 62 L78 62 L76 52 L24 52 Z" fill="#f7d9b0"/>
  <path d="M26 44 Q34 56 42 44 Q50 56 58 44 Q66 56 74 44 L74 38 Q50 30 26 38 Z" fill="#5b3a29"/>
  <circle cx="50" cy="28" r="9" fill="#e2543e" stroke="${INK}" stroke-width="4"/>
  <path d="M50 20 Q54 12 62 12" fill="none" stroke="#58b368" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="50" cy="86" rx="38" ry="7" fill="#cfe3f2" stroke="${INK}" stroke-width="3"/>
</svg>`;

const milk = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M32 18 L68 18 L64 88 Q63 93 57 93 L43 93 Q37 93 36 88 Z" fill="#eaf4fb" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M34 36 L66 36 L63.5 86 Q63 89 58 89 L42 89 Q37 89 36.5 86 Z" fill="#ffffff"/>
  <path d="M34 36 Q42 30 50 36 Q58 42 66 36 L66 44 Q58 50 50 44 Q42 38 34 44 Z" fill="#d8ecfa"/>
  <circle cx="50" cy="64" r="10" fill="#ffd9e8" stroke="${INK}" stroke-width="3"/>
  <circle cx="46" cy="62" r="2" fill="${INK}"/>
  <circle cx="54" cy="62" r="2" fill="${INK}"/>
  <path d="M46 68 Q50 71 54 68" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
</svg>`;

export const MENU: MenuItem[] = [
  { id: 'orange-juice', name: 'מיץ תפוזים', price: 2, category: 'drink', art: orangeJuice },
  { id: 'cookie', name: 'עוגייה', price: 1, category: 'sweet', art: cookie },
  { id: 'chocolate-cake', name: 'עוגת שוקולד', price: 3, category: 'sweet', art: chocolateCake },
  { id: 'milk', name: 'חלב', price: 2, category: 'drink', art: milk },
];

export const itemById = (id: MenuItemId): MenuItem => MENU.find((i) => i.id === id) ?? MENU[0];
