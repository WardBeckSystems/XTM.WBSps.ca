/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Says to the automation editor that a pointer is down on a fader or a knob, and when it comes up (XTM (Ward-Beck XTM
 * console) issue 348: touch detection by press and release). The editor otherwise sees only the values that change, so a
 * fader held still would look let go. The browser's storage carries it, to the editor in its frame or window.
 */

/** The same key as SUB MODULE - AudioAutomation.WBSps.ca/web/main.ts. */
const STORAGE = 'xtm.automation.hand.v1';
const CONTROL = 'input[type="range"], [role="slider"]';

/** The pointers that are down on a control: two hands on two faders are released when both are up. */
const down = new Set<number>();

function say(word: 'down' | 'up'): void {
  // The time makes each message new, so that the other window hears it.
  try { localStorage.setItem(STORAGE, `${word} ${Date.now()}`); } catch { /* storage is full or shut */ }
}

function release(pointerIdentifier: number): void {
  if (down.delete(pointerIdentifier) && !down.size) say('up');
}

function releaseAll(): void {
  if (!down.size) return;
  down.clear();
  say('up');
}

/* In the capture phase, so that a control which keeps the event to itself is seen too. */
window.addEventListener('pointerdown', (event) => {
  if (!(event.target instanceof Element) || !event.target.closest(CONTROL)) return;
  if (!down.size) say('down');
  down.add(event.pointerId);
}, true);
window.addEventListener('pointerup', (event) => release(event.pointerId), true);
window.addEventListener('pointercancel', (event) => release(event.pointerId), true);
/* Not on the loss of focus: a window can lose it while the pointer is still down. A page that goes out of sight may
   never hear the pointer come up. */
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
window.addEventListener('pagehide', releaseAll);
