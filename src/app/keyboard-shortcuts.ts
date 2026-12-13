/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The keyboard shortcuts of the meter.
 *
 * - M: MODE (the next rack).
 * - S: SOURCE (the next INPUT).
 * - Up / U and Down / D: the trim.
 * - H: the setup (a hold of MODE).
 * - P: the power.
 * - T: the clock.
 *
 * Why it is a separate file: the shortcuts are one job, and src/app.ts starts them. Used by: src/app.ts.
 */

import type { AppContext } from './app-context';
import type { AudioSync } from './audio-sync';

/**
 * Listens for the keys above on the window. Keys typed into an INPUT, SELECT or TEXTAREA are ignored.
 *
 * Why: the user can operate the front panel without a mouse.
 */
export function initKeyboardShortcuts(ctx: AppContext, sync: AudioSync): void {
  const { model } = ctx;
  window.addEventListener('keydown', (e: any) => {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    const k = e.key.toUpperCase();
    if (k === 'M' || k === 'S') {
      // These keys do the same as the panel's keys: MODE steps the racks, SOURCE steps INPUT 1-4 (model-bindings.ts).
      ctx.view.onButtonPressed?.(k === 'M' ? 'MODE' : 'SOURCE');
    } else if (k === 'ARROWDOWN' || k === 'D') {
      model.pressDown();
    } else if (k === 'ARROWUP' || k === 'U') {
      model.pressUp();
    } else if (k === 'H') {
      model.holdMode();
    } else if (k === 'P') {
      model.togglePower();
    } else if (k === 'T') {
      window.dispatchEvent(new CustomEvent('xtm:open-clock'));
    }
  });
}
