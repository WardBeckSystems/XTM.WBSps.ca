/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The pickers of the Rack as red dot-matrix screens (user, 2026-12-04: "dot matrix with right click assignment
 * capabilities"). Each <select> on a module shows its setting on a 16-character screen (dot-name.ts). A click or a
 * right click on the screen opens the list to assign it. The <select> stays, hidden, and keeps its value and its
 * change events. Thus the code of the views does not change.
 *
 * Why: the red screens replace the native pickers on all modules. This file also gives openDotMenu, the red list
 * that faces open from their own screens.
 * Used by: app.ts (`initialiseDotSelects`), dot-step.ts, stream-manager.ts (type), many views in `src` and many module faces.
 *
 * Lazy (#81): only the screens on screen are drawn again. A trace showed the old 300 milliseconds poll over every picker of
 * the page (hundreds, almost all in hidden views) at 6-8 milliseconds each time.
 */
import { setDotName, type DotColour } from './dot-name';
import { buildStreamManager, STREAM_MANAGER_MINIMUM } from './stream-manager';
import { isFlowList } from './flow-list';
import type { Cascade } from './pool-manager';
import { fillOptions, ensureOption, initialiseLazyOptions } from './lazy-options';
import { onShown } from '../../../modules/visible-loop';

/** The width of a picker screen, in characters. */
const COLUMNS = 16;
/** The <select> elements that become red screens. */
const SCOPE = '.routing-unit select';
/** The open list, its owner and its anchor (one list at a time). */
let menu: HTMLDivElement | null = null;
let ownerElement: Element | null = null;
let menuAnchor: Element | null = null;
/** The pickers whose red screens are on screen now (#81). The 300 milliseconds poll walks only these. */
const shown = new Set<HTMLSelectElement>();
/** The unwatch of each screen. Why: a screen that leaves the page stops being watched. */
const unwatch = new WeakMap<Element, () => void>();
/** The poll that follows the views that set .value without an event. It runs only while `shown` holds a picker. */
let poll = 0;
/** The time between two polls, in milliseconds. */
const POLL_MILLISECONDS = 300;

/** Gives the text of the picked option, or '-'. */
const label = (select: HTMLSelectElement) => {
  const selectedOption = select.selectedOptions[0];
  return (selectedOption?.textContent ?? '').replace(/\s+/g, ' ').trim() || '-';
};

/** Closes the open list. Why: a pick, Escape, a click elsewhere, a scroll or a resize ends the list. */
function close(): void {
  if (!menu) return;
  menu.remove();
  menu = null;
  // The view can draw again now (it kept its elements while the list was open).
  ownerElement?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  ownerElement = null;
  menuAnchor = null;
}

/** One choice of a red list. A new `group` value starts a group with a heading. */
export interface DotChoice { value: string; label: string; group?: string; disabled?: boolean; title?: string }

/**
 * Opens the red list below `anchor`. A pick sends its value to `pick`. `owner` (a <select>, or any element) gets
 * focusin and focusout, so a view stops its redraws while the list is open.
 *
 * Why: the pickers and the screens of the module faces need the same list. A long list without groups opens as
 * the STREAM MANAGER.
 */
export function openDotMenu(anchor: HTMLElement, choices: DotChoice[], current: string, pick: (value: string) => void, owner?: Element, label = 'assign', pool = false): void {
  close();
  owner?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
  ownerElement = owner ?? null;
  const menuElement = document.createElement('div');
  menuElement.className = 'dm-menu';
  menuElement.setAttribute('role', 'listbox');
  menuElement.setAttribute('aria-label', label);
  // A long list without groups from the view: the STREAM MANAGER (families, outputs below their source, type to find).
  const streamManager = choices.length >= STREAM_MANAGER_MINIMUM && !choices.some((choice) => choice.group);
  // A long list of flows: the POOL MANAGER window (user, 2026-12-14), with the STREAM MANAGER list at its side.
  // Grouped lists of flows too (the RX-8: "these should use the pool manager as well"); not carts, keys or places.
  if (pool || (choices.length >= STREAM_MANAGER_MINIMUM && isFlowList(choices))) {
    const own = owner instanceof HTMLElement ? owner : anchor;
    const destination = { ch: own.dataset.mfCh ? +own.dataset.mfCh : undefined, group: own.dataset.sgGroup ? +own.dataset.sgGroup : undefined, cascade: cascadeOf(own) };
    document.body.appendChild(menuElement);
    menu = menuElement;
    menuAnchor = anchor;
    // Loaded on the first long pick, not at launch (performance budget `mainJsKB`, #100); a menu closed meanwhile is left alone.
    void import('./pool-manager').then(({ buildPoolManager }) => {
      if (menu !== menuElement) return;
      buildPoolManager(menuElement, choices, current, (value) => { close(); pick(value); }, close, destination);
      menuElement.querySelector<HTMLInputElement>('.sm-find')?.focus();
    });
    return;
  }
  if (streamManager) buildStreamManager(menuElement, choices, current, (value) => { close(); pick(value); });
  let group: string | undefined;
  if (!streamManager) for (const choice of choices) {
    if (choice.group !== group) {
      group = choice.group;
      if (group) { const heading = document.createElement('b'); heading.textContent = group; menuElement.appendChild(heading); }
    }
    const button = document.createElement('button');
    button.type = 'button';
    const on = choice.value === current;
    button.className = 'dm-opt' + (on ? ' dm-on' : '');
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', String(on));
    button.disabled = !!choice.disabled;
    button.textContent = choice.label;
    if (choice.title) button.title = choice.title;
    button.addEventListener('click', () => { close(); pick(choice.value); });
    menuElement.appendChild(button);
  }
  document.body.appendChild(menuElement);
  // Put the list below the anchor, in the window.
  const anchorBox = anchor.getBoundingClientRect();
  const menuWidth = Math.max(anchorBox.width, menuElement.offsetWidth), menuHeight = menuElement.offsetHeight;
  const left = Math.min(Math.max(4, anchorBox.left), innerWidth - menuWidth - 4);
  const top = anchorBox.bottom + menuHeight + 4 < innerHeight ? anchorBox.bottom + 2 : Math.max(4, anchorBox.top - menuHeight - 2);
  Object.assign(menuElement.style, { left: `${left}px`, top: `${top}px`, minWidth: `${anchorBox.width}px` });
  menu = menuElement;
  menuAnchor = anchor;
  if (streamManager) {
    // Keep the size at the opening while the search makes the list shorter. The search gets the keys; the pick shows.
    Object.assign(menuElement.style, { height: `${menuElement.offsetHeight}px`, width: `${menuElement.offsetWidth}px` });
    menuElement.querySelector<HTMLInputElement>('.sm-find')?.focus();
    menuElement.querySelector<HTMLElement>('.dm-on')?.scrollIntoView({ block: 'center' });
    return;
  }
  // A list without the pick focuses itself, not a row: Enter then picks nothing (XTM (Ward-Beck XTM console) issue
  // 444: the first row is often NONE, and Enter erased the pick). The arrows go to the rows.
  menuElement.tabIndex = -1;
  menuElement.addEventListener('keydown', (keyEvent) => stepRows(menuElement, keyEvent));
  (menuElement.querySelector<HTMLButtonElement>('.dm-on') ?? menuElement).focus();
}

/** Moves the focus over the rows of a short list with the up and down arrows; from the list itself to its first or last row. */
function stepRows(menuElement: HTMLElement, keyEvent: KeyboardEvent): void {
  if (keyEvent.key !== 'ArrowDown' && keyEvent.key !== 'ArrowUp') return;
  const rows = [...menuElement.querySelectorAll<HTMLButtonElement>('.dm-opt:not(:disabled)')];
  if (!rows.length) return;
  keyEvent.preventDefault();
  const place = rows.indexOf(keyEvent.target as HTMLButtonElement);
  const step = keyEvent.key === 'ArrowDown' ? 1 : -1;
  const next = place < 0 ? (step > 0 ? 0 : rows.length - 1) : Math.min(rows.length - 1, Math.max(0, place + step));
  rows[next]!.focus();
}

/** Tells if the list is open from `anchor`. Why: a second click on the anchor closes the list. */
export const dotMenuOpenFrom = (anchor: Element) => !!menu && menuAnchor === anchor;
export { close as closeDotMenu, open as openSelectList };

/** Gives the options of a <select> as choices, with their groups. Why: the red list draws them. */
function choicesOf(select: HTMLSelectElement): DotChoice[] {
  // A picker of a shared list holds only its picked choice until now (lazy-options.ts).
  fillOptions(select);
  const choices: DotChoice[] = [];
  for (const child of Array.from(select.children)) {
    const add = (option: HTMLOptionElement, group?: string) => choices.push({ value: option.value, label: option.textContent ?? '', group, disabled: option.disabled, title: option.title || undefined });
    if (child instanceof HTMLOptGroupElement) Array.from(child.children).forEach((option) => option instanceof HTMLOptionElement && add(option, child.label));
    else if (child instanceof HTMLOptionElement) add(child);
  }
  return choices;
}

/** The pickers that stand in a numbered row: the lines of the RX-8, and the inputs of the router. */
const ROWS: [string, string, string][] = [['rx8Pick', 'data-rx8-pick', 'RX'], ['inPick', 'data-in-pick', 'INPUT']];
/**
 * Gives the pickers from `own` down its row, for a cascade (several streams, one a receiver), or undefined.
 * Why: user, 2026-12-14: "or assign them in a cascade". The view can draw its pickers again after each pick, so each
 * one is looked up at its turn.
 */
function cascadeOf(own: HTMLElement): Cascade | undefined {
  const row = ROWS.find(([rowKey]) => own.dataset[rowKey] !== undefined);
  if (!row) return undefined;
  const home = own.closest('.routing-unit') ?? document;
  const at = (number: number) => [...home.querySelectorAll<HTMLSelectElement>(`select[${row[1]}="${number}"]`)].find((select) => !select.disabled);
  const from = +own.dataset[row[0]]!;
  const numbers: number[] = [];
  for (let number = from; at(number); number++) numbers.push(number);
  return {
    names: numbers.map((number) => `${row[2]} ${number + 1}`),
    set: async (vs) => {
      for (const [index, value] of vs.entries()) {
        const select = at(numbers[index]!);
        if (select) {
          fillOptions(select);
          // an input of the router writes a stream `rxs:<reference>`, its RECEIVERS row and the RX-8 write `<reference>`
          const reference = value.replace(/^rxs:/, '');
          const matched = [value, reference, `rxs:${reference}`].find((candidate) => [...select.options].some((option) => option.value === candidate));
          if (matched) setSelectValue(select, matched);
        }
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
    },
  };
}

/** Sets `sel` to `v` as a pick from its list does (input + change events) and writes its screen again. Why: the view code listens to those events. */
function setSelectValue(select: HTMLSelectElement, value: string): void {
  // A redraw while the list was open can remove the <select>. Then there is nothing to set.
  if (select.isConnected && select.value !== value) {
    ensureOption(select, value);
    select.value = value;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }
  draw(select);
}

/**
 * Sets the value of an upgraded <select> and writes its red screen again at once. It sends no event (as `.value =`).
 *
 * Why: a view that sets the value of a picker calls this. The screen then follows at once, without the poll (#81).
 * A view that still writes `.value =` gets its screen written by the poll while the screen is on screen, or when it
 * comes on screen.
 */
export function setSelect(select: HTMLSelectElement, value: string): void {
  if (select.value !== value) { ensureOption(select, value); select.value = value; }
  draw(select);
}

/**
 * Takes the next choice (after the last comes the first) when the user presses the screen again while its list is
 * open. The list stays open. Why: user, 2026-12-10: "pushing the button over and over should cycle the list choices".
 */
function step(select: HTMLSelectElement, screen: HTMLElement): void {
  const ok = choicesOf(select).filter((choice) => !choice.disabled);
  if (!ok.length) return;
  const index = ok.findIndex((choice) => choice.value === select.value);
  setSelectValue(select, ok[(index + 1) % ok.length]!.value);
  open(select, screen);
}

/** Opens the red list of a <select> below its screen. Why: a click, Enter, Space or ↓ on the screen. */
function open(select: HTMLSelectElement, screen: HTMLElement): void {
  if (select.disabled) return;
  const choices = choicesOf(select);
  openDotMenu(screen, choices, select.value, (value) => {
    setSelectValue(select, value);
  }, select, select.getAttribute('aria-label') || 'assign');
}

/** Tells if the picker is in the Settings drawer. There the dots are larger (user, 2026-12-11: "larger dots"): fewer characters on a line, two lines. */
const inDrawer = (select: HTMLSelectElement): boolean => !!select.closest('.drawer-card');
/** Gives the rows of a picker: 2 for <select data-dm-rows="2"> and for each Settings picker, else 1. */
const rowsOf = (select: HTMLSelectElement): 1 | 2 => (select.dataset.dmRows === '2' || (!select.dataset.dmRows && inDrawer(select)) ? 2 : 1);
/** Gives the screen width of a picker in characters: data-dm-cols, else 12 in Settings, else 16. */
const columnsOf = (select: HTMLSelectElement): number => +(select.dataset.dmCols ?? 0) || (inDrawer(select) ? 12 : COLUMNS);
/** Gives how a two-row picker cuts its text: data-dm-split="chars" cuts straight (the M470R's 2 × 4), else at words. */
const splitOf = (select: HTMLSelectElement): 'words' | 'chars' => (select.dataset.dmSplit === 'chars' ? 'chars' : 'words');

/** The ink of a picker's screen: red, or what its view sets in data-dm-ink (a fader's source turns green while it sounds). */
const inkOfSelect = (select: HTMLSelectElement): DotColour => (select.dataset.dmInk as DotColour | undefined) ?? 'red';

/** Hides a <select> and puts a red screen after it. Why: each picker in SCOPE becomes a red screen one time. */
function upgrade(select: HTMLSelectElement): void {
  if (select.dataset.dmUp) return;
  select.dataset.dmUp = '1';
  select.classList.add('dm-hidden-select');
  const screen = document.createElement('span');
  screen.className = 'dm-name dm-select';
  screen.tabIndex = 0;
  screen.setAttribute('role', 'button');
  screen.setAttribute('aria-haspopup', 'listbox');
  screen.setAttribute('aria-label', select.getAttribute('aria-label') || 'assign');
  const go = (domEvent: Event) => { domEvent.preventDefault(); domEvent.stopPropagation(); if (dotMenuOpenFrom(screen)) step(select, screen); else open(select, screen); };
  screen.addEventListener('click', go);
  // A right click also opens or closes the list.
  screen.addEventListener('contextmenu', (domEvent) => { domEvent.preventDefault(); domEvent.stopPropagation(); if (dotMenuOpenFrom(screen)) close(); else open(select, screen); });
  screen.addEventListener('keydown', (domEvent) => { if (domEvent.key === 'Enter' || domEvent.key === ' ' || domEvent.key === 'ArrowDown') go(domEvent); });
  select.after(screen);
  setDotName(screen, label(select), columnsOf(select), inkOfSelect(select), rowsOf(select), 'left', splitOf(select));
  unwatch.set(screen, onShown(screen, (on) => showChange(select, on)));
}

/** Adds a picker to `shown` or removes it, and starts or stops the poll. Why: no poll runs while no picker shows (#81). */
function showChange(select: HTMLSelectElement, on: boolean): void {
  if (on) {
    shown.add(select);
    // The view can have set the value while the screen was hidden.
    draw(select);
    if (!poll) poll = window.setInterval(sync, POLL_MILLISECONDS);
  } else {
    shown.delete(select);
    if (!shown.size && poll) { window.clearInterval(poll); poll = 0; }
  }
}

/** Writes the value of one <select> on its red screen. Why: a pick, a change event, setSelect and the poll use it. */
function draw(select: HTMLSelectElement): void {
  const screen = select.nextElementSibling as HTMLElement | null;
  if (!screen?.classList.contains('dm-select')) return;
  const text = label(select);
  // setDotName does nothing when the text and the size are the same.
  setDotName(screen, text, columnsOf(select), inkOfSelect(select), rowsOf(select), 'left', splitOf(select));
  screen.classList.toggle('dm-disabled', select.disabled);
  // Write only on a change: compare with the text to write, not with the title of the select.
  const title = `${text} · ${select.title}`;
  if (select.title && screen.title !== title) screen.title = title;
}

/** Shows the value of its <select> on each red screen that is on screen. Why: some views set .value without an event. */
function sync(): void {
  shown.forEach(draw);
}

/** Stops watching the red screens in a removed node. Why: the views draw their pickers again, and the old screens must not stay in memory (#81). */
function forget(node: Element): void {
  if (node.isConnected) return; // Moved, not removed.
  const one = (screen: Element) => { unwatch.get(screen)?.(); unwatch.delete(screen); };
  if (node.classList.contains('dm-select')) one(node);
  else if (node.firstElementChild) node.querySelectorAll('.dm-select').forEach(one);
}

/**
 * Starts the red pickers: it upgrades each <select> in SCOPE now and when it comes. The screens on screen sync each 300 milliseconds.
 * Why: app.ts calls it one time at the start. The listeners close the list on Escape, a click elsewhere, a scroll or a resize.
 */
export function initialiseDotSelects(): void {
  initialiseLazyOptions();
  const scan = (root: ParentNode) => root.querySelectorAll<HTMLSelectElement>(SCOPE).forEach(upgrade);
  scan(document);
  // Modules mount late and draw again: upgrade a new <select> before the browser paints it.
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of Array.from(mutation.removedNodes)) if (node instanceof Element) forget(node);
      for (const node of Array.from(mutation.addedNodes)) {
        if (!(node instanceof Element)) continue;
        if (node.matches(SCOPE)) upgrade(node as HTMLSelectElement);
        else if (node.querySelector('select')) scan(node);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('change', (domEvent) => { const target = domEvent.target as Element; if (target?.matches?.('select[data-dm-up]')) draw(target as HTMLSelectElement); });
  // A press on the own screen of the list is not "elsewhere" (it takes the next choice).
  document.addEventListener('pointerdown', (domEvent) => { if (menu && !menu.contains(domEvent.target as Node) && !menuAnchor?.contains(domEvent.target as Node)) close(); }, true);
  document.addEventListener('keydown', (domEvent) => { if (domEvent.key === 'Escape') close(); });
  addEventListener('resize', close);
  document.addEventListener('scroll', (domEvent) => { if (menu && !menu.contains(domEvent.target as Node)) close(); }, true);
}
