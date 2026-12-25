/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * One line at the foot of the window that says what a change or an undo did, with an UNDO key when there is one.
 *
 * Why: a screen reader heard the router's undo (announce.ts) but a sighted or a touch user never learned of it (XTM
 * (Ward-Beck XTM console) issue 321), and a value that Control+Z sets back can be in a view that does not show (issue 322).
 *
 * Used by: rewindle.ts (Control+Z of the Tap's change log) and WebRouter (routes). One line for both, so that the newest
 * sentence is the only one on screen.
 */

import { announce } from './announce';
import '../../css/components/rewindle.css';

/** The time that a plain line stays on screen, in milliseconds. */
const SHOWN_MILLISECONDS = 6000;
/** The time that a line with a key stays on screen, in milliseconds. Why: the operator must have time to reach it. */
const KEY_MILLISECONDS = 15_000;

/** How a line looks and what it offers. */
export interface FootLineOptions {
  /** The warning colour: the value can take signal off air. */
  onAir?: boolean;
  /** The words for a screen reader, when they differ from the words on screen. */
  spoken?: string;
  /** The time on screen, in milliseconds. */
  milliseconds?: number;
  /** A key in the line: its lettering, its accessible name, and what a press does. */
  key?: { lettering: string; name: string; press: () => void };
}

/** The line (made on the first use). */
let line: HTMLElement | null = null;
/** The words in the line. */
let words: HTMLElement;
/** The key in the line. Why: one element for all lines, so that the keyboard focus stays on it for the next press. */
let key: HTMLButtonElement;
/** The timer that takes the line away. */
let lineTimer: ReturnType<typeof setTimeout> | undefined;

/** Makes the line and its parts. */
function makeLine(): HTMLElement {
  const element = document.createElement('div');
  element.className = 'rewindle-line';
  words = document.createElement('span');
  // announce() says the words: these are for the eyes only, so that a screen reader says them once.
  words.setAttribute('aria-hidden', 'true');
  key = document.createElement('button');
  key.type = 'button';
  key.className = 'rewindle-key';
  element.append(words);
  document.body.append(element);
  return element;
}

/** True while the pointer is over the key, or the keyboard is on it. Why: the key must not go from under the hand. */
function inHand(): boolean {
  try { return !!line?.querySelector('.rewindle-key:hover, .rewindle-key:focus-visible'); } catch { return false; }
}

/** Takes the line away after `milliseconds`, later when the key is in hand. */
function hideAfter(milliseconds: number): void {
  clearTimeout(lineTimer);
  lineTimer = setTimeout(() => {
    if (inHand()) hideAfter(milliseconds);
    else if (line) line.hidden = true;
  }, milliseconds);
}

/**
 * Shows `text` at the foot of the window and says it to a screen reader. It replaces the line before it.
 *
 * Why: the operator must see what changed, and take it back by touch.
 */
export function footLine(text: string, options: FootLineOptions = {}): void {
  if (!line?.isConnected) line = makeLine();
  words.textContent = text;
  if (options.key) {
    const { lettering, name, press } = options.key;
    key.textContent = lettering;
    key.title = name;
    key.setAttribute('aria-label', name);
    key.onclick = press;
    if (key.parentNode !== line) line.append(key);
  } else key.remove();
  line.classList.toggle('on-air', !!options.onAir);
  line.hidden = false;
  hideAfter(options.milliseconds ?? (options.key ? KEY_MILLISECONDS : SHOWN_MILLISECONDS));
  announce(options.spoken ?? text);
}
