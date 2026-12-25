/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shows that are declared, as the menus need them: each has a bucket and a menu item of its own (user,
 * 2026-12-25: "each show instantiated should get its own bucket and its own menu item with the name of the type of show
 * it is"). The show itself lives in Timer.WBSps.ca/web/sports/game.ts; this file only reads what it kept, so that the
 * footer need not load the sports.
 */

/** How many shows can be declared at once: each has a bucket of its own, made with the page. */
export const SHOW_SLOTS = 24;
/** The name of a show's view: "show1" to "show24". */
export type ShowView = `show${number}`;
export const SHOW_VIEWS: ShowView[] = Array.from({ length: SHOW_SLOTS }, (_, index): ShowView => `show${index + 1}`);
/** The window event sent when a show is declared, renamed or ended. */
export const SHOWS_EVENT = 'xtm-shows';

/** The sports with a placement map of their own; any other show is placed in the venue. */
const OWN_MAPS = ['pingpong', 'hockey', 'boxing', 'tennis', 'swimming', 'bobsleigh'];
/** The placement map of a show. */
export const placeOfShow = (sport: string, venue: string): string => (OWN_MAPS.includes(sport) ? sport : venue);

interface Kept { venue?: string; games: Record<string, { slot?: number; label?: string; sport: string; venue: string }> }

/** What the sports kept; before they kept anything, the one show there is to start with: HOCKEY (user, 2026-12-25: "by default HOCKEY is the show"). */
function kept(): Kept {
  try {
    const stored: Kept | null = JSON.parse(localStorage.getItem('xtm.sports.v1') ?? 'null');
    if (stored?.games) return stored;
  } catch { /* unreadable: as at the start */ }
  return { venue: 'arena', games: { 'arena:hockey': { slot: 1, label: 'HOCKEY', sport: 'hockey', venue: 'arena' } } };
}

/** The label of each declared show, by its view: the type of the show, then its title. */
export function showLabels(): Map<ShowView, string> {
  return new Map(Object.values(kept().games).map((game, index): [ShowView, string] => [`show${game.slot ?? index + 1}`, game.label ?? game.sport.toUpperCase()]));
}

/** The placement maps of the declared shows. Why: a declared show drives the PLACEMENT. */
export function declaredPlaces(): string[] {
  const stored = kept();
  return [...new Set(Object.values(stored.games).map((game) => placeOfShow(game.sport, stored.venue ?? game.venue)))];
}
