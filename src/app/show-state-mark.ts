/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The on-air state of the console in the footer, always in view: OFF AIR, REHEARSE (amber) or ON AIR (red).
 *
 * Why: the console must show ON AIR while any of its shows is ON AIR (XTM (Ward-Beck XTM console) issue 399). The
 * state is the strictest state of the shows. It only shows: it refuses no route and no recall (issue 320).
 *
 * While no Audio Tap holds the shows (no Tap, or a Tap from before the shows) the mark adds NOT SHARED: the state is
 * then this browser's own, and no other window, lamp or control protocol sees it.
 *
 * The mark stays here until the meter bridge exists; the one footer holder of issue 421 takes it then.
 *
 * Used by: src/app.ts.
 */
import { SHOWS_EVENT, SHOW_STATE_WORDS, consoleState, type ShowState } from '../core/shows';
import { TAP_SHOWS_EVENT, sharing, type Sharing } from '../core/show-sync';

/** The words of the mark. */
export function markWords(state: ShowState, shared: Sharing): string {
  return `${SHOW_STATE_WORDS[state]}${shared === 'alone' ? ' · NOT SHARED' : ''}`;
}

/** What the mark tells a pointer that rests on it. */
export function markTitle(state: ShowState, shared: Sharing): string {
  const what = state === 'on_air' ? 'a show is ON AIR' : state === 'rehearse' ? 'a show is in REHEARSE, and none is ON AIR' : 'every show is OFF AIR';
  const where = shared === 'alone' ? 'NOT SHARED: no Audio Tap holds the shows, so only this browser knows this state' : 'held by the Audio Tap: every window and control protocol sees the same';
  return `The console state: ${what}. It refuses nothing. ${where[0]!.toUpperCase()}${where.slice(1)}.`;
}

/** Draws the mark now. */
function draw(mark: HTMLElement): void {
  const state = consoleState(), shared = sharing();
  mark.dataset.showState = state;
  mark.toggleAttribute('data-not-shared', shared === 'alone');
  // NOT SHARED is drawn on its own line by the style sheet (data-not-shared); the name for a screen reader has all the words
  mark.textContent = SHOW_STATE_WORDS[state];
  mark.setAttribute('aria-label', `Console state: ${markWords(state, shared)}`);
  mark.title = markTitle(state, shared);
  mark.hidden = false;
}

/** Puts the console state in the footer and keeps it right. */
export function mountShowStateMark(): void {
  const mark = document.getElementById('footerShowState');
  if (!mark) return;
  const redraw = (): void => draw(mark);
  redraw();
  window.addEventListener(SHOWS_EVENT, redraw);
  window.addEventListener(TAP_SHOWS_EVENT, redraw);
  // another window of this browser changed what the sports or the Tap's answer keep
  window.addEventListener('storage', redraw);
}
