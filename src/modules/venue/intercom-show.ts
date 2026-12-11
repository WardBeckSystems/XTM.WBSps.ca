/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The place's intercom show (user, 2026-12-10: "this list of places should each be an intercom show", "the intercom
 * simulator that is there to connect to the microcom should have shows... each show should be one of these places.
 * when a place is changed, the show should be loaded up"): each placement carries its show (Placements.WBSps.ca,
 * `intercom`: the crew's names and who talks to whom); the place on the map changing (the PLACEMENT key, a field picked
 * in SPORTS or PLACES, another window's pick) loads its show into the MICROCOM production on screen
 * (COMS.WBSps.ca/web/mc3.ts loadIntercomShow), once per change. A place without one (the sports with racks of their
 * own) leaves the show that is in.
 */

import { onPlacement } from './current';
import { catalogue, current, showOf } from './pick';
import { loadIntercomShow } from '../../../COMS.WBSps.ca/web/mc3';

const PLACE_KEY = 'xtm.placement.v1';
const LOADED_KEY = 'xtm.intercom.show';

/** the show of the place on the map now: [its file's rack.key, the show] */
function showNow(): [string, ReturnType<typeof showOf>] {
  let view = 'stage';
  try { view = localStorage.getItem(PLACE_KEY) || view; } catch { /* private window */ }
  if (view === 'sports' || view === 'places') {
    const f = current(view, catalogue(view));
    return [`${view}.${f.key}`, showOf(view, f.key)];
  }
  return [`${view}`, showOf('venue', view)];
}

let busy: Promise<void> = Promise.resolve();
function check(): void {
  busy = busy.then(async () => {
    const [id, show] = showNow();
    if (!show) return;
    let was = '';
    try { was = localStorage.getItem(LOADED_KEY) || ''; } catch { /* none */ }
    if (was === id) return;
    try { localStorage.setItem(LOADED_KEY, id); } catch { /* private window */ }
    const said = await loadIntercomShow(show);
    console.info(`[intercom] show ${said}`);
  });
}

export function initIntercomShows(): void {
  onPlacement(check);
  // a field picked from the drop-up: after the rack has kept it
  window.addEventListener('xtm-pick', () => setTimeout(check, 0));
  setTimeout(check, 3000);
}
