/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * CTRL + click on a knob (or a slider) sets it back to its unity position, on every module of the page.
 *
 * Why: the user asked for it (user, 2026-12-12: "CTRL CLICK should restore ALL knobs to their unit position"). Each
 * rack already sets its knobs back on a double-click (insert-rack.ts reset, the faders, the A566, the AMS-81, COMS,
 * PLACE.STAGE, P160, the monitor knob). This file turns a CTRL + click (⌘ + click on a Mac) into that double-click,
 * so that one hook gives every knob the same key, and each rack keeps its own idea of "unity".
 *
 * - The press does not start a drag: the hook catches it first (capture) and stops it.
 * - The click after it, and the context menu (CTRL + click on a Mac), do nothing.
 *
 * Used by: index.html (installCtrlReset, with the other page-wide hooks).
 */

import { installKnobLaw } from './knob-drag';

/** What counts as a knob: the panel knobs, the Elma / pan knobs, the monitor knob and any slider. */
const KNOB = '.ir-knob, .wr-pan, [data-bw-level], .xtm-monitor-knob, input[type="range"]';

/** Gives the element to reset under the pointer: the slider inside a knob when it has one, else the knob. */
const knobAt = (t: EventTarget | null): HTMLElement | null => {
  const k = t instanceof Element ? t.closest<HTMLElement>(KNOB) : null;
  if (!k) return null;
  return k.matches('input[type="range"]') ? k : k.querySelector<HTMLElement>('input[type="range"]') ?? k;
};

/**
 * Starts the hook on the whole page. A second call does nothing.
 *
 * Why: index.html calls it once, before the racks start.
 */
export function installCtrlReset(): void {
  installKnobLaw(); // the other page-wide knob hook: touch-action, Elma ranges, double tap (knob-drag.ts)
  if (typeof window === 'undefined' || (window as any).__wbsCtrlReset) return;
  (window as any).__wbsCtrlReset = true;
  /** True from the press until its click: that click is eaten. */
  let eat = false;
  window.addEventListener('pointerdown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.button !== 0) return;
    const k = knobAt(e.target);
    if (!k) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    eat = true;
    // `unity` on the event: a rack whose double-click sets a send to off (the AUX sends) sets it to unity (0 dB) here.
    const ev = new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window, detail: 2 });
    (ev as MouseEvent & { unity?: boolean }).unity = true;
    k.dispatchEvent(ev);
  }, { capture: true });
  const swallow = (e: Event) => { if (eat) { e.preventDefault(); e.stopImmediatePropagation(); if (e.type === 'click') eat = false; } };
  window.addEventListener('click', swallow, { capture: true });
  window.addEventListener('contextmenu', swallow, { capture: true });
  window.addEventListener('pointerup', () => { setTimeout(() => { eat = false; }, 0); }, { capture: true });
}
