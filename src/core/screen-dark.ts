/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * DARK: every screen off, the audio untouched (XTM (Ward-Beck XTM console) issue 448).
 *
 * A dark window shows a black cover over the whole page. The first touch or key only lights it again: it presses
 * nothing under it. Audio, control, the meters' history and the timers go on; only the drawing stops.
 *
 * | Case                                               | Result                                                     |
 * |----------------------------------------------------|------------------------------------------------------------|
 * | `goDark('window')`                                 | This window goes dark when no pointer and no key is down   |
 * | `goDark('all')`                                    | The same, and each console window of this browser follows  |
 * | Finger, pen, mouse button, wheel or key while dark | Lit at once; the rest of that gesture is swallowed         |
 * | All fingers and keys up, then 400 milliseconds     | The cover closes; the next touch works                     |
 * | Mouse movement                                     | Nothing                                                    |
 * | The system leaves the full screen that DARK asked  | Lit                                                        |
 * | A window that went dark with "all" is lit          | The windows that went dark together are lit together       |
 * | A window darkened alone is lit                     | Only that window                                           |
 * | Reload while dark                                  | Dark again (sessionStorage `xtm.dark`)                     |
 * | The Audio Tap is lost while dark                   | One small steady red lamp; it goes when the Tap is back    |
 *
 * DARK does not pretend that the page is hidden. A hidden page also stops work that must go on: the DTMF
 * (Dual-Tone Multi-Frequency) module goes quiet, an edit is left, an open circuit board closes. So `onShown` and the
 * timers are not touched; only the frame loops pause (`pauseFrames`, src/modules/visible-loop.ts).
 *
 * The state of a window is its own: lit or dark, and whether it went dark together with others. The Audio Tap,
 * snapshots and .WBS files do not hold it. A new window opens lit.
 *
 * The waking guard is html/boot/dark-guard.js: its window listeners are set before all others, in the page head.
 * This file makes the cover, keeps the state and carries "all" on the channel `xtm-dark`
 * (`{"dark": true}` or `{"dark": false}`).
 *
 * Limits: a page cannot switch a backlight off, so an LCD (Liquid Crystal Display) still glows. A window darkened by
 * "all" from another window keeps its title bar: full screen needs a press in the window itself. Other computers and
 * other browsers do not follow.
 *
 * Used by: src/app/dark-key.ts (the key and the shortcut), SUB MODULE - AudioAutomation.WBSps.ca/web/main.ts.
 * Checked by: tools/check-screen-dark.mjs.
 */
import { pauseFrames } from '../modules/visible-loop';
import { onTapLink } from './tap-flow';
import '../../css/components/screen-dark.css';

/** The sessionStorage key: 'window' or 'all' while this window is dark. The same name is in html/boot/dark-guard.js. */
const STORE = 'xtm.dark';
/** The channel that carries "all" between the windows of this browser. */
const CHANNEL = 'xtm-dark';

/** The waking guard of the page head (html/boot/dark-guard.js). */
interface DarkGuard {
  dark: boolean;
  guarding: boolean;
  onLit: (() => void) | null;
  onSettled: (() => void) | null;
  onIdle: (() => void) | null;
  light(): void;
  held(): boolean;
}

/** The listeners of the dark state. */
const listeners = new Set<(dark: boolean) => void>();
/** True when this window went dark with others: it wakes them, and wakes with them. */
let together = false;
/** True when DARK itself entered the full screen: only then it leaves it on waking. */
let enteredFullScreen = false;
/** The element that had the focus before the cover opened. */
let focusBefore: HTMLElement | null = null;
/** The cover, made at the first dark. */
let cover: HTMLDialogElement | null = null;
/** The faults that are present now, by name. Why: the lamp lights only for a fault that was not there when the screen went dark. */
const faults = new Set<string>();
/** The faults that came after the screen went dark. */
const newFaults = new Set<string>();
/** The channel, or null in a browser without one. */
let channel: BroadcastChannel | null = null;
/** True after `startScreenDark` ran. */
let started = false;

/** Gives the guard of the page head, or a stand-in on a page without it (nothing is guarded there). */
function guardOf(): DarkGuard {
  const page = window as unknown as { xtmDarkGuard?: DarkGuard };
  page.xtmDarkGuard ??= {
    dark: false, guarding: false, onLit: null, onSettled: null, onIdle: null,
    light() { if (!this.dark) return; this.dark = false; document.documentElement.classList.remove('xtm-dark'); this.onLit?.(); this.onSettled?.(); },
    held: () => false,
  };
  return page.xtmDarkGuard;
}

/** Writes or clears the stored state. Why: storage can be blocked; the screen then goes dark all the same. */
function store(value: '' | 'window' | 'all'): void {
  try { if (value) sessionStorage.setItem(STORE, value); else sessionStorage.removeItem(STORE); } catch { /* storage blocked */ }
}

/** Shows or hides the lamp of the cover. Why: it is lit only for a fault that came after the screen went dark. */
function showLamp(): void {
  const lamp = cover?.querySelector<HTMLElement>('.screen-dark-lamp');
  if (!lamp) return;
  lamp.hidden = newFaults.size === 0;
  lamp.setAttribute('aria-label', `A new fault: ${[...newFaults].join(', ')}`);
}

/**
 * Tells DARK that the fault `name` is present or gone. A fault that comes while the screen is dark lights the lamp;
 * the lamp goes when the fault goes. A fault that was there before the screen went dark lights nothing.
 *
 * Why: a new error must not light a dark studio, and must not pass unseen. Today the one fault is a lost Audio Tap;
 * the status line (XTM issue 421) is to tell its faults here.
 */
export function noteFault(name: string, present: boolean): void {
  if (present && !faults.has(name) && guardOf().dark) newFaults.add(name);
  if (present) faults.add(name); else { faults.delete(name); newFaults.delete(name); }
  showLamp();
}

/** Makes the cover one time. Why: a page that never goes dark has no cover. */
function makeCover(): HTMLDialogElement {
  if (cover) return cover;
  cover = document.createElement('dialog');
  cover.className = 'screen-dark-cover';
  cover.setAttribute('aria-label', 'The screen is dark. Any touch or key shows it again');
  // The key is for a screen reader: it is not seen, and its press is the first touch like any other.
  cover.innerHTML = '<button type="button" class="screen-dark-show">SHOW THE SCREEN</button><i class="screen-dark-lamp" role="img" hidden></i>';
  // Escape closes a dialog by itself: the guard lights the screen and closes the cover in its own time.
  cover.addEventListener('cancel', (cancelEvent) => { cancelEvent.preventDefault(); guardOf().light(); });
  document.body.appendChild(cover);
  return cover;
}

/** Opens the cover over everything. `showModal` also makes the rest of the page inert, frames too. */
function openCover(): void {
  const dialog = makeCover();
  dialog.classList.remove('screen-dark-lit');
  if (dialog.open) return;
  focusBefore = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  try { dialog.showModal(); } catch { dialog.setAttribute('open', ''); }
}

/** Makes this window dark now. Why: the end of `goDark`, and the return after a reload. */
function darken(scope: 'window' | 'all'): void {
  const guard = guardOf();
  together = scope === 'all';
  newFaults.clear();
  guard.dark = true;
  guard.guarding = false;
  document.documentElement.classList.add('xtm-dark');
  store(scope);
  openCover();
  showLamp();
  pauseFrames(true);
  listeners.forEach((listener) => listener(true));
}

/** Runs when the guard lit the screen: the drawing returns at once, the cover stays (clear) for the rest of the gesture. */
function whenLit(): void {
  cover?.classList.add('screen-dark-lit');
  pauseFrames(false);
  if (together) channel?.postMessage({ dark: false });
  together = false;
  listeners.forEach((listener) => listener(false));
  // src/core/tap-version.ts waits for this with a reload that it owes
  window.dispatchEvent(new CustomEvent('xtm:screen-lit'));
}

/** Runs when the guard opens again: the cover closes, the focus returns, and the full screen that DARK asked is left last. */
function whenSettled(): void {
  if (guardOf().dark) return;
  if (cover?.open) { try { cover.close(); } catch { cover.removeAttribute('open'); } }
  if (focusBefore?.isConnected) focusBefore.focus({ preventScroll: true });
  focusBefore = null;
  if (enteredFullScreen && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  enteredFullScreen = false;
}

/** Asks for the full screen in the pressed window: only that hides the browser's own bars. A refusal changes nothing. */
async function askFullScreen(): Promise<void> {
  const root = document.documentElement;
  if (document.fullscreenElement || typeof root.requestFullscreen !== 'function') return;
  try { await root.requestFullscreen(); enteredFullScreen = true; } catch { /* refused: the cover alone */ }
}

/**
 * Goes dark when no pointer and no key is down, so that a held TALK key or fader gets its release first.
 * `pressedHere` is true in the window of the press: only there the full screen can be asked.
 */
function enter(scope: 'window' | 'all', pressedHere: boolean): void {
  const guard = guardOf();
  if (guard.dark) return;
  const act = (): void => {
    if (guard.dark) return;
    // the full screen first: a cover opened before it could lie under it
    if (pressedHere) void askFullScreen().then(() => darken(scope));
    else darken(scope);
  };
  if (guard.held()) guard.onIdle = act; else act();
}

/** True while this window is dark. */
export function screenIsDark(): boolean {
  return guardOf().dark;
}

/**
 * Makes this window dark (`window`), or this and each other console window of this browser (`all`).
 *
 * Why two scopes: a press is for the screen in front of the operator, a hold for the whole room.
 */
export function goDark(scope: 'window' | 'all'): void {
  startScreenDark();
  if (guardOf().dark) return;
  if (scope === 'all') channel?.postMessage({ dark: true });
  enter(scope, true);
}

/** Lights this window, as a touch does (and the windows that went dark with it). */
export function wake(): void {
  guardOf().light();
}

/** Calls `listener` when this window goes dark (true) or is lit (false). Gives the function that stops the calls. */
export function onScreenDark(listener: (dark: boolean) => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Obeys a message of another window: dark for all, or lit for those that went dark together. */
function hearChannel(data: unknown): void {
  const dark = (data as { dark?: unknown } | null)?.dark;
  if (dark === true) enter('all', false);
  else if (dark === false && guardOf().dark && together) { together = false; wake(); }
}

/**
 * Connects this window: the guard's calls, the channel, the lamp, and a dark state kept through a reload. A second
 * call does nothing.
 *
 * Why: each console window calls it after its first paint, so that "all" reaches windows whose key was never pressed.
 */
export function startScreenDark(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  const guard = guardOf();
  guard.onLit = whenLit;
  guard.onSettled = whenSettled;
  if (typeof BroadcastChannel === 'function') {
    channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = (message) => hearChannel(message.data);
  }
  onTapLink((online) => noteFault('the Audio Tap does not answer', !online));
  document.addEventListener('fullscreenchange', () => { if (enteredFullScreen && !document.fullscreenElement && guard.dark) wake(); });
  // a reload while dark: the guard kept the page black; the cover and the pause follow here
  if (guard.dark) {
    let kept = 'window';
    try { kept = sessionStorage.getItem(STORE) ?? 'window'; } catch { /* storage blocked */ }
    darken(kept === 'all' ? 'all' : 'window');
  }
}
