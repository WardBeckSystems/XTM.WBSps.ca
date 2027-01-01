/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The receipts of the ON AIR screen: the screen tells the Audio Tap which tally lamps it has drawn (XTM (Ward-Beck XTM
 * console) issue 451). The Tap then knows that this screen shows the tally, and does not only assume it.
 *
 * - The screen is one receiver, named after its window ("screen-3f2c"). It follows `tally/lamp/<n>/colour` of each
 *   LAMP tile (source `lamp:<n>`).
 * - After a paint, it confirms the colour that the answer of the Tap gave for each such lamp, as `shown`.
 * - It declares itself again each 2 seconds, and sends a receipt only for a colour that changed, or with a declaration.
 * - A screen that hides leaves the book. A Tap without the route (an older one) answers 404: the screen stops asking.
 *
 * Why a separate file: the screen draws; this file says what was drawn. It is pure, for the test; onair-feed.ts
 * (`screenReceipts`) sends the bodies.
 *
 * Used by: onair-feed.ts. Test: tools/check-onair.mjs.
 */
import type { Answers, Tile } from './onair-state';

/** The route of the receipts in the Tap. */
export const RECEIPTS_PATH = '/api/is07/receipts';
/** A receiver declares itself this often. */
const DECLARE_MILLISECONDS = 2000;

/** What the screen last told the Tap. */
export interface Told { paths: string; at: number; colours: Record<string, string> }
export const nothingTold = (): Told => ({ paths: '', at: 0, colours: {} });

/** The numbers of the tally lamps that the tiles show, in order, each one time. */
export function lampNumbers(tiles: Tile[]): number[] {
  const numbers = tiles.flatMap((tile) => { const found = tile.kind === 'lamp' ? /^lamp:(\d+)$/.exec(tile.source) : null; return found ? [Number(found[1])] : []; });
  return [...new Set(numbers)].sort((first, second) => first - second);
}

/** The path of the colour of tally lamp `number`. */
export const lampPath = (number: number): string => `tally/lamp/${number}/colour`;

/**
 * Gives the POST body for a paint at time `now` (milliseconds), or null when there is nothing to say, and what was
 * told after it. `name` is the name of the receiver, `label` its words.
 *
 * The rules: a declaration when the list of lamps changed or 2 seconds passed; a receipt for each lamp whose colour
 * changed, and for each lamp with a declaration. No answer of the Tap about the tallies: no receipt (the screen shows
 * nothing that it could confirm).
 */
export function receiptBody(name: string, label: string, tiles: Tile[], answers: Answers, told: Told, now: number): { body: Record<string, unknown> | null; told: Told } {
  const numbers = lampNumbers(tiles), paths = numbers.map(lampPath);
  const declare = paths.join(' ') !== told.paths || now - told.at >= DECLARE_MILLISECONDS;
  if (!paths.length && !told.paths) return { body: null, told };
  const colours: Record<string, string> = {};
  for (const lamp of answers.tally?.lamps ?? []) if (numbers.includes(lamp.n)) colours[lampPath(lamp.n)] = lamp.colour;
  const changed = Object.keys(colours).filter((path) => declare || told.colours[path] !== colours[path]);
  if (!declare && !changed.length) return { body: null, told: { ...told, colours } };
  const body: Record<string, unknown> = {};
  if (declare) Object.assign(body, { owner: name, receivers: paths.length ? [{ name, label, can: 'shown', paths }] : [] });
  if (changed.length) body.receipts = changed.map((path) => ({ path, receiver: name, value: colours[path], proof: 'shown' }));
  return { body, told: { paths: paths.join(' '), at: declare ? now : told.at, colours } };
}
