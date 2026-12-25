/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * What a key of the meter face does when it is pressed, and the presses that come without a pointer.
 *
 * The face draws its keys in SVG (Scalable Vector Graphics). A key with role="button" (INPUT 1-4 and the AC lamp) is not
 * a real button, so the browser makes no press from Enter or Space: this file does (WCAG (Web Content Accessibility
 * Guidelines) 2.1.1). A screen reader can also send a click with no pointer before it: that is a press too.
 * The knobs of the face say they are sliders: the arrow keys turn them, as UP and DOWN do.
 *
 * Why it is a separate file: the pointer and the keyboard must do the same, and a test can run it with no page.
 * Used by: runtime/pointer.ts.
 */

/** The keys of the face that say they are buttons. */
const FACE_KEY = '.xtm-btn[role="button"]';

/** The knobs of the face that say they are sliders. */
const FACE_SLIDER = '.xtm-knob-slider[role="slider"]';

/** What each arrow key on a slider presses. */
const SLIDER_ARROWS: Record<string, string> = { ArrowUp: 'UP', ArrowRight: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'DOWN' };

/**
 * Tells a screen reader where a slider is: the number, and the words to say for it.
 *
 * Why: the view calls it at each frame, so it writes only what changed.
 */
export function describeSlider(slider: Element, value: number, words: string): void {
  if (slider.getAttribute('aria-valuenow') !== String(value)) slider.setAttribute('aria-valuenow', String(value));
  if (slider.getAttribute('aria-valuetext') !== words) slider.setAttribute('aria-valuetext', words);
}

/** The modifier keys held during a press. */
export type HeldKeys = Pick<MouseEvent, 'ctrlKey' | 'metaKey' | 'altKey'>;

/**
 * Gives the name to send for a press of the key `name` with these modifier keys held.
 *
 * Why: Control (Command on macOS) with an INPUT key or SOURCE opens the sources and the POOL MANAGER. On the logo of a
 * dial face, Control with Alternate switches the dual-meter mode.
 */
export function pressedName(name: string, held: HeldKeys): string {
  const command = held.ctrlKey || held.metaKey;
  if (name === 'CYCLE_STYLE') return command && held.altKey ? 'TOGGLE_LOCKED_EXPANDED' : name;
  if ((name.startsWith('INPUT_') || name === 'SOURCE') && command && !held.altKey) return 'NEW_' + name;
  return name;
}

/**
 * Presses a face key from Enter, from Space, or from a click that had no pointer press.
 *
 * Why: the pointer press acts on pointerdown (runtime/pointer.ts), so the click that follows it must not act again.
 */
export function attachFaceKeys(container: HTMLElement, press: (name: string) => void): void {
  /** The key under the pointer press that is in progress: its click is already done. */
  let pointed: Element | null = null;
  const faceKey = (target: EventTarget | null): Element | null => (target as Element | null)?.closest?.(FACE_KEY) ?? null;
  const pressKey = (key: Element, held: HeldKeys): void => {
    const name = key.getAttribute('data-btn');
    if (name) press(pressedName(name, held));
  };

  container.addEventListener('pointerdown', (pointerEvent) => { pointed = faceKey(pointerEvent.target); });
  // The click comes in the same task as pointerup, so the key is forgotten after it.
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => { setTimeout(() => { pointed = null; }); });

  // The arrows turn a knob. Control (Command on macOS) with Enter or Space sets 0, as Control-click does.
  container.addEventListener('keydown', (keyEvent) => {
    if (keyEvent.altKey || !(keyEvent.target as Element | null)?.closest?.(FACE_SLIDER)) return;
    const command = keyEvent.ctrlKey || keyEvent.metaKey;
    const activation = keyEvent.key === 'Enter' || keyEvent.key === ' ';
    const arrow = command ? undefined : SLIDER_ARROWS[keyEvent.key];
    if (!arrow && !activation) return;
    keyEvent.preventDefault(); // no page scroll, and the window shortcuts leave this key alone
    if (arrow) press(arrow);
    else if (command && !keyEvent.repeat) press('SENS_ZERO');
  });

  container.addEventListener('keydown', (keyEvent) => {
    if ((keyEvent.key !== 'Enter' && keyEvent.key !== ' ') || keyEvent.altKey) return;
    const key = faceKey(keyEvent.target);
    if (!key) return;
    keyEvent.preventDefault(); // Space must not scroll the page
    // UP and DOWN repeat while the key is held, as they do under the pointer.
    const name = key.getAttribute('data-btn');
    if (!keyEvent.repeat || name === 'UP' || name === 'DOWN') pressKey(key, keyEvent);
  });

  container.addEventListener('click', (clickEvent) => {
    const key = faceKey(clickEvent.target);
    if (key && key !== pointed) pressKey(key, clickEvent);
  });
}
