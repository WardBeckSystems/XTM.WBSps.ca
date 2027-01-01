/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * WALK of X749 TALLY LAMPS (XTM (Ward-Beck XTM console) issue 449): the words about the walk that the Tap runs.
 *
 * Why a separate file: the words need no page, so tools/check-tally-test.mjs tests them.
 */

/** WALK: the TEST of each lamp in turn (GET /api/tally/lamps `walk`). `lamp` and `position` are 0 when none is lit. */
export interface LampWalk { lamp: number; position: number; count: number; seconds: number; running: boolean; not_received: number[] }

/** Gives the words about the WALK: where it is, and after it the lamps that were not received. */
export function walkWords(walk: LampWalk): string {
  if (walk.running) return `WALK ${walk.position} OF ${walk.count}: LAMP ${walk.lamp}`;
  if (!walk.count) return '';
  return walk.not_received.length ? `WALK: NOT RECEIVED ${walk.not_received.join(', ')}` : `WALK: ALL ${walk.count} RECEIVED`;
}
