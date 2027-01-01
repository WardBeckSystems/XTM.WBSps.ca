/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The sign `:` of a window that can be changed (XTM (Ward-Beck XTM console) #428): which windows get it, and how a screen shows it.
 *
 * Why: src/app/editable-screens.ts watches the page; this file holds the rule with no import, so that
 * tools/check-window-signs.mjs can run it. The rule is in docs/MASTER-GUIDE.md section 1.
 *
 * Used by: src/app/editable-screens.ts, tools/check-window-signs.mjs.
 */

/** How many columns of dots the sign takes left of the first cell: one of dots, one blank. */
export const LEAD_COLUMNS = 2;

/**
 * Gives the view box `plain` made wider on the left by the columns of the sign. `left` is where the first cell of the
 * screen starts, and `pitch` the distance between two dots. A screen that has room there keeps its view box.
 */
export function widenView(plain: string, left: number, pitch: number): string {
  const [horizontal, vertical, width, height] = plain.trim().split(/[\s,]+/).map(Number) as [number, number, number, number];
  const wanted = Math.min(horizontal, left - (LEAD_COLUMNS + 0.8) * pitch);
  return `${+wanted.toFixed(2)} ${vertical} ${+(width + horizontal - wanted).toFixed(2)} ${height}`;
}

/** The rows of the cell that hold the two dots of the sign. */
const LEAD_ROWS = [2, 4] as const;
/** How much wider than its pitch share a lit dot is drawn (src/views/xtm/lib/dot-matrix.ts DOT_MATRIX_LIT). */
const LIT_WIDTH = 1.35;

/** What a line of a screen says about its own drawing, from data-dm: [text, left, top, pitch, ink, unlit ink, tall, radius]. */
type Drawn = [string, number, number, number, string, string, number?, number?];

/**
 * Gives the style properties that draw the sign `:` as two round dots in the background of a screen whose view box is
 * `view`: the size of one dot and the place of each, in per cent of the screen, and the ink. The dots stand two
 * columns left of the first cell, on the rows 2 and 4 of the first line.
 * Why: the sign is drawn by the style sheet, so it adds no element to the page (the launch has a limit of elements),
 * and an update in place of a module finds the elements that it wrote (src/modules/patch-in-place.ts).
 */
export function leadStyle(view: string, drawn: Drawn): Record<string, string> {
  const [horizontal, vertical, width, height] = view.trim().split(/[\s,]+/).map(Number) as [number, number, number, number];
  const [, left, top, pitch, ink, , tall = 1, radius = 0.38] = drawn;
  const diameter = 2 * pitch * radius * LIT_WIDTH;
  // a background position in per cent places the free room, not the edge: free room = size of the screen - size of the dot
  const place = (centre: number, start: number, size: number): string => `${(((centre - diameter / 2 - start) / (size - diameter)) * 100).toFixed(2)}%`;
  const row = (rowNumber: number): string => place(top + rowNumber * pitch * tall, vertical, height);
  return {
    '--dm-lead-own': ink,
    '--dm-lead-size': `${((diameter / width) * 100).toFixed(2)}% ${((diameter / height) * 100).toFixed(2)}%`,
    '--dm-lead-first': `${place(left - LEAD_COLUMNS * pitch, horizontal, width)} ${row(LEAD_ROWS[0])}`,
    '--dm-lead-second': `${place(left - LEAD_COLUMNS * pitch, horizontal, width)} ${row(LEAD_ROWS[1])}`,
  };
}

/**
 * Makes the view box of `screen` wider by the columns of the sign and writes the style of the sign, or gives the screen
 * its own width back. The view box that the face drew is kept in data-plain-view; the ink that the face drew is in
 * data-lead-ink, for the style sheet. It writes only what changed.
 * Why: the sign has two columns of its own, so that no name loses a letter.
 */
function leadView(screen: SVGSVGElement, group: SVGGElement, shown: boolean): void {
  const current = screen.getAttribute('viewBox');
  if (!current) return;
  let drawn: Drawn;
  try { drawn = JSON.parse(group.dataset.dm ?? '') as Drawn; } catch { return; }
  const [, left, , pitch, ink] = drawn;
  const widen = (plain: string): string => widenView(plain, left, pitch);
  let plain = screen.dataset.plainView;
  // a face that drew the screen again, or an update in place, wrote a new view box: that one is the plain one now
  if (!plain || (current !== plain && current !== widen(plain))) plain = current;
  if (screen.dataset.plainView !== plain) screen.dataset.plainView = plain;
  const wanted = shown ? widen(plain) : plain;
  if (current !== wanted) screen.setAttribute('viewBox', wanted);
  if (shown && screen.dataset.leadInk !== ink) screen.dataset.leadInk = ink;
  const style = shown ? leadStyle(wanted, drawn) : {};
  for (const property of ['--dm-lead-own', '--dm-lead-size', '--dm-lead-first', '--dm-lead-second']) {
    const value = style[property] ?? '';
    if (screen.style.getPropertyValue(property) !== value) { if (value) screen.style.setProperty(property, value); else screen.style.removeProperty(property); }
  }
}

/** The controls a screen can be, or sit in. */
const CONTROLS = 'button, select, input, textarea, label, summary, a[href], [role="button"], [role="combobox"], [role="textbox"], [role="slider"], [contenteditable="true"]';
/** The screens that are fields by their kind. */
const SCREEN_FIELDS = '.dm-select, .dm-step-scr, .dm-kbd-scr, .dm-name-btn';
/** A key: it keeps its look, with no sign. */
const KEYS = '.wbs-key, .wbs-sel, [aria-pressed], [role="tab"], [role="switch"], [role="menuitem"], [role="option"]';
/** What cannot be changed now. */
const NOT_NOW = ':disabled, [aria-disabled="true"], .dm-disabled, [data-no-tap]';

/** Tells if the screen in `host` can be changed now. */
export function canChange(host: Element): boolean {
  if (host.matches(NOT_NOW) || host.closest(NOT_NOW)) return false;
  if (host.matches(SCREEN_FIELDS)) return true;
  if (host.closest(KEYS)) return false;
  const control = host.closest(CONTROLS) ?? [host, host.parentElement].find((element) => element?.matches('[tabindex]:not([tabindex="-1"])'));
  if (control) return true;
  return /^(pointer|text)$/.test(getComputedStyle(host).cursor);
}

/**
 * Marks, or unmarks, the screen that draws the group `group`: the class dm-edit on the screen, the class dm-can-change
 * on its window, and the view box. Gives the window, or null when the group is no screen or not the first line of one.
 */
export function markScreen(group: SVGGElement): Element | null {
  // a group with no unlit dots (printed lettering, the running letters of a long name) is no screen
  if (!group.querySelector(':scope > .dm-dots:not(.dm-lit)')) return null;
  const screen = group.ownerSVGElement;
  const host = screen?.closest('.dm-name') ?? screen?.parentElement;
  if (!screen || !host) return null;
  // the first line of the screen decides; the other lines follow it
  const first = screen.querySelector<SVGGElement>(':scope > .dm-text');
  if (first && first !== group) return null;
  const editable = canChange(host);
  // written only when it changes: a write is a change that the watch of the page would see again
  if (screen.classList.contains('dm-edit') !== editable) screen.classList.toggle('dm-edit', editable);
  if (host.classList.contains('dm-can-change') !== editable) host.classList.toggle('dm-can-change', editable);
  leadView(screen, group, editable);
  return host;
}
