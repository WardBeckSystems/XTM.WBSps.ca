/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * TAP LATCHES, HOLD IS MOMENTARY: the one rule of every listen key and talk key (XTM (Ward-Beck XTM console) issue 405).
 *
 * A key acts when it goes down. A press shorter than `TAP_LIMIT_MILLISECONDS` leaves the key on (a tap latches). A longer
 * press ends when the key is let go (a hold is momentary). A key that is lit goes off when it is let go, after any time.
 * A `hold_only` key (a microphone that must never stay open) is on only while it is held.
 *
 * | Case                                      | Result                                                        |
 * |-------------------------------------------|---------------------------------------------------------------|
 * | Dark key goes down                        | On at once                                                    |
 * | Let go within the limit                   | Stays on; nothing more is sent                                |
 * | Let go later                              | Off                                                           |
 * | Lit key, or `hold_only`: let go           | Off, after any time                                           |
 * | Pointer cancelled, page hidden or closed  | Off at once; a key that was latched before stays on           |
 * | Space or Enter                            | The same; repeats are ignored                                 |
 * | The window loses the focus                | Ends a keyboard press only                                    |
 * | Click without a pointer (screen reader)   | `tap_or_hold`: turns over. `hold_only`: nothing               |
 * | Second finger on the same key             | Ignored                                                       |
 *
 * Why the release is heard on the window and the `HeldKey` is kept, not the element: a module draws itself again
 * while a key is held, and the element that went down is then gone. The click that follows a press is stopped, so the
 * module's own click code never acts on these keys.
 *
 * Used by: the listen keys (SOLO, PFL, AFL) of the fader strips and the M524A, and the talk keys.
 */

/** The border between a tap and a hold, in milliseconds. */
export const TAP_LIMIT_MILLISECONDS = 300;

/** One key under the rule. `keyAt` makes it new at each press, from what the module knows then. */
export interface HeldKey {
  /** The name of what the key sets, one for each key of the console: 'faders/3/pfl'. Two presses of one name are one. */
  name: string;
  /** `tap_or_hold`: a tap latches. `hold_only`: on only while held. */
  manner: 'tap_or_hold' | 'hold_only';
  /** The key is on now (its lamp), before this press. */
  lit: boolean;
  /** Turns the key on or off. A release waits for the answer of the press, so that the two arrive in order. */
  turn(on: boolean): void | Promise<unknown>;
  /** Asked before the press acts; false: the press does nothing (the second press of XTM issue 400 goes here). */
  mayPress?(event: Event): boolean;
}

/** One press that is down now. */
interface Press {
  key: HeldKey;
  /** The pointer that holds it, or the keyboard key ('Enter', ' '). */
  holder: number | string;
  /** When it went down (`Date.now()`). */
  downAt: number;
  /** The key was lit before the press: the release turns it off, and a cancel leaves it on. */
  wasLit: boolean;
  /** The answer of the press, if this press turned the key on. */
  sent: void | Promise<unknown>;
}

/** The presses that are down, by key name. One list for the page: the releases are heard on the window. */
const presses = new Map<string, Press>();
/** When the last press ended. Why: the click that the browser makes from that press must do nothing. */
let lastReleaseAt = 0;
/** The longest time between a release and the click that the browser makes from it. */
const CLICK_FOLLOWS_MILLISECONDS = 400;
/** The windows that already listen for the releases. */
const listening = new WeakSet<Window>();

/** Turns `key` off after the answer of the press (or at once when the press sent nothing). */
function turnOffAfter(press: Press): void {
  void Promise.resolve(press.sent).catch(() => undefined).then(() => press.key.turn(false));
}

/** Starts a press of `key` by `holder`. Gives false when the press did not start. */
function goDown(key: HeldKey, holder: number | string, event: Event): boolean {
  if (presses.has(key.name)) return false; // a second finger, or a key that repeats
  if (key.mayPress && !key.mayPress(event)) return false;
  const press: Press = { key, holder, downAt: Date.now(), wasLit: key.lit, sent: undefined };
  presses.set(key.name, press);
  if (!press.wasLit) press.sent = key.turn(true);
  return true;
}

/** Ends the press as a release: a lit key and a held key go off, a tapped dark key stays on. */
function letGo(press: Press): void {
  presses.delete(press.key.name);
  lastReleaseAt = Date.now();
  const held = Date.now() - press.downAt;
  if (press.wasLit || press.key.manner === 'hold_only' || held >= TAP_LIMIT_MILLISECONDS) turnOffAfter(press);
}

/** Ends the press because the pointer or the page went away: off at once, but a key latched before stays on. */
function cancel(press: Press): void {
  presses.delete(press.key.name);
  lastReleaseAt = Date.now();
  if (!press.wasLit) void press.key.turn(false);
}

/** Runs `end` on each press that `matches`. */
function endEach(matches: (press: Press) => boolean, end: (press: Press) => void): void {
  [...presses.values()].filter(matches).forEach(end);
}

/** Tells if the keyboard key presses a button: Enter or Space. */
const pressesButton = (keyEvent: KeyboardEvent): boolean => keyEvent.key === 'Enter' || keyEvent.key === ' ';

/** Listens on the window for the end of every press, one time for each window. */
function listenForReleases(view: Window): void {
  if (listening.has(view)) return;
  listening.add(view);
  const page = view.document;
  view.addEventListener('pointerup', (pointerEvent) => endEach((press) => press.holder === (pointerEvent as PointerEvent).pointerId, letGo), true);
  view.addEventListener('pointercancel', (pointerEvent) => endEach((press) => press.holder === (pointerEvent as PointerEvent).pointerId, cancel), true);
  view.addEventListener('keyup', (keyEvent) => endEach((press) => press.holder === (keyEvent as KeyboardEvent).key, (press) => { keyEvent.preventDefault(); letGo(press); }), true);
  view.addEventListener('blur', () => endEach((press) => typeof press.holder === 'string', cancel));
  page.addEventListener('visibilitychange', () => { if (page.hidden) endEach(() => true, cancel); });
  view.addEventListener('pagehide', () => endEach(() => true, cancel));
}

/**
 * Puts every key under `root` that `keyAt` names under the rule.
 *
 * `keyAt` gets the element that was pressed and gives its key, or null: not such a key, a disabled key (as PFL with
 * an older Tap), no Tap, or no channel picked. The module needs no click code for these keys: this function stops their
 * clicks. A module that listens for clicks on `root` itself in the capture phase calls this function first.
 */
export function tapOrHold(root: HTMLElement | Document, keyAt: (target: Element) => HeldKey | null): void {
  const view = (root.ownerDocument ?? (root as Document)).defaultView;
  if (!view) return;
  listenForReleases(view);
  const keyOf = (event: Event): HeldKey | null => (event.target instanceof view.Element ? keyAt(event.target) : null);

  root.addEventListener('pointerdown', (event) => {
    const pointerEvent = event as PointerEvent;
    if (pointerEvent.button > 0) return; // only the main button, a finger or a pen presses
    const key = keyOf(pointerEvent);
    if (key) goDown(key, pointerEvent.pointerId, pointerEvent);
  });
  root.addEventListener('keydown', (event) => {
    const keyEvent = event as KeyboardEvent;
    if (!pressesButton(keyEvent) || keyEvent.ctrlKey || keyEvent.altKey || keyEvent.metaKey) return;
    const key = keyOf(keyEvent);
    if (!key) return;
    keyEvent.preventDefault(); // no click from the key: the press is here
    if (!keyEvent.repeat) goDown(key, keyEvent.key, keyEvent);
  });
  /* In the capture phase, before the module's own click code. A click with no press before it comes from a screen
     reader or a switch device: it cannot hold, so it turns a `tap_or_hold` key over. */
  root.addEventListener('click', (event) => {
    const key = keyOf(event);
    if (!key) return;
    event.stopImmediatePropagation(); // also the module's listeners on this same element
    event.preventDefault();
    if (presses.has(key.name) || Date.now() - lastReleaseAt < CLICK_FOLLOWS_MILLISECONDS) return;
    if (key.manner === 'tap_or_hold' && (!key.mayPress || key.mayPress(event))) void key.turn(!key.lit);
  }, true);
  /* A long touch must not open the browser's menu over a held key. */
  root.addEventListener('contextmenu', (event) => { if (keyOf(event)) event.preventDefault(); });
}
