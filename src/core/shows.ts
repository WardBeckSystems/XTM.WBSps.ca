/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shows that are declared, as the menus need them: each has a bucket and a menu item of its own (user,
 * 2026-12-25: "each show instantiated should get its own bucket and its own menu item with the name of the type of show
 * it is"). The show itself lives in SUB MODULE - Timer.WBSps.ca/web/sports/game.ts; this file only reads what it kept, so that the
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

interface KeptShow { slot?: number; label?: string; sport: string; venue: string; channelBank?: number; channelBanks?: number }
interface Kept { venue?: string; onAir?: string; aired?: string[]; games: Record<string, KeptShow> }

/** The text last parsed, and what it gave. */
let keptText = '', keptParsed: Kept | null = null;

/** What the sports kept; before they kept anything, the one show there is to start with: HOCKEY (user, 2026-12-25: "by default HOCKEY is the show"). */
function kept(): Kept {
  try {
    // parsed once for each change of the text: the console asks for every strip it draws
    const text = localStorage.getItem('xtm.sports.v1') ?? 'null';
    if (text !== keptText) { keptParsed = JSON.parse(text); keptText = text; }
    const stored = keptParsed;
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

// ───────────────────────────────────────── on the air

/** How many shows can be on the air at once (user, 2026-12-25: "actually 2 at a time for now"; to be raised to 5 later). */
export const ON_AIR_LIMIT = 2;
/** The window event that asks the sports, when they are loaded, to make a show the one that is shown. */
export const SHOW_CURRENT_EVENT = 'xtm-show-current';
/** The channels of one bank of the console (Channels.WBSps.ca BANK). */
const CHANNELS_IN_A_BANK = 8;

/** A show on the air, as the console and the menus need it. */
export interface ShowOnAir {
  id: string;
  view: ShowView;
  /** The placement map of the show. */
  place: string;
  /** Its block of console channel banks: the first (0: channels 1-8) and how many. */
  firstBank: number;
  banks: number;
  /** The one the console, the intercom and the crew show now: the one last declared or picked. */
  current: boolean;
}

/** The shows on the air, in the order they went on. */
export function showsOnAir(): ShowOnAir[] {
  const stored = kept();
  const ids = (stored.aired ?? (stored.onAir ? [stored.onAir] : [])).filter((id) => stored.games[id]);
  return ids.map((id) => {
    const game = stored.games[id]!;
    return { id, view: `show${game.slot ?? 1}` as ShowView, place: placeOfShow(game.sport, stored.venue ?? game.venue),
      firstBank: game.channelBank ?? 0, banks: game.channelBanks ?? 3, current: id === stored.onAir };
  });
}

/** The show on the air that is shown now, if any. */
export const currentShow = (): ShowOnAir | undefined => showsOnAir().find((show) => show.current);

/** How far the current show's block is from channel 1: its channel n is position n less this of its placement. */
export const channelOffset = (): number => (currentShow()?.firstBank ?? 0) * CHANNELS_IN_A_BANK;

/** True while bank `bank` belongs to a show on the air, and always while no show is on the air. */
export function bankInUse(bank: number): boolean {
  const aired = showsOnAir();
  return !aired.length || aired.some((show) => bank >= show.firstBank && bank < show.firstBank + show.banks);
}

/**
 * Makes an on-air show the one shown. Only what is shown changes: no level, route or talk key of any show is written.
 */
export function makeShowCurrent(id: string): void {
  const stored = kept();
  if (stored.onAir === id) return;
  stored.onAir = id;
  try { localStorage.setItem('xtm.sports.v1', JSON.stringify(stored)); } catch { /* a private window */ }
  window.dispatchEvent(new CustomEvent(SHOW_CURRENT_EVENT, { detail: id }));
  window.dispatchEvent(new Event(SHOWS_EVENT));
}
