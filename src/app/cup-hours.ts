/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * THE COFFEE CUP COUNTER: one tiny cup for every hour this person has used the XTM (user, 2026-12-19: "a coffee cup
 * counter that adds a coffee cup for every hour the person uses the website", "the coffee cups start showing up, 10 for
 * the user being there for 10 hours", "every hour it adds a coffee cup somewhere by peppermint").
 *
 * - An hour of use: the tab shows, and the user did something in the last 5 minutes. Counted each 15 s, kept in
 *   localStorage xtm.cupHours.sec, so the hours add up over the visits. Nothing leaves the browser.
 * - The cups stand in a row on top of the POD-22 strip (on a rail of no height before it), at its right over the donate cup; past 12 the row ends in +N.
 * - A new hour: Peppermint pops up by the row and puts the cup down (Peppermint.WBSps.ca peppermintBrings), when he is
 *   visiting; otherwise the cup drops in alone.
 * - window.xtmCupHours.add(h) adds h hours (a test).
 *
 * Used by: src/views/xtm-view.ts (cupShelf, beside the donate cup), src/app.ts (initCupHours).
 */
import { peppermintBrings } from '../../Peppermint.WBSps.ca/web';

const KEY = 'xtm.cupHours.sec';
const TICK = 15_000, IDLE = 5 * 60_000, SHOWN = 12;
const MUG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5h8v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#f4f1ea" stroke="#3a2a1e" stroke-width="1"/><path d="M11 6.5h1.3a1.8 1.8 0 0 1 0 3.6H11" fill="none" stroke="#3a2a1e" stroke-width="1.1"/><path d="M3.6 6.4h6.8" stroke="#6b3f1f" stroke-width="1.6"/><path d="M6 1.5c-.6.9.6 1.4 0 2.4M8.5 1.5c-.6.9.6 1.4 0 2.4" fill="none" stroke="#bbb" stroke-width=".7" stroke-linecap="round"/></svg>';

const read = (): number => { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } };
const write = (s: number) => { try { localStorage.setItem(KEY, String(Math.round(s))); } catch { /* storage blocked */ } };
const hours = (s = read()) => Math.floor(s / 3600);

let shelf: HTMLElement | null = null;

function paint(fresh = false): void {
  if (!shelf) return;
  const h = hours();
  const n = Math.min(h, SHOWN);
  shelf.innerHTML = Array.from({ length: n }, (_, i) => `<span class="ch-cup${fresh && i === n - 1 ? ' ch-new' : ''}">${MUG}</span>`).join('')
    + (h > SHOWN ? `<span class="ch-more">+${h - SHOWN}</span>` : '');
  const t = h === 0 ? 'The coffee counter: a cup for every hour here (Peppermint brings them)' : `${h} hour${h === 1 ? '' : 's'} here: a coffee cup for each (Peppermint brings them)`;
  shelf.title = t; shelf.setAttribute('aria-label', t);
  shelf.hidden = h === 0;
}

/** A new hour: Peppermint brings the cup, or it drops in alone. */
function arrive(h: number): void {
  if (!shelf?.isConnected) { paint(); return; }
  shelf.hidden = false;
  const r = shelf.getBoundingClientRect();
  const x = r.left + Math.min(h, SHOWN) * 13 - 6;
  if (!peppermintBrings(x, r.top, `hour ${h}! ☕`, () => paint(true))) paint(true);
}

/** The row of cups on top of the POD-22's wrapper. Why: the XTM view makes it beside the donate cup. */
export function cupShelf(wrap: HTMLElement): HTMLElement {
  shelf = document.createElement('div');
  shelf.className = 'cup-hours';
  shelf.setAttribute('role', 'img');
  // a rail of no height just above the POD-22 (the strip clips what sticks out of it), the row standing on it
  const rail = document.createElement('div');
  rail.className = 'cup-hours-rail';
  rail.append(shelf);
  wrap.before(rail);
  paint();
  return shelf;
}

/** Counts the hours of use. Why: src/app.ts calls it once. */
export function initCupHours(): void {
  let last = Date.now();
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'pointermove'] as const) addEventListener(ev, () => { last = Date.now(); }, { passive: true, capture: true });
  let prev = performance.now();
  setInterval(() => {
    const now = performance.now(), dt = Math.min(now - prev, TICK * 2); prev = now;
    if (document.hidden || Date.now() - last > IDLE) return;
    const before = read(), after = before + dt / 1000;
    write(after);
    if (hours(after) > hours(before)) arrive(hours(after));
  }, TICK);
  (window as unknown as { xtmCupHours?: object }).xtmCupHours = {
    add: (h = 1) => { const b = read(); write(b + h * 3600); arrive(hours(b + h * 3600)); },
    hours: () => hours(),
  };
}
