/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Draws text as a 5 × 7 dot matrix in SVG (Scalable Vector Graphics) (the VFD (Vacuum Fluorescent Display) and the red, green and yellow dot screens).
 *
 * Why: all dot screens of the XTM (Ward-Beck XTM console) and the module faces use one drawing, one cache and one language change.
 * Used by: views/xtm-view.ts, views/xtm/runtime/vfd.ts, views/xtm/lib/dot-name.ts, dot-keyboard.ts, dot-step.ts,
 * modules/deep-panel.ts, styleguide/controls.ts, and the faces of COMS, Sprockets and Scanalyzers.
 */
import { dotGlyph } from './font-5x7';
import { rosettaDots, onLanguage } from '../../../../SUB MODULE - Rosetta.WBSps.ca/web/rosetta';
import { escapeMarkup } from '../../../core/escape-markup';

/**
 * Gives the SVG of a line of text in dots at x, y with the dot pitch.
 *
 * Why: the dots of one colour are one <path> (each dot is a zero-length stroke with round caps), not one <circle> for
 * each dot. A screen of eight characters was 280 elements, and the screens of the console came to 250 000 (1.5 GB for
 * a tab, 2026-12-05). The path keeps fill="<colour>", so the [fill="…"] selectors of the themes still match it (they
 * set stroke and stroke-width).
 */
export function renderDotMatrix(text: string, left: number, top: number, pitch: number, onColor: string, offColor: string, tall = 1, rf = 0.38): string {
  // The group keeps the English text and the position, so that a language change draws it again at the same place (below).
  const at = escapeMarkup(JSON.stringify([text, left, top, pitch, onColor, offColor, tall, rf]));
  // --dm-ink and --dm-wide: a window in error or offline draws its bits inverted with them (css/components/function-colours.css).
  const inverted = escapeMarkup(`--dm-ink:${onColor};--dm-wide:${(2 * rf * pitch * DOT_MATRIX_LIT).toFixed(2)}px${/^#0[0-9a-f]/i.test(onColor) ? ';--dm-paper:#dfe6e2' : ''}`);
  return `<g class="dm-text" style="${inverted}" data-dm="${at}">${dotsOf(text, left, top, pitch, onColor, offColor, tall, rf)}</g>`;
}

/**
 * The cheat of the small screens (user, 2026-12-12: "cheat them a bit taller and spaced out so we see the dots"): rows
 * 1.25 pitches apart, dots of radius 0.3 pitch (not 0.38), so a shrunk screen still shows dots with dark between them.
 * A screen drawn with them is 9.1 tall (not 7.6) for its 7 rows. Why: dot-name.ts and the COMS faces draw with them.
 */
export const DOT_MATRIX_TALL = 1.25;
export const DOT_MATRIX_RADIUS = 0.3;

/**
 * The cache of drawn lines of dots. The key is the text as it shows (after the language), so a language change
 * draws again.
 * Why: #66, each TAP poll drew the dots of the same screens again, hundreds for each poll.
 */
const dotsDrawn = new Map<string, string>();
/**
 * The short forms of key labels. The dot matrix always has a fixed width (user, 2026-12-06: "the dot matrix is a
 * fixed width always"; this replaces the squeeze of 2026-12-05, "cheat this to fit"). Each character has the same
 * cell everywhere and is never narrower. A name that is longer than its screen shows its start and scrolls (when
 * selected). A key label gets a shorter form instead (fitDots).
 */
const SHORT_FORMS: [RegExp, string][] = [
  // French words that a short screen cannot hold (user, 2026-12-24): `AUCUN TAP` reads `PAS TAP`, `PARTIE` reads `ABS`.
  [/^AUCUNE?$/, 'PAS'], [/^PARTIE?$/, 'ABS'],
  [/^PROFESSIONAL$/, 'PRO'], [/^CONSUMER$/, 'CONSMR'], [/^NON-AUDIO$/, 'NONAUD'], [/^SAME AS A$/, 'SAME A'],
  [/^PHASE ?180$/, 'PH 180'], [/^INVALID$/, 'INVAL'], [/^(\d+(?:\.\d+)?) KHZ$/, '$1K'], [/^(\d+) HZ$/, '$1HZ'],
];

/**
 * Gives `text` in at most `columns` dot-matrix cells, never squeezed. It tries a known short form, then removes the
 * spaces, then the inner vowels, then cuts the text.
 * Why: a key label must fit its key and stay readable.
 */
export function fitDots(text: string, columns: number): string {
  let cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= columns) return cleaned;
  for (const [pattern, replacement] of SHORT_FORMS) if (pattern.test(cleaned.toUpperCase())) { const shortened = cleaned.toUpperCase().replace(pattern, replacement); if (shortened.length <= columns) return shortened; }
  if (cleaned.replace(/ /g, '').length <= columns) return cleaned.replace(/ /g, '');
  cleaned = cleaned.replace(/ /g, '');
  while (cleaned.length > columns) {
    const vowelIndex = cleaned.slice(1).search(/[AEIOU](?=.)/i);
    if (vowelIndex < 0) break;
    cleaned = cleaned.slice(0, vowelIndex + 1) + cleaned.slice(vowelIndex + 2);
  }
  return cleaned.slice(0, columns);
}

/** Gives the dots of a line from the cache, or draws them. Why: the cache holds at most about 4000 lines, then clears. */
function dotsOf(text: string, left: number, top: number, pitch: number, onColor: string, offColor: string, tall = 1, rf = 0.38): string {
  const key = `${rosettaDots(text)}|${text.length}|${left}|${top}|${pitch}|${onColor}|${offColor}|${tall}|${rf}`;
  let paths = dotsDrawn.get(key);
  if (paths === undefined) {
    if (dotsDrawn.size > 4000) dotsDrawn.clear();
    paths = drawDots(text, left, top, pitch, onColor, offColor, tall, rf);
    dotsDrawn.set(key, paths);
  }
  return paths;
}
/** Draws the dots of a line: one path for each colour. Why: dotsOf calls it when the cache does not have the line. */
function drawDots(text: string, left: number, top: number, pitch: number, onColor: string, offColor: string, tall = 1, rf = 0.38): string {
  const pathsByColour: Record<string, string> = {};
  // The dots of the column between two characters. They show only where the window is inverted, so that the field has no dark bars.
  let gaps = '';
  // The cells of a screen are fixed (user, 2026-12-24: "8 wide.... how is 4 and 5 there?": GONE became PARTIE on a
  // 4-cell row, with smaller dots than the row above). A translation longer than the cells is shortened (fitDots), and
  // every row keeps the same cells.
  const cells = text.length;
  text = rosettaDots(text);
  if (cells && text.length > cells) text = fitDots(text, cells).padEnd(cells);
  for (let ci = 0; ci < text.length; ci++) {
    const char = text[ci] ?? ' ';
    const glyph = dotGlyph(char);
    const cx = left + ci * pitch * 6.2;
    if (ci < text.length - 1 && offColor !== 'transparent') for (let row = 0; row < 7; row++) gaps += `M${(cx + 5.1 * pitch).toFixed(1)} ${(top + row * pitch * tall).toFixed(2)}h0.01`;
    for (let row = 0; row < 7; row++) {
      const rowBits = glyph[row] ?? 0;
      for (let column = 0; column < 5; column++) {
        const colour = (rowBits >> (4 - column)) & 1 ? onColor : offColor;
        // h0.01, not h0: under CSS (Cascading Style Sheets) zoom (the router's fitted parts) Firefox and Safari smear a zero-length round cap into
        // a streak (user, 2026-12-17: "sometimes in firefox and safari it shadowes weirdly"); a hundredth is unseen.
        pathsByColour[colour] = (pathsByColour[colour] ?? '') + `M${(cx + column * pitch).toFixed(1)} ${(top + row * pitch * tall).toFixed(2)}h0.01`;
      }
    }
  }
  return dotPaths(pathsByColour, pitch * rf, onColor) + (gaps && `<path class="dm-gap" fill="none" stroke="none" stroke-linecap="round" d="${gaps}"/>`)
    + (offColor !== 'transparent' && offColor !== 'none' ? leadDots(left, top, pitch, onColor, tall, rf) : '');
}

/** How many columns of dots the sign `:` takes left of the first cell: one of dots, one blank (XTM #428). */
export const DOT_MATRIX_LEAD_COLUMNS = 2;

/**
 * Gives the sign `:` of a window that can be changed (XTM #428): two lit dots in a column of their own, two columns left
 * of the first cell at `left`. It is in each line of a screen from the first draw, hidden; src/app/editable-screens.ts
 * shows it and makes the view box wider (css/components/dot-name.css).
 *
 * Why: the `:` of the font takes a whole cell, which costs one letter in each window. This sign costs no letter. It is
 * drawn and never typed, so it is in no name, no tooltip and no text for a screen reader. It is in the first draw
 * because an element that comes later stops the update in place of a module (src/modules/patch-in-place.ts).
 */
export function leadDots(left: number, top: number, pitch: number, onColor: string, tall = 1, rf = 0.38): string {
  const column = (left - DOT_MATRIX_LEAD_COLUMNS * pitch).toFixed(1);
  const dots = [2, 4].map((row) => `M${column} ${(top + row * pitch * tall).toFixed(2)}h0.01`).join('');
  return `<path class="dm-dots dm-lit dm-lead" fill="${onColor}" stroke="${onColor}" stroke-width="${(2 * pitch * rf * DOT_MATRIX_LIT).toFixed(2)}" stroke-linecap="round" d="${dots}"/>`;
}

/**
 * How much larger a lit dot is than an unlit one. Why: small spaced dots read dim; a lit LED is bright at all times,
 * not only under the pointer (user, 2026-12-13: "there should be no bightness change on these.... bright all the
 * time", "wider full brightness"). The unlit dots keep their size (dot-screens-small, 2026-12-12).
 */
export const DOT_MATRIX_LIT = 1.35;

/**
 * Gives one path for each colour, with dots of radius r (strokes a hundredth long with round caps). Transparent dots are
 * not drawn; the dots in colour `lit` are DM_LIT times larger. Why: drawDots makes one element for each colour, not one for each dot.
 */
export function dotPaths(pathsByColour: Record<string, string>, radius: number, lit?: string): string {
  let paths = '';
  for (const colour in pathsByColour) if (colour !== 'transparent' && colour !== 'none') paths += `<path class="dm-dots${colour === lit ? ' dm-lit' : ''}" fill="${colour}" stroke="${colour}" stroke-width="${(2 * radius * (colour === lit ? DOT_MATRIX_LIT : 1)).toFixed(2)}" stroke-linecap="round" d="${pathsByColour[colour]}"/>`;
  return paths;
}

// When the language changes (SUB MODULE - Rosetta.WBSps.ca/web/rosetta.ts), draw each screen on the page again in it, at its place.
onLanguage(() => {
  document.querySelectorAll<SVGGElement>('g.dm-text[data-dm]').forEach((group) => {
    try {
      const [text, left, top, pitch, on, off, tall, rf] = JSON.parse(group.dataset.dm!) as [string, number, number, number, string, string, number?, number?];
      group.innerHTML = dotsOf(text, left, top, pitch, on, off, tall ?? 1, rf ?? 0.38);
    } catch { /* not one of ours */ }
  });
});
