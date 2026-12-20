/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * CONTROL + click on a knob (or a slider) sets it back to its unity position, on every module of the page.
 *
 * Why: the user asked for it (user, 2026-12-12: "`CTRL` CLICK should restore ALL knobs to their unit position"). Each
 * rack already sets its knobs back on a double-click (insert-rack.ts reset, the faders, the A566, the AMS-81, COMS,
 * PLACE.STAGE, P160, the monitor knob). This file turns a CONTROL + click (⌘ + click on a Mac) into that double-click,
 * so that one hook gives every knob the same key, and each rack keeps its own idea of "unity".
 *
 * - The press does not start a drag: the hook catches it first (capture) and stops it.
 * - The click after it, and the context menu (CONTROL + click on a Mac), do nothing.
 *
 * Used by: index.html (installControlReset, with the other page-wide hooks).
 */

import { installKnobLaw } from './knob-drag';

/** What counts as a knob: the panel knobs, the Elma / pan knobs, the monitor knob and any slider. */
const KNOB = '.ir-knob, .wr-pan, [data-bw-level], .xtm-monitor-knob, input[type="range"]';

/** Gives the element to reset under the pointer: the slider inside a knob when it has one, else the knob. */
const knobAt = (target: EventTarget | null): HTMLElement | null => {
  const knob = target instanceof Element ? target.closest<HTMLElement>(KNOB) : null;
  if (!knob) return null;
  return knob.matches('input[type="range"]') ? knob : knob.querySelector<HTMLElement>('input[type="range"]') ?? knob;
};

/**
 * Starts the hook on the whole page. A second call does nothing.
 *
 * Why: index.html calls it once, before the racks start.
 */
export function installControlReset(): void {
  installKnobLaw(); // the other page-wide knob hook: touch-action, Elma ranges, double tap (knob-drag.ts)
  if (typeof window === 'undefined' || (window as any).__wbsControlReset) return;
  (window as any).__wbsControlReset = true;
  /** True from the press until its click: that click is eaten. */
  let eat = false;
  window.addEventListener('pointerdown', (pointerEvent) => {
    if (!(pointerEvent.ctrlKey || pointerEvent.metaKey) || pointerEvent.button !== 0) return;
    const knob = knobAt(pointerEvent.target);
    if (!knob) return;
    pointerEvent.preventDefault();
    pointerEvent.stopImmediatePropagation();
    eat = true;
    // `unity` on the event: a rack whose double-click sets a send to off (the AUXILIARY sends) sets it to unity (0 decibels) here.
    const doubleClick = new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window, detail: 2 });
    (doubleClick as MouseEvent & { unity?: boolean }).unity = true;
    knob.dispatchEvent(doubleClick);
  }, { capture: true });
  const swallow = (pageEvent: Event) => { if (eat) { pageEvent.preventDefault(); pageEvent.stopImmediatePropagation(); if (pageEvent.type === 'click') eat = false; } };
  window.addEventListener('click', swallow, { capture: true });
  window.addEventListener('contextmenu', swallow, { capture: true });
  window.addEventListener('pointerup', () => { setTimeout(() => { eat = false; }, 0); }, { capture: true });
}
