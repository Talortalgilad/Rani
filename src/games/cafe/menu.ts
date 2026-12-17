// The café menu. Stage 5 (the till) opens all ten items with prices shown
// in week 4 (data only — the game logic reads this list, it does not
// hard-code items).
// Art is inline SVG drawn in code, like the other games: no emoji, no images.

export type MenuItemId =
  | 'orange-juice'
  | 'cookie'
  | 'chocolate-cake'
  | 'milk'
  | 'croissant'
  | 'lemonade'
  | 'hot-chocolate'
  | 'ice-cream'
  | 'pancakes'
  | 'fruit-salad';

export interface MenuItem {
  id: MenuItemId;
  /** Hebrew name, read aloud and used in feedback sentences. */
  name: string;
  /** The name with partial niqqud, shown big in the order bubble (stage 2 reading). */
  pointed: string;
  /** Grammatical gender, for quantity words: שני מיצים / שתי עוגיות (stage 4). */
  gender: 'm' | 'f';
  /** Singular form after "one" when it differs from the name (כוס חלב אחת). */
  one?: string;
  onePointed?: string;
  /** Plural / construct form used after a quantity: מיצי תפוזים, עוגיות. */
  plural: string;
  /** The plural with partial niqqud, for the written order bubble. */
  pluralPointed: string;
  /** Price in coins (1–5), shown on the counter in week 4 (stage 5). */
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

const croissant = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M14 66 Q8 44 28 34 Q34 20 50 20 Q66 20 72 34 Q92 44 86 66 Q80 80 66 74 Q58 84 50 84 Q42 84 34 74 Q20 80 14 66 Z" fill="#e8a85c" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M34 36 Q38 52 34 72 M66 36 Q62 52 66 72 M50 24 L50 80" fill="none" stroke="#c47f3a" stroke-width="4" stroke-linecap="round"/>
  <path d="M24 46 Q30 42 36 46 M64 46 Q70 42 76 46" fill="none" stroke="#f7cf96" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="50" cy="90" rx="36" ry="6" fill="#cfe3f2" stroke="${INK}" stroke-width="3"/>
</svg>`;

const lemonade = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M30 24 L36 86 Q37 92 44 92 L58 92 Q65 92 66 86 L72 24 Z" fill="#fffbe8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M33 42 L37.5 84 Q38 88 43 88 L59 88 Q64 88 64.5 84 L69 42 Q51 36 33 42 Z" fill="#ffe066"/>
  <path d="M56 36 L70 10" stroke="#58b368" stroke-width="7" stroke-linecap="round"/>
  <circle cx="42" cy="60" r="5" fill="#fff3b0"/>
  <circle cx="58" cy="72" r="4" fill="#fff3b0"/>
  <circle cx="52" cy="52" r="3.4" fill="#fff3b0"/>
  <circle cx="70" cy="30" r="12" fill="#ffe873" stroke="${INK}" stroke-width="4"/>
  <path d="M70 20 L70 40 M60 30 L80 30 M63 23 L77 37 M77 23 L63 37" stroke="#f2c94c" stroke-width="3"/>
  <path d="M34 26 Q30 14 40 12 Q44 22 34 26 Z" fill="#58b368" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
</svg>`;

const hotChocolate = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M24 38 L76 38 L71 82 Q70 89 62 89 L38 89 Q30 89 29 82 Z" fill="#f28ba8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M76 48 Q92 50 90 62 Q88 74 73 72" fill="none" stroke="${INK}" stroke-width="5"/>
  <ellipse cx="50" cy="38" rx="26" ry="8" fill="#7a4a2b" stroke="${INK}" stroke-width="3.6"/>
  <circle cx="40" cy="35" r="8" fill="#ffffff" stroke="${INK}" stroke-width="3"/>
  <circle cx="55" cy="32" r="9" fill="#ffffff" stroke="${INK}" stroke-width="3"/>
  <circle cx="65" cy="37" r="6.4" fill="#fff4e0" stroke="${INK}" stroke-width="3"/>
  <path d="M38 24 Q34 16 38 10 M56 22 Q52 14 56 8" fill="none" stroke="#c9d6df" stroke-width="4.4" stroke-linecap="round"/>
  <circle cx="50" cy="64" r="9" fill="#ffd9e8" stroke="${INK}" stroke-width="3"/>
  <path d="M45 64 Q50 69 55 64" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
  <ellipse cx="50" cy="94" rx="34" ry="5.4" fill="#cfe3f2" stroke="${INK}" stroke-width="3"/>
</svg>`;

const iceCream = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M30 46 L70 46 L53 94 Q50 99 47 94 Z" fill="#e8b06a" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M36 58 L62 58 M40 70 L58 70 M44 82 L54 82 M40 48 L54 90 M60 48 L47 90" stroke="#c47f3a" stroke-width="3.2" stroke-linecap="round"/>
  <circle cx="36" cy="38" r="17" fill="#ffb7cf" stroke="${INK}" stroke-width="4"/>
  <circle cx="64" cy="38" r="17" fill="#a8dcf7" stroke="${INK}" stroke-width="4"/>
  <circle cx="50" cy="24" r="18" fill="#fff4e0" stroke="${INK}" stroke-width="4"/>
  <path d="M36 30 Q42 38 36 46 M64 30 Q58 38 64 46" fill="none" stroke="#e88ca6" stroke-width="3.4" stroke-linecap="round"/>
  <circle cx="50" cy="8" r="7" fill="#e2543e" stroke="${INK}" stroke-width="3.4"/>
  <path d="M50 3 Q55 -3 62 0" fill="none" stroke="#58b368" stroke-width="3.4" stroke-linecap="round"/>
  <circle cx="43" cy="20" r="2.2" fill="#e2543e"/><circle cx="56" cy="27" r="2.2" fill="#58b368"/>
  <circle cx="32" cy="34" r="2.2" fill="#5aa7d6"/><circle cx="68" cy="42" r="2.2" fill="#ffd23c"/>
</svg>`;

const pancakes = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <ellipse cx="50" cy="88" rx="38" ry="7" fill="#cfe3f2" stroke="${INK}" stroke-width="3"/>
  <path d="M22 78 Q22 66 50 66 Q78 66 78 78 Q78 86 50 86 Q22 86 22 78 Z" fill="#f2c078" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M26 62 Q26 51 50 51 Q74 51 74 62 Q74 70 50 70 Q26 70 26 62 Z" fill="#f7cf96" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M30 47 Q30 37 50 37 Q70 37 70 47 Q70 54 50 54 Q30 54 30 47 Z" fill="#f2c078" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M34 40 Q44 30 58 34 Q70 37 66 45 Q58 50 50 44 Q40 50 34 44 Z" fill="#a34a3a"/>
  <rect x="43" y="24" width="15" height="11" rx="3" fill="#ffe873" stroke="${INK}" stroke-width="3.4" transform="rotate(-8 50 30)"/>
  <circle cx="34" cy="58" r="5.4" fill="#e2543e" stroke="${INK}" stroke-width="3"/>
  <circle cx="66" cy="60" r="5.4" fill="#5aa7d6" stroke="${INK}" stroke-width="3"/>
</svg>`;

const fruitSalad = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M16 52 L84 52 Q80 84 50 84 Q20 84 16 52 Z" fill="#a8dcf7" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M16 52 L84 52 L82 62 Q50 70 18 62 Z" fill="#d8ecfa"/>
  <ellipse cx="50" cy="90" rx="26" ry="5" fill="#cfe3f2" stroke="${INK}" stroke-width="3"/>
  <circle cx="34" cy="44" r="11" fill="#ff8fab" stroke="${INK}" stroke-width="3.6"/>
  <circle cx="54" cy="36" r="12" fill="#ffb84d" stroke="${INK}" stroke-width="3.6"/>
  <circle cx="70" cy="46" r="10" fill="#b8e986" stroke="${INK}" stroke-width="3.6"/>
  <circle cx="45" cy="48" r="8" fill="#e2543e" stroke="${INK}" stroke-width="3.2"/>
  <path d="M54 24 Q58 14 68 16 Q64 26 54 24 Z" fill="#58b368" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M30 40 Q34 36 38 40 M50 32 Q54 28 58 32" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
</svg>`;

export const MENU: MenuItem[] = [
  { id: 'orange-juice', name: 'מיץ תפוזים', pointed: 'מִיץ תַּפּוּזִים', gender: 'm', plural: 'מיצי תפוזים', pluralPointed: 'מִיצֵי תַּפּוּזִים', price: 2, category: 'drink', art: orangeJuice },
  { id: 'cookie', name: 'עוגייה', pointed: 'עוּגִיָּה', gender: 'f', plural: 'עוגיות', pluralPointed: 'עוּגִיּוֹת', price: 1, category: 'sweet', art: cookie },
  { id: 'chocolate-cake', name: 'עוגת שוקולד', pointed: 'עוּגַת שׁוֹקוֹלָד', gender: 'f', plural: 'עוגות שוקולד', pluralPointed: 'עוּגוֹת שׁוֹקוֹלָד', price: 3, category: 'sweet', art: chocolateCake },
  { id: 'milk', name: 'חלב', pointed: 'חָלָב', gender: 'f', one: 'כוס חלב', onePointed: 'כּוֹס חָלָב', plural: 'כוסות חלב', pluralPointed: 'כּוֹסוֹת חָלָב', price: 2, category: 'drink', art: milk },
  { id: 'croissant', name: 'קרואסון', pointed: 'קְרוּאָסוֹן', gender: 'm', plural: 'קרואסונים', pluralPointed: 'קְרוּאָסוֹנִים', price: 2, category: 'food', art: croissant },
  { id: 'lemonade', name: 'לימונדה', pointed: 'לִימוֹנָדָה', gender: 'f', plural: 'לימונדות', pluralPointed: 'לִימוֹנָדוֹת', price: 2, category: 'drink', art: lemonade },
  { id: 'hot-chocolate', name: 'שוקו', pointed: 'שׁוֹקוֹ', gender: 'm', plural: 'שוקו', pluralPointed: 'שׁוֹקוֹ', price: 2, category: 'drink', art: hotChocolate },
  { id: 'ice-cream', name: 'גלידה', pointed: 'גְּלִידָה', gender: 'f', plural: 'גלידות', pluralPointed: 'גְּלִידוֹת', price: 3, category: 'sweet', art: iceCream },
  { id: 'pancakes', name: 'פנקייק', pointed: 'פַּנְקֵייק', gender: 'm', plural: 'פנקייקים', pluralPointed: 'פַּנְקֵייקִים', price: 3, category: 'food', art: pancakes },
  { id: 'fruit-salad', name: 'סלט פירות', pointed: 'סָלָט פֵּרוֹת', gender: 'm', plural: 'סלטי פירות', pluralPointed: 'סָלָטֵי פֵּרוֹת', price: 2, category: 'food', art: fruitSalad },
];

export const itemById = (id: MenuItemId): MenuItem => MENU.find((i) => i.id === id) ?? MENU[0];
