/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * KEYS AND GESTURES: one page with every keyboard key and every hidden gesture, opened from FIND (issue #333).
 *
 * Why: a gesture that shows only on hover is found by accident.
 *
 * The gestures with a hint come from the list in gesture-hints.ts, so the page and the tooltips say the same. The keys
 * and the gestures that have no one element are listed here.
 *
 * FIND reads hidden `.set-find-alias[data-find]` elements and clicks the one picked (lower-unit-switcher.ts makeFind).
 *
 * Used by: src/app.ts.
 */
import '../../css/components/keys-and-gestures.css';
import { gestureList } from './gesture-hints';

/** The single-key shortcuts (keyboard-shortcuts.ts), as [keys, what they do]. */
const KEYS: [string, string][] = [
  ['M', 'MODE: the next bucket (with Control or Command held on the MODE switch: the one before)'],
  ['H', 'SETUP on or off: high-pass filter and termination'],
  ['S', 'SOURCE: the next INPUT'],
  ['U · D · arrows up and down', 'Sensitivity in 1 dB steps; in SETUP, the filter or the termination'],
  ['P', 'Power'],
  ['T', 'The clock'],
  ['B · Shift+B', 'DARK: this screen goes black, the audio goes on; with Shift, all windows of the console. Any touch or key lights it again and presses nothing'],
  ['?', 'The manual of the module under the pointer; elsewhere, a ? on each module to pick one'],
  ['Escape', 'Shuts an open list, window or SETTINGS'],
  ['Enter · Space', 'Presses the key or model number that has the focus'],
  ['Menu key · Shift+F10', 'On an INPUT key: its list of inputs'],
];
/** The gestures that are not tied to one element's tooltip, as [where, what to do]. */
const ANYWHERE: [string, string][] = [
  ['Anywhere', 'RIGHT-CLICK: FIND'],
  ['The small arrow on an INPUT key', 'CLICK: ITS LIST OF INPUTS'],
  ['An INPUT key or SOURCE', 'CTRL+CLICK: ALL THE SOURCES (POOL MANAGER)'],
];

/** The page, built at its first opening. */
let page: HTMLDialogElement | null = null;

/** Gives a two-column table of [name, meaning] rows under a heading. */
function table(heading: string, rows: [string, string][]): HTMLElement {
  const section = document.createElement('section');
  section.append(Object.assign(document.createElement('h3'), { textContent: heading }));
  const list = document.createElement('dl');
  for (const [name, meaning] of rows) {
    list.append(Object.assign(document.createElement('dt'), { textContent: name }), Object.assign(document.createElement('dd'), { textContent: meaning }));
  }
  section.append(list);
  return section;
}

/** Shows the page. */
export function openKeysAndGestures(): void {
  if (!page) {
    page = Object.assign(document.createElement('dialog'), { className: 'keys-and-gestures', id: 'keysAndGestures' });
    page.setAttribute('aria-label', 'Keys and gestures');
    const close = Object.assign(document.createElement('button'), { type: 'button', className: 'keys-and-gestures-close', textContent: 'CLOSE' });
    close.addEventListener('click', () => page!.close());
    page.append(Object.assign(document.createElement('h2'), { textContent: 'KEYS AND GESTURES' }), close,
      table('KEYBOARD', KEYS), table('POINTER', [...ANYWHERE, ...gestureList()]));
    // a press in it is for the page: the console under it does not hear it
    for (const eventName of ['click', 'keydown'] as const) page.addEventListener(eventName, (pageEvent) => pageEvent.stopPropagation());
    document.body.append(page);
  }
  if (!page.open) page.showModal();
}

/** Puts the hidden entry that FIND lists. Why: src/app.ts calls it once at start-up. */
export function initialiseKeysAndGestures(): void {
  const entry = Object.assign(document.createElement('span'), { className: 'set-find-alias', hidden: true, title: 'KEYS AND GESTURES: every keyboard key and every hold, right-click and drag' });
  entry.dataset.find = 'KEYS AND GESTURES';
  entry.dataset.findMore = 'shortcuts keyboard hold right-click help';
  entry.dataset.findIn = 'HELP';
  // after the click that picked it has been handled, so that nothing of that click shuts the page
  entry.addEventListener('click', (clickEvent) => { clickEvent.stopPropagation(); setTimeout(openKeysAndGestures, 0); });
  document.body.append(entry);
}
