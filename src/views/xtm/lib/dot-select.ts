/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The pickers of the Rack as red dot-matrix screens (user, 2026-12-04: "dot matrix with right click assignment
 * capabilities"). Each <select> on a module shows its setting on a 16-character screen (dot-name.ts). A click or a
 * right click on the screen opens the list to assign it. The <select> stays, hidden, and keeps its value and its
 * change events. Thus the code of the views does not change.
 *
 * Why: the red screens replace the native pickers on all modules. This file also gives openDotMenu, the red list
 * that faces open from their own screens.
 * Used by: app.ts (initDotSelects), dot-step.ts, stream-manager.ts (type), many views in src and many module faces.
 *
 * Lazy (#81): only the screens on screen are drawn again. A trace showed the old 300 ms poll over every picker of
 * the page (hundreds, almost all in hidden views) at 6-8 ms each time.
 */
import { setDotName } from './dot-name';
import { buildStreamManager, STREAM_MANAGER_MIN } from './stream-manager';
import { isFlowList } from './flow-list';
import type { Cascade } from './pool-manager';
import { fillOptions, ensureOption, initLazyOptions } from './lazy-options';
import { onShown } from '../../../modules/visible-loop';

/** The width of a picker screen, in characters. */
const COLS = 16;
/** The <select> elements that become red screens. */
const SCOPE = '.routing-unit select';
/** The open list, its owner and its anchor (one list at a time). */
let menu: HTMLDivElement | null = null;
let ownerEl: Element | null = null;
let menuAnchor: Element | null = null;
/** The pickers whose red screens are on screen now (#81). The 300 ms poll walks only these. */
const shown = new Set<HTMLSelectElement>();
/** The unwatch of each screen. Why: a screen that leaves the page stops being watched. */
const unwatch = new WeakMap<Element, () => void>();
/** The poll that follows the views that set .value without an event. It runs only while `shown` holds a picker. */
let poll = 0;
/** The time between two polls, in ms. */
const POLL_MS = 300;

/** Gives the text of the picked option, or '-'. */
const label = (s: HTMLSelectElement) => {
  const o = s.selectedOptions[0];
  return (o?.textContent ?? '').replace(/\s+/g, ' ').trim() || '-';
};

/** Closes the open list. Why: a pick, Escape, a click elsewhere, a scroll or a resize ends the list. */
function close(): void {
  if (!menu) return;
  menu.remove();
  menu = null;
  // The view can draw again now (it kept its elements while the list was open).
  ownerEl?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  ownerEl = null;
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
export function openDotMenu(anchor: HTMLElement, choices: DotChoice[], current: string, pick: (v: string) => void, owner?: Element, label = 'assign'): void {
  close();
  owner?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
  ownerEl = owner ?? null;
  const m = document.createElement('div');
  m.className = 'dm-menu';
  m.setAttribute('role', 'listbox');
  m.setAttribute('aria-label', label);
  // A long list without groups from the view: the STREAM MANAGER (families, outputs below their source, type to find).
  const sm = choices.length >= STREAM_MANAGER_MIN && !choices.some((c) => c.group);
  // A long list of flows: the POOL MANAGER window (user, 2026-12-14), with the STREAM MANAGER list at its side.
  // Grouped lists of flows too (the RX-8: "these should use the pool manager as well"); not carts, keys or places.
  if (choices.length >= STREAM_MANAGER_MIN && isFlowList(choices)) {
    const own = owner instanceof HTMLElement ? owner : anchor;
    const dest = { ch: own.dataset.mfCh ? +own.dataset.mfCh : undefined, group: own.dataset.sgGroup ? +own.dataset.sgGroup : undefined, cascade: cascadeOf(own) };
    document.body.appendChild(m);
    menu = m;
    menuAnchor = anchor;
    // Loaded on the first long pick, not at launch (perf budget mainJsKB, #100); a menu closed meanwhile is left alone.
    void import('./pool-manager').then(({ buildPoolManager }) => {
      if (menu !== m) return;
      buildPoolManager(m, choices, current, (v) => { close(); pick(v); }, close, dest);
      m.querySelector<HTMLInputElement>('.sm-find')?.focus();
    });
    return;
  }
  if (sm) buildStreamManager(m, choices, current, (v) => { close(); pick(v); });
  let group: string | undefined;
  if (!sm) for (const c of choices) {
    if (c.group !== group) {
      group = c.group;
      if (group) { const h = document.createElement('b'); h.textContent = group; m.appendChild(h); }
    }
    const b = document.createElement('button');
    b.type = 'button';
    const on = c.value === current;
    b.className = 'dm-opt' + (on ? ' dm-on' : '');
    b.setAttribute('role', 'option');
    b.setAttribute('aria-selected', String(on));
    b.disabled = !!c.disabled;
    b.textContent = c.label;
    if (c.title) b.title = c.title;
    b.addEventListener('click', () => { close(); pick(c.value); });
    m.appendChild(b);
  }
  document.body.appendChild(m);
  // Put the list below the anchor, in the window.
  const r = anchor.getBoundingClientRect();
  const mw = Math.max(r.width, m.offsetWidth), mh = m.offsetHeight;
  const x = Math.min(Math.max(4, r.left), innerWidth - mw - 4);
  const y = r.bottom + mh + 4 < innerHeight ? r.bottom + 2 : Math.max(4, r.top - mh - 2);
  Object.assign(m.style, { left: `${x}px`, top: `${y}px`, minWidth: `${r.width}px` });
  menu = m;
  menuAnchor = anchor;
  if (sm) {
    // Keep the size at the opening while the search makes the list shorter. The search gets the keys; the pick shows.
    Object.assign(m.style, { height: `${m.offsetHeight}px`, width: `${m.offsetWidth}px` });
    m.querySelector<HTMLInputElement>('.sm-find')?.focus();
    m.querySelector<HTMLElement>('.dm-on')?.scrollIntoView({ block: 'center' });
    return;
  }
  (m.querySelector<HTMLButtonElement>('.dm-on') ?? m.querySelector<HTMLButtonElement>('.dm-opt'))?.focus();
}

/** Tells if the list is open from `anchor`. Why: a second click on the anchor closes the list. */
export const dotMenuOpenFrom = (anchor: Element) => !!menu && menuAnchor === anchor;
export { close as closeDotMenu };

/** Gives the options of a <select> as choices, with their groups. Why: the red list draws them. */
function choicesOf(sel: HTMLSelectElement): DotChoice[] {
  // A picker of a shared list holds only its picked choice until now (lazy-options.ts).
  fillOptions(sel);
  const choices: DotChoice[] = [];
  for (const c of Array.from(sel.children)) {
    const add = (o: HTMLOptionElement, group?: string) => choices.push({ value: o.value, label: o.textContent ?? '', group, disabled: o.disabled, title: o.title || undefined });
    if (c instanceof HTMLOptGroupElement) Array.from(c.children).forEach((o) => o instanceof HTMLOptionElement && add(o, c.label));
    else if (c instanceof HTMLOptionElement) add(c);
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
  const row = ROWS.find(([k]) => own.dataset[k] !== undefined);
  if (!row) return undefined;
  const home = own.closest('.routing-unit') ?? document;
  const at = (n: number) => [...home.querySelectorAll<HTMLSelectElement>(`select[${row[1]}="${n}"]`)].find((s) => !s.disabled);
  const from = +own.dataset[row[0]]!;
  const ns: number[] = [];
  for (let n = from; at(n); n++) ns.push(n);
  return {
    names: ns.map((n) => `${row[2]} ${n + 1}`),
    set: async (vs) => {
      for (const [i, v] of vs.entries()) {
        const s = at(ns[i]!);
        if (s) {
          fillOptions(s);
          // an input of the router writes a stream "rxs:<ref>", its RECEIVERS row and the RX-8 write "<ref>"
          const ref = v.replace(/^rxs:/, '');
          const val = [v, ref, `rxs:${ref}`].find((x) => [...s.options].some((o) => o.value === x));
          if (val) setSel(s, val);
        }
        await new Promise((r) => setTimeout(r, 120));
      }
    },
  };
}

/** Sets `sel` to `v` as a pick from its list does (input + change events) and writes its screen again. Why: the view code listens to those events. */
function setSel(sel: HTMLSelectElement, v: string): void {
  // A redraw while the list was open can remove the <select>. Then there is nothing to set.
  if (sel.isConnected && sel.value !== v) {
    ensureOption(sel, v);
    sel.value = v;
    sel.dispatchEvent(new Event('input', { bubbles: true }));
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }
  draw(sel);
}

/**
 * Sets the value of an upgraded <select> and writes its red screen again at once. It sends no event (as `.value =`).
 *
 * Why: a view that sets the value of a picker calls this. The screen then follows at once, without the poll (#81).
 * A view that still writes `.value =` gets its screen written by the poll while the screen is on screen, or when it
 * comes on screen.
 */
export function setSelect(sel: HTMLSelectElement, v: string): void {
  if (sel.value !== v) { ensureOption(sel, v); sel.value = v; }
  draw(sel);
}

/**
 * Takes the next choice (after the last comes the first) when the user presses the screen again while its list is
 * open. The list stays open. Why: user, 2026-12-10: "pushing the button over and over should cycle the list choices".
 */
function step(sel: HTMLSelectElement, screen: HTMLElement): void {
  const ok = choicesOf(sel).filter((c) => !c.disabled);
  if (!ok.length) return;
  const i = ok.findIndex((c) => c.value === sel.value);
  setSel(sel, ok[(i + 1) % ok.length]!.value);
  open(sel, screen);
}

/** Opens the red list of a <select> below its screen. Why: a click, Enter, Space or ↓ on the screen. */
function open(sel: HTMLSelectElement, screen: HTMLElement): void {
  if (sel.disabled) return;
  const choices = choicesOf(sel);
  openDotMenu(screen, choices, sel.value, (v) => {
    setSel(sel, v);
  }, sel, sel.getAttribute('aria-label') || 'assign');
}

/** Tells if the picker is in the Settings drawer. There the dots are larger (user, 2026-12-11: "larger dots"): fewer characters on a line, two lines. */
const inDrawer = (s: HTMLSelectElement): boolean => !!s.closest('.drawer-card');
/** Gives the rows of a picker: 2 for <select data-dm-rows="2"> and for each Settings picker, else 1. */
const rowsOf = (s: HTMLSelectElement): 1 | 2 => (s.dataset.dmRows === '2' || (!s.dataset.dmRows && inDrawer(s)) ? 2 : 1);
/** Gives the screen width of a picker in characters: data-dm-cols, else 12 in Settings, else 16. */
const colsOf = (s: HTMLSelectElement): number => +(s.dataset.dmCols ?? 0) || (inDrawer(s) ? 12 : COLS);
/** Gives how a two-row picker cuts its text: data-dm-split="chars" cuts straight (the M470R's 2 × 4), else at words. */
const splitOf = (s: HTMLSelectElement): 'words' | 'chars' => (s.dataset.dmSplit === 'chars' ? 'chars' : 'words');

/** Hides a <select> and puts a red screen after it. Why: each picker in SCOPE becomes a red screen one time. */
function upgrade(sel: HTMLSelectElement): void {
  if (sel.dataset.dmUp) return;
  sel.dataset.dmUp = '1';
  sel.classList.add('dm-hidden-select');
  const screen = document.createElement('span');
  screen.className = 'dm-name dm-select';
  screen.tabIndex = 0;
  screen.setAttribute('role', 'button');
  screen.setAttribute('aria-haspopup', 'listbox');
  screen.setAttribute('aria-label', sel.getAttribute('aria-label') || 'assign');
  const go = (e: Event) => { e.preventDefault(); e.stopPropagation(); if (dotMenuOpenFrom(screen)) step(sel, screen); else open(sel, screen); };
  screen.addEventListener('click', go);
  // A right click also opens or closes the list.
  screen.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (dotMenuOpenFrom(screen)) close(); else open(sel, screen); });
  screen.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') go(e); });
  sel.after(screen);
  setDotName(screen, label(sel), colsOf(sel), 'red', rowsOf(sel), 'left', splitOf(sel));
  unwatch.set(screen, onShown(screen, (on) => showChange(sel, on)));
}

/** Adds a picker to `shown` or removes it, and starts or stops the poll. Why: no poll runs while no picker shows (#81). */
function showChange(sel: HTMLSelectElement, on: boolean): void {
  if (on) {
    shown.add(sel);
    // The view can have set the value while the screen was hidden.
    draw(sel);
    if (!poll) poll = window.setInterval(sync, POLL_MS);
  } else {
    shown.delete(sel);
    if (!shown.size && poll) { window.clearInterval(poll); poll = 0; }
  }
}

/** Writes the value of one <select> on its red screen. Why: a pick, a change event, setSelect and the poll use it. */
function draw(s: HTMLSelectElement): void {
  const screen = s.nextElementSibling as HTMLElement | null;
  if (!screen?.classList.contains('dm-select')) return;
  const text = label(s);
  // setDotName does nothing when the text and the size are the same.
  setDotName(screen, text, colsOf(s), 'red', rowsOf(s), 'left', splitOf(s));
  screen.classList.toggle('dm-disabled', s.disabled);
  // Write only on a change: compare with the text to write, not with the title of the select.
  const title = `${text} · ${s.title}`;
  if (s.title && screen.title !== title) screen.title = title;
}

/** Shows the value of its <select> on each red screen that is on screen. Why: some views set .value without an event. */
function sync(): void {
  shown.forEach(draw);
}

/** Stops watching the red screens in a removed node. Why: the views draw their pickers again, and the old screens must not stay in memory (#81). */
function forget(n: Element): void {
  if (n.isConnected) return; // Moved, not removed.
  const one = (screen: Element) => { unwatch.get(screen)?.(); unwatch.delete(screen); };
  if (n.classList.contains('dm-select')) one(n);
  else if (n.firstElementChild) n.querySelectorAll('.dm-select').forEach(one);
}

/**
 * Starts the red pickers: it upgrades each <select> in SCOPE now and when it comes. The screens on screen sync each 300 ms.
 * Why: app.ts calls it one time at the start. The listeners close the list on Escape, a click elsewhere, a scroll or a resize.
 */
export function initDotSelects(): void {
  initLazyOptions();
  const scan = (root: ParentNode) => root.querySelectorAll<HTMLSelectElement>(SCOPE).forEach(upgrade);
  scan(document);
  // Modules mount late and draw again: upgrade a new <select> before the browser paints it.
  new MutationObserver((ms) => {
    for (const m of ms) {
      for (const n of Array.from(m.removedNodes)) if (n instanceof Element) forget(n);
      for (const n of Array.from(m.addedNodes)) {
        if (!(n instanceof Element)) continue;
        if (n.matches(SCOPE)) upgrade(n as HTMLSelectElement);
        else if (n.querySelector('select')) scan(n);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('change', (e) => { const t = e.target as Element; if (t?.matches?.('select[data-dm-up]')) draw(t as HTMLSelectElement); });
  // A press on the own screen of the list is not "elsewhere" (it takes the next choice).
  document.addEventListener('pointerdown', (e) => { if (menu && !menu.contains(e.target as Node) && !menuAnchor?.contains(e.target as Node)) close(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  addEventListener('resize', close);
  document.addEventListener('scroll', (e) => { if (menu && !menu.contains(e.target as Node)) close(); }, true);
}
