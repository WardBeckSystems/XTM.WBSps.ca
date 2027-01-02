/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The venues that a floor of the AIR SPACE can be: the venues with their own map, the sports and the places. STAGE is not
 * here: its map has its own drawing.
 *
 * Used by: SUB MODULE - Performers.WBSps.ca/web (a module does not import another module, docs/DOCUMENTATION.md §4).
 */
import { ARENA } from '../../../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.ARENA.WBSps.ca/web';
import { STADIUM } from '../../../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.STADIUM.WBSps.ca/web';
import { STUDIO } from '../../../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.STUDIO.WBSps.ca/web';
import { GATHERING } from '../../../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.GATHERING.WBSps.ca/web';
import { STUDIO_AUDIENCE } from '../../../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.STUDIOAUDIENCE.WBSps.ca/web';
import { CONCERT_HALL } from '../../../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.CONCERTHALL.WBSps.ca/web';
import { OPEN_FIELD } from '../../../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.OPENFIELD.WBSps.ca/web';
import { BOBSLEIGH } from '../../../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.BOBSLEIGH.WBSps.ca/web';
import { TENNIS } from '../../../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.TENNIS.WBSps.ca/web';
import { PING_PONG } from '../../../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.PINGPONG.WBSps.ca/web';
import { HOCKEY } from '../../../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.HOCKEY.WBSps.ca/web';
import { BOXING } from '../../../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.BOXING.WBSps.ca/web';
import { SWIMMING } from '../../../SUB MODULE - Placements.WBSps.ca/Places/SUB MODULE - PLACE.SWIMMING.WBSps.ca/web';
import { catalogue } from './pick-field';
import { placeOf } from './pick-floor';
import type { Place } from './set';
import { FIRST_VENUE } from '../../../SUB MODULE - Performers.WBSps.ca/web/floors';

/** The name of a venue on its map, the same as the map itself uses to keep its names. */
export const venueKey = (place: Place): string => place.store ?? place.key;

const OWN_MAPS: Place[] = [ARENA, STADIUM, STUDIO, GATHERING, STUDIO_AUDIENCE, CONCERT_HALL, OPEN_FIELD, BOBSLEIGH, TENNIS, PING_PONG, HOCKEY, BOXING, SWIMMING];
/** What makes the place of each venue, by its key. */
const makers = new Map<string, { name: string; make: () => Place }>([
  ...OWN_MAPS.map((place): [string, { name: string; make: () => Place }] => [venueKey(place), { name: place.name, make: () => place }]),
  ...(['places', 'sports'] as const).flatMap((rack) => catalogue(rack).fields.map((field): [string, { name: string; make: () => Place }] =>
    [`${rack}.${field.key}`, { name: field.name, make: () => placeOf(rack, field) }])),
]);

/** Each venue as its key and its name, in the order of the alphabet. */
export const VENUES: [string, string][] = [...makers].map(([key, { name }]): [string, string] => [key, name]).sort(([, one], [, other]) => one.localeCompare(other));
/** The place of a venue. A key that is not known gives the first venue. */
export const venuePlace = (key: string): Place => (makers.get(key) ?? makers.get(FIRST_VENUE)!).make();
