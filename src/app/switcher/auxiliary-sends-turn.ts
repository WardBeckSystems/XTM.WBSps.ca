/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Picks the bucket that turns to auxiliary sends, or that gives back what it showed. Pure: no page.
 *
 * Why: with two buckets FADERS stays in sight and another bucket shows the sends; with one bucket auxiliary sends takes its
 * place. That gives both forms the issue asked for with one mechanism (XTM (Ward-Beck XTM console) #431).
 * tools/check-auxiliary-sends-turn.mjs runs this file without a browser.
 *
 * Used by: auxiliary-sends.ts (the switcher's handler of `xtm-auxiliary-sends`).
 */

/** The view of the auxiliary sends bucket. */
export const SENDS_VIEW = 'auxiliarysends';
/** The view a bucket gets back when nothing better is known. */
const FALLBACK_VIEWS = ['faders', 'fadersroute', 'consoleeq'];

/** One turn of a bucket: the bucket that shows `from` turns to `to`. */
export interface SendsTurn { from: string; to: string }

/**
 * Gives the turn for a press of SENDS, or null for no turn.
 *
 * - `from`: the view of the bucket whose key was pressed ('' when not known).
 * - `shown`: the views of the buckets on screen, the two of each column together (rack A, rack B, …); one entry with one bucket.
 * - `before`: the view that the auxiliary sends bucket showed before it turned.
 * - `picked`: the press named an auxiliary bus (a printed `A3`): a bucket that shows auxiliary sends already stays.
 */
export function sendsTurn(from: string, shown: readonly string[], before: string, picked = false): SendsTurn | null {
  if (shown.includes(SENDS_VIEW)) {
    if (picked) return null;
    // give back what it showed; a view that another bucket shows now would trade places, so take one that is free
    const back = [before, ...FALLBACK_VIEWS].find((view) => view && view !== SENDS_VIEW && !shown.includes(view));
    return back ? { from: SENDS_VIEW, to: back } : null;
  }
  if (shown.length < 2) return shown.length ? { from: shown[0], to: SENDS_VIEW } : null;
  // two buckets or more: the bucket of the key turns, but FADERS stays in sight
  if (from !== 'faders' && shown.includes(from)) return { from, to: SENDS_VIEW };
  const other = shown.find((view) => view === 'fadersroute' || view === 'consoleeq');
  if (other) return { from: other, to: SENDS_VIEW };
  const fadersAt = shown.indexOf('faders');
  const neighbour = fadersAt < 0 ? shown[1] : shown[fadersAt % 2 ? fadersAt - 1 : fadersAt + 1] ?? shown.find((view) => view !== 'faders');
  return neighbour && neighbour !== 'faders' ? { from: neighbour, to: SENDS_VIEW } : null;
}
