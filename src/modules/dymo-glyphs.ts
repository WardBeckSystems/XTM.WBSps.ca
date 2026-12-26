/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The letters of the MYDO embossed label, each one an SVG (Scalable Vector Graphics) symbol.
 *
 * Why: the user asked for it (user, 2026-12-10: "SVG this individually for the embossed dymo", "this is the mydo").
 *
 * Each glyph is a single-stroke path on an 8 × 12 cap grid: the rounded industrial capitals, figures and marks of the
 * wheel. The letter is pressed up out of the vinyl as a tube. The reference scans show bright rims on each side and a
 * crown between them that is only a little whiter than the tape. So each symbol has these layers:
 * - a shadow below,
 * - a white rim where the plastic stretched,
 * - a core in the colour of the tape, made whiter and with grit,
 * - a thin light on the top-left edge.
 *
 * The page has one hidden sprite with one <symbol> for each glyph that a tape shows (`#dy-<code>`). Each letter of a tape is a <use>
 * of its symbol (masking-tape.ts letters()), so a rack of tapes stays light. The tape sets the colours as CSS (Cascading Style Sheets) custom
 * properties (--dy-rim, --dy-core, --dy-shade, --dy-hi: masking-tape.css). These properties go into the <use> copies.
 *
 * Why a separate file: it holds only the glyph data and the sprite. Used by: masking-tape.ts.
 */

/** The path of O. Why: O and Q share it. The grid is x 0 … 8, y 0 (cap) … 12 (baseline). */
const OVAL_GLYPH = 'M3.5 0H4.5Q8 0 8 3.5V8.5Q8 12 4.5 12H3.5Q0 12 0 8.5V3.5Q0 0 3.5 0Z';
/** The path of P. Why: P and R share it. */
const STEM_AND_BOWL_GLYPH = 'M0 12V0H4.8Q8 0 8 3.25Q8 6.5 4.8 6.5H0';
/** Gives a dot at (x, y): a very short stroke. Why: many marks (. : ; ! ? %) have dots. */
const DOT = (left: number, top: number) => `M${left} ${top}v.25`;
/** The strokes of each glyph, by character. Why: the sprite makes one symbol for each entry. */
export const DYMO_GLYPHS: Record<string, string> = {
  A: 'M0 12L4 0L8 12M1.4 7.8H6.6',
  B: 'M0 12V0H4.6Q7.6 0 7.6 3Q7.6 6 4.6 6H0M4.6 6Q8 6 8 9Q8 12 4.6 12H0',
  C: 'M8 2Q7.2 0 4.5 0H3.5Q0 0 0 3.5V8.5Q0 12 3.5 12H4.5Q7.2 12 8 10',
  D: 'M0 0H4Q8 0 8 4V8Q8 12 4 12H0Z',
  E: 'M8 0H0V12H8M0 6H6',
  F: 'M8 0H0V12M0 6H6',
  G: 'M8 2Q7.2 0 4.5 0H3.5Q0 0 0 3.5V8.5Q0 12 3.5 12H4.8Q8 12 8 8.8V6.5H4.6',
  H: 'M0 0V12M8 0V12M0 6H8',
  I: 'M4 0V12',
  J: 'M7 0V8.5Q7 12 3.5 12Q0.6 12 0 9.4',
  K: 'M0 0V12M8 0L0 7.2M2.7 4.9L8 12',
  L: 'M0 0V12H8',
  M: 'M0 12V0L4 7.4L8 0V12',
  N: 'M0 12V0L8 12V0',
  'Ñ': 'M0 12V0L8 12V0M2.2 -1.3H5.8',
  O: OVAL_GLYPH,
  P: STEM_AND_BOWL_GLYPH,
  Q: `${OVAL_GLYPH}M5 8.8L8.2 12.6`,
  R: `${STEM_AND_BOWL_GLYPH}M4.4 6.5L8 12`,
  S: 'M7.8 2Q7 0 4 0Q0.4 0 0.4 3Q0.4 5.6 4 6Q8 6.4 8 9Q8 12 4 12Q1 12 0 10',
  T: 'M0 0H8M4 0V12',
  U: 'M0 0V8.5Q0 12 3.5 12H4.5Q8 12 8 8.5V0',
  V: 'M0 0L4 12L8 0',
  W: 'M0 0L1.9 12L4 4L6.1 12L8 0',
  X: 'M0 0L8 12M8 0L0 12',
  Y: 'M0 0L4 6.2L8 0M4 6.2V12',
  Z: 'M0 0H8L0 12H8',
  0: 'M3.6 0H4.4Q7.6 0 7.6 3.5V8.5Q7.6 12 4.4 12H3.6Q0.4 12 0.4 8.5V3.5Q0.4 0 3.6 0Z',
  1: 'M1.4 2.6L5 0V12',
  2: 'M0.3 2.4Q1 0 4 0Q8 0 8 3.4Q8 5.6 5.4 7.2L0 12H8',
  3: 'M0.6 0H7.6L3.6 5Q8 5 8 8.5Q8 12 4 12Q1 12 0 10',
  4: 'M6 12V0L0 8.4H8',
  5: 'M7.6 0H1L0.5 5.4Q2 4.6 4 4.6Q8 4.6 8 8.3Q8 12 4 12Q1 12 0 10',
  6: 'M7 0.9Q6 0 4 0Q0 0 0 5V8.5Q0 12 4 12Q8 12 8 8.4Q8 4.8 4 4.8Q0 4.8 0 8.2',
  7: 'M0 0H8L3 12',
  8: 'M4 5.6Q0.8 5.6 0.8 2.8Q0.8 0 4 0Q7.2 0 7.2 2.8Q7.2 5.6 4 5.6Q0 5.6 0 8.8Q0 12 4 12Q8 12 8 8.8Q8 5.6 4 5.6Z',
  9: 'M1 11.1Q2 12 4 12Q8 12 8 7V3.5Q8 0 4 0Q0 0 0 3.6Q0 7.2 4 7.2Q8 7.2 8 3.8',
  '.': DOT(4, 11.75),
  ',': 'M4.4 11L3.6 13.6',
  "'": 'M4 0V2.6',
  '"': 'M2.8 0V2.6M5.2 0V2.6',
  '/': 'M7 0L1 12',
  '\\': 'M1 0L7 12',
  '-': 'M1.5 6.5H6.5',
  '_': 'M0 12.8H8',
  '+': 'M4 3V10M0.5 6.5H7.5',
  '=': 'M1 4.5H7M1 8.5H7',
  ':': `${DOT(4, 3.5)}${DOT(4, 11.75)}`,
  ';': `${DOT(4, 3.5)}M4.4 11L3.6 13.6`,
  '!': `M4 0V8${DOT(4, 11.75)}`,
  '¡': `${DOT(4, 0)}M4 4V12`,
  '?': `M0.6 2.4Q1.2 0 4 0Q7.6 0 7.6 3Q7.6 5.6 4 6.6V8.4${DOT(4, 11.75)}`,
  '(': 'M5.6 0Q2.4 3 2.4 6Q2.4 9 5.6 12',
  ')': 'M2.4 0Q5.6 3 5.6 6Q5.6 9 2.4 12',
  '<': 'M7 2L1 6.5L7 11',
  '>': 'M1 2L7 6.5L1 11',
  '#': 'M2.6 0L1.6 12M6.4 0L5.4 12M0 4H8M0 8H8',
  '*': 'M4 2V9M1 3.8L7 7.2M7 3.8L1 7.2',
  '|': 'M4 -0.5V12.5',
  '%': `M7.4 0L0.6 12${DOT(1.4, 1.6)}${DOT(6.6, 10.4)}`,
  '&': 'M8 12L1.6 4.4Q0.8 3.4 0.8 2.6Q0.8 0 3.4 0Q6 0 6 2.4Q6 4.4 3 6.2Q0 8 0 9.4Q0 12 3.4 12Q6 12 8 8.4',
};

/** Gives the hexadecimal code point of a character, for the symbol id. */
const code = (character: string) => character.codePointAt(0)!.toString(16);
/** Gives the upper case of a character, as the wheel has it. Why: the wheel has capitals only. */
const up = (character: string) => (character === 'ñ' ? 'Ñ' : character === '¡' ? character : character.toUpperCase());
/** Gives the symbol id of a letter, or '' when the wheel does not have the letter (it stays text); the sprite gets that
 *  letter's symbol with its first use. Why: masking-tape.ts letters() uses it. All 60 symbols at launch were near 370
 *  elements for the few letters that the tapes show (XTM (Ward-Beck XTM console) issue 292). */
export const dymoId = (character: string): string => {
  const glyph = up(character);
  if (!DYMO_GLYPHS[glyph]) return '';
  const definitions = document.querySelector('#dymo-sprite defs');
  if (definitions && !used.has(glyph)) definitions.insertAdjacentHTML('beforeend', symbol(glyph, widen(DYMO_GLYPHS[glyph])));
  used.add(glyph);
  return `dy-${code(glyph)}`;
};
/** The letters that a tape has shown: their symbols are in the sprite, or go in when the sprite is made. */
const used = new Set<string>();

/** The horizontal scale of the glyphs. Why: the letters of the wheel are wide and round (the reference scans). */
const WIDE = 1.12;
/** Makes a glyph path wider: it scales the x of each absolute M / L / Q point and of each H. V and v are heights, so they stay. */
const widen = (path: string): string => path.replace(/([MLQH])([^MLQHVZvz]*)/g, (_, command: string, numbers: string) => {
  const values = numbers.trim().split(/[\s,]+|(?=-)/).filter(Boolean).map(Number);
  return command + values.map((value, valueIndex) => +(command === 'H' || valueIndex % 2 === 0 ? value * WIDE : value).toFixed(3)).join(' ');
});
/** The viewBox of each glyph: the cap grid, with space around it for the stroke, the light and the shadow. */
export const DYMO_VIEW = '-2.2 -2.2 13.4 16.8';

/** Gives the <symbol> of one glyph with its four layers. Why: dymoDefinitions makes the sprite from these symbols. */
function symbol(character: string, path: string): string {
  // The layers: the shadow (down and right), the white rim, the whiter core with grit, the light on the top left.
  return `<symbol id="dy-${code(character)}" viewBox="${DYMO_VIEW}"><g fill="none" stroke-linecap="round" stroke-linejoin="round">`
    + `<path d="${path}" transform="translate(.6 .75)" style="stroke:var(--dy-shade);stroke-width:2.9"/>`
    + `<path d="${path}" style="stroke:var(--dy-rim);stroke-width:2.6"/>`
    + `<path d="${path}" filter="url(#dy-grit)" style="stroke:var(--dy-core);stroke-width:1.15"/>`
    + `<path d="${path}" transform="translate(-.32 -.32)" style="stroke:var(--dy-hi);stroke-width:.45"/></g></symbol>`;
}

/** True after the sprite is in the page. */
let made = false;
/** Puts the sprite in the page one time, when the first tape draws. Why: each <use> of a letter needs the sprite. */
export function ensureDymoSprite(): void {
  if (made || typeof document === 'undefined' || !document.body) return;
  made = true;
  if (document.getElementById('dymo-sprite')) return;
  const box = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  box.id = 'dymo-sprite';
  box.setAttribute('aria-hidden', 'true');
  box.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
  box.innerHTML = dymoDefinitions(); // an <svg> element’s innerHTML: its symbols are SVG (Scalable Vector Graphics) elements
  document.body.prepend(box);
}

/** Gives the inside of the sprite: the grit filter and one symbol for each letter used so far. Why: ensureDymoSprite puts it into the sprite. */
export function dymoDefinitions(): string {
  // The grit: the wheel made the plastic of the core whiter, but not evenly. The filter cuts specks out of it.
  return '<defs><filter id="dy-grit" x="-20%" y="-20%" width="140%" height="140%">'
    + '<feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="7" result="n"/>'
    + '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.75" result="m"/>'
    + '<feComposite in="SourceGraphic" in2="m" operator="in"/></filter>'
    + [...used].map((glyph) => symbol(glyph, widen(DYMO_GLYPHS[glyph]))).join('') + '</defs>';
}
