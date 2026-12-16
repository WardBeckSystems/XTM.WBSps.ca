/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A setting as a red dot-matrix screen with BACK and NEXT keys (user, 2026-12-04: "this list to become a display red
 * that says what type of setting it currently is … a double row for some like the wave forms … a NEXT and BACK
 * and a loop of settings … state machines").
 *
 * Why: a long list of keys takes too much space on a module. A ring of states on one screen takes two rows.
 * - Each group is a ring of states. NEXT goes to the next state, BACK to the state before. After the last state
 *   comes the first.
 * - The screen shows the state on two rows (what it is, then its kind: SWEEP / 20-20K, PINK / NOISE).
 * - A click on the screen opens the whole list. The user can then go directly to one state.
 * - The keys hold the state that they go to, in the own data attributes of the panel (`attrs(value)`). Each paint
 *   sets them. Thus the click handling and the API card of a panel work on them as on the old list keys.
 *
 * Used by: the spitters (Generators: SOURCE, LINE FAULT), the M475As (Monitor: INPUT), the Faders mic panel and
 * styleguide/controls.ts. The look is in css/components/dot-name.css (.dm-step).
 */
import { renderDotMatrix, DM_TALL, DM_R } from './dot-matrix';
import { DM_GREEN, DM_GREEN_OFF, DM_RED, DM_RED_OFF } from './dot-name';
import { openDotMenu, dotMenuOpenFrom, closeDotMenu } from './dot-select';

/** One state: its value, its name in the list, what it does (title), its two screen rows. Why: the ring and the list use it. */
export type StepOpt = readonly [value: string, label: string, title?: string, screen?: readonly [string, string?]];

/** Gives the state one step in direction `dir` from `cur` (the first state when `cur` is not on the ring). Why: BACK and NEXT. */
export function ringStep(opts: readonly StepOpt[], cur: string, dir: 1 | -1): string {
  const i = opts.findIndex(([v]) => v === cur);
  const n = opts.length;
  return opts[i < 0 ? 0 : (i + dir + n) % n]![0];
}

/**
 * The screen: 8 characters, the dot pitch, the Y of the second row. The rows are drawn DM_TALL apart with DM_R dots
 * (the small-screen cheat of dot-matrix.ts): every dot screen as tall as the yellow label screens (user, 2026-12-13:
 * "make all the dot matrix this tall", "8 wide all over"). SCR_H: the height of the viewBox (two rows and the margins).
 */
const COLS = 8, PITCH = 6.2, ROW = 11;
export const SCR_H = ROW + 6 * DM_TALL + 1.6;
/** The height of the viewBox of a screen of one row (.dm-step-one; css/components/dot-name.css has the same ratio). */
const ONE_H = 6 * DM_TALL + 1.6;
/** Puts a label on two rows of eight, whole words where they fit ("POD-33 REF 1" → POD-33 / REF 1). Why: a state without screen rows. */
function pack(label: string): [string, string] {
  const words = label.replace(/\s+/g, ' ').trim().split(' ');
  let a = '', i = 0;
  while (i < words.length && (a ? `${a} ${words[i]}` : words[i]!).length <= COLS) a = a ? `${a} ${words[i++]}` : words[i++]!;
  if (!a) return [label.slice(0, COLS), label.slice(COLS)];
  return [a, words.slice(i).join(' ')];
}
/** Gives the two rows of a state, in capitals, max. 8 characters each. */
const rows = (o: StepOpt | undefined): [string, string] => {
  const [a, b] = o?.[3] ?? pack(o?.[1] ?? '-');
  return [a.toUpperCase().slice(0, COLS), (b ?? '').toUpperCase().slice(0, COLS)];
};
/** Centres a text in 8 cells. */
const centre = (t: string) => t.padStart(Math.floor((COLS + t.length) / 2)).padEnd(COLS);

/** Gives the inside of the screen: two rows of eight (one when `one`), green when `lit`, else red. */
function screenSvg(o: StepOpt | undefined, lit = false, one = false): string {
  const [a, b] = rows(o);
  const [on, off] = lit ? [DM_GREEN, DM_GREEN_OFF] : [DM_RED, DM_RED_OFF];
  const w = COLS * PITCH - 1.2 + 1.6;
  return `<svg viewBox="-0.8 -0.8 ${w.toFixed(1)} ${(one ? ONE_H : SCR_H).toFixed(1)}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">`
    + renderDotMatrix(centre(a), 0, 0, 1, on, off, DM_TALL, DM_R) + (one ? '' : renderDotMatrix(centre(b), 0, ROW, 1, on, off, DM_TALL, DM_R)) + '</svg>';
}

/** Gives the HTML of a group: its title, the screen, BACK and NEXT. `id` names it in its panel (data-step). `one`: a screen of one row of 8 characters, for short states. Why: the panel draws the group one time; paintStep fills it. */
export function stepHtml(title: string, id: string, aria = title, one = false): string {
  return `<div class="wbs-mod-grp dm-step${one ? ' dm-step-one' : ''}" data-title="${title}" data-step="${id}" role="group" aria-label="${aria}">`
    + `<span class="dm-step-scr" role="button" tabindex="0" aria-haspopup="listbox" aria-label="${aria}: the list"></span>`
    + `<div class="dm-step-keys"><button type="button" class="wbs-key" data-step-dir="-1">BACK</button><button type="button" class="wbs-key" data-step-dir="1">NEXT</button></div></div>`;
}

/**
 * Shows the state `cur` of the group `grp`, and points its keys at the states on each side.
 * - attrs(v): the data attributes that a key needs to go to `v` (those of the panel, for example { 'bsset-val': v }).
 * - lit: the setting is live (a signal is routed, not OFF). The screen is then green.
 *
 * Why: the panel calls it at each paint. The screen draws again only when the state or `lit` changes.
 */
export function paintStep(grp: Element, opts: readonly StepOpt[], cur: string, attrs: (v: string) => Record<string, string>, lit = false): void {
  const o = opts.find(([v]) => v === cur);
  const scr = grp.querySelector<HTMLElement>('.dm-step-scr');
  if (scr && (scr.dataset.dm !== cur || scr.classList.contains('dm-lit') !== lit)) {
    scr.dataset.dm = cur;
    scr.classList.toggle('dm-lit', lit);
    scr.title = o ? `${o[1]}${o[2] ? ` · ${o[2]}` : ''}` : '';
    scr.innerHTML = `<span class="dm-sr">${o?.[1] ?? ''}</span>${screenSvg(o, lit, grp.classList.contains('dm-step-one'))}`;
  }
  grp.querySelectorAll<HTMLButtonElement>('[data-step-dir]').forEach((k) => {
    const to = ringStep(opts, cur, +k.dataset.stepDir! as 1 | -1);
    for (const [a, v] of Object.entries(attrs(to))) k.setAttribute(`data-${a}`, v);
    const t = opts.find(([v]) => v === to);
    k.title = `${k.dataset.stepDir === '1' ? 'NEXT' : 'BACK'}: ${t?.[1] ?? to}`;
  });
}

/**
 * Handles a click on a screen: it opens the list. Call it from the click listener of the panel, before its own
 * handling. Gives true when the click was on a screen.
 *
 * Why: a pick goes through the NEXT key (pointed at the pick). Thus the own click handling of the panel makes the
 * change, and the panel needs no second path.
 */
export function stepScreenClick(e: Event, optsOf: (grp: HTMLElement) => readonly StepOpt[] | undefined, attrs: (grp: HTMLElement, v: string) => Record<string, string>): boolean {
  const scr = (e.target as Element).closest<HTMLElement>('.dm-step-scr');
  const grp = scr?.closest<HTMLElement>('.dm-step');
  if (!scr || !grp) return false;
  e.preventDefault();
  e.stopPropagation();
  if (dotMenuOpenFrom(scr)) { closeDotMenu(); return true; }
  const opts = optsOf(grp);
  if (!opts) return true;
  openDotMenu(scr, opts.map(([value, label, title]) => ({ value, label, title })), scr.dataset.dm ?? '', (v) => {
    const k = grp.querySelector<HTMLButtonElement>('[data-step-dir="1"]');
    if (!k) return;
    for (const [a, val] of Object.entries(attrs(grp, v))) k.setAttribute(`data-${a}`, val);
    k.click();
  }, grp, grp.getAttribute('aria-label') ?? 'settings');
  return true;
}
