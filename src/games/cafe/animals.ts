// The café's first three customers. Stage 1 draws them as inline SVG in the
// same round, thick-outline style as the menu art. Later stages can swap in
// the runner/squishy animals and add more customers as data only.

import type { MenuItemId } from './menu';

export interface Animal {
  id: string;
  /** "נועה הארנבת" — used in the greeting and the guest book (stage 6). */
  name: string;
  /** What she says when she sits down. */
  greeting: string;
  /** Her favourite order, for the guest book later on. */
  favourite: MenuItemId;
  /** Inline SVG, viewBox 0 0 120 120. */
  art: string;
}

const INK = '#5b3a29';

const rabbit = `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <ellipse cx="42" cy="30" rx="11" ry="26" fill="#f2e8f5" stroke="${INK}" stroke-width="4" transform="rotate(-10 42 30)"/>
  <ellipse cx="78" cy="30" rx="11" ry="26" fill="#f2e8f5" stroke="${INK}" stroke-width="4" transform="rotate(10 78 30)"/>
  <ellipse cx="43" cy="32" rx="5" ry="17" fill="#ffb7cf" transform="rotate(-10 43 32)"/>
  <ellipse cx="77" cy="32" rx="5" ry="17" fill="#ffb7cf" transform="rotate(10 77 32)"/>
  <circle cx="60" cy="78" r="34" fill="#f7f0fa" stroke="${INK}" stroke-width="4"/>
  <circle cx="48" cy="74" r="4" fill="${INK}"/>
  <circle cx="72" cy="74" r="4" fill="${INK}"/>
  <ellipse cx="60" cy="84" rx="5" ry="4" fill="#ff8fab"/>
  <path d="M60 88 Q60 94 53 94 M60 88 Q60 94 67 94" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  <circle cx="40" cy="86" r="6" fill="#ffd9e8"/>
  <circle cx="80" cy="86" r="6" fill="#ffd9e8"/>
</svg>`;

const cat = `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M32 52 L28 22 L54 36 Z" fill="#f6c177" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M88 52 L92 22 L66 36 Z" fill="#f6c177" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M36 44 L34 30 L48 38 Z" fill="#ffb7cf"/>
  <path d="M84 44 L86 30 L72 38 Z" fill="#ffb7cf"/>
  <circle cx="60" cy="74" r="36" fill="#fbd9a0" stroke="${INK}" stroke-width="4"/>
  <path d="M48 44 L48 54 M60 42 L60 52 M72 44 L72 54" stroke="#e09a4e" stroke-width="4" stroke-linecap="round"/>
  <circle cx="47" cy="72" r="4" fill="${INK}"/>
  <circle cx="73" cy="72" r="4" fill="${INK}"/>
  <path d="M56 82 L64 82 L60 87 Z" fill="#ff8fab" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M60 87 Q60 93 53 93 M60 87 Q60 93 67 93" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  <path d="M18 78 L36 80 M20 90 L37 86 M102 78 L84 80 M100 90 L83 86" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
</svg>`;

const bear = `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <circle cx="34" cy="36" r="15" fill="#b07a45" stroke="${INK}" stroke-width="4"/>
  <circle cx="86" cy="36" r="15" fill="#b07a45" stroke="${INK}" stroke-width="4"/>
  <circle cx="34" cy="36" r="7" fill="#e8c39a"/>
  <circle cx="86" cy="36" r="7" fill="#e8c39a"/>
  <circle cx="60" cy="74" r="37" fill="#c98d54" stroke="${INK}" stroke-width="4"/>
  <ellipse cx="60" cy="88" rx="17" ry="13" fill="#f0d3ac"/>
  <circle cx="47" cy="68" r="4" fill="${INK}"/>
  <circle cx="73" cy="68" r="4" fill="${INK}"/>
  <ellipse cx="60" cy="82" rx="6" ry="5" fill="${INK}"/>
  <path d="M60 87 Q60 94 52 94 M60 87 Q60 94 68 94" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  <circle cx="38" cy="82" r="6" fill="#e8a87c"/>
  <circle cx="82" cy="82" r="6" fill="#e8a87c"/>
</svg>`;

export const ANIMALS: Animal[] = [
  { id: 'noa-rabbit', name: 'נועה הארנבת', greeting: 'שלום! אני נועה הארנבת', favourite: 'orange-juice', art: rabbit },
  { id: 'mitsi-cat', name: 'מיצי החתולה', greeting: 'היי! אני מיצי החתולה', favourite: 'milk', art: cat },
  { id: 'dubi-bear', name: 'דובי הדוב', greeting: 'שלום שלום! אני דובי הדוב', favourite: 'chocolate-cake', art: bear },
];
