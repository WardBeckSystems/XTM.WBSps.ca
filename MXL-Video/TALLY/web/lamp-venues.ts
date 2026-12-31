/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The ON AIR lights of the venues on X749 TALLY LAMPS: the words of a venue's line and the venue that the VENUE key
 * gives next (XTM (Ward-Beck XTM console) issue 450).
 *
 * Why a separate file: these are words and rules with no drawing, so that a test can run them
 * (tools/check-shows.mjs).
 *
 * Used by: lamps.ts.
 */
import { VENUE_NAMES } from '../../../src/views/onair/onair-state';
import { SHOW_STATE_WORDS, type ShowState } from '../../../src/core/shows';

/** One venue with its ON AIR lights. */
export interface LampVenue { name: string; state: ShowState | ''; lamps: number[]; unproven: number[] }

/** Gives the line of a venue: `ARENA ON AIR · LAMP 4, 5`, and `NOT PROVEN` with the lamps that did not confirm. */
export function venueWords(venue: LampVenue): string {
  const state = venue.state ? SHOW_STATE_WORDS[venue.state] : 'NOT KNOWN';
  const unproven = venue.unproven.length ? ` · NOT PROVEN ${venue.unproven.join(', ')}` : '';
  return `${venue.name.toUpperCase()} ${state} · LAMP ${venue.lamps.join(', ')}${unproven}`;
}

/** Gives the venue after the one that `follow` names, for the VENUE key; the first venue when it names none. */
export function nextVenue(follow: string): string {
  const now = VENUE_NAMES.indexOf(follow.replace(/^venue /, '') as (typeof VENUE_NAMES)[number]);
  return `venue ${VENUE_NAMES[(now + 1) % VENUE_NAMES.length]}`;
}
