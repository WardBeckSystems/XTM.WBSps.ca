/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The DARK key of the footer and the shortcut B (XTM (Ward-Beck XTM console) issue 448).
 *
 * | Action                                   | Result                                                   |
 * |------------------------------------------|----------------------------------------------------------|
 * | A press of DARK (or Enter, Space)        | The WIREFRAME look; the next press gives the look before |
 * | A hold of 600 milliseconds               | Each console window of this browser goes dark            |
 * | Key B                                    | This window, also where there is no footer               |
 * | Shift + B                                | All windows                                              |
 * | Any touch or key while dark              | Lights the screen, and presses nothing                   |
 *
 * Why a press is the wireframe (user, 2027-01-02: "the dark button should be into wireframe mode"): thin lines on black
 * give little light, and the operator still sees and works each control. Black is the hold and the shortcut.
 *
 * The key is made here, after the first paint, beside CHANGES: the launch of the page does not wait for it, and
 * index.html holds no element for it. A pop-out and a very small window have no footer: there the shortcut acts
 * (src/app/keyboard-shortcuts.ts sends the window event `xtm:dark`; the SHORTCUTS switch of SETTINGS applies).
 * The key is to move to the meter bridge (XTM issue 454).
 *
 * Why a separate file: the state and the cover are src/core/screen-dark.ts, with no face; this is the face.
 * Used by: src/app.ts (after the first paint). Checked by: tools/check-screen-dark.mjs.
 */
import { goDark, startScreenDark } from '../core/screen-dark';
import { lookOf } from '../core/looks';

/** The hold that darkens all windows, in milliseconds. */
export const HOLD_FOR_ALL_MILLISECONDS = 600;

/** The sessionStorage key of the look that the next press gives back. */
const LOOK_BEFORE = 'xtm.dark.look';

/** True while the page wears the wireframe look. */
const isWireframe = (): boolean => document.body.classList.contains('theme-wireframe');

/** Puts the wireframe look on, or the look before it. A page with no looks to change goes black. */
function turnWireframe(): void {
  const { setMode } = window as unknown as { setMode?: (look: string) => void };
  if (!setMode) { goDark('window'); return; }
  let next = 'wireframe';
  try {
    // a page that opened in the wireframe has no look before it: Ward-Beck.ca is the look under the lines
    if (isWireframe()) next = lookOf(sessionStorage.getItem(LOOK_BEFORE)) ?? 'wbs-ca';
    else sessionStorage.setItem(LOOK_BEFORE, localStorage.getItem('xtm.look.worn') ?? '');
  } catch { if (isWireframe()) next = 'wbs-ca'; }
  setMode(next);
}

/**
 * Makes the DARK key in `column` (the column of CHANGES). Gives the key.
 *
 * Why the hold acts at 600 milliseconds and not at the release: the operator sees nothing change while the finger is
 * down (DARK waits for the release, so the key gets its end), and the tooltip says which of the two was asked.
 */
export function makeDarkKey(column: Element): HTMLButtonElement {
  const key = document.createElement('button');
  key.type = 'button';
  key.className = 'recent-changes-key screen-dark-key';
  key.textContent = 'DARK';
  key.title = 'DARK: the wireframe look; push again for the look before. Hold: all windows go black, the audio goes on, ANY TOUCH WAKES';
  key.setAttribute('aria-label', 'Dark: the wireframe look. Hold: all windows go black, any touch wakes');
  let timer = 0;
  let heldLong = false;
  const release = (): void => { window.clearTimeout(timer); timer = 0; };
  key.addEventListener('pointerdown', () => {
    heldLong = false;
    release();
    timer = window.setTimeout(() => { heldLong = true; goDark('all'); }, HOLD_FOR_ALL_MILLISECONDS);
  });
  key.addEventListener('pointerup', release);
  key.addEventListener('pointercancel', release);
  key.addEventListener('pointerleave', release);
  key.addEventListener('click', (clickEvent) => {
    clickEvent.stopPropagation();
    if (heldLong) { heldLong = false; return; }
    turnWireframe();
  });
  // the look also changes in SETTINGS and from an address: the key follows what the page wears
  const light = (): void => key.setAttribute('aria-pressed', String(isWireframe()));
  new MutationObserver(light).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  light();
  column.appendChild(key);
  return key;
}

/**
 * Connects DARK in this window: the channel of "all", the shortcut, and the key where the page has a footer.
 * Gives the key, or null on a page without the column.
 */
export function wireDarkKey(): HTMLButtonElement | null {
  startScreenDark();
  window.addEventListener('xtm:dark', (darkEvent) => goDark((darkEvent as CustomEvent<{ all?: boolean }>).detail?.all ? 'all' : 'window'));
  const column = document.querySelector('.footer-changes-column');
  return column ? makeDarkKey(column) : null;
}
