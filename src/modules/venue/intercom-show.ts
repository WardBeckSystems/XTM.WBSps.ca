/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The place's intercom show (user, 2026-12-10: "this list of places should each be an intercom show … when a place is
 * changed, the show should be loaded up"). Since 2026-12-12 every place is a MICROCOM production of its own, its show
 * always there ("all the panels for all the events and the turrets always defined in the space"): the place on the map
 * changing (the PLACEMENT key, a field picked in SPORTS or PLACES, another window's pick) brings its production up on
 * the MICROCOM III screen (COMS.WBSps.ca/web/mc3.ts showVenue), nothing written. MASTER CONTROL's venue is the
 * operator's own pick (the module's MASTER CONTROL screen).
 */

import { onPlacement } from './current';
import { catalogue, current } from './pick';
import { showVenue } from '../../../COMS.WBSps.ca/web/mc3';

const PLACE_KEY = 'xtm.placement.v1';
const LOADED_KEY = 'xtm.intercom.show';

/** the place on the map now: its rack and key */
function placeNow(): [string, string] {
  let view = 'stage';
  try { view = localStorage.getItem(PLACE_KEY) || view; } catch { /* private window */ }
  if (view === 'sports' || view === 'places') return [view, current(view, catalogue(view)).key];
  return ['venue', view];
}

function check(): void {
  const [rack, key] = placeNow();
  const id = `${rack}.${key}`;
  let was = '';
  try { was = localStorage.getItem(LOADED_KEY) || ''; } catch { /* none */ }
  if (was === id) return;
  try { localStorage.setItem(LOADED_KEY, id); } catch { /* private window */ }
  console.info(`[intercom] ${showVenue(rack, key)}`);
}

export function initIntercomShows(): void {
  onPlacement(check);
  // a field picked from the drop-up: after the rack has kept it
  window.addEventListener('xtm-pick', () => setTimeout(check, 0));
  setTimeout(check, 3000);
}
