/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The intercom show of the place.
 *
 * Why: the user asked for it (user, 2026-12-10: "this list of places should each be an intercom show … when a place is
 * changed, the show should be loaded up"). Since 2026-12-12, each place is a MICROCOM production, and its show is
 * always there ("all the panels for all the events and the turrets always defined in the space"). When the place on
 * the map changes (the PLACEMENT key, a field picked in SPORTS or PLACES, a pick in a different window), its production
 * comes up on the MICROCOM III screen (SUB MODULE - COMS.WBSps.ca/web/mc3.ts showVenue). Nothing is written. The venue of MASTER
 * CONTROL is the pick of the operator (the MASTER CONTROL screen of the module).
 *
 * Why a separate file: it joins the placement and the intercom. Used by: src/app.ts (initialiseIntercomShows).
 */

import { onPlacement } from './current';
import { listing, pickedKey } from './pick-list';

/** The localStorage key of the place on the map. */
const PLACE_KEY = 'xtm.placement.v1';
/** The localStorage key of the show that is up now. */
const LOADED_KEY = 'xtm.intercom.show';

/** Gives the place on the map now: its rack and key. */
export function placeNow(): [string, string] {
  let view = 'hockey'; // the rink of the show there is to start with (user, 2026-12-25: "placement starts with Hockey")
  try { view = localStorage.getItem(PLACE_KEY) || view; } catch { /* A private window. */ }
  if (view === 'sports' || view === 'places') return [view, pickedKey(view, listing(view))];
  return ['venue', view];
}

/**
 * Brings up the show of the place on the map when it changed.
 * Why the import() (#100): the MICROCOM code loads only when a show must come up, not at launch.
 */
function check(): void {
  const [rack, key] = placeNow();
  const id = `${rack}.${key}`;
  let was = '';
  try { was = localStorage.getItem(LOADED_KEY) || ''; } catch { /* None. */ }
  if (was === id) return;
  try { localStorage.setItem(LOADED_KEY, id); } catch { /* A private window. */ }
  void import('../../../SUB MODULE - COMS.WBSps.ca/web/mc3').then((mc3) => console.info(`[intercom] ${mc3.showVenue(rack, key)}`));
}

/** Starts to follow the place on the map. Why: src/app.ts calls it one time at start. */
export function initialiseIntercomShows(): void {
  onPlacement(check);
  // A field picked from the drop-up: check after the rack keeps it.
  window.addEventListener('xtm-pick', () => setTimeout(check, 0));
  setTimeout(check, 3000);
}
