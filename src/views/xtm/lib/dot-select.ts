/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Rack's pickers as red dot-matrix screens (user, 2026-12-04: "dot matrix with right click assignment
 * capabilities"): every <select> on a module shows what it is set to on a 16-character screen (dot-name.ts);
 * a click or a right click on the screen opens the list to assign it. The <select> stays, hidden, and keeps
 * its value and its change events, so the views' own code is untouched.
 */
import { setDotName } from './dot-name';
import { buildStreamManager, STREAM_MANAGER_MIN } from './stream-manager';
import { fillOptions, ensureOption, initLazyOptions } from './lazy-options';

const COLS = 16;
const SCOPE = '.routing-unit select';
let menu: HTMLDivElement | null = null;
let ownerEl: Element | null = null;
let menuAnchor: Element | null = null;

const label = (s: HTMLSelectElement) => {
  const o = s.selectedOptions[0];
  return (o?.textContent ?? '').replace(/\s+/g, ' ').trim() || '-';
};

function close(): void {
  if (!menu) return;
  menu.remove();
  menu = null;
  // the view may redraw again (it held its elements while the list was open)
  ownerEl?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  ownerEl = null;
  menuAnchor = null;
}

/** One choice of a red list: a heading (group) starts a group. */
export interface DotChoice { value: string; label: string; group?: string; disabled?: boolean; title?: string }

/**
 * The red list under `anchor`: pick one and `pick` gets its value. `owner` (a <select>, or any element) is told
 * focusin / focusout so a view holds its redraws while the list is open.
 */
export function openDotMenu(anchor: HTMLElement, choices: DotChoice[], current: string, pick: (v: string) => void, owner?: Element, label = 'assign'): void {
  close();
  owner?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
  ownerEl = owner ?? null;
  const m = document.createElement('div');
  m.className = 'dm-menu';
  m.setAttribute('role', 'listbox');
  m.setAttribute('aria-label', label);
  // a long list the view did not group: the STREAM MANAGER (families, outputs under their source, type to find)
  const sm = choices.length >= STREAM_MANAGER_MIN && !choices.some((c) => c.group);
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
  // under the anchor, kept on the window
  const r = anchor.getBoundingClientRect();
  const mw = Math.max(r.width, m.offsetWidth), mh = m.offsetHeight;
  const x = Math.min(Math.max(4, r.left), innerWidth - mw - 4);
  const y = r.bottom + mh + 4 < innerHeight ? r.bottom + 2 : Math.max(4, r.top - mh - 2);
  Object.assign(m.style, { left: `${x}px`, top: `${y}px`, minWidth: `${r.width}px` });
  menu = m;
  menuAnchor = anchor;
  if (sm) {
    // held at its opening size while the search narrows it; the search has the keys, the pick is in view
    Object.assign(m.style, { height: `${m.offsetHeight}px`, width: `${m.offsetWidth}px` });
    m.querySelector<HTMLInputElement>('.sm-find')?.focus();
    m.querySelector<HTMLElement>('.dm-on')?.scrollIntoView({ block: 'center' });
    return;
  }
  (m.querySelector<HTMLButtonElement>('.dm-on') ?? m.querySelector<HTMLButtonElement>('.dm-opt'))?.focus();
}

/** Whether the list is open from `anchor` (a second click on it closes it). */
export const dotMenuOpenFrom = (anchor: Element) => !!menu && menuAnchor === anchor;
export { close as closeDotMenu };

function choicesOf(sel: HTMLSelectElement): DotChoice[] {
  // a picker of a shared list holds its picked choice alone until now (lazy-options.ts)
  fillOptions(sel);
  const choices: DotChoice[] = [];
  for (const c of Array.from(sel.children)) {
    const add = (o: HTMLOptionElement, group?: string) => choices.push({ value: o.value, label: o.textContent ?? '', group, disabled: o.disabled, title: o.title || undefined });
    if (c instanceof HTMLOptGroupElement) Array.from(c.children).forEach((o) => o instanceof HTMLOptionElement && add(o, c.label));
    else if (c instanceof HTMLOptionElement) add(c);
  }
  return choices;
}

/** Set `sel` to `v` as a pick from its list would (input + change), its screen written again. */
function setSel(sel: HTMLSelectElement, v: string): void {
  // a redraw while the list was open may have taken the <select>: then nothing to set
  if (sel.isConnected && sel.value !== v) {
    ensureOption(sel, v);
    sel.value = v;
    sel.dispatchEvent(new Event('input', { bubbles: true }));
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }
  sync();
}

/** The screen pressed again while its list shows: the next choice taken, round (user, 2026-12-10: "pushing the button
 *  over and over should cycle the list choices"), the list staying open on it. */
function step(sel: HTMLSelectElement, screen: HTMLElement): void {
  const ok = choicesOf(sel).filter((c) => !c.disabled);
  if (!ok.length) return;
  const i = ok.findIndex((c) => c.value === sel.value);
  setSel(sel, ok[(i + 1) % ok.length]!.value);
  open(sel, screen);
}

function open(sel: HTMLSelectElement, screen: HTMLElement): void {
  if (sel.disabled) return;
  const choices = choicesOf(sel);
  openDotMenu(screen, choices, sel.value, (v) => {
    setSel(sel, v);
  }, sel, sel.getAttribute('aria-label') || 'assign');
}

/** in the Settings drawer: larger dots (user, 2026-12-11: "larger dots"): fewer characters a line, two lines */
const inDrawer = (s: HTMLSelectElement): boolean => !!s.closest('.drawer-card');
/** a <select data-dm-rows="2"> shows its value on two lines; so does every Settings picker */
const rowsOf = (s: HTMLSelectElement): 1 | 2 => (s.dataset.dmRows === '2' || (!s.dataset.dmRows && inDrawer(s)) ? 2 : 1);
/** a picker's own screen width in characters (data-dm-cols), else 12 in Settings, else 16 */
const colsOf = (s: HTMLSelectElement): number => +(s.dataset.dmCols ?? 0) || (inDrawer(s) ? 12 : COLS);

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
  // a right click still opens or closes the list
  screen.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (dotMenuOpenFrom(screen)) close(); else open(sel, screen); });
  screen.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') go(e); });
  sel.after(screen);
  setDotName(screen, label(sel), colsOf(sel), 'red', rowsOf(sel));
}

/** Every upgraded screen shows its <select>'s value (the views set .value without an event). */
function sync(): void {
  if (document.hidden) return; // lazy: nothing while the browser tab is hidden
  document.querySelectorAll<HTMLSelectElement>('select[data-dm-up]').forEach((s) => {
    const screen = s.nextElementSibling as HTMLElement | null;
    if (!screen?.classList.contains('dm-select')) return;
    setDotName(screen, label(s), colsOf(s), 'red', rowsOf(s));
    screen.classList.toggle('dm-disabled', s.disabled);
    // (written only on a change: compared with what it would write, not with the select's own title)
    const title = `${label(s)} · ${s.title}`;
    if (s.title && screen.title !== title) screen.title = title;
  });
}

export function initDotSelects(): void {
  initLazyOptions();
  const scan = (root: ParentNode) => root.querySelectorAll<HTMLSelectElement>(SCOPE).forEach(upgrade);
  scan(document);
  // modules mount late and redraw: upgrade a new <select> before the browser paints it
  new MutationObserver((ms) => {
    for (const m of ms) for (const n of Array.from(m.addedNodes)) {
      if (!(n instanceof Element)) continue;
      if (n.matches(SCOPE)) upgrade(n as HTMLSelectElement);
      else if (n.querySelector('select')) scan(n);
    }
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('change', (e) => { if ((e.target as Element)?.matches?.('select[data-dm-up]')) sync(); });
  setInterval(sync, 300);
  // a press on the list's own screen is not "away" (it steps the list on)
  document.addEventListener('pointerdown', (e) => { if (menu && !menu.contains(e.target as Node) && !menuAnchor?.contains(e.target as Node)) close(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  addEventListener('resize', close);
  document.addEventListener('scroll', (e) => { if (menu && !menu.contains(e.target as Node)) close(); }, true);
}
