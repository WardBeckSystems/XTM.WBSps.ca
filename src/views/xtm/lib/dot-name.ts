/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A name on a little red dot-matrix screen (user, 2026-12-04: "red DOT MATRIX … 16 chars … scrolling once
 * selected"): the XTM's 5×7 font in red, `cols` characters wide. A longer name shows its start and scrolls
 * through once its strip is selected (css/components/dot-name.css: .selected / [data-on="1"] around it).
 */
import { renderDotMatrix } from './dot-matrix';
import { onLanguage } from '../../../../Rosetta.WBSps.ca/web/rosetta';

/**
 * A screen's dots drawn once and copied (user, 2026-12-11: "render one, copy it paste it"): the same name on the same
 * screen is parsed once into a template and cloned for every picker that shows it (#65 #66: a TAP poll redrew hundreds
 * of pickers' screens, each its dots built as text and parsed again). Emptied when the language changes.
 */
const drawn = new Map<string, HTMLTemplateElement>();
onLanguage(() => drawn.clear());
function putDots(h: HTMLElement, key: string, html: () => string): void {
  let t = drawn.get(key);
  if (!t) {
    if (drawn.size > 2000) drawn.clear();
    t = document.createElement('template');
    t.innerHTML = html();
    drawn.set(key, t);
  }
  h.replaceChildren(t.content.cloneNode(true));
  // a running name carries on from the wall clock (dotNameSvg), not from when it was first drawn
  h.querySelectorAll<SVGGElement>('.dm-run').forEach((g) => {
    const dur = parseFloat(g.style.getPropertyValue('--dm-dur')) || 0;
    if (dur) g.style.setProperty('--dm-delay', `${(-((Date.now() / 1000) % dur)).toFixed(2)}s`);
  });
}

export const DM_RED = '#ff3b2f';
export const DM_RED_OFF = 'rgba(255, 59, 47, 0.08)';
/** green: a screen whose setting is live (user, 2026-12-04: "it should go from red to green"; if it glows it goes) */
export const DM_GREEN = '#39ff6e';
export const DM_GREEN_OFF = 'rgba(57, 255, 110, 0.08)';
/** blue: the Bluetooth screens (user, 2026-12-04: "these should be blue dot matrix") */
export const DM_BLUE = '#3aa8ff';
export const DM_BLUE_OFF = 'rgba(58, 168, 255, 0.09)';
/** yellow: a user's label (user, 2026-12-05: "IF IT's YELLOW dot matrix it is a user label"), and blinking, two big
 *  lines of it, a fault that needs help (user, 2026-12-04: "TWO LINES OF BIG BRIGHT YELLOW BLINKING") */
export const DM_YELLOW = '#ffd21f';
export const DM_YELLOW_OFF = 'rgba(255, 210, 31, 0.09)';
/** black: dark dots on a lit glass, an LCD (user, 2026-12-12: the M4000's display "a blue screen like robins egg blue
 *  with black dotted text") */
export const DM_BLACK = '#0b1418';
export const DM_BLACK_OFF = 'rgba(11, 20, 24, 0.07)';
const PITCH = 6.2;
const GAP = 3; // blank characters between the end of a scrolling name and its start again

const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** The screen's inside: an SVG `cols` characters wide, the name scrolling in it when it is longer. */
export type DotColour = 'red' | 'green' | 'blue' | 'yellow' | 'black';
/** where a short name sits on its screen: from the left, or against the right (the second of a pair) */
export type DotAlign = 'left' | 'right';
const INK: Record<DotColour, [string, string]> = { red: [DM_RED, DM_RED_OFF], green: [DM_GREEN, DM_GREEN_OFF], blue: [DM_BLUE, DM_BLUE_OFF], yellow: [DM_YELLOW, DM_YELLOW_OFF], black: [DM_BLACK, DM_BLACK_OFF] };

/** Dot matrix is a fixed width, always (user, 2026-12-06: "the dot matrix is a fixed width always"; it replaces the
 *  2026-12-05 "cheat this to fit" squeeze): every character the same cell everywhere, never narrowed. A name longer than
 *  its screen shows its start and scrolls (when selected); a key label is shortened to fit instead (fitDots). */
const ABBR: [RegExp, string][] = [
  [/^PROFESSIONAL$/, 'PRO'], [/^CONSUMER$/, 'CONSMR'], [/^NON-AUDIO$/, 'NONAUD'], [/^SAME AS A$/, 'SAME A'],
  [/^PHASE ?180$/, 'PH 180'], [/^INVALID$/, 'INVAL'], [/^(\d+(?:\.\d+)?) KHZ$/, '$1K'], [/^(\d+) HZ$/, '$1HZ'],
];

/** `text` in at most `cols` dot-matrix cells, never squeezed: a known short form, else spaces, then inner vowels,
 *  dropped, else cut. */
export function fitDots(text: string, cols: number): string {
  let t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= cols) return t;
  for (const [re, to] of ABBR) if (re.test(t.toUpperCase())) { const v = t.toUpperCase().replace(re, to); if (v.length <= cols) return v; }
  if (t.replace(/ /g, '').length <= cols) return t.replace(/ /g, '');
  t = t.replace(/ /g, '');
  while (t.length > cols) {
    const i = t.slice(1).search(/[AEIOU](?=.)/i);
    if (i < 0) break;
    t = t.slice(0, i + 1) + t.slice(i + 2);
  }
  return t.slice(0, cols);
}

export function dotNameSvg(text: string, screenCols = 16, colour: DotColour = 'red', align: DotAlign = 'left'): string {
  const [on, off] = INK[colour];
  const t = text.replace(/\s+/g, ' ').trim();
  // the screen keeps its size (--dm-cols) and its cells: never more letters than it has (fixed width, always)
  const cols = screenCols;
  const fit = 'xMinYMid meet';
  const w = cols * PITCH - 1.2 + 1.6;
  const vb = `-0.8 -0.8 ${w.toFixed(1)} 7.6`;
  if (t.length <= cols) {
    return `<svg viewBox="${vb}" preserveAspectRatio="${fit}" aria-hidden="true">${renderDotMatrix(align === 'right' ? t.padStart(cols) : t.padEnd(cols), 0, 0, 1, on, off)}</svg>`;
  }
  // the off dots stay put (the screen), the lit ones run: name, gap, name again, so the loop is seamless
  const run = t + ' '.repeat(GAP) + t;
  const shift = (t.length + GAP) * PITCH;
  const dur = (t.length + GAP) * 0.28;
  return `<svg viewBox="${vb}" preserveAspectRatio="${fit}" aria-hidden="true">`
    + renderDotMatrix(' '.repeat(cols), 0, 0, 1, on, off)
    // its phase from the wall clock (user, 2026-12-09: "continuous scrolling not restarting"): a screen drawn again (a
    // view's next poll) carries on where it was instead of starting over
    + `<g class="dm-run" style="--dm-shift:${(-shift).toFixed(1)}px;--dm-dur:${dur.toFixed(2)}s;--dm-delay:${(-((Date.now() / 1000) % dur)).toFixed(2)}s">${renderDotMatrix(run, 0, 0, 1, on, 'transparent')}</g></svg>`;
}

/** One row exactly as given, every space kept and nothing scrolled: ASCII art (the ADG-40's ART, ANC.WBSps.ca) */
export function dotRow(text: string, cols = 16, colour: DotColour = 'red'): string {
  const [on, off] = INK[colour];
  const w = cols * PITCH - 1.2 + 1.6;
  return `<span class="dm-name" style="--dm-cols:${cols}" data-dm="${esc(text)}"><span class="dm-sr">${esc(text)}</span><svg viewBox="-0.8 -0.8 ${w.toFixed(1)} 7.6" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${renderDotMatrix(text.slice(0, cols).padEnd(cols), 0, 0, 1, on, off)}</svg></span>`;
}

/** A dot-matrix name as an element: the text stays readable to screen readers and as the tooltip. */
export function dotName(text: string, cols = 16, cls = '', colour: DotColour = 'red'): string {
  return `<span class="dm-name${cls ? ` ${cls}` : ''}" style="--dm-cols:${cols}" data-dm="${esc(text)}" title="${esc(text)}"><span class="dm-sr">${esc(text)}</span>${dotNameSvg(text, cols, colour)}</span>`;
}

/** Put a name on an existing screen, redrawing only when it changed. */
/** `text` in two lines of `cols`: whole words where they fit, a long word broken; the second line keeps the rest. */
export function twoLines(text: string, cols: number): [string, string] {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= cols) return [t, ''];
  const cut = t.lastIndexOf(' ', cols);
  return cut > 0 ? [t.slice(0, cut), t.slice(cut + 1)] : [t.slice(0, cols), t.slice(cols)];
}

/** `rows` 2: the name in two lines, the second scrolling when it is still longer (user, 2026-12-05: "two rows") */
export function setDotName(el: Element | null, text: string, cols = 16, colour: DotColour = 'red', rows: 1 | 2 = 1, align: DotAlign = 'left'): void {
  if (!el || ((el as HTMLElement).dataset.dm === text && ((el as HTMLElement).dataset.dmInk ?? 'red') === colour && +((el as HTMLElement).dataset.dmRows ?? 1) === rows && ((el as HTMLElement).dataset.dmAlign ?? 'left') === align)) return;
  const h = el as HTMLElement;
  h.dataset.dmAlign = align;
  h.dataset.dm = text;
  h.dataset.dmInk = colour;
  h.dataset.dmRows = String(rows);
  if (rows === 2) {
    h.title = text;
    h.classList.add('dm-name', 'dm-rows2');
    h.style.setProperty('--dm-cols', String(cols));
    putDots(h, `2|${cols}|${colour}|${align}|${text}`, () => `<span class="dm-sr">${esc(text)}</span>` + twoLines(text, cols).map((t) => `<span class="dm-line">${dotNameSvg(t, cols, colour, align)}</span>`).join(''));
    return;
  }
  h.classList.remove('dm-rows2');
  h.title = text;
  h.classList.add('dm-name');
  h.style.setProperty('--dm-cols', String(cols));
  putDots(h, `1|${cols}|${colour}|${align}|${text}`, () => `<span class="dm-sr">${esc(text)}</span>${dotNameSvg(text, cols, colour, align)}`);
}

/**
 * A fault on a screen: two lines of big bright yellow, blinking (user, 2026-12-04: "TWO LINES OF BIG BRIGHT YELLOW
 * BLINKING I NEED HELP" … "PUT IT IN THE DOT MATRIX"). The fault's head (before its ':') in capitals, words filled
 * into two lines of `cols`; the whole message is the tooltip. Redrawn only when it changed (the blink runs on).
 * Its text is a `role="alert"` node, inserted once per alarm (the blink is CSS, nothing re-inserts it), so a screen
 * reader announces each fault once and never while it blinks (product review S9, XTM#53); a new message is a new one.
 */
export function setDotAlarm(el: Element | null, message: string, cols = 10): void {
  if (!el || (el as HTMLElement).dataset.dmAlarm === message) return;
  const h = el as HTMLElement;
  h.dataset.dmAlarm = message;
  delete h.dataset.dm;
  h.title = message;
  const lines = ['', ''];
  let i = 0;
  for (const w of message.split(':')[0].trim().toUpperCase().split(/\s+/)) {
    if (lines[i] && (lines[i] + ' ' + w).length > cols) i++;
    if (i > 1) break;
    lines[i] = (lines[i] ? lines[i] + ' ' : '') + w;
  }
  h.classList.add('dm-alarm');
  h.style.setProperty('--dm-cols', String(cols));
  h.innerHTML = `<span class="dm-sr" role="alert">${esc(message)}</span>` + lines.map((t) => `<span class="dm-alarm-line">${dotNameSvg(t.slice(0, cols), cols, 'yellow')}</span>`).join('');
}

/** The screen back to plain text after a fault. */
export function clearDotAlarm(el: Element | null): void {
  const h = el as HTMLElement | null;
  if (!h?.dataset.dmAlarm) return;
  delete h.dataset.dmAlarm;
  h.classList.remove('dm-alarm');
  h.removeAttribute('title');
  h.textContent = '';
}
