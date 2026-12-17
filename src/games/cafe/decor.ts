// Café decorations (SPEC-cafe §4, stage 6): tips buy decorations that stay
// in the café scene every day. Pure logic + SVG art; no DOM here.

export type DecorCategory = 'cloth' | 'plant' | 'sign' | 'balloons' | 'rug' | 'lights';

export interface DecorItem {
  id: string;
  name: string;
  category: DecorCategory;
  /** Price in tips. */
  price: number;
  /** Inline SVG, viewBox 0 0 100 100, for the shop card. */
  art: string;
}

export interface DecorState {
  tips: number;
  decorOwned: string[];
  /** Active decoration ids; at most one per category. */
  decorChosen: string[];
}

const INK = '#5b3a29';

const clothPink = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M14 34 L86 34 L78 78 Q50 88 22 78 Z" fill="#ffd9e8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M14 48 L84 48 M18 64 L81 64 M34 34 L30 82 M50 34 L50 85 M66 34 L70 82" stroke="#f28ba8" stroke-width="5"/>
</svg>`;

const clothBlue = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M14 34 L86 34 L78 78 Q50 88 22 78 Z" fill="#d8ecfa" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M14 48 L84 48 M18 64 L81 64 M34 34 L30 82 M50 34 L50 85 M66 34 L70 82" stroke="#5aa7d6" stroke-width="5"/>
</svg>`;

const plant = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M50 52 Q50 30 34 20 Q52 16 54 38 M50 52 Q52 28 70 22 Q68 44 52 46 M50 52 L50 34" fill="none" stroke="#58b368" stroke-width="6" stroke-linecap="round"/>
  <circle cx="34" cy="20" r="7" fill="#7fc87f" stroke="${INK}" stroke-width="3"/>
  <circle cx="70" cy="22" r="7" fill="#7fc87f" stroke="${INK}" stroke-width="3"/>
  <path d="M30 56 L70 56 L64 90 Q63 94 57 94 L43 94 Q37 94 36 90 Z" fill="#e07a4e" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M30 66 L69 66" stroke="#c45a33" stroke-width="5"/>
</svg>`;

const sign = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M28 8 L50 30 L72 8" fill="none" stroke="${INK}" stroke-width="4"/>
  <rect x="14" y="30" width="72" height="46" rx="10" fill="#fff4e0" stroke="${INK}" stroke-width="4"/>
  <path d="M34 52 L66 52 L62 68 Q61 71 56 71 L44 71 Q39 71 38 68 Z" fill="#ffffff" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
  <path d="M44 45 Q41 39 44 34 M56 45 Q53 39 56 34" fill="none" stroke="#e2543e" stroke-width="3.4" stroke-linecap="round"/>
</svg>`;

const balloons = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M34 52 Q30 74 44 92 M54 44 Q54 70 48 92 M72 54 Q78 76 54 92" fill="none" stroke="${INK}" stroke-width="3"/>
  <ellipse cx="32" cy="34" rx="17" ry="21" fill="#ff8fab" stroke="${INK}" stroke-width="4"/>
  <ellipse cx="56" cy="26" rx="17" ry="21" fill="#ffd23c" stroke="${INK}" stroke-width="4"/>
  <ellipse cx="74" cy="38" rx="15" ry="19" fill="#7fc8bc" stroke="${INK}" stroke-width="4"/>
  <circle cx="26" cy="27" r="4" fill="#ffffff" opacity="0.75"/>
  <circle cx="50" cy="19" r="4" fill="#ffffff" opacity="0.75"/>
</svg>`;

const rug = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <ellipse cx="50" cy="56" rx="42" ry="28" fill="#cdb4e8" stroke="${INK}" stroke-width="4"/>
  <ellipse cx="50" cy="56" rx="30" ry="19" fill="#e4d4f4"/>
  <ellipse cx="50" cy="56" rx="17" ry="10" fill="#ffd9e8"/>
  <path d="M14 44 L8 40 M86 44 L92 40 M14 68 L8 72 M86 68 L92 72" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>
</svg>`;

const lights = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M6 22 Q50 52 94 22" fill="none" stroke="${INK}" stroke-width="3.6"/>
  ${[18, 36, 50, 64, 82]
    .map((x, i) => {
      const y = [34, 43, 46, 43, 34][i];
      const c = ['#ffd23c', '#ff8fab', '#7fc8bc', '#ffb84d', '#a8dcf7'][i];
      return `<path d="M${x} ${y - 8} L${x} ${y}" stroke="${INK}" stroke-width="3"/><circle cx="${x}" cy="${y + 7}" r="8" fill="${c}" stroke="${INK}" stroke-width="3.2"/><circle cx="${x - 2.6}" cy="${y + 4}" r="2.4" fill="#ffffff"/>`;
    })
    .join('')}
</svg>`;

export const DECOR: DecorItem[] = [
  { id: 'cloth-pink', name: 'מפות ורודות', category: 'cloth', price: 3, art: clothPink },
  { id: 'cloth-blue', name: 'מפות כחולות', category: 'cloth', price: 3, art: clothBlue },
  { id: 'plant', name: 'עציץ גדול', category: 'plant', price: 4, art: plant },
  { id: 'sign', name: 'שלט בית קפה', category: 'sign', price: 5, art: sign },
  { id: 'balloons', name: 'בלונים', category: 'balloons', price: 6, art: balloons },
  { id: 'rug', name: 'שטיח סגול', category: 'rug', price: 8, art: rug },
  { id: 'lights', name: 'שרשרת אורות', category: 'lights', price: 10, art: lights },
];

export const decorById = (id: string): DecorItem | undefined => DECOR.find((d) => d.id === id);

export type BuyResult =
  | { ok: true; state: DecorState }
  | { ok: false; reason: 'unknown' | 'owned' | 'not-enough-tips' };

/** Buy a decoration with tips; a fresh purchase is chosen right away. */
export function buyDecor(state: DecorState, id: string): BuyResult {
  const item = decorById(id);
  if (!item) return { ok: false, reason: 'unknown' };
  if (state.decorOwned.includes(id)) return { ok: false, reason: 'owned' };
  if (state.tips < item.price) return { ok: false, reason: 'not-enough-tips' };
  const chosen = state.decorChosen.filter((c) => decorById(c)?.category !== item.category);
  return {
    ok: true,
    state: {
      tips: state.tips - item.price,
      decorOwned: [...state.decorOwned, id],
      decorChosen: [...chosen, id],
    },
  };
}

/** Toggle an owned decoration on/off; choosing one replaces its category. */
export function chooseDecor(state: DecorState, id: string): DecorState {
  const item = decorById(id);
  if (!item || !state.decorOwned.includes(id)) return state;
  if (state.decorChosen.includes(id)) {
    return { ...state, decorChosen: state.decorChosen.filter((c) => c !== id) };
  }
  const chosen = state.decorChosen.filter((c) => decorById(c)?.category !== item.category);
  return { ...state, decorChosen: [...chosen, id] };
}

/** Tips for finishing a day: one per star, every week (SPEC §4). */
export const dayTip = (stars: number): number => Math.max(0, Math.min(3, stars));
