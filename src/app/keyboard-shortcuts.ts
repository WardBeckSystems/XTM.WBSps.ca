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
 * - B: DARK, this window goes black (XTM (Ward-Beck XTM console) issue 448); with Shift, all windows of the console.
 *
 * The keys do nothing with Control, Command or Alternate held (those belong to the browser), when a control already used the
 * key, when the focus is on a control that is not on the meter face, or when SETTINGS ▸ SHORTCUTS is off (WCAG (Web
 * Content Accessibility Guidelines) 2.1.4: single character key shortcuts can be turned off).
 *
 * Why it is a separate file: the shortcuts are one job, and src/app.ts starts them. Used by: src/app.ts.
 */

import type { AppContext } from './app-context';
import type { AudioSync } from './audio-sync';

/** The browser storage key that holds 'off' when the user turned the shortcuts off. */
const STORE = 'xtm.keyboard.shortcuts';

/** The keys above, in capitals. */
const SHORTCUT_KEYS = ['M', 'S', 'D', 'U', 'H', 'P', 'T', 'B', 'ARROWUP', 'ARROWDOWN'];

/** The meters: a control there may keep the focus, and the shortcuts still act. */
const METER_FACE = '#visualizerStage, #pod22Wrap';

/**
 * Says whether a key press is a shortcut for the console.
 *
 * Why: a browser command (Control+P), a key that a control used and a key pressed on some other control must not
 * switch the meter. The clock window also takes T, so that T closes what T opened.
 */
function isShortcut(keyEvent: KeyboardEvent, key: string): boolean {
  if (!SHORTCUT_KEYS.includes(key)) return false;
  if (keyEvent.ctrlKey || keyEvent.metaKey || keyEvent.altKey || keyEvent.defaultPrevented) return false;
  const target = keyEvent.target as HTMLElement;
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName) || target.isContentEditable) return false;
  if (!target.tagName || target.tagName === 'BODY' || target.tagName === 'HTML') return true;
  return !!target.closest(key === 'T' ? `${METER_FACE}, .clock-modal-overlay` : METER_FACE);
}

/** Connects the SETTINGS tick box, and gives a function that says whether the shortcuts are on. */
function bindShortcutSwitch(): () => boolean {
  let on = true;
  try { on = localStorage.getItem(STORE) !== 'off'; } catch { /* storage blocked: on */ }
  const checkbox = document.getElementById('chkShortcutKeys') as HTMLInputElement | null;
  if (checkbox) {
    checkbox.checked = on;
    checkbox.addEventListener('change', () => {
      on = checkbox.checked;
      try { localStorage.setItem(STORE, on ? 'on' : 'off'); } catch { /* storage blocked: kept until reload */ }
    });
  }
  return () => on;
}

/**
 * Listens for the keys above on the window (see isShortcut for when they act).
 *
 * Why: the user can operate the front panel without a mouse.
 */
export function initialiseKeyboardShortcuts(context: AppContext, sync: AudioSync): void {
  const { model } = context;
  const shortcutsOn = bindShortcutSwitch();
  window.addEventListener('keydown', (keyEvent: KeyboardEvent) => {
    const key = keyEvent.key.toUpperCase();
    if (!shortcutsOn() || !isShortcut(keyEvent, key)) return;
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
      window.dispatchEvent(new CustomEvent('xtm:toggle-clock'));
    } else if (key === 'B' && !keyEvent.repeat) {
      // src/app/dark-key.ts hears it; it waits for the release of the key before the screen goes dark
      window.dispatchEvent(new CustomEvent('xtm:dark', { detail: { all: !!keyEvent.shiftKey } }));
    }
  });
}
