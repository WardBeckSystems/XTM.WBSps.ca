/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The parts that the panels of the ASSETS face are built of: a module, a group, a row, a screen and a key.
 *
 * Why: every part is made as a node, never as markup text, so a title or a name from the Tap can never become an
 * element (docs/MODULE-CONTRACT.md; tools/check-markup-escape.mjs has nothing to list for this face).
 */
import { setDotName, fitDots, type DotColour } from '../../src/views/xtm/lib/dot-name';
import { DOT_INK, type Health } from '../../src/modules/module-behaviour';

/** The characters of a screen across a module of two units, and of one unit. */
export const WIDE = 28, NARROW = 14;

type Children = readonly (Node | string)[];

/** Makes an element with its class, its attributes and what is in it. */
export function make<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className = '', attributes: Record<string, string> = {}, children: Children = []): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

/** A key. data-ac names what a press does. */
export function keyOf(label: string, action: string, title: string): HTMLButtonElement {
  return make('button', 'wbs-key', { type: 'button', 'aria-pressed': 'false', 'data-ac': action, title }, [label]);
}

/** A red dot-matrix screen. With an action it is pressed like a key: it opens a list or the keyboard. */
export function screenOf(name: string, label: string, columns = WIDE, action = ''): HTMLElement {
  const screen = make('span', 'dm-name ac-screen', { 'data-ac-screen': name, 'data-ac-columns': String(columns), 'aria-label': label });
  if (action) {
    screen.dataset.ac = action;
    screen.setAttribute('role', 'button');
    screen.tabIndex = 0;
    screen.dataset.acTitle = `${label}: press`;
  }
  return screen;
}

/** A line: a legend, then what stands beside it. */
export function rowOf(legend: string, ...parts: Node[]): HTMLElement {
  return make('div', 'ac-row', {}, [make('span', 'ac-legend', {}, [legend]), ...parts]);
}

/** A row of keys, side by side. */
export function keysOf(...keys: HTMLButtonElement[]): HTMLElement {
  const row = make('div', 'wbs-keys', {}, keys);
  row.style.setProperty('--wbs-keys', String(keys.length));
  return row;
}

/** A group under an engraved legend. */
export function groupOf(title: string, ...parts: Node[]): HTMLElement {
  return make('div', 'wbs-mod-grp', { 'data-title': title }, parts);
}

/**
 * One module of the bay. The model number slot is empty until the owner gives a number (docs/MODULE-CONTRACT.md,
 * "Keep the model slot empty"); `card` is the name of its card in module.json, which the face says itself (data-card).
 */
export function moduleOf(foot: string, card: string, units: number, ...parts: Node[]): HTMLElement {
  const top = make('div', 'wbs-mod-top', {}, [make('span', '', {}, ['WBS']), make('i', 'wbs-screw'), make('span')]);
  const section = make('section', 'wbs-mod ac-mod', { 'data-rack-units': String(units), 'data-card': card, 'aria-label': card }, [top, ...parts, make('div', 'wbs-mod-does', {}, [foot])]);
  section.style.setProperty('--rack-units', String(units));
  return section;
}

/** Sets a key lit or not. */
export function light(key: Element | null, on: boolean): void {
  if (!key) return;
  key.classList.toggle('active', on);
  key.setAttribute('aria-pressed', String(on));
}

/**
 * Writes words on a screen in the ink of their health. The whole words are the tooltip and data-ac-says; the dots
 * show what fits.
 * Why 'off' for a line with nothing to say: grey is not a fault (docs/MASTER-GUIDE.md, section 1).
 */
export function show(screen: Element | null, words: string, health: Health = 'nominal'): void {
  if (!(screen instanceof HTMLElement)) return;
  const columns = Number(screen.dataset.acColumns ?? WIDE);
  const ink: DotColour = DOT_INK[health];
  setDotName(screen, fitDots(words.toUpperCase(), columns), columns, ink);
  screen.dataset.acSays = words;
  screen.title = [words, screen.dataset.acTitle ?? ''].filter(Boolean).join(' · ');
}

/** Finds a screen of a panel by its name. The names are those of this face, so they need no escape. */
export const screenIn = (panel: Element, name: string): HTMLElement | null => panel.querySelector<HTMLElement>(`[data-ac-screen=${JSON.stringify(name)}]`);
/** Finds a key or a pressed screen of a panel by its action. */
export const keyIn = (panel: Element, action: string): HTMLElement | null => panel.querySelector<HTMLElement>(`[data-ac=${JSON.stringify(action)}]`);
