/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/** Keyboard shortcuts (M: Mode = the next rack, S: Source = the next INPUT, Up/Down: Trim, H: Setup, P: Power). */

import type { AppContext } from './app-context';
import type { AudioSync } from './audio-sync';

export function initKeyboardShortcuts(ctx: AppContext, sync: AudioSync): void {
  const { model } = ctx;
  window.addEventListener('keydown', (e: any) => {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    const k = e.key.toUpperCase();
    if (k === 'M' || k === 'S') {
      // as the panel's keys: MODE steps the racks, SOURCE the INPUT keys 1-4 (model-bindings.ts)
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
