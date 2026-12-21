/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * MEMBER MODE on a phone or a tablet: no Control or Alternate key there, so three fingers fill the cup. Hold two of the
 * left meters, then tap a third: the left meters are the VU (Volume Unit) meter and the PPM (Peak Programme Meter) of
 * the LEFT pair and the two vertical VU meters of the loudness view (L and R). Hold the LEFT pair and tap the vertical
 * VU at the left, or hold L and R and tap the LEFT pair's VU: either fills it.
 *
 * Why: the user asked for it (user, 2026-12-21: a phone "needs a special phone mode", "touching three things at once",
 * "holding the two left VU meters at a time then tapping the left most", "the tablet version of the member mode").
 * The cup's fill is donate-cup.ts fillCup.
 * Used by: src/app.ts.
 */

import { fillCup, isMember } from '../views/donate-cup';

/** The longest the third finger may rest and still be a tap, in milliseconds. */
const TAP_MILLISECONDS = 800;

/** Gives the left meters on the screen now: the LEFT pair (meters 0 and 1) and the loudness view's vertical L and R. */
function leftMeters(): Element[] {
  const meters: Element[] = [];
  for (const id of ['xtm_meter_group_0', 'xtm_meter_group_1']) {
    const meter = document.getElementById(id);
    if (meter) meters.push(meter);
  }
  meters.push(...document.querySelectorAll('.dbfs-vu-mod .ir-vu'));
  return meters.filter((meter) => { const box = meter.getBoundingClientRect(); return box.width > 0 && box.height > 0; });
}

/** Gives the meter of `meters` under the point, or null. By its box: a needle's canvas laid over a meter does not hide it. */
function meterAt(across: number, down: number, meters: Element[]): Element | null {
  return meters.find((meter) => {
    const box = meter.getBoundingClientRect();
    return across >= box.left && across <= box.right && down >= box.top && down <= box.bottom;
  }) ?? null;
}

/** Watches for the three fingers. Why: once for the page, at start. */
export function initialiseMemberTouch(): void {
  /** The third finger, while it may still be a tap: its touch and when it came down. */
  let tap: { identifier: number; time: number } | null = null;
  window.addEventListener('touchstart', (touchEvent) => {
    tap = null;
    if (touchEvent.touches.length !== 3 || isMember()) return;
    const meters = leftMeters();
    const touched = [...touchEvent.touches].map((touch) => meterAt(touch.clientX, touch.clientY, meters));
    if (touched.some((meter) => !meter) || new Set(touched).size !== 3) return;
    // three fingers on three left meters: not the page's pinch or scroll
    touchEvent.preventDefault();
    const newest = touchEvent.changedTouches[touchEvent.changedTouches.length - 1];
    tap = { identifier: newest.identifier, time: performance.now() };
  }, { capture: true, passive: false });
  window.addEventListener('touchend', (touchEvent) => {
    const third = tap;
    tap = null;
    if (!third) return;
    const lifted = [...touchEvent.changedTouches].some((touch) => touch.identifier === third.identifier);
    // the tap's finger up first, quickly, the two others still holding
    if (lifted && touchEvent.touches.length >= 2 && performance.now() - third.time <= TAP_MILLISECONDS) fillCup();
  }, { capture: true, passive: true });
  window.addEventListener('touchcancel', () => { tap = null; }, { capture: true, passive: true });
}
