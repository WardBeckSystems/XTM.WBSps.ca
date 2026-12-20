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
export function initialiseKeyboardShortcuts(context: AppContext, sync: AudioSync): void {
  const { model } = context;
  window.addEventListener('keydown', (keyEvent: any) => {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(keyEvent.target.tagName)) return;
    const key = keyEvent.key.toUpperCase();
    if (key === 'M' || key === 'S') {
      // These keys do the same as the panel's keys: MODE steps the racks, SOURCE steps INPUT 1-4 (model-bindings.ts).
      context.view.onButtonPressed?.(key === 'M' ? 'MODE' : 'SOURCE');
    } else if (key === 'ARROWDOWN' || key === 'D') {
      model.pressDown();
    } else if (key === 'ARROWUP' || key === 'U') {
      model.pressUp();
    } else if (key === 'H') {
      model.holdMode();
    } else if (key === 'P') {
      model.togglePower();
    } else if (key === 'T') {
      window.dispatchEvent(new CustomEvent('xtm:open-clock'));
    }
  });
}
