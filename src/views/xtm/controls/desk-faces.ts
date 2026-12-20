/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The faces of the MXL (Media eXchange Layer) desk clock, one for each country of the console's language (user, 2026-12-19: "for the MXL I
 * want the clock face of the English to be Big Ben; Ukraine the cat clock; for the French a Paris dress watch; for the
 * Germans a cuckoo clock; for the Swiss a fine Swiss watch").
 *
 * Each face is drawn from scratch in the spirit of the thing, with no maker's name or mark on it:
 * - BIG BEN (English): the square gilded frame, the opal dial in its cast-iron tracery, radial Roman numerals.
 * - CAT (Ukrainian): a black cat clock; its eyes roll and its tail swings once a second.
 * - PARIS (French): a rectangular gold dress watch, Roman numerals, blued sword hands, a sapphire on the crown.
 * - CUCKOO (German): a carved Black Forest house, a bone dial in leaves, a pendulum and pine-cone weights; the bird
 *   comes out on the hour and the half hour.
 * - SWISS (Switzerland, any language): a fluted gold bezel, black dial, gold batons, the date under a magnifier.
 * - LEITCH (Leitch Technology): every other language: the blue LEITCH face.
 *
 * Each face uses the hand classes of desk-clock.ts (dk-h, dk-m, dk-s), centred on the origin of their group; the
 * moving parts (dk-eyes, dk-tail, dk-pend, dk-bird, dk-date) are moved by desk-clock.ts paint().
 * Used by: src/views/xtm/controls/desk-clock.ts.
 */

/** A face's key. */
export type Face = 'leitch' | 'bigben' | 'cat' | 'paris' | 'cuckoo' | 'swiss';

/** Gives the face for a language tag such as `en`, `fr-CA`, `de-CH` (document.documentElement.lang). */
export function faceOf(tag: string): Face {
  const [lang = '', country = ''] = tag.toLowerCase().split('-');
  if (country === 'ch') return 'swiss';
  return ({ en: 'bigben', uk: 'cat', fr: 'paris', de: 'cuckoo' } as Record<string, Face>)[lang] ?? 'leitch';
}

/** The name of each face, for the clock's tooltip. */
export const FACE_NAMES: Record<Face, string> = {
  leitch: 'LEITCH clock', bigben: 'The Great Clock of Westminster', cat: 'The cat clock', paris: 'A Paris dress watch',
  cuckoo: 'A Black Forest cuckoo clock', swiss: 'A Swiss watch',
};

const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const oneDecimal = (value: number) => value.toFixed(1);
/** x, y on a circle of radius r at hour-angle a (radians from 12, clockwise). */
const at = (radius: number, angle: number) => [Math.sin(angle) * radius, -Math.cos(angle) * radius] as const;
/** Ticks around a circle: n of them, from r1 to r2, every `big`th one from rBig. */
const ticks = (count: number, innerRadius: number, outerRadius: number, strokeWidth: number, colour: string, big = 0, bigInnerRadius = innerRadius, bigStrokeWidth = strokeWidth) =>
  Array.from({ length: count }, (_, index) => {
    const angle = (index * 2 * Math.PI) / count, isBig = big && index % big === 0, [innerLeft, innerTop] = at(isBig ? bigInnerRadius : innerRadius, angle), [outerLeft, outerTop] = at(outerRadius, angle);
    return `<line x1="${oneDecimal(innerLeft)}" y1="${oneDecimal(innerTop)}" x2="${oneDecimal(outerLeft)}" y2="${oneDecimal(outerTop)}" stroke="${colour}" stroke-width="${isBig ? bigStrokeWidth : strokeWidth}"/>`;
  }).join('');

/** The LEITCH face (the clock as it was). */
function leitch(): string {
  return `<circle r="49" class="dk-bezel"/><circle r="46.5" class="dk-dial"/>
    <g class="dk-ticks">${ticks(60, 42, 45, 0.9, '#fff', 5, 37, 2.2)}</g>
    <text class="dk-brand" y="-17">LEITCH</text>
    <line class="dk-h" y1="6" y2="-23"/><line class="dk-m" y1="8" y2="-35"/><line class="dk-s" y1="12" y2="-41"/>
    <circle r="2.6" class="dk-pin"/>`;
}

/** Big Ben: the gilded square, the tracery, the opal dial and radial Roman numerals; no second hand. */
function bigben(): string {
  const spandrel = (horizontalSign: number, verticalSign: number) => `<g transform="translate(${horizontalSign * 41} ${verticalSign * 41})" fill="none" stroke="#e2c46a" stroke-width="0.9">
      <circle r="4.2"/><circle r="1.6" fill="#e2c46a"/>${[0, 90, 180, 270].map((degrees) => `<circle r="2" transform="rotate(${degrees}) translate(0 -4.2)"/>`).join('')}</g>`;
  const spokes = Array.from({ length: 24 }, (_, index) => { const angle = (index * Math.PI) / 12, [innerLeft, innerTop] = at(9, angle), [outerLeft, outerTop] = at(26.5, angle); return `<line x1="${oneDecimal(innerLeft)}" y1="${oneDecimal(innerTop)}" x2="${oneDecimal(outerLeft)}" y2="${oneDecimal(outerTop)}"/>`; }).join('');
  const arcs = Array.from({ length: 24 }, (_, index) => { const angle = ((index + 0.5) * Math.PI) / 12, [pointLeft, pointTop] = at(21, angle); return `<circle cx="${oneDecimal(pointLeft)}" cy="${oneDecimal(pointTop)}" r="2.6"/>`; }).join('');
  const numerals = ROMAN.map((numeral, index) => `<text transform="rotate(${index * 30}) translate(0 -29.6)">${numeral}</text>`).join('');
  return `<rect x="-50" y="-50" width="100" height="100" rx="3" fill="#c9a646"/>
    <rect x="-47" y="-47" width="94" height="94" fill="#14213d" stroke="#8a6d22" stroke-width="1"/>
    ${spandrel(-1, -1)}${spandrel(1, -1)}${spandrel(-1, 1)}${spandrel(1, 1)}
    <circle r="44.5" fill="#c9a646"/><circle r="42" fill="#14213d"/><circle r="40.5" fill="#e9e2c8"/>
    <circle r="40.5" fill="url(#dk-opal)"/>
    <g stroke="#3a3a3a" stroke-width="0.7" fill="none">${spokes}${arcs}<circle r="9"/><circle r="26.5"/></g>
    <g fill="none" stroke="#1a1a1a"><circle r="34.5" stroke-width="0.6"/><circle r="39" stroke-width="0.6"/>${ticks(60, 37.6, 39, 0.5, '#1a1a1a')}</g>
    <g fill="#141414" font-family="'Times New Roman', Times, serif" font-size="6.4" font-weight="700" text-anchor="middle" dominant-baseline="middle">${numerals}</g>
    <g class="dk-h"><path d="M-1.3 4 L-1.3 -12 C-5 -14 -5 -19 0 -24 C5 -19 5 -14 1.3 -12 L1.3 4 Z" fill="#1d1f22" stroke="#c9a646" stroke-width="0.4"/></g>
    <g class="dk-m"><path d="M-0.9 6 L-0.9 -26 L0 -38 L0.9 -26 L0.9 6 Z" fill="#1d1f22" stroke="#c9a646" stroke-width="0.35"/><circle cy="-22" r="2.2" fill="none" stroke="#1d1f22" stroke-width="0.9"/></g>
    <circle r="2.4" fill="#c9a646" stroke="#1d1f22" stroke-width="0.5"/>`;
}

/** The cat clock: head with rolling eyes and a bow tie, the dial on its belly, the swinging tail. */
function cat(): string {
  return `<rect x="-50" y="-50" width="100" height="100" fill="#efe4c6"/>
    <g class="dk-tail" transform="translate(0 32)"><path d="M-2.5 0 C-4 8 4 10 2 17 L5 17 C7 9 -1 7 2.5 0 Z" fill="#111" stroke="none"/></g>
    <path d="M-15 32 C-19 18 -19 -2 -14 -10 L14 -10 C19 -2 19 18 15 32 Z" fill="#111"/>
    <circle cy="9" r="13" fill="#fafafa" stroke="#c8c8c8" stroke-width="0.6"/>
    <g fill="#111">${Array.from({ length: 12 }, (_, index) => { const [pointLeft, pointTop] = at(10.6, (index * Math.PI) / 6); return `<circle cx="${oneDecimal(pointLeft)}" cy="${oneDecimal(9 + pointTop)}" r="${index % 3 === 0 ? 1.1 : 0.6}"/>`; }).join('')}</g>
    <g transform="translate(0 9)">
      <g class="dk-h"><path d="M-0.9 1.5 L0 -6.5 L0.9 1.5 Z" fill="#111" stroke="none"/></g>
      <g class="dk-m"><path d="M-0.7 1.5 L0 -9.5 L0.7 1.5 Z" fill="#111" stroke="none"/></g>
      <circle r="1.1" fill="#c62828"/>
    </g>
    <path d="M-9 -11 L-15 -11 L-12 -7 Z M9 -11 L15 -11 L12 -7 Z" fill="#111"/>
    <g fill="#d32f2f"><path d="M0 -10 L-7 -14 L-7 -6 Z M0 -10 L7 -14 L7 -6 Z"/><circle cy="-10" r="1.8"/></g>
    <g fill="#fff"><circle cx="-4.5" cy="-11.5" r="0.6"/><circle cx="4.5" cy="-8.5" r="0.6"/></g>
    <path d="M-16 -30 L-13 -46 L-5 -38 Z M16 -30 L13 -46 L5 -38 Z" fill="#111"/>
    <path d="M-13.5 -36 L-12.5 -42.5 L-8.5 -38.5 Z M13.5 -36 L12.5 -42.5 L8.5 -38.5 Z" fill="#f2a7b6"/>
    <ellipse cy="-27" rx="17" ry="14" fill="#111"/>
    <g fill="#fff"><ellipse cx="-6.5" cy="-30" rx="5" ry="6"/><ellipse cx="6.5" cy="-30" rx="5" ry="6"/></g>
    <g class="dk-eyes" fill="#111"><ellipse cx="-6.5" cy="-29.5" rx="2.4" ry="3.8"/><ellipse cx="6.5" cy="-29.5" rx="2.4" ry="3.8"/></g>
    <ellipse cy="-20" rx="7.5" ry="4.2" fill="#fff"/>
    <path d="M-1.6 -23.4 L1.6 -23.4 L0 -21.6 Z" fill="#f48fb1"/>
    <path d="M-4.5 -19.6 Q0 -16.6 4.5 -19.6" fill="none" stroke="#111" stroke-width="0.8"/>
    <g stroke="#bbb" stroke-width="0.45"><line x1="-8" y1="-21" x2="-19" y2="-23"/><line x1="-8" y1="-19.5" x2="-19" y2="-18.5"/><line x1="8" y1="-21" x2="19" y2="-23"/><line x1="8" y1="-19.5" x2="19" y2="-18.5"/></g>`;
}

/** The Paris dress watch: a gold rectangle, brancards, Roman numerals on a railroad track, blued sword hands. */
function paris(): string {
  // the numerals stand on the rays of the hours where they meet a rectangle (half 17 × 28)
  const numerals = ROMAN.map((numeral, index) => {
    const angle = (index * Math.PI) / 6, sine = Math.sin(angle), negativeCosine = -Math.cos(angle), reach = Math.min(17 / Math.abs(sine || 1e-9), 28 / Math.abs(negativeCosine || 1e-9));
    return `<text x="${oneDecimal(sine * reach)}" y="${oneDecimal(negativeCosine * reach)}" transform="scale(0.72 1)" transform-origin="${oneDecimal(sine * reach)} ${oneDecimal(negativeCosine * reach)}">${numeral}</text>`;
  }).join('');
  return `<rect x="-50" y="-50" width="100" height="100" fill="#121212"/>
    <rect x="-14" y="-50" width="28" height="8" fill="#3b2a1a"/><rect x="-14" y="42" width="28" height="8" fill="#3b2a1a"/>
    <rect x="-33" y="-45" width="66" height="90" rx="5" fill="url(#dk-gold)" stroke="#7a5a1c" stroke-width="0.8"/>
    <rect x="-27" y="-39" width="54" height="78" rx="2" fill="#f6f1e3" stroke="#b08d3e" stroke-width="0.6"/>
    <circle cx="35.5" cy="0" r="3.4" fill="url(#dk-gold)" stroke="#7a5a1c" stroke-width="0.5"/><circle cx="37.6" cy="0" r="1.8" fill="#2246c8"/>
    <g fill="none" stroke="#222" stroke-width="0.4"><rect x="-23" y="-35" width="46" height="70"/><rect x="-21.4" y="-33.4" width="42.8" height="66.8"/></g>
    <g fill="#1b1b1b" font-family="'Times New Roman', Times, serif" font-size="7.6" text-anchor="middle" dominant-baseline="middle">${numerals}</g>
    <text y="15" fill="#333" font-family="'Times New Roman', Times, serif" font-size="3.4" letter-spacing="1" text-anchor="middle">PARIS</text>
    <g class="dk-h"><path d="M-1.6 3 L-1.2 -12 L0 -16 L1.2 -12 L1.6 3 Z" fill="#23399a" stroke="none"/></g>
    <g class="dk-m"><path d="M-1.1 3 L-0.8 -23 L0 -28 L0.8 -23 L1.1 3 Z" fill="#23399a" stroke="none"/></g>
    <circle r="1.4" fill="#23399a"/>`;
}

/** The cuckoo clock: the carved house, leaves on the roof and round the dial, the door and its bird, the pendulum and weights. */
function cuckoo(): string {
  const leaves = (count: number, radius: number, centreTop: number) => Array.from({ length: count }, (_, index) => {
    const angle = (index * 2 * Math.PI) / count, [pointLeft, pointTop] = at(radius, angle);
    return `<ellipse cx="${oneDecimal(pointLeft)}" cy="${oneDecimal(centreTop + pointTop)}" rx="2.2" ry="4.4" transform="rotate(${oneDecimal((angle * 180) / Math.PI + 30)} ${oneDecimal(pointLeft)} ${oneDecimal(centreTop + pointTop)})"/>`;
  }).join('');
  const numerals = ROMAN.map((numeral, index) => `<text transform="translate(0 4) rotate(${index * 30}) translate(0 -11.2)">${numeral}</text>`).join('');
  const cone = (pointLeft: number) => `<line x1="${pointLeft}" y1="30" x2="${pointLeft}" y2="38" stroke="#9a8a6a" stroke-width="0.5" stroke-dasharray="0.8 0.6"/>
      <ellipse cx="${pointLeft}" cy="44" rx="3.4" ry="6" fill="#6b4320"/><path d="M${pointLeft - 3} 41 L${pointLeft + 3} 41 M${pointLeft - 3.3} 44 L${pointLeft + 3.3} 44 M${pointLeft - 2.8} 47 L${pointLeft + 2.8} 47" stroke="#3d240f" stroke-width="0.6"/>`;
  return `<rect x="-50" y="-50" width="100" height="100" fill="#d8cdb4"/>
    ${cone(-12)}${cone(12)}
    <g class="dk-pend" transform="translate(0 28)"><line y2="14" stroke="#7a5a2a" stroke-width="0.8"/><path d="M0 12 C-4 14 -4 20 0 22 C4 20 4 14 0 12 Z" fill="#5a3a18"/></g>
    <rect x="-32" y="-20" width="64" height="50" rx="2" fill="#7a4d26" stroke="#3d240f" stroke-width="0.8"/>
    <g stroke="#5c3818" stroke-width="0.4">${[-24, -12, 0, 12, 24].map((pointLeft) => `<line x1="${pointLeft}" y1="-19" x2="${pointLeft + 3}" y2="29"/>`).join('')}</g>
    <path d="M-28 -20 L0 -38 L28 -20 Z" fill="#8a5a2e" stroke="#3d240f" stroke-width="0.6"/>
    <rect x="-6" y="-33" width="12" height="11" fill="#2a160a"/>
    <g class="dk-bird"><path d="M-3 -26 C-3 -31 3 -31 3 -27 L6 -27.5 L3 -25.5 C3 -23 -3 -23 -3 -26 Z" fill="#c98a2a"/><circle cx="1" cy="-28" r="0.6" fill="#111"/></g>
    <g class="dk-door" transform-origin="-6 -27.5"><rect x="-6" y="-33" width="6" height="11" fill="#6b4320" stroke="#3d240f" stroke-width="0.4"/><rect x="0" y="-33" width="6" height="11" fill="#6b4320" stroke="#3d240f" stroke-width="0.4"/></g>
    <path d="M-48 -14 L0 -47 L48 -14 L42 -14 L0 -42 L-42 -14 Z" fill="#3b2412"/>
    <g fill="#4d6b2e">${[-40, -30, -20, -10, 10, 20, 30, 40].map((pointLeft) => { const pointTop = -14 - (48 - Math.abs(pointLeft)) * 0.69; return `<ellipse cx="${pointLeft}" cy="${oneDecimal(pointTop + 2)}" rx="2.4" ry="4.6" transform="rotate(${pointLeft < 0 ? -55 : 55} ${pointLeft} ${oneDecimal(pointTop + 2)})"/>`; }).join('')}</g>
    <g fill="#5a3a18"><circle cy="-47" r="3"/><path d="M-6 -49 Q0 -56 6 -49 Q0 -52 -6 -49 Z"/></g>
    <g fill="#4a3216" stroke="#2c1c0a" stroke-width="0.3">${leaves(16, 19.5, 4)}</g>
    <circle cy="4" r="15.5" fill="#efe3c4" stroke="#5c3818" stroke-width="0.8"/>
    <g fill="#2a1a0c" font-family="'Times New Roman', Times, serif" font-size="4" font-weight="700" text-anchor="middle" dominant-baseline="middle">${numerals}</g>
    <g transform="translate(0 4)">
      <g class="dk-h"><path d="M-0.8 2 L-0.8 -5 C-3 -6 -2 -9 0 -9.5 C2 -9 3 -6 0.8 -5 L0.8 2 Z" fill="#1a1008" stroke="none"/></g>
      <g class="dk-m"><path d="M-0.6 2 L-0.6 -9 C-2 -10 -1.5 -12 0 -13.5 C1.5 -12 2 -10 0.6 -9 L0.6 2 Z" fill="#1a1008" stroke="none"/></g>
      <circle r="1.2" fill="#1a1008"/>
    </g>`;
}

/** The Swiss watch: lugs and a strap, a fluted gold bezel, black dial, gold batons, the date under its magnifier. */
function swiss(): string {
  const fluting = Array.from({ length: 72 }, (_, index) => { const angle = (index * Math.PI) / 36, [innerLeft, innerTop] = at(37.5, angle), [outerLeft, outerTop] = at(43, angle); return `<line x1="${oneDecimal(innerLeft)}" y1="${oneDecimal(innerTop)}" x2="${oneDecimal(outerLeft)}" y2="${oneDecimal(outerTop)}"/>`; }).join('');
  const batons = Array.from({ length: 12 }, (_, index) => index === 3 ? '' : index === 0
    ? `<rect x="-3.4" y="-34" width="2.6" height="8" fill="#e8c76a"/><rect x="0.8" y="-34" width="2.6" height="8" fill="#e8c76a"/>`
    : `<g transform="rotate(${index * 30})"><rect x="-1.4" y="-34" width="2.8" height="7.5" fill="#e8c76a"/><rect x="-0.7" y="-33.2" width="1.4" height="5.8" fill="#eef6e8"/></g>`).join('');
  return `<rect x="-50" y="-50" width="100" height="100" fill="#121212"/>
    <rect x="-17" y="-50" width="34" height="100" fill="#22272e"/>
    <rect x="-22" y="-47" width="44" height="12" rx="3" fill="url(#dk-gold)"/><rect x="-22" y="35" width="44" height="12" rx="3" fill="url(#dk-gold)"/>
    <rect x="42" y="-4" width="6" height="8" rx="1.5" fill="url(#dk-gold)"/>
    <circle r="44" fill="url(#dk-gold)"/><g stroke="#8a6a20" stroke-width="0.9">${fluting}</g>
    <circle r="37" fill="#c9a646"/><circle r="35.5" fill="#0c0f14"/>
    ${ticks(60, 34, 35.4, 0.4, '#d9dde2')}
    ${batons}
    <rect x="21" y="-3.6" width="9" height="7.2" fill="#fafafa"/><text class="dk-date" x="25.5" y="0.4" fill="#111" font-family="Helvetica, Arial, sans-serif" font-size="5.6" font-weight="700" text-anchor="middle" dominant-baseline="middle">1</text>
    <rect x="19.5" y="-5" width="12" height="10" rx="2.5" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.35)" stroke-width="0.4"/>
    <text y="-16" fill="#e8c76a" font-family="Helvetica, Arial, sans-serif" font-size="3.6" font-weight="700" letter-spacing="1" text-anchor="middle">GENÈVE</text>
    <text y="31.5" fill="#d9dde2" font-family="Helvetica, Arial, sans-serif" font-size="2.2" letter-spacing="0.8" text-anchor="middle">SWISS MADE</text>
    <g class="dk-h"><path d="M-2 4 L-2 -17 L0 -20 L2 -17 L2 4 Z" fill="#e8c76a" stroke="none"/><rect x="-0.9" y="-17" width="1.8" height="11" fill="#eef6e8" stroke="none"/></g>
    <g class="dk-m"><path d="M-1.5 5 L-1.5 -28 L0 -31 L1.5 -28 L1.5 5 Z" fill="#e8c76a" stroke="none"/><rect x="-0.7" y="-28" width="1.4" height="20" fill="#eef6e8" stroke="none"/></g>
    <g class="dk-s"><line y1="7" y2="-33" stroke="#e8c76a" stroke-width="0.6"/><circle cy="-22" r="1.6" fill="#eef6e8" stroke="#e8c76a" stroke-width="0.5"/></g>
    <circle r="1.8" fill="#e8c76a"/>`;
}

const DEFINITIONS = `<defs>
  <linearGradient id="dk-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4dc8e"/><stop offset="0.45" stop-color="#c9a646"/><stop offset="1" stop-color="#8a6a20"/></linearGradient>
  <radialGradient id="dk-opal" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#fffbe8" stop-opacity="0.85"/><stop offset="1" stop-color="#d8cfae" stop-opacity="0"/></radialGradient>
</defs>`;

const DRAW: Record<Face, () => string> = { leitch, bigben, cat, paris, cuckoo, swiss };

/** Gives the SVG (Scalable Vector Graphics) of a face, with the glass over it. */
export function faceSvg(face: Face): string {
  return `<svg viewBox="-50 -50 100 100" aria-hidden="true" class="dk-face dk-face-${face}">${DEFINITIONS}${DRAW[face]()}
    <ellipse class="dk-glass" cx="-12" cy="-20" rx="26" ry="13" transform="rotate(-28)"/></svg>`;
}

/**
 * Gives a face's dial without its hands or glass, to draw behind another clock's own hands (the M752C-D desk clock in
 * the CLOCKS view, Studio-Clock web/desk.ts). Why: the clocks in the CLOCKS view wear the same faces in MXL.
 */
export function faceDial(face: Face): string {
  const body = DRAW[face]().replace(/<g class="dk-[hms]">(?:(?!<g)[\s\S])*?<\/g>/g, '').replace(/<line class="dk-[hms]"[^>]*\/>/g, '');
  return `${DEFINITIONS}${body}`;
}
