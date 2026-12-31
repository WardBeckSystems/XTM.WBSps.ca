/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shows of the Audio Tap in this browser: reads `/api/shows` and keeps the last answer for `shows.ts`.
 *
 * Why: each show has one on-air state, held by the Tap, so that two windows and every control protocol see the same
 * (XTM (Ward-Beck XTM console) issue 399). This file is the only one that asks the Tap for the shows.
 *
 * - `startShows` reads the Tap each second (each ten seconds while the page is hidden).
 * - `postShows` sends one change; the Tap answers with the new list, which is kept at once.
 * - No Tap, or a Tap from before the shows (it answers 404): after three reads with no answer the kept answer is
 *   taken away, and the page works alone as before. `sharing()` then says `alone`, and the footer says NOT SHARED.
 *
 * Used by: src/app.ts (start), SUB MODULE - Timer.WBSps.ca/web/sports/game.ts (the changes), src/app/show-state-mark.ts.
 */
import { tapBase } from './tap-base';
import { SHARED_SHOWS_KEY, SHOWS_EVENT, parseTapShows, type ShowState, type TapShows } from './shows';

/** The window event sent when a new answer of the Tap was kept, or when the Tap stopped sharing (`detail`: the answer or null). */
export const TAP_SHOWS_EVENT = 'xtm-shows-tap';
/** The time between two reads while the page shows, and while it is hidden. */
const READ_MILLISECONDS = 1000, HIDDEN_MILLISECONDS = 10_000;
/** An answer later than this is no answer. */
const PATIENCE_MILLISECONDS = 3000;
/** How many reads in a row may fail before the page works alone. Why: one lost answer must not change the console. */
const MISSES_BEFORE_ALONE = 3;

/** Who holds the shows: the Tap (`shared`), this browser alone (`alone`), or not yet asked (`unknown`). */
export type Sharing = 'shared' | 'alone' | 'unknown';

/** What the reads keep between them. */
export interface SyncState {
  sharing: Sharing;
  /** The reads in a row with no answer. */
  misses: number;
  /** Counts the changes sent. Why: an answer of a read that began before a change is older than the change. */
  changes: number;
  /** The text of the answer last kept. */
  text: string;
}

/** The state of this page. */
const sync: SyncState = { sharing: 'unknown', misses: 0, changes: 0, text: '' };

/** Who holds the shows now. */
export const sharing = (): Sharing => sync.sharing;

/**
 * Takes one answer of a read into `state`. Gives what to do: `keep` the answer, `drop` the kept one (the page works
 * alone from now), or `nothing`.
 *
 * Why a function with no browser in it: tools/check-shows.mjs checks the rules.
 * - `answer` null: the Tap did not answer, or it has no shows (404).
 * - `changesAtStart`: `state.changes` when the read began. A read that began before a change is thrown away.
 */
export function takeRead(state: SyncState, answer: TapShows | null, changesAtStart: number): 'keep' | 'drop' | 'nothing' {
  if (changesAtStart !== state.changes) return 'nothing';
  if (!answer) {
    state.misses += 1;
    if (state.misses < MISSES_BEFORE_ALONE && state.sharing !== 'unknown') return 'nothing';
    const was = state.sharing;
    state.sharing = 'alone';
    state.text = '';
    return was === 'alone' ? 'nothing' : 'drop';
  }
  state.misses = 0;
  const text = JSON.stringify(answer);
  const same = text === state.text && state.sharing === 'shared';
  state.sharing = 'shared';
  state.text = text;
  return same ? 'nothing' : 'keep';
}

/** Keeps the answer (or takes it away) in this browser and tells the page. */
function store(answer: TapShows | null): void {
  try {
    if (answer) localStorage.setItem(SHARED_SHOWS_KEY, JSON.stringify(answer));
    else localStorage.removeItem(SHARED_SHOWS_KEY);
  } catch { /* a private window: this page only knows what it kept before */ }
  window.dispatchEvent(new CustomEvent(TAP_SHOWS_EVENT, { detail: answer }));
  window.dispatchEvent(new Event(SHOWS_EVENT));
}

/** Reads the Tap one time. */
async function read(): Promise<void> {
  const changesAtStart = sync.changes;
  let answer: TapShows | null = null;
  try {
    const response = await fetch(`${tapBase()}/api/shows`, { cache: 'no-store', signal: AbortSignal.timeout(PATIENCE_MILLISECONDS) });
    answer = response.ok ? parseTapShows(await response.text()) : null;
  } catch { /* no Tap */ }
  const outcome = takeRead(sync, answer, changesAtStart);
  if (outcome === 'keep') store(answer);
  else if (outcome === 'drop') store(null);
}

/** True after `startShows`. */
let started = false;

/** Starts the reads. A second call does nothing. */
export function startShows(): void {
  if (started) return;
  started = true;
  const next = (): void => {
    void read().finally(() => window.setTimeout(next, document.hidden ? HIDDEN_MILLISECONDS : READ_MILLISECONDS));
  };
  next();
  // a page that shows again reads at once, not after the long wait
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void read(); });
}

/** One change of the shows, as POST /api/shows takes it. */
export type ShowChange =
  | { action: 'declare'; id: string; label: string; sport: string; venue: string; banks?: number }
  | { action: 'state'; id: string; state: ShowState }
  | { action: 'end'; id: string };

/**
 * Sends one change to the Tap. Gives '' when done, else the words that say why not (the Tap's own words when it
 * refused, as for a third show ON AIR).
 */
export async function postShows(change: ShowChange): Promise<string> {
  sync.changes += 1;
  try {
    const response = await fetch(`${tapBase()}/api/shows`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change), signal: AbortSignal.timeout(PATIENCE_MILLISECONDS) });
    const text = await response.text();
    if (!response.ok) {
      let words = '';
      try { words = String((JSON.parse(text) as { error?: string }).error ?? ''); } catch { /* the answer has no words */ }
      return words || 'THE AUDIO TAP DID NOT TAKE IT';
    }
    const answer = parseTapShows(text);
    sync.changes += 1;
    if (answer) { sync.misses = 0; sync.sharing = 'shared'; sync.text = JSON.stringify(answer); store(answer); }
    return '';
  } catch { return 'NO ANSWER FROM THE AUDIO TAP'; }
}

/** Sets the state of one show in the Tap. Gives '' when done, else why not. */
export const setShowState = (id: string, state: ShowState): Promise<string> => postShows({ action: 'state', id, state });
