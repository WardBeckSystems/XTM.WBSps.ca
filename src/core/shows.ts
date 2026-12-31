/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shows that are declared, as the menus need them: each has a bucket and a menu item of its own (user,
 * 2026-12-25: "each show instantiated should get its own bucket and its own menu item with the name of the type of show
 * it is"). The show itself lives in SUB MODULE - Timer.WBSps.ca/web/sports/game.ts; this file only reads what it kept, so that the
 * footer need not load the sports.
 *
 * The on-air state of each show (OFF AIR, REHEARSE, ON AIR) is one copy in the Audio Tap (XTM (Ward-Beck XTM console)
 * issue 399, `/api/shows`). `show-sync.ts` keeps the Tap's last answer in this browser (`xtm.shows.v1`), and this file
 * reads it. With no Tap, or a Tap from before the shows, the page works alone from what the sports kept.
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
interface Kept { venue?: string; onAir?: string; aired?: string[]; states?: Record<string, ShowState>; games: Record<string, KeptShow> }

// ───────────────────────────────────────── the on-air state

/** The on-air state of a show, of a venue or of the console, as the Audio Tap names it. */
export type ShowState = 'off_air' | 'rehearse' | 'on_air';
/** The states, the least strict first. Why: the console shows the strictest state of its shows. */
export const SHOW_STATES: ShowState[] = ['off_air', 'rehearse', 'on_air'];
/** The words of each state on a face. */
export const SHOW_STATE_WORDS: Record<ShowState, string> = { off_air: 'OFF AIR', rehearse: 'REHEARSE', on_air: 'ON AIR' };
/** The stricter of two states. */
export const stricter = (first: ShowState, second: ShowState): ShowState => (SHOW_STATES.indexOf(second) > SHOW_STATES.indexOf(first) ? second : first);
/** The strictest of some states; OFF AIR for none. */
export const strictest = (states: ShowState[]): ShowState => states.reduce(stricter, 'off_air');

/** One show as the Audio Tap gives it in GET /api/shows. */
export interface TapShow {
  slot: number; id: string; label: string; sport: string; venue: string;
  banks: number; first_bank: number | null; state: ShowState; since: number;
}
/** The state of one venue in GET /api/shows (XTM issue 450). */
export interface TapVenueState { name: string; state: ShowState; on_air: boolean; shows: number[] }
/** GET /api/shows, the parts that the console reads. */
export interface TapShows {
  revision: number; known: boolean; console: ShowState | ''; limit: number;
  shows: TapShow[]; ended: string[]; venue_states?: TapVenueState[];
}

/** The key in localStorage of the Tap's last answer. A console file (.WBS) does not carry it (config/config-whole.ts). */
export const SHARED_SHOWS_KEY = 'xtm.shows.v1';

/** Reads the text of the Tap's answer; null when it is not one. */
export function parseTapShows(text: string | null): TapShows | null {
  try {
    const answer = JSON.parse(text ?? 'null') as TapShows | null;
    return answer && Array.isArray(answer.shows) && Array.isArray(answer.ended) ? answer : null;
  } catch { return null; }
}

/** The text last parsed, and what it gave. */
let sharedText = '', sharedParsed: TapShows | null = null;

/** The Tap's shows, while the Tap shares them and knows a show; else null, and the page works alone. */
export function sharedShows(): TapShows | null {
  let text: string | null = null;
  try { text = localStorage.getItem(SHARED_SHOWS_KEY); } catch { /* blocked storage: alone */ }
  if ((text ?? '') !== sharedText) { sharedParsed = parseTapShows(text); sharedText = text ?? ''; }
  return sharedParsed?.known ? sharedParsed : null;
}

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
  const shared = sharedShows();
  if (shared) return new Map(shared.shows.map((show): [ShowView, string] => [`show${show.slot}`, show.label || show.sport.toUpperCase()]));
  return new Map(Object.values(kept().games).map((game, index): [ShowView, string] => [`show${game.slot ?? index + 1}`, game.label ?? game.sport.toUpperCase()]));
}

/** The placement maps of the declared shows. Why: a declared show drives the PLACEMENT. */
export function declaredPlaces(): string[] {
  const shared = sharedShows();
  if (shared) return [...new Set(shared.shows.map((show) => placeOfShow(show.sport, show.venue)))];
  const stored = kept();
  return [...new Set(Object.values(stored.games).map((game) => placeOfShow(game.sport, game.venue)))];
}

// ───────────────────────────────────────── on the air

/** How many shows can be on the air at once (user, 2026-12-25: "actually 2 at a time for now"; to be raised to 5 later). */
export const ON_AIR_LIMIT = 2;
/** The window event that asks the sports, when they are loaded, to make a show the one that is shown. */
export const SHOW_CURRENT_EVENT = 'xtm-show-current';
/** The channels of one bank of the console (Channels.WBSps.ca BANK). */
const CHANNELS_IN_A_BANK = 8;

/** A show that is not OFF AIR, as the console and the menus need it. */
export interface ShowOnAir {
  id: string;
  view: ShowView;
  /** The placement map of the show. */
  place: string;
  /** Its block of console channel banks: the first (0: channels 1-8) and how many. No block was free: no bank (-1, 0). */
  firstBank: number;
  banks: number;
  /** The one the console, the intercom and the crew show now: the one last declared or picked. */
  current: boolean;
  /** REHEARSE or ON AIR. */
  state: ShowState;
}

/** The state of a show that the sports kept in this browser. A show kept before the states was ON AIR while aired. */
function keptState(stored: Kept, id: string): ShowState {
  return stored.states?.[id] ?? ((stored.aired ?? (stored.onAir ? [stored.onAir] : [])).includes(id) ? 'on_air' : 'off_air');
}

/** The state of the show `id`; OFF AIR for a show that is not declared. */
export function showState(id: string): ShowState {
  const shared = sharedShows();
  if (shared) return shared.shows.find((show) => show.id === id)?.state ?? 'off_air';
  const stored = kept();
  return stored.games[id] ? keptState(stored, id) : 'off_air';
}

/** The state of the console: the strictest state of its shows. */
export function consoleState(): ShowState {
  const shared = sharedShows();
  if (shared) return shared.console || strictest(shared.shows.map((show) => show.state));
  const stored = kept();
  return strictest(Object.keys(stored.games).map((id) => keptState(stored, id)));
}

/** The shows that are not OFF AIR, in the order they left it. Why: these hold the banks, are on top of the menus, and one of them is the current show. */
export function activeShows(): ShowOnAir[] {
  const stored = kept();
  const shared = sharedShows();
  if (shared) {
    const active = shared.shows.filter((show) => show.state !== 'off_air').sort((first, second) => first.since - second.since);
    // the one picked in this browser, else the one that left OFF AIR last
    const current = active.some((show) => show.id === stored.onAir) ? stored.onAir : active[active.length - 1]?.id;
    return active.map((show) => ({ id: show.id, view: `show${show.slot}` as ShowView, place: placeOfShow(show.sport, show.venue),
      firstBank: show.first_bank ?? -1, banks: show.first_bank === null ? 0 : show.banks, current: show.id === current, state: show.state }));
  }
  const ids = (stored.aired ?? (stored.onAir ? [stored.onAir] : [])).filter((id) => stored.games[id] && keptState(stored, id) !== 'off_air');
  return ids.map((id) => {
    const game = stored.games[id]!;
    // each show in its own venue (XTM issue 450); a show kept before that has the venue of its game
    return { id, view: `show${game.slot ?? 1}` as ShowView, place: placeOfShow(game.sport, game.venue),
      firstBank: game.channelBank ?? 0, banks: game.channelBanks ?? 3, current: id === stored.onAir, state: keptState(stored, id) };
  });
}

/** The shows that are ON AIR, in the order they went on. A show in REHEARSE is not in this list: see `activeShows`. */
export const showsOnAir = (): ShowOnAir[] => activeShows().filter((show) => show.state === 'on_air');

/**
 * The state of the show that owns console channel `channel` (1 is the first): the show whose block of banks holds
 * it, else the console state. Why: an action on a strip asks how strict its own show is (XTM issue 400).
 */
export function showStateOfChannel(channel: number): ShowState {
  const bank = Math.floor((channel - 1) / CHANNELS_IN_A_BANK);
  const owner = activeShows().find((show) => bank >= show.firstBank && bank < show.firstBank + show.banks);
  return owner ? owner.state : consoleState();
}

/** The show that is shown now, of those that are not OFF AIR, if any. */
export const currentShow = (): ShowOnAir | undefined => activeShows().find((show) => show.current);

/** How far the current show's block is from channel 1: its channel n is position n less this of its placement. */
export const channelOffset = (): number => Math.max(0, currentShow()?.firstBank ?? 0) * CHANNELS_IN_A_BANK;

/** True while bank `bank` belongs to a show that is not OFF AIR, and always while every show is OFF AIR. */
export function bankInUse(bank: number): boolean {
  const aired = activeShows();
  return !aired.length || aired.some((show) => bank >= show.firstBank && bank < show.firstBank + show.banks);
}

/**
 * Makes a show that is not OFF AIR the one shown. Only what is shown changes: no level, route or talk key of any show is written.
 */
export function makeShowCurrent(id: string): void {
  const stored = kept();
  if (stored.onAir === id) return;
  stored.onAir = id;
  try { localStorage.setItem('xtm.sports.v1', JSON.stringify(stored)); } catch { /* a private window */ }
  window.dispatchEvent(new CustomEvent(SHOW_CURRENT_EVENT, { detail: id }));
  window.dispatchEvent(new Event(SHOWS_EVENT));
}
