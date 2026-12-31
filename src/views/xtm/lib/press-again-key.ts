/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * PRESS AGAIN on a key that is armed for its second press (XTM (Ward-Beck XTM console) issue 400, src/core/two-presses.ts).
 *
 * - The key shows PRESS AGAIN in plain green dots that blink: green blink is "Confirm now" (docs/MASTER-GUIDE.md).
 *   It is not inverted. Reduced motion stops the blink.
 * - The line at the foot of the window names the action, also for a screen reader.
 * - A face that draws its keys again loses the element: the words are drawn again on the key that the selector finds
 *   (`paintArmed`, and a look every 250 milliseconds while a key is armed).
 *
 * Why a separate file: the rule (two-presses.ts) has no drawing, so that a test can run it.
 * Used by: src/app.ts (`installPressAgain`).
 */
import { armedKey, onArmed, type Armed } from '../../../core/two-presses';
import { footLine } from '../../../app/foot-line';
import { setDotName } from './dot-name';

/** The words on the key. */
const WORDS = 'PRESS AGAIN';
let redraw: ReturnType<typeof setInterval> | undefined;

/** Draws the words on one key. */
function draw(key: Element): void {
  let screen = key.querySelector(':scope > .dm-key-armed');
  if (!screen) {
    screen = document.createElement('span');
    screen.className = 'dm-key-armed health-blink';
    screen.setAttribute('aria-hidden', 'true');
    key.appendChild(screen);
  }
  key.classList.add('dm-key-arming');
  setDotName(screen, WORDS, 5, 'green', 2);
}

/** Takes the words off one key. */
function undraw(key: Element): void {
  key.querySelector(':scope > .dm-key-armed')?.remove();
  key.classList.remove('dm-key-arming');
}

/** Gives the keys of an armed press that are on the page now. */
const keysOf = (armed: Armed): Element[] => (armed.request.root.isConnected ? [...armed.request.root.querySelectorAll(armed.request.selector)] : []);

/** Draws PRESS AGAIN again on the armed key, after a face drew its keys again. */
export function paintArmed(): void {
  const armed = armedKey();
  if (armed) keysOf(armed).forEach(draw);
}

/** Starts the drawing of armed keys. A second call does nothing more. */
export function installPressAgain(): void {
  onArmed((now) => {
    clearInterval(redraw);
    // every key that shows the words, also one in an element that a face made while the key was armed
    document.querySelectorAll('.dm-key-arming').forEach(undraw);
    if (!now) return;
    keysOf(now).forEach(draw);
    redraw = setInterval(paintArmed, 250);
    footLine(`ON AIR · ${now.request.words}: press again to confirm`, { onAir: true, milliseconds: 3000 });
  });
}
