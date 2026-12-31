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
 *   sets them. Thus the click handling and the API (Application Programming Interface) card of a panel work on them as on the old list keys.
 *
 * Used by: the spitters (Generators: SOURCE, LINE FAULT), the M475As (Monitor: INPUT), the Faders microphone panel and
 * styleguide/controls.ts. The look is in css/components/dot-name.css (.dm-step).
 */
import { renderDotMatrix, DOT_MATRIX_TALL, DOT_MATRIX_RADIUS } from './dot-matrix';
import { DOT_MATRIX_GREEN, DOT_MATRIX_GREEN_OFF, DOT_MATRIX_RED, DOT_MATRIX_RED_OFF } from './dot-name';
import { openDotMenu, dotMenuOpenFrom, closeDotMenu } from './dot-select';
import { escapeMarkup } from '../../../core/escape-markup';

/** One state: its value, its name in the list, what it does (title), its two screen rows. Why: the ring and the list use it. */
export type StepOption = readonly [value: string, label: string, title?: string, screen?: readonly [string, string?]];

/** Gives the state one step in direction `dir` from `cur` (the first state when `cur` is not on the ring). Why: BACK and NEXT. */
export function ringStep(options: readonly StepOption[], current: string, direction: 1 | -1): string {
  const index = options.findIndex(([value]) => value === current);
  const optionCount = options.length;
  return options[index < 0 ? 0 : (index + direction + optionCount) % optionCount]![0];
}

/**
 * The screen: 8 characters, the dot pitch, the Y of the second row. The rows are drawn DOT_MATRIX_TALL apart with DOT_MATRIX_RADIUS dots
 * (the small-screen cheat of dot-matrix.ts): every dot screen as tall as the yellow label screens (user, 2026-12-13:
 * "make all the dot matrix this tall", "8 wide all over"). SCR_H: the height of the viewBox (two rows and the margins).
 */
const COLUMNS = 8, PITCH = 6.2, ROW = 11;
export const SCREEN_HEIGHT = ROW + 6 * DOT_MATRIX_TALL + 1.6;
/** The height of the viewBox of a screen of one row (.dm-step-one; css/components/dot-name.css has the same ratio). */
const ONE_ROW_HEIGHT = 6 * DOT_MATRIX_TALL + 1.6;
/** Puts a label on two rows of eight, whole words where they fit (`POD-33 REF 1` → `POD-33` / `REF 1`). Why: a state without screen rows. */
function pack(label: string): [string, string] {
  const words = label.replace(/\s+/g, ' ').trim().split(' ');
  let firstRow = '', wordIndex = 0;
  while (wordIndex < words.length && (firstRow ? `${firstRow} ${words[wordIndex]}` : words[wordIndex]!).length <= COLUMNS) firstRow = firstRow ? `${firstRow} ${words[wordIndex++]}` : words[wordIndex++]!;
  if (!firstRow) return [label.slice(0, COLUMNS), label.slice(COLUMNS)];
  return [firstRow, words.slice(wordIndex).join(' ')];
}
/** Gives the two rows of a state, in capitals, at most 8 characters each. */
const rows = (option: StepOption | undefined): [string, string] => {
  const [firstRow, secondRow] = option?.[3] ?? pack(option?.[1] ?? '-');
  return [firstRow.toUpperCase().slice(0, COLUMNS), (secondRow ?? '').toUpperCase().slice(0, COLUMNS)];
};
/** Centres a text in 8 cells. */
const centre = (text: string) => text.padStart(Math.floor((COLUMNS + text.length) / 2)).padEnd(COLUMNS);

/** Gives the inside of the screen: two rows of eight (one when `one`), green when `lit`, else red. */
function screenSvg(option: StepOption | undefined, lit = false, one = false): string {
  const [firstRow, secondRow] = rows(option);
  const [on, off] = lit ? [DOT_MATRIX_GREEN, DOT_MATRIX_GREEN_OFF] : [DOT_MATRIX_RED, DOT_MATRIX_RED_OFF];
  const width = COLUMNS * PITCH - 1.2 + 1.6;
  return `<svg viewBox="-0.8 -0.8 ${width.toFixed(1)} ${(one ? ONE_ROW_HEIGHT : SCREEN_HEIGHT).toFixed(1)}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">`
    + renderDotMatrix(centre(firstRow), 0, 0, 1, on, off, DOT_MATRIX_TALL, DOT_MATRIX_RADIUS) + (one ? '' : renderDotMatrix(centre(secondRow), 0, ROW, 1, on, off, DOT_MATRIX_TALL, DOT_MATRIX_RADIUS)) + '</svg>';
}

/** Gives the HTML (HyperText Markup Language) of a group: its title, the screen, BACK and NEXT. `id` names it in its panel (data-step). `one`: a screen of one row of 8 characters, for short states. Why: the panel draws the group one time; paintStep fills it. */
export function stepHtml(title: string, id: string, aria = title, one = false): string {
  return `<div class="wbs-mod-grp dm-step${one ? ' dm-step-one' : ''}" data-title="${title}" data-step="${id}" role="group" aria-label="${aria}">`
    + `<span class="dm-step-scr" role="button" tabindex="0" aria-haspopup="listbox" aria-label="${aria}: the list"></span>`
    + `<div class="dm-step-keys"><button type="button" class="wbs-key" data-step-dir="-1">BACK</button><button type="button" class="wbs-key" data-step-dir="1">NEXT</button></div></div>`;
}

/**
 * Shows the state `current` of the group `group`, and points its keys at the states on each side.
 * - `attributes(value)`: the data attributes that a key needs to go to `value` (those of the panel, for example `{ 'bsset-val': value }`).
 * - lit: the setting is live (a signal is routed, not OFF). The screen is then green.
 *
 * Why: the panel calls it at each paint. The screen draws again only when the state or `lit` changes.
 */
export function paintStep(group: Element, options: readonly StepOption[], current: string, attributes: (value: string) => Record<string, string>, lit = false): void {
  const option = options.find(([value]) => value === current);
  const screen = group.querySelector<HTMLElement>('.dm-step-scr');
  if (screen && (screen.dataset.dm !== current || screen.classList.contains('dm-lit') !== lit)) {
    screen.dataset.dm = current;
    screen.classList.toggle('dm-lit', lit);
    screen.title = option ? `${option[1]}${option[2] ? ` · ${option[2]}` : ''}` : '';
    screen.innerHTML = `<span class="dm-sr">${escapeMarkup(option?.[1])}</span>${screenSvg(option, lit, group.classList.contains('dm-step-one'))}`;
  }
  group.querySelectorAll<HTMLButtonElement>('[data-step-dir]').forEach((stepKey) => {
    const to = ringStep(options, current, +stepKey.dataset.stepDir! as 1 | -1);
    for (const [attribute, value] of Object.entries(attributes(to))) stepKey.setAttribute(`data-${attribute}`, value);
    const target = options.find(([optionValue]) => optionValue === to);
    stepKey.title = `${stepKey.dataset.stepDir === '1' ? 'NEXT' : 'BACK'}: ${target?.[1] ?? to}`;
  });
}

/**
 * Handles a click on a screen: it opens the list. Call it from the click listener of the panel, before its own
 * handling. Gives true when the click was on a screen.
 *
 * Why: a pick goes through the NEXT key (pointed at the pick). Thus the own click handling of the panel makes the
 * change, and the panel needs no second path.
 */
export function stepScreenClick(clickEvent: Event, optionsOf: (group: HTMLElement) => readonly StepOption[] | undefined, attributes: (stepGroup: HTMLElement, value: string) => Record<string, string>): boolean {
  const screen = (clickEvent.target as Element).closest<HTMLElement>('.dm-step-scr');
  const group = screen?.closest<HTMLElement>('.dm-step');
  if (!screen || !group) return false;
  clickEvent.preventDefault();
  clickEvent.stopPropagation();
  if (dotMenuOpenFrom(screen)) { closeDotMenu(); return true; }
  const options = optionsOf(group);
  if (!options) return true;
  openDotMenu(screen, options.map(([value, label, title]) => ({ value, label, title })), screen.dataset.dm ?? '', (value) => {
    const stepKey = group.querySelector<HTMLButtonElement>('[data-step-dir="1"]');
    if (!stepKey) return;
    for (const [attribute, attributeValue] of Object.entries(attributes(group, value))) stepKey.setAttribute(`data-${attribute}`, attributeValue);
    stepKey.click();
  }, group, group.getAttribute('aria-label') ?? 'settings');
  return true;
}
