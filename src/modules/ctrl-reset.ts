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
 * - While the show of a strip is ON AIR, a CONTROL + click that would raise its fader to unity takes two presses
 *   (issue 400, src/core/two-presses.ts). A fader of no strip follows the console. A fader at or above unity, a knob
 *   and a send fader never ask. A plain double-click is two clicks already, and never asks.
 *
 * Used by: index.html (installControlReset, with the other page-wide hooks).
 */

import { installKnobLaw } from './knob-drag';
import { mayAct } from '../core/two-presses';

/** What counts as a knob: the panel knobs, the Elma / pan knobs, the monitor knob and any slider. */
const KNOB = '.ir-knob, .wr-pan, [data-bw-level], .xtm-monitor-knob, input[type="range"]';

/** Gives the element to reset under the pointer: the slider inside a knob when it has one, else the knob. */
const knobAt = (target: EventTarget | null): HTMLElement | null => {
  const knob = target instanceof Element ? target.closest<HTMLElement>(KNOB) : null;
  if (!knob) return null;
  return knob.matches('input[type="range"]') ? knob : knob.querySelector<HTMLElement>('input[type="range"]') ?? knob;
};

/** A fader that a reset would raise. */
export interface RaisedFader {
  /** The console channel, when the fader is the fader of a channel strip. */
  channel?: number;
  /** What it sets, one name for each fader of the page. */
  target: string;
  /** The selector of its `.pgf` on the page: found again after the face draws itself again. */
  selector: string;
  /** The action in words. */
  words: string;
}

/**
 * Gives the fader that a reset would raise: a `.pgf-range` whose cap is under its unity mark (`data-detents`). Null
 * for all else: a knob, a send fader (`data-mf-send`), a fader at or above unity (a reset lowers it, or does nothing).
 * A fader of a channel strip (`.mf-fm[data-strip-meter]`, not the `.sg-fm` of a sub-group) carries its channel, so
 * that the show of the strip decides; every other fader follows the console.
 */
export function raisedFader(knob: HTMLElement): RaisedFader | null {
  if (!knob.matches('input.pgf-range') || knob.closest('[data-mf-send]')) return null;
  const unity = Number((knob.dataset.detents ?? '').split(' ')[0] || Number.NaN);
  if (!Number.isFinite(unity) || !(Number((knob as HTMLInputElement).value) < unity)) return null;
  const name = knob.getAttribute('aria-label') ?? '';
  const channel = Number(knob.closest<HTMLElement>('.mf-fm:not(.sg-fm)[data-strip-meter]')?.dataset.stripMeter);
  const selector = `.pgf:has(> input.pgf-range[aria-label=${JSON.stringify(name)}])`;
  if (Number.isInteger(channel) && channel >= 1) return { channel, target: `faders/${channel}/level`, selector, words: `CHANNEL ${channel} FADER UP TO UNITY` };
  return { target: `fader/${name}`, selector, words: `${name.toUpperCase() || 'FADER'} UP TO UNITY` };
}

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
    const raised = raisedFader(knob);
    if (raised && !mayAct({ row: 'fader_to_unity', root: document.body, event: pointerEvent, ...raised })) return;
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
