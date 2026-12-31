/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A name on a small red dot-matrix screen (user, 2026-12-04: "red DOT MATRIX … 16 chars … scrolling once
 * selected"): the 5 × 7 font of the XTM (Ward-Beck XTM console) in red, `columns` characters wide. A longer name shows its start. It scrolls
 * when its strip is selected (css/components/dot-name.css: .selected / [data-on="1"] around it).
 * The file also holds the colours of the dot screens and the yellow fault alarm.
 * On a module face (.wbs-mod) a screen reaches from the west edge of its row to the east edge, and its cells grow
 * with it (user, 2026-12-13: "always sticky east west"). One CSS (Cascading Style Sheets) rule does it: css/components/dot-name.css
 * `:where(.wbs-mod) .dm-name`. Do not cap the width of a screen in a module.
 *
 * Why: the names on all modules must look the same and cost little to draw. This file is the one way to put a
 * name or a fault on a dot screen.
 * Used by: most module faces (through src/views/xtm/lib/dot-name), dot-step.ts, dot-select.ts, dot-keyboard.ts,
 * styleguide/controls.ts and many views in `src`.
 */
import { renderDotMatrix, fitDots, DOT_MATRIX_TALL, DOT_MATRIX_RADIUS, DOT_MATRIX_LIT } from './dot-matrix';

export { fitDots };
import { onLanguage } from '../../../../SUB MODULE - Rosetta.WBSps.ca/web/rosetta';
import { DOMAIN_SHAPES } from '../../../core/domains';
import { escapeMarkup } from '../../../core/escape-markup';
import { signalTypeAttribute, type SignalType } from '../../../core/signal-types';

/**
 * The cache of drawn screens (user, 2026-12-11: "render one, copy it paste it"). The same name on the same screen is
 * parsed one time into a template. Each picker that shows it gets a clone. The cache clears when the language changes.
 *
 * Why: #65 #66, a TAP poll drew the screens of hundreds of pickers again; each built its dots as text and parsed them again.
 */
const drawn = new Map<string, HTMLTemplateElement>();
onLanguage(() => drawn.clear());
/** Puts the dots for `key` into `h`, from the cache or from html(). Why: the cache holds at most about 2000 screens, then clears. */
function putDots(host: HTMLElement, key: string, html: () => string): void {
  let drawnKey = drawn.get(key);
  if (!drawnKey) {
    if (drawn.size > 2000) drawn.clear();
    drawnKey = document.createElement('template');
    drawnKey.innerHTML = html();
    drawn.set(key, drawnKey);
  }
  host.replaceChildren(drawnKey.content.cloneNode(true));
  // A scrolling name continues from the wall clock (dotNameSvg), not from the time of its first draw.
  host.querySelectorAll<SVGGElement>('.dm-run').forEach((group) => {
    const duration = parseFloat(group.style.getPropertyValue('--dm-dur')) || 0;
    if (duration) group.style.setProperty('--dm-delay', `${(-((Date.now() / 1000) % duration)).toFixed(2)}s`);
  });
}

/** Red, lit dots: the default colour of a name. */
export const DOT_MATRIX_RED = '#ff3b2f';
/** Red, unlit dots: neutral, not red (user, 2026-12-12: `remove the red bg from the red dots`), so a small screen is
 *  black with red dots, not a red haze. */
export const DOT_MATRIX_RED_OFF = 'rgba(255, 255, 255, 0.055)';
/** Green: a screen with a live setting (user, 2026-12-04: "it should go from red to green"; if it glows it goes). */
export const DOT_MATRIX_GREEN = '#39ff6e';
/** Green, unlit dots. */
export const DOT_MATRIX_GREEN_OFF = 'rgba(57, 255, 110, 0.08)';
/** Blue: the Bluetooth screens (user, 2026-12-04: "these should be blue dot matrix"). */
export const DOT_MATRIX_BLUE = '#3aa8ff';
/** Blue, unlit dots. */
export const DOT_MATRIX_BLUE_OFF = 'rgba(58, 168, 255, 0.09)';
/**
 * Yellow: a label of the user (user, 2026-12-05: "IF IT's YELLOW dot matrix it is a user label"). Two big blinking
 * lines of yellow are a fault that needs help (user, 2026-12-04: "TWO LINES OF BIG BRIGHT YELLOW BLINKING").
 */
export const DOT_MATRIX_YELLOW = '#ffd21f';
/** Yellow, unlit dots. */
export const DOT_MATRIX_YELLOW_OFF = 'rgba(255, 210, 31, 0.09)';
/**
 * Black: dark dots on lit glass, as on an LCD (user, 2026-12-12: the display of the M4000 is "a blue screen like
 * robins egg blue with black dotted text").
 */
export const DOT_MATRIX_BLACK = '#0b1418';
/** Black, unlit dots. */
export const DOT_MATRIX_BLACK_OFF = 'rgba(11, 20, 24, 0.07)';
/** The width of one character cell, in dots (5 dots + 1.2 gap). */
const PITCH = 6.2;
const GAP = 3; // the blank characters between the end of a scrolling name and its start again


/**
 * The colour of a dot screen. Why: each colour has a meaning (red = name, green = live, yellow = user label or fault).
 * `domain:<NAME>` lights the dots in the colour of a domain (src/core/domains.ts: CONSOLE, MONITORING …), the colour of
 * a bucket (user, 2026-12-20: "a group that is on screen should be colour coded for what monitor bucket it is in", "Its
 * bucket's domain colour").
 */
export type DotColour = 'red' | 'green' | 'blue' | 'yellow' | 'black' | `domain:${string}`;
/** Where a short name is on its screen: from the left, or at the right (the second screen of a pair). */
export type DotAlign = 'left' | 'right';
/** The lit and unlit dot colours of each DotColour. */
const INK: Record<'red' | 'green' | 'blue' | 'yellow' | 'black', [string, string]> = { red: [DOT_MATRIX_RED, DOT_MATRIX_RED_OFF], green: [DOT_MATRIX_GREEN, DOT_MATRIX_GREEN_OFF], blue: [DOT_MATRIX_BLUE, DOT_MATRIX_BLUE_OFF], yellow: [DOT_MATRIX_YELLOW, DOT_MATRIX_YELLOW_OFF], black: [DOT_MATRIX_BLACK, DOT_MATRIX_BLACK_OFF] };

/**
 * Gives the lit and unlit dots of `colour`: a named ink, or a domain's colour lit and the same colour faint unlit.
 * Why: user, 2026-12-20: a bank on screen lights "Its bucket's domain colour"; a name that is no domain is red, as a name.
 */
export function inkOf(colour: DotColour): [string, string] {
  if (!colour.startsWith('domain:')) return INK[colour as keyof typeof INK];
  const shape = DOMAIN_SHAPES[colour.slice('domain:'.length).toUpperCase()];
  if (!shape) return INK.red;
  const hexadecimalColour = shape[2];
  const [red, green, blue] = [1, 3, 5].map((start) => parseInt(hexadecimalColour.slice(start, start + 2), 16));
  return [hexadecimalColour, `rgba(${red}, ${green}, ${blue}, 0.09)`];
}

/**
 * The unlit cells east of the text cells, as one pattern for each unlit colour (user, 2026-12-13: "always sticky east
 * west"). A screen that is wider than its cells (a fixed height, a wide row) shows unlit dots of the same size up to its
 * east edge, not a dark band. One `<rect>` for each screen paints them; the dots are a <pattern> in one hidden <svg>
 * (#dm-defs) in the page.
 *
 * Why: the dots of the cells keep their size, and the window is full of dots side to side, as on the COMS faces.
 * A <pattern> costs one element, not 35 dots for each extra cell.
 */
const tails = new Map<string, string>();
/** Gives the id of the pattern of unlit cells in colour `off`, and makes it the first time. Why: east() fills with it. */
function tailPattern(off: string, filled = false): string {
  // A page that replaced its body (a pop-out page) lost #dm-defs: the pattern is made again.
  const key = filled ? `filled ${off}` : off;
  let id = tails.get(key);
  if (id && (typeof document === 'undefined' || document.getElementById(id))) return id;
  if (!id) { id = `dm-tail-${tails.size}`; tails.set(key, id); }
  if (typeof document === 'undefined') return id;
  let definitions: Element | null = document.getElementById('dm-defs');
  if (!definitions) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'dm-defs';
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
    (document.body ?? document.documentElement).appendChild(svg);
    definitions = svg;
  }
  // one cell: 5 × 7 dots, the cell pitch PITCH wide and 9.1 tall, from x −0.8 (the left edge of the view box)
  definitions.insertAdjacentHTML('beforeend', `<pattern id="${id}" patternUnits="userSpaceOnUse" x="-0.8" y="-0.8" width="${PITCH}" height="9.1">`
    + `<g transform="translate(0.8 0.8)">${renderDotMatrix(' ', 0, 0, 1, off, off, DOT_MATRIX_TALL, DOT_MATRIX_RADIUS)}${filled ? between(off) : ''}</g></pattern>`);
  return id;
}
/**
 * The ink of an inverted window by its state (user, 2026-12-30: "chosen and problematic should be red solid with cut out
 * text. regular selections should be orange if not selected, green if connected and flowing and red if dead"). Each is a
 * shade no theme recolours by its `fill`.
 */
export const DOT_STATE_INK = { none: '#ff9a1f', flowing: '#35f56a', dead: '#ff2a1f' } as const;
export type DotState = keyof typeof DOT_STATE_INK;
/** Gives the fill of the lit field east of the cells for `state`. Why: a theme's rules for dots must not grey or recolour it. */
export function stateTail(state: DotState): string {
  const ink = DOT_STATE_INK[state];
  const id = tailPattern(ink, true);
  document.getElementById(id)?.querySelectorAll<SVGPathElement>('path').forEach((path) => path.style.setProperty('stroke', ink, 'important'));
  return `url(#${id})`;
}
/** The dots of the column between two cells, lit. Why: a lit field (an editable window) has no dark bars (user, 2026-12-30: "vertical lines here?"). */
const between = (colour: string): string => `<path fill="none" stroke="${colour}" stroke-width="${(2 * DOT_MATRIX_RADIUS * DOT_MATRIX_LIT).toFixed(2)}" stroke-linecap="round" d="${Array.from({ length: 7 }, (_, row) => `M5.1 ${(row * DOT_MATRIX_TALL).toFixed(2)}h0.01`).join('')}"/>`;
/** Gives the rectangle of unlit cells east of `columns` cells. Why: the view box ends there; a wider screen shows this rectangle. */
const east = (columns: number, off: string, on: string): string => {
  // The lit field starts one column earlier, so that the column after the last text cell is filled too.
  const rectangle = (name: string, colour: string, filled = false) => `<rect class="${name}" x="${(columns * PITCH - (filled ? 1.5 : 0.4)).toFixed(1)}" y="-0.8" width="4000" height="9.1" fill="url(#${tailPattern(colour, filled)})"/>`;
  // The second one is lit: an editable window shows it instead (bits inverted, css/components/dot-name.css).
  return rectangle('dm-east', off) + rectangle('dm-east-inverted', on, true);
};

/**
 * Gives the inside of a screen: an SVG (Scalable Vector Graphics) `cols` characters wide. A longer name scrolls in it.
 * East of the cells, unlit cells fill a screen that is wider than its cells (east()).
 * Why: dotName, setDotName and setDotAlarm draw their rows with it.
 */
/** The words after NO TAP on a screen: the way to the download (set by src/app/no-tap.ts). */
let noTapWords = '';
/**
 * Sets what a screen that says only NO TAP scrolls after it (user, 2026-12-17: "once people see the NO TAP it should
 * say CLICK HERE TO INSTALL THE (OS TAP)", "it is a download"). Why: no-tap.ts knows this computer's system; this file
 * draws every dot screen, so one place makes every face say it.
 */
export function setNoTapWords(words: string): void { noTapWords = words; }

export function dotNameSvg(text: string, screenColumns = 16, colour: DotColour = 'red', align: DotAlign = 'left'): string {
  const [on, off] = inkOf(colour);
  const trimmed = text.replace(/\s+/g, ' ').trim();
  // NO TAP alone scrolls on into the way to the download: the screen is that link (no-tap.ts)
  const shownText = noTapWords && /^no tap$/i.test(trimmed) ? `${trimmed} - ${noTapWords}` : trimmed;
  // The screen keeps its size (--dm-cols) and its cells: never more letters than cells (always a fixed width).
  const columns = screenColumns;
  const fit = 'xMinYMid meet';
  const width = columns * PITCH - 1.2 + 1.6;
  // taller, the dots smaller and spaced (DOT_MATRIX_TALL, DOT_MATRIX_RADIUS): 7 rows at 1.25 make 9.1 (user, 2026-12-12)
  const viewBox = `-0.8 -0.8 ${width.toFixed(1)} 9.1`;
  if (shownText.length <= columns) {
    return `<svg viewBox="${viewBox}" preserveAspectRatio="${fit}" aria-hidden="true">${renderDotMatrix(align === 'right' ? shownText.padStart(columns) : shownText.padEnd(columns), 0, 0, 1, on, off, DOT_MATRIX_TALL, DOT_MATRIX_RADIUS)}${east(columns, off, on)}</svg>`;
  }
  // The unlit dots stay (the screen). The lit dots move: name, gap, name again, so the loop has no jump.
  const run = shownText + ' '.repeat(GAP) + shownText;
  const shift = (shownText.length + GAP) * PITCH;
  const duration = (shownText.length + GAP) * 0.28;
  return `<svg viewBox="${viewBox}" preserveAspectRatio="${fit}" aria-hidden="true">`
    + renderDotMatrix(' '.repeat(columns), 0, 0, 1, on, off, DOT_MATRIX_TALL, DOT_MATRIX_RADIUS) + east(columns, off, on)
    // The phase comes from the wall clock (user, 2026-12-09: "continuous scrolling not restarting"). A screen that is
    // drawn again (at the next poll of a view) continues from where it was. It does not start again.
    // The inner <svg> clips the run to the `cols` cells: a wider screen does not show the name twice east of them.
    + `<svg x="-0.8" y="-0.8" width="${width.toFixed(1)}" height="9.1" viewBox="-0.8 -0.8 ${width.toFixed(1)} 9.1" overflow="hidden">`
    + `<g class="dm-run" style="--dm-shift:${(-shift).toFixed(1)}px;--dm-dur:${duration.toFixed(2)}s;--dm-delay:${(-((Date.now() / 1000) % duration)).toFixed(2)}s">${renderDotMatrix(run, 0, 0, 1, on, 'transparent', DOT_MATRIX_TALL, DOT_MATRIX_RADIUS)}</g></svg></svg>`;
}

/** Gives one row exactly as given: all spaces kept, no scroll. Why: ASCII (American Standard Code for Information Interchange) art (the ART of the M5040G, ANC.WBSps.ca). */
export function dotRow(text: string, columns = 16, colour: DotColour = 'red'): string {
  const [on, off] = inkOf(colour);
  const width = columns * PITCH - 1.2 + 1.6;
  return `<span class="dm-name" style="--dm-cols:${columns}" data-dm="${escapeMarkup(text)}"><span class="dm-sr">${escapeMarkup(text)}</span><svg viewBox="-0.8 -0.8 ${width.toFixed(1)} 9.1" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${renderDotMatrix(text.slice(0, columns).padEnd(columns), 0, 0, 1, on, off, DOT_MATRIX_TALL, DOT_MATRIX_RADIUS)}${east(columns, off, on)}</svg></span>`;
}

/**
 * Gives a dot-matrix name as an element. `signalType`: the type of the signal, when the caller knows it
 * (src/core/signal-types.ts). Why: the text stays readable for screen readers and as the tooltip.
 */
export function dotName(text: string, columns = 16, className = '', colour: DotColour = 'red', signalType?: SignalType): string {
  return `<span class="dm-name${className ? ` ${className}` : ''}"${signalTypeAttribute(signalType)} style="--dm-cols:${columns}" data-dm="${escapeMarkup(text)}" title="${escapeMarkup(text)}"><span class="dm-sr">${escapeMarkup(text)}</span>${dotNameSvg(text, columns, colour)}</span>`;
}

/**
 * Gives `text` on two lines of `cols`: whole words where they fit, else a long word is broken. The second line
 * keeps the rest. Why: two-row screens (setDotName with rows 2, the NDI (Network Device Interface) faces).
 */
export function twoLines(text: string, columns: number): [string, string] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= columns) return [cleaned, ''];
  const cut = cleaned.lastIndexOf(' ', columns);
  return cut > 0 ? [cleaned.slice(0, cut), cleaned.slice(cut + 1)] : [cleaned.slice(0, columns), cleaned.slice(columns)];
}

/**
 * Puts a name on a screen that exists. It draws again only when the name, colour, rows or alignment changed.
 * With `rows` 2, the name is on two lines; the second line scrolls when it is still too long (user, 2026-12-05: "two rows").
 * With `split` 'chars', the two lines are the first 2 × `columns` characters cut straight (no word wrap; user, 2026-12-12:
 * "first 8 chars across 2 rows of 4").
 * Why: views call it at each poll; most polls change nothing.
 */
export function setDotName(element: Element | null, text: string, columns = 16, colour: DotColour = 'red', rows: 1 | 2 = 1, align: DotAlign = 'left', split: 'words' | 'chars' = 'words'): void {
  if (!element || ((element as HTMLElement).dataset.dm === text && ((element as HTMLElement).dataset.dmInk ?? 'red') === colour && +((element as HTMLElement).dataset.dmRows ?? 1) === rows && ((element as HTMLElement).dataset.dmAlign ?? 'left') === align && ((element as HTMLElement).dataset.dmSplit ?? 'words') === split)) return;
  const host = element as HTMLElement;
  host.dataset.dmSplit = split;
  host.dataset.dmAlign = align;
  host.dataset.dm = text;
  host.dataset.dmInk = colour;
  host.dataset.dmRows = String(rows);
  if (rows === 2) {
    host.title = text;
    host.classList.add('dm-name', 'dm-rows2');
    host.style.setProperty('--dm-cols', String(columns));
    const cleaned = text.replace(/\s+/g, ' ').trim();
    // 'chars' cuts straight only where no space can take the break: a line breaks at a space when the text has one
    // that fits (user, 2026-12-13: `CH 25` read `CH 2` / `5`; it should read `CH` / `25`)
    const twoRows = twoLines(cleaned, columns);
    const lines: [string, string] = split === 'chars' && (twoRows[0].length > columns || twoRows[1].length > columns) ? [cleaned.slice(0, columns).trim(), cleaned.slice(columns).trim().slice(0, columns)] : twoRows;
    // a channel number (`CH 65`, `ST 9`): `CH` on the left of the first line, the number on the right of the second
    // (user, 2026-12-14: `CH / ## so the number are aligned right and the CH left`)
    const channelMatch = /^(CH|ST|SUB)\s+(\d+)(?:\s*[—–-])?$/i.exec(cleaned);
    const aligns: [DotAlign, DotAlign] = channelMatch && channelMatch[2].length <= columns ? ['left', 'right'] : [align, align];
    if (channelMatch && channelMatch[2].length <= columns) { lines[0] = channelMatch[1]; lines[1] = channelMatch[2]; }
    putDots(host, `2|${columns}|${colour}|${align}|${split}|${text}`, () => `<span class="dm-sr">${escapeMarkup(text)}</span>` + lines.map((line, index) => `<span class="dm-line">${dotNameSvg(line, columns, colour, aligns[index])}</span>`).join(''));
    return;
  }
  host.classList.remove('dm-rows2');
  host.title = text;
  host.classList.add('dm-name');
  host.style.setProperty('--dm-cols', String(columns));
  putDots(host, `1|${columns}|${colour}|${align}|${text}`, () => `<span class="dm-sr">${escapeMarkup(text)}</span>${dotNameSvg(text, columns, colour, align)}`);
}

/**
 * Tells the page that a screen got a fault or lost it: the event 'dm-alarm' on window, with the screen as its detail.
 *
 * Why: the rack report of the TAP (SUB MODULE - NMOS-BCP-008.WBSps.ca/web/rack-report.ts) sends the alarms on screen when they
 * change, and does not look for them at each tick (#87).
 */
const alarmChanged = (element: HTMLElement): void => { window.dispatchEvent(new CustomEvent('dm-alarm', { detail: element })); };

/**
 * Shows a fault on a screen: two lines of big, bright, blinking yellow (user, 2026-12-04: "TWO LINES OF BIG BRIGHT
 * YELLOW BLINKING I NEED HELP" … "PUT IT IN THE DOT MATRIX").
 * - The head of the fault (before its ':') shows in capitals, its words on two lines of `cols`.
 * - The whole message is the tooltip.
 * - It draws again only when the message changes, so the blink continues.
 * - The text is a `role="alert"` node. It goes in one time for each alarm (CSS makes the blink; no code inserts it
 *   again). Thus a screen reader reads each fault one time and not during the blink (product review S9, XTM#53).
 *   A new message is a new alert.
 *
 * Why: a fault must be clear to see and to hear on the module where it occurs.
 */
export function setDotAlarm(element: Element | null, message: string, columns = 10): void {
  if (!element || (element as HTMLElement).dataset.dmAlarm === message) return;
  const host = element as HTMLElement;
  host.dataset.dmAlarm = message;
  delete host.dataset.dm;
  host.title = message;
  const lines = ['', ''];
  let index = 0;
  for (const word of message.split(':')[0].trim().toUpperCase().split(/\s+/)) {
    if (lines[index] && (lines[index] + ' ' + word).length > columns) index++;
    if (index > 1) break;
    lines[index] = (lines[index] ? lines[index] + ' ' : '') + word;
  }
  host.classList.add('dm-alarm');
  host.style.setProperty('--dm-cols', String(columns));
  host.innerHTML = `<span class="dm-sr" role="alert">${escapeMarkup(message)}</span>` + lines.map((line) => `<span class="dm-alarm-line">${dotNameSvg(line.slice(0, columns), columns, 'yellow')}</span>`).join('');
  alarmChanged(host);
}

/** Removes the fault from a screen and empties it. Why: the next setDotName draws the name again. */
export function clearDotAlarm(element: Element | null): void {
  const host = element as HTMLElement | null;
  if (!host?.dataset.dmAlarm) return;
  delete host.dataset.dmAlarm;
  host.classList.remove('dm-alarm');
  host.removeAttribute('title');
  host.textContent = '';
  alarmChanged(host);
}
