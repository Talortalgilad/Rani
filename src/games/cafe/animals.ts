// The café's first six customers, drawn seated at a table as inline SVG
// in the same round, thick-outline style as the menu art. Each animal has a
// body, paws resting toward the tabletop, and three expressions the scene
// toggles with CSS classes on the customer element:
//   (default) waiting · .happy tasting · .asking for a gentle correction
// Ears, tails and eyes carry classes so cafe.css can animate them softly.

import type { MenuItemId } from './menu';

export interface Animal {
  id: string;
  /** "נועה הארנבת" — used in the greeting and the guest book (stage 6). */
  name: string;
  /** What she says when she sits down. */
  greeting: string;
  /** Her favourite order, for the guest book later on. */
  favourite: MenuItemId;
  /** Inline SVG, viewBox 0 0 160 170, seated pose. */
  art: string;
}

const INK = '#5b3a29';

/** Eyes + mouths shared by all three, positioned per animal via a transform. */
const face = (x: number, y: number, nose: string) => `
  <g class="face" transform="translate(${x} ${y})">
    <g class="eyes-open">
      <ellipse class="eye" cx="-15" cy="0" rx="4.6" ry="6" fill="${INK}"/>
      <ellipse class="eye" cx="15" cy="0" rx="4.6" ry="6" fill="${INK}"/>
      <circle cx="-13.4" cy="-2.2" r="1.7" fill="#ffffff"/>
      <circle cx="16.6" cy="-2.2" r="1.7" fill="#ffffff"/>
    </g>
    <g class="eyes-happy" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round">
      <path d="M-21 1 Q-15 -7 -9 1"/>
      <path d="M9 1 Q15 -7 21 1"/>
    </g>
    ${nose}
    <path class="mouth mouth-wait" d="M0 15 Q0 21 -7 21 M0 15 Q0 21 7 21" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <path class="mouth mouth-happy" d="M-9 14 Q0 26 9 14 Q0 19 -9 14 Z" fill="#a34a3a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <ellipse class="mouth mouth-ask" cx="0" cy="19" rx="4.4" ry="5.4" fill="#a34a3a" stroke="${INK}" stroke-width="2.6"/>
  </g>`;

const rabbit = `<svg viewBox="0 0 160 170" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <ellipse class="tail" cx="126" cy="140" rx="15" ry="13" fill="#ffffff" stroke="${INK}" stroke-width="4"/>
  <g class="ear ear-l">
    <ellipse cx="56" cy="34" rx="13" ry="32" fill="#f2e8f5" stroke="${INK}" stroke-width="4" transform="rotate(-11 56 34)"/>
    <ellipse cx="57" cy="36" rx="6" ry="22" fill="#ffb7cf" transform="rotate(-11 57 36)"/>
  </g>
  <g class="ear ear-r">
    <ellipse cx="104" cy="34" rx="13" ry="32" fill="#f2e8f5" stroke="${INK}" stroke-width="4" transform="rotate(11 104 34)"/>
    <ellipse cx="103" cy="36" rx="6" ry="22" fill="#ffb7cf" transform="rotate(11 103 36)"/>
  </g>
  <path d="M44 168 Q42 122 62 112 L98 112 Q118 122 116 168 Z" fill="#cdb4e8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M62 112 Q80 126 98 112 L94 104 Q80 114 66 104 Z" fill="#ffffff" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
  <circle cx="80" cy="136" r="4" fill="#ffffff"/>
  <circle cx="80" cy="150" r="4" fill="#ffffff"/>
  <path class="arm arm-l" d="M52 124 Q34 140 40 156 Q52 160 60 146" fill="#e4d4f4" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path class="arm arm-r" d="M108 124 Q126 140 120 156 Q108 160 100 146" fill="#e4d4f4" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <ellipse cx="46" cy="157" rx="10" ry="7" fill="#f7f0fa" stroke="${INK}" stroke-width="3.6"/>
  <ellipse cx="114" cy="157" rx="10" ry="7" fill="#f7f0fa" stroke="${INK}" stroke-width="3.6"/>
  <g class="head">
    <ellipse cx="80" cy="80" rx="38" ry="35" fill="#f7f0fa" stroke="${INK}" stroke-width="4"/>
    <path d="M52 58 Q58 50 66 56 M94 56 Q102 50 108 58" fill="none" stroke="#d9c6ea" stroke-width="4" stroke-linecap="round"/>
    <circle cx="52" cy="94" r="8" fill="#ffd9e8"/>
    <circle cx="108" cy="94" r="8" fill="#ffd9e8"/>
    ${face(80, 76, `<ellipse cx="0" cy="9" rx="5.6" ry="4.4" fill="#ff8fab" stroke="${INK}" stroke-width="2.4"/>`)}
    <g transform="translate(112 52)">
      <path d="M0 0 L-14 -9 Q-19 0 -14 9 Z M0 0 L14 -9 Q19 0 14 9 Z" fill="#ff8fab" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <circle r="4.6" fill="#e2543e" stroke="${INK}" stroke-width="2.6"/>
    </g>
  </g>
</svg>`;

const cat = `<svg viewBox="0 0 160 170" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path class="tail" d="M118 158 Q146 150 142 122 Q140 106 128 104" fill="none" stroke="#f6c177" stroke-width="15" stroke-linecap="round"/>
  <path class="tail" d="M118 158 Q146 150 142 122 Q140 106 128 104" fill="none" stroke="${INK}" stroke-width="19" stroke-linecap="round" opacity="0"/>
  <path d="M132 112 L142 118 M136 128 L146 132" stroke="#e09a4e" stroke-width="5" stroke-linecap="round"/>
  <path d="M44 168 Q42 122 62 112 L98 112 Q118 122 116 168 Z" fill="#7fc8bc" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M46 140 L114 140 M45 154 L115 154" stroke="#5da99b" stroke-width="5"/>
  <path class="arm arm-l" d="M52 124 Q34 140 40 156 Q52 160 60 146" fill="#fbd9a0" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path class="arm arm-r" d="M108 124 Q126 140 120 156 Q108 160 100 146" fill="#fbd9a0" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <ellipse cx="46" cy="157" rx="10" ry="7" fill="#fff4e0" stroke="${INK}" stroke-width="3.6"/>
  <ellipse cx="114" cy="157" rx="10" ry="7" fill="#fff4e0" stroke="${INK}" stroke-width="3.6"/>
  <path d="M42 154 L42 160 M50 154 L50 160 M110 154 L110 160 M118 154 L118 160" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
  <g class="head">
    <g class="ear ear-l">
      <path d="M48 62 L42 26 L76 44 Z" fill="#f6c177" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M52 54 L49 36 L66 45 Z" fill="#ffb7cf"/>
    </g>
    <g class="ear ear-r">
      <path d="M112 62 L118 26 L84 44 Z" fill="#f6c177" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M108 54 L111 36 L94 45 Z" fill="#ffb7cf"/>
    </g>
    <ellipse cx="80" cy="82" rx="40" ry="36" fill="#fbd9a0" stroke="${INK}" stroke-width="4"/>
    <path d="M64 52 L64 63 M80 50 L80 61 M96 52 L96 63" stroke="#e09a4e" stroke-width="4.4" stroke-linecap="round"/>
    <ellipse cx="80" cy="98" rx="18" ry="12" fill="#fff4e0"/>
    <circle cx="50" cy="94" r="7.4" fill="#ffc9a3"/>
    <circle cx="110" cy="94" r="7.4" fill="#ffc9a3"/>
    ${face(80, 78, `<path d="M-6 7 L6 7 L0 14 Z" fill="#ff8fab" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`)}
    <path d="M30 86 L50 89 M33 100 L51 95 M130 86 L110 89 M127 100 L109 95" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  </g>
  <path d="M58 112 Q80 124 102 112 L100 122 Q80 133 60 122 Z" fill="#e2543e" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
  <circle cx="80" cy="126" r="5" fill="#ffd23c" stroke="${INK}" stroke-width="2.6"/>
</svg>`;

const bear = `<svg viewBox="0 0 160 170" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <g class="ear ear-l">
    <circle cx="46" cy="44" r="17" fill="#b07a45" stroke="${INK}" stroke-width="4"/>
    <circle cx="46" cy="44" r="8.4" fill="#e8c39a"/>
  </g>
  <g class="ear ear-r">
    <circle cx="114" cy="44" r="17" fill="#b07a45" stroke="${INK}" stroke-width="4"/>
    <circle cx="114" cy="44" r="8.4" fill="#e8c39a"/>
  </g>
  <path d="M40 168 Q38 120 60 110 L100 110 Q122 120 120 168 Z" fill="#e8a87c" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M42 132 L118 132 M41 148 L119 148" stroke="#d18a5c" stroke-width="5"/>
  <rect x="66" y="138" width="28" height="22" rx="6" fill="#f7d9b0" stroke="${INK}" stroke-width="3.4"/>
  <path class="arm arm-l" d="M50 122 Q30 138 38 156 Q52 161 60 145" fill="#c98d54" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path class="arm arm-r" d="M110 122 Q130 138 122 156 Q108 161 100 145" fill="#c98d54" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <ellipse cx="45" cy="157" rx="11" ry="7.4" fill="#b07a45" stroke="${INK}" stroke-width="3.6"/>
  <ellipse cx="115" cy="157" rx="11" ry="7.4" fill="#b07a45" stroke="${INK}" stroke-width="3.6"/>
  <path d="M40 153 L40 159 M48 153 L48 159 M112 153 L112 159 M120 153 L120 159" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
  <g class="head">
    <ellipse cx="80" cy="82" rx="41" ry="37" fill="#c98d54" stroke="${INK}" stroke-width="4"/>
    <path d="M66 50 Q74 42 82 49 Q90 42 96 50" fill="none" stroke="#a96f3c" stroke-width="4.4" stroke-linecap="round"/>
    <ellipse cx="80" cy="98" rx="20" ry="15" fill="#f0d3ac"/>
    <circle cx="49" cy="94" r="7.6" fill="#e8a87c"/>
    <circle cx="111" cy="94" r="7.6" fill="#e8a87c"/>
    ${face(80, 76, `<ellipse cx="0" cy="10" rx="7" ry="5.6" fill="${INK}"/>`)}
  </g>
  <path d="M60 110 Q80 121 100 110 L98 119 Q80 129 62 119 Z" fill="#58b368" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
</svg>`;

const panda = `<svg viewBox="0 0 160 170" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <g class="ear ear-l"><circle cx="44" cy="42" r="18" fill="#3a3a44" stroke="${INK}" stroke-width="4"/></g>
  <g class="ear ear-r"><circle cx="116" cy="42" r="18" fill="#3a3a44" stroke="${INK}" stroke-width="4"/></g>
  <path d="M42 168 Q40 122 62 112 L98 112 Q120 122 118 168 Z" fill="#f28ba8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M44 142 L116 142" stroke="#e06b8c" stroke-width="5"/>
  <circle cx="80" cy="128" r="5" fill="#ffffff"/>
  <path class="arm arm-l" d="M52 124 Q32 138 40 156 Q54 161 61 145" fill="#3a3a44" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path class="arm arm-r" d="M108 124 Q128 138 120 156 Q106 161 99 145" fill="#3a3a44" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <ellipse cx="46" cy="157" rx="11" ry="7.4" fill="#ffffff" stroke="${INK}" stroke-width="3.6"/>
  <ellipse cx="114" cy="157" rx="11" ry="7.4" fill="#ffffff" stroke="${INK}" stroke-width="3.6"/>
  <g class="head">
    <ellipse cx="80" cy="82" rx="42" ry="38" fill="#ffffff" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="62" cy="76" rx="12" ry="15" fill="#3a3a44" transform="rotate(-18 62 76)"/>
    <ellipse cx="98" cy="76" rx="12" ry="15" fill="#3a3a44" transform="rotate(18 98 76)"/>
    <circle cx="50" cy="96" r="7.6" fill="#ffd9e8"/>
    <circle cx="110" cy="96" r="7.6" fill="#ffd9e8"/>
    ${face(80, 76, `<ellipse cx="0" cy="10" rx="6.4" ry="5" fill="${INK}"/>`)}
    <g transform="translate(46 50)">
      <path d="M0 0 L-13 -8 Q-17 0 -13 8 Z M0 0 L13 -8 Q17 0 13 8 Z" fill="#7fc8bc" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <circle r="4.4" fill="#ffd23c" stroke="${INK}" stroke-width="2.6"/>
    </g>
  </g>
</svg>`;


const fox = `<svg viewBox="0 0 160 170" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path class="tail" d="M116 160 Q150 152 146 118 Q143 96 124 96 Q134 124 112 140 Z" fill="#e07a4e" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M146 118 Q143 96 124 96 Q128 110 124 122 Q136 128 146 118 Z" fill="#ffffff"/>
  <path d="M44 168 Q42 122 62 112 L98 112 Q118 122 116 168 Z" fill="#58b368" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M62 112 Q80 124 98 112 L94 104 Q80 113 66 104 Z" fill="#fff4e0" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
  <circle cx="80" cy="138" r="4" fill="#ffffff"/><circle cx="80" cy="152" r="4" fill="#ffffff"/>
  <path class="arm arm-l" d="M52 124 Q34 140 40 156 Q52 160 60 146" fill="#f0985e" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path class="arm arm-r" d="M108 124 Q126 140 120 156 Q108 160 100 146" fill="#f0985e" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <ellipse cx="46" cy="157" rx="10" ry="7" fill="#ffffff" stroke="${INK}" stroke-width="3.6"/>
  <ellipse cx="114" cy="157" rx="10" ry="7" fill="#ffffff" stroke="${INK}" stroke-width="3.6"/>
  <g class="head">
    <g class="ear ear-l">
      <path d="M46 64 L36 18 L76 40 Z" fill="#e07a4e" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M50 52 L45 30 L66 42 Z" fill="#5b3a29"/>
    </g>
    <g class="ear ear-r">
      <path d="M114 64 L124 18 L84 40 Z" fill="#e07a4e" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M110 52 L115 30 L94 42 Z" fill="#5b3a29"/>
    </g>
    <path d="M40 78 Q42 44 80 42 Q118 44 120 78 Q118 104 96 116 Q80 124 64 116 Q42 104 40 78 Z" fill="#f0985e" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M44 86 Q58 104 80 106 Q102 104 116 86 Q112 112 80 120 Q48 112 44 86 Z" fill="#ffffff"/>
    <circle cx="50" cy="92" r="7.4" fill="#ffb7a3"/>
    <circle cx="110" cy="92" r="7.4" fill="#ffb7a3"/>
    ${face(80, 74, `<ellipse cx="0" cy="12" rx="6.6" ry="5.2" fill="${INK}"/>`)}
  </g>
</svg>`;

const turtle = `<svg viewBox="0 0 160 170" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M36 168 Q30 118 58 106 L102 106 Q130 118 124 168 Z" fill="#7fc8bc" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M44 132 Q80 120 116 132 M42 150 Q80 138 118 150" fill="none" stroke="#5da99b" stroke-width="5"/>
  <path class="arm arm-l" d="M50 122 Q30 138 38 156 Q52 161 60 145" fill="#a8dcb8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path class="arm arm-r" d="M110 122 Q130 138 122 156 Q108 161 100 145" fill="#a8dcb8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <ellipse cx="45" cy="157" rx="11" ry="7.4" fill="#cdeecd" stroke="${INK}" stroke-width="3.6"/>
  <ellipse cx="115" cy="157" rx="11" ry="7.4" fill="#cdeecd" stroke="${INK}" stroke-width="3.6"/>
  <g class="head">
    <ellipse cx="80" cy="82" rx="40" ry="37" fill="#a8dcb8" stroke="${INK}" stroke-width="4"/>
    <path d="M52 58 Q66 46 80 58 Q94 46 108 58" fill="none" stroke="#58b368" stroke-width="5" stroke-linecap="round"/>
    <circle cx="49" cy="94" r="7.6" fill="#ffb7cf"/>
    <circle cx="111" cy="94" r="7.6" fill="#ffb7cf"/>
    ${face(80, 76, `<ellipse cx="0" cy="10" rx="5.4" ry="4.2" fill="#58b368" stroke="${INK}" stroke-width="2.4"/>`)}
    <g transform="translate(112 50)">
      <circle cx="-7" cy="0" r="6" fill="#ff8fab" stroke="${INK}" stroke-width="2.8"/>
      <circle cx="7" cy="0" r="6" fill="#ff8fab" stroke="${INK}" stroke-width="2.8"/>
      <circle cx="0" cy="-7" r="6" fill="#ffb7cf" stroke="${INK}" stroke-width="2.8"/>
      <circle r="4" fill="#ffd23c" stroke="${INK}" stroke-width="2.4"/>
    </g>
  </g>
</svg>`;

export const ANIMALS: Animal[] = [
  { id: 'noa-rabbit', name: 'נועה הארנבת', greeting: 'שלום! אני נועה הארנבת', favourite: 'orange-juice', art: rabbit },
  { id: 'mitsi-cat', name: 'מיצי החתולה', greeting: 'היי! אני מיצי החתולה', favourite: 'milk', art: cat },
  { id: 'dubi-bear', name: 'דובי הדוב', greeting: 'שלום שלום! אני דובי הדוב', favourite: 'chocolate-cake', art: bear },
  { id: 'popi-panda', name: 'פופי הפנדה', greeting: 'היי היי! אני פופי הפנדה', favourite: 'croissant', art: panda },
  { id: 'shuli-fox', name: 'שולי השועלה', greeting: 'שלום! אני שולי השועלה', favourite: 'hot-chocolate', art: fox },
  { id: 'tuli-turtle', name: 'טולי הצבה', greeting: 'שלום! אני טולי הצבה, הגעתי לאט אבל בטוח', favourite: 'pancakes', art: turtle },
];

/** ציפי הציפור, the little waitress who carries the tray to the table. */
export const WAITRESS = `<svg viewBox="0 0 120 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path class="tail" d="M28 108 Q8 118 6 132 Q24 132 36 120 Z" fill="#5aa7d6" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path class="leg leg-l" d="M52 118 L50 134 M44 134 L56 134" stroke="#e07a4e" stroke-width="4.4" stroke-linecap="round" fill="none"/>
  <path class="leg leg-r" d="M70 118 L72 134 M66 134 L78 134" stroke="#e07a4e" stroke-width="4.4" stroke-linecap="round" fill="none"/>
  <ellipse cx="60" cy="86" rx="34" ry="38" fill="#8ecdf0" stroke="${INK}" stroke-width="4"/>
  <path d="M34 76 Q60 62 86 76 L82 116 Q60 126 38 116 Z" fill="#ffffff" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>
  <path d="M34 76 Q60 88 86 76" fill="none" stroke="#f2a7bb" stroke-width="5"/>
  <circle cx="60" cy="100" r="6" fill="#ffd9e8" stroke="${INK}" stroke-width="2.6"/>
  <path class="wing wing-l" d="M30 74 Q10 86 18 104 Q34 104 38 88 Z" fill="#5aa7d6" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path class="wing wing-r" d="M88 70 Q108 60 112 44 Q96 40 86 56 Z" fill="#5aa7d6" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <g class="head">
    <circle cx="60" cy="38" r="27" fill="#a8dcf7" stroke="${INK}" stroke-width="4"/>
    <path d="M48 16 Q52 4 62 8 Q58 16 64 20" fill="none" stroke="#5aa7d6" stroke-width="5" stroke-linecap="round"/>
    <circle cx="50" cy="36" r="4" fill="${INK}"/>
    <circle cx="72" cy="36" r="4" fill="${INK}"/>
    <circle cx="51.4" cy="34.4" r="1.4" fill="#ffffff"/>
    <circle cx="73.4" cy="34.4" r="1.4" fill="#ffffff"/>
    <path d="M54 44 L70 44 L62 54 Z" fill="#ffb84d" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="42" cy="47" r="6" fill="#ffd9e8"/>
    <circle cx="80" cy="47" r="6" fill="#ffd9e8"/>
    <g transform="translate(84 18)">
      <path d="M0 0 L-12 -8 Q-16 0 -12 8 Z M0 0 L12 -8 Q16 0 12 8 Z" fill="#ff8fab" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <circle r="4" fill="#e2543e" stroke="${INK}" stroke-width="2.4"/>
    </g>
  </g>
</svg>`;
