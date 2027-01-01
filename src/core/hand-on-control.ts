/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Says to the automation editor that a hand is on a fader or a knob, and when it lets go (XTM (Ward-Beck XTM console)
 * issue 348: touch detection by press and release). The editor otherwise sees only the values that change, so a fader
 * held still would look let go. The browser's storage carries it, to the editor in its frame or window.
 *
 * A pointer: down is the touch, up is the release. The wheel and the keyboard have no release of their own, so each
 * turn of the wheel over a control and each arrow, page, Home or End key on a control is a touch that lasts until the
 * control has been left alone for QUIET_MILLISECONDS. A key that is held repeats, so it stays a touch until it comes up.
 */

/** The same key as SUB MODULE - AudioAutomation.WBSps.ca/web/main.ts. */
export const STORAGE = 'xtm.automation.hand.v1';
const CONTROL = 'input[type="range"], [role="slider"]';
/** The wheel or the keys let go of a control after this long without a step. */
export const QUIET_MILLISECONDS = 600;
/** The keys that move a fader or a knob. */
const MOVING_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']);
/** The places of the wheel and of the keyboard among the pointers that are down: no pointer of a browser is below 0. */
const WHEEL = -1;
const KEYBOARD = -2;

/** What the watcher needs of its page. A test gives its own timers. */
export interface HandPage {
  window: Window;
  later: (work: () => void, milliseconds: number) => unknown;
  cancel: (timer: unknown) => void;
}

/** Watches `page` for hands on controls. Gives the function that lets every hand go. */
export function watchHands({ window: page, later, cancel }: HandPage): () => void {
  /** The pointers that are down on a control: two hands on two faders are released when both are up. */
  const down = new Set<number>();
  const timers = new Map<number, unknown>();

  const say = (word: 'down' | 'up'): void => {
    // The time makes each message new, so that the other window hears it.
    try { page.localStorage.setItem(STORAGE, `${word} ${Date.now()}`); } catch { /* storage is full or shut */ }
  };
  const press = (place: number): void => {
    if (!down.size) say('down');
    down.add(place);
  };
  const release = (place: number): void => {
    cancel(timers.get(place));
    timers.delete(place);
    if (down.delete(place) && !down.size) say('up');
  };
  const releaseAll = (): void => {
    timers.forEach((timer) => cancel(timer));
    timers.clear();
    if (!down.size) return;
    down.clear();
    say('up');
  };
  /** One step of the wheel or of a key: a touch that ends after the quiet time. */
  const step = (place: number): void => {
    press(place);
    cancel(timers.get(place));
    timers.set(place, later(() => release(place), QUIET_MILLISECONDS));
  };
  const onControl = (target: EventTarget | null): boolean =>
    !!target && typeof (target as Element).closest === 'function' && !!(target as Element).closest(CONTROL);

  /* In the capture phase, so that a control which keeps the event to itself is seen too. */
  page.addEventListener('pointerdown', (event) => { if (onControl(event.target)) press(event.pointerId); }, true);
  page.addEventListener('pointerup', (event) => release(event.pointerId), true);
  page.addEventListener('pointercancel', (event) => release(event.pointerId), true);
  page.addEventListener('wheel', (event) => { if (onControl(event.target)) step(WHEEL); }, { capture: true, passive: true });
  page.addEventListener('keydown', (event) => { if (MOVING_KEYS.has(event.key) && onControl(event.target)) step(KEYBOARD); }, true);
  page.addEventListener('keyup', (event) => { if (MOVING_KEYS.has(event.key) && down.has(KEYBOARD)) step(KEYBOARD); }, true);
  /* Not on the loss of focus: a window can lose it while the pointer is still down. A page that goes out of sight may
     never hear the pointer come up. */
  page.document.addEventListener('visibilitychange', () => { if (page.document.hidden) releaseAll(); });
  page.addEventListener('pagehide', releaseAll);
  return releaseAll;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  watchHands({ window, later: (work, milliseconds) => window.setTimeout(work, milliseconds), cancel: (timer) => window.clearTimeout(timer as number | undefined) });
}
