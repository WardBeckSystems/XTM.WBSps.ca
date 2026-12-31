/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * TWO PRESSES ON AIR: the one table of what takes a second press while a show is ON AIR (XTM (Ward-Beck XTM console)
 * issue 400). Nothing is refused: the first press arms the key and says PRESS AGAIN, the same key within three
 * seconds acts.
 *
 * The table is the Audio Tap's (GET /api/two-presses, Module-Core plugin/src/two_presses.rs), so that every page asks
 * for the same actions. The state is the state of the shows (shows.ts, issue 399): for a row that the shows share
 * (`state_of: "console"`) the strictest state, for a row of one strip (`state_of: "show"`) the state of the show that
 * owns the strip.
 *
 * | Case                                       | Result                              |
 * |--------------------------------------------|-------------------------------------|
 * | OFF AIR or REHEARSE                        | One press                           |
 * | ON AIR, first press                        | Nothing is sent; the key is armed   |
 * | The same key within the window             | Acts                                |
 * | Later, or another key                      | Arms that one                       |
 * | A held key that repeats                    | Not a second press                  |
 * | Two windows                                | Each arms by itself; a reload disarms |
 * | An older Tap (no table), or no Tap         | One press, as before                |
 * | A row that the Tap's table does not have   | One press                           |
 *
 * Turning a thing off, or lowering it, always takes one press: the caller asks `mayAct` only before it turns a thing
 * on. LOGIC and the control protocols act at once, on one message: the Tap never reads the table.
 *
 * Why no drawing here: this file is the rule, so that a test can run it (tools/check-two-presses.mjs). The armed key
 * is drawn by src/views/xtm/lib/press-again-key.ts, which `onArmed` calls.
 *
 * Used by: src/app/test-mode-key.ts, src/modules/ctrl-reset.ts, SUB MODULE - Monitor.WBSps.ca/web/console-listen.ts
 * and every later face that turns on a thing of the table.
 */
import { consoleState, showStateOfChannel, type ShowState } from './shows';
import { tapBase } from './tap-base';

/** The rows of the table, as the Tap names them. */
export type TwoPressRow = 'tone_to_main' | 'talkback_to_main' | 'solo_mode' | 'test_mode' | 'fader_to_unity'
  | 'strips_to_playback' | 'tally_test' | 'fade_rehearsal' | 'clock_return';

/** One row as the Tap gives it. */
export interface TwoPressTableRow { row: string; label: string; state_of: 'console' | 'show' }
/** The answer of GET /api/two-presses. */
export interface TwoPressTable { window_milliseconds: number; rows: TwoPressTableRow[] }

/** One press that asks. */
export interface TwoPressRequest {
  row: TwoPressRow;
  /** What the press would set, one name for each key of the console: the parameter path ('faders/solo_in_place'). */
  target: string;
  /** Where the key is, and its selector there: the armed key is found again after the face draws itself again. */
  root: Element;
  selector: string;
  /** The console channel of the strip, for a row of one strip. */
  channel?: number;
  /** The action in words, for the line at the foot and a screen reader ('SOLO IN PLACE ON'). */
  words: string;
  event?: Event;
}

/** The key that is armed now. */
export interface Armed { target: string; at: number; request: TwoPressRequest }

/** What one press does. */
export type Verdict = 'act' | 'arm' | 'nothing';

/** The table of the Tap; null until it answers (an older Tap never does). */
let table: TwoPressTable | null = null;
/** The key that waits for its second press; one for the page. */
let armed: Armed | null = null;
let disarmTimer: ReturnType<typeof setTimeout> | undefined;
/** Told when a key is armed (with it) and when it is no longer (null). */
let armedListener: (now: Armed | null, before: Armed | null) => void = () => undefined;

/** Makes an answer of the Tap safe: a window of 1 to 10 seconds and rows with a name; null when it is no table. */
export function parseTable(answer: unknown): TwoPressTable | null {
  const found = answer as Partial<TwoPressTable> | null;
  if (!found || !Array.isArray(found.rows)) return null;
  const rows = found.rows.filter((listed): listed is TwoPressTableRow => !!listed && typeof listed.row === 'string' && typeof listed.label === 'string')
    .map((listed) => ({ row: listed.row, label: listed.label, state_of: listed.state_of === 'show' ? 'show' as const : 'console' as const }));
  const window = Number(found.window_milliseconds);
  return { window_milliseconds: window >= 1000 && window <= 10000 ? window : 3000, rows };
}

/** Sets the table. Why: `startTwoPresses` after its read, and the test. */
export function setTable(next: TwoPressTable | null): void { table = next; }
/** The table now (null: one press for all). */
export const twoPressTable = (): TwoPressTable | null => table;

/**
 * Decides one press. `state` is the on-air state that counts for the row, `repeat` a key that repeats while held.
 * Pure: the caller keeps what is armed.
 */
export function decide(state: ShowState, listed: TwoPressTableRow | undefined, target: string, was: { target: string; at: number } | null, now: number, window: number, repeat = false): Verdict {
  if (!listed || state !== 'on_air') return 'act';
  if (repeat) return 'nothing';
  if (was && was.target === target && now - was.at <= window) return 'act';
  return 'arm';
}

/** The on-air state that counts for a row: of the show that owns the strip, or of the console. */
export function onAirState(listed: TwoPressTableRow | undefined, channel?: number): ShowState {
  return listed?.state_of === 'show' && channel !== undefined ? showStateOfChannel(channel) : consoleState();
}

/** Forgets the armed key and tells the drawing. */
function disarm(): void {
  clearTimeout(disarmTimer);
  const before = armed;
  armed = null;
  if (before) armedListener(null, before);
}

/**
 * Asks before a press turns on a thing of the table. True: act now. False: the press only armed the key (or was a
 * repeat), send nothing.
 */
export function mayAct(request: TwoPressRequest): boolean {
  const listed = table?.rows.find((candidate) => candidate.row === request.row);
  const window = table?.window_milliseconds ?? 3000;
  const repeat = (request.event as KeyboardEvent | undefined)?.repeat === true;
  const verdict = decide(onAirState(listed, request.channel), listed, request.target, armed, Date.now(), window, repeat);
  if (verdict === 'nothing') return false;
  if (verdict === 'act') { disarm(); return true; }
  const before = armed;
  clearTimeout(disarmTimer);
  armed = { target: request.target, at: Date.now(), request };
  armedListener(armed, before);
  disarmTimer = setTimeout(disarm, window);
  return false;
}

/** The key that is armed now, or null. Why: a face that draws itself again asks, to draw PRESS AGAIN again. */
export const armedKey = (): Armed | null => armed;

/** Says who draws the armed key. One listener: press-again-key.ts. */
export function onArmed(listener: (now: Armed | null, before: Armed | null) => void): void { armedListener = listener; }

/**
 * Reads the table from the Tap, and again every half minute until it answers. A Tap from before the table answers
 * 404: every action then takes one press, as before.
 */
export function startTwoPresses(): void {
  const read = (): void => {
    fetch(`${tapBase()}/api/two-presses`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((answer) => { table = parseTable(answer); })
      .catch(() => { table = null; })
      .finally(() => { if (!table) setTimeout(read, 30_000); });
  };
  read();
}
