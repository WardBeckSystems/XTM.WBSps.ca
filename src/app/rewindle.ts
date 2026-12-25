/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * REWINDLE in the XTM (Ward-Beck XTM console): who this window is, Control+Z / Control+Shift+Z, and the last changes of a parameter (XTM #63).
 *
 * Why: the Tap keeps five minutes or 1,000 parameter changes (who, old, new, when) and undoes them
 * (GET /api/params/history, POST /api/params/undo; Tap plugin/src/rewindle.rs + undo.rs). This file connects the
 * page to that log:
 * - Each POST of this window to the Tap carries the header `X-WBS-Client` (this window's name), so that the log knows
 *   who made a change. The header goes only after the Tap answered GET /api/params/history: an older Tap does not
 *   allow the header, and its CORS (Cross-Origin Resource Sharing) check would refuse every POST.
 * - Control+Z undoes this window's last change. Control+Shift+Z (or Control+Y) takes the last undo back. A text field keeps
 *   its own undo.
 * - Each press says on screen what was undone, or why not (XTM issue 322): the change can be in a view that does not
 *   show. A value that can take signal off air is named first, and a second press sets it back.
 * - recentOf(path) gives the last changes of one parameter for the API (Application Programming Interface) card (params-api-card.ts). No new page and no
 *   second readout (less is more): the control itself shows the value that comes back.
 *
 * Why it is a separate file: it is one job (the client of the change log). Loaded by params-api-card.ts.
 */

import { tapBase } from '../core/tap-base';
import { announce } from './announce';
import '../../css/components/rewindle.css';

/** The address of the Tap. */
const TAP = tapBase();
/** The sessionStorage key of this window's name. Why: a reload keeps the name, a new window gets its own. */
const NAME_KEY = 'xtm.rewindle.client';
/** The time for the second press of an on-air undo, in milliseconds. Why: an old first press must not arm a later one. */
const CONFIRM_MILLISECONDS = 5000;
/** The time that a result stays on screen, in milliseconds. */
const SHOWN_MILLISECONDS = 6000;

/**
 * Gives this window's name: "xtm#" and 4 hexadecimal digits, kept for the life of the window.
 *
 * Why: the Tap tags each change with it, and Control+Z undoes only the changes of this window.
 */
export function clientName(): string {
  try {
    const had = sessionStorage.getItem(NAME_KEY);
    if (had) return had;
    const sessionName = `xtm#${Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0')}`;
    sessionStorage.setItem(NAME_KEY, sessionName);
    return sessionName;
  } catch { return 'xtm'; }
}

/** One change of the log, as GET /api/params/history sends it. */
export interface Change {
  rev: number;
  path: string;
  label: string;
  old: unknown;
  new: unknown;
  /** unix time in milliseconds */
  at: number;
  who: string;
  undone: boolean;
  undoes?: number;
  redoes?: number;
  by?: string;
}

/** True after the Tap answered GET /api/params/history: the Tap has the log and allows the header. */
let tapHasLog = false;

/**
 * Tells if a fetch goes to the Tap as a POST. Why: only these get the X-WBS-Client header.
 */
function isTapPost(input: RequestInfo | URL, requestOptions?: RequestInit): boolean {
  if ((requestOptions?.method ?? 'GET').toUpperCase() !== 'POST') return false;
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  return url.startsWith(TAP) || (url.startsWith('/api/') && location.origin === TAP);
}

/**
 * Wraps window.fetch one time: a POST to the Tap gets the X-WBS-Client header when the Tap has the log.
 *
 * Why: the module faces POST with their own fetch calls. One wrapper here tags them all, with no change in each repository.
 */
function wrapFetch(): void {
  if (typeof window === 'undefined' || (window.fetch as { rewindle?: boolean }).rewindle) return;
  const plain = window.fetch.bind(window);
  const name = clientName();
  const tagged = (input: RequestInfo | URL, requestOptions?: RequestInit): Promise<Response> => {
    if (!tapHasLog || !isTapPost(input, requestOptions) || input instanceof Request) return plain(input, requestOptions);
    const headers = new Headers(requestOptions?.headers);
    headers.set('X-WBS-Client', name);
    return plain(input, { ...requestOptions, headers });
  };
  (tagged as { rewindle?: boolean }).rewindle = true;
  window.fetch = tagged;
}

/** The last history of each path (read time, changes). Why: the API card reads it with no wait. */
const recent = new Map<string, { at: number; list: Change[] }>();

/**
 * Gives the last changes of `path` (newest first, maximum 3) that were read, and reads them again (maximum each 2 s).
 *
 * Why: the API card of a parameter shows what changed it last. The card is synchronous; the next card has the read.
 */
export function recentOf(path: string): Change[] {
  const change = recent.get(path);
  if (tapHasLog && (!change || performance.now() - change.at > 2000)) {
    recent.set(path, { at: performance.now(), list: change?.list ?? [] });
    void fetch(`${TAP}/api/params/history?path=${encodeURIComponent(path)}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((changesReply) => { if (changesReply && Array.isArray(changesReply.changes)) recent.set(path, { at: performance.now(), list: (changesReply.changes as Change[]).slice(-3).reverse() }); })
      .catch(() => {});
  }
  return change?.list ?? [];
}

/** Gives a value in the words of the console: ON, OFF, "—" for no value. */
function formatValue(value: unknown): string {
  return value === null || value === undefined ? '—' : typeof value === 'boolean' ? (value ? 'ON' : 'OFF') : typeof value === 'object' ? '{…}' : String(value);
}

/**
 * Gives one line for a change: "-12 → -6 decibels  14:02:11  xtm#3f2c" (an undo: "UNDO …").
 *
 * Why: the API card lists the last changes in the words of the console.
 */
export function changeLine(change: Change, unit = ''): string {
  const time = new Date(change.at).toTimeString().slice(0, 8);
  const who = change.who === 'undo' ? `UNDO by ${change.by ?? '?'}` : change.who;
  return `${formatValue(change.old)} → ${formatValue(change.new)}${unit ? ` ${unit}` : ''}  ${time}  ${who}${change.undone ? '  (undone)' : ''}`;
}

/** The line on screen that says what an undo did (made on the first use). */
let line: HTMLElement | null = null;
/** The timer that takes the line away. */
let lineTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Shows `text` at the foot of the window and says it to a screen reader. `onAir` gives it the warning colour.
 *
 * Why: the value that an undo sets can be in a view that does not show, so the control alone is no answer.
 */
function say(text: string, onAir = false): void {
  if (!line?.isConnected) {
    line = document.createElement('div');
    line.className = 'rewindle-line';
    // announce() says the words: the line is for the eyes only, so that a screen reader says them once.
    line.setAttribute('aria-hidden', 'true');
    document.body.append(line);
  }
  line.textContent = text;
  line.classList.toggle('on-air', onAir);
  line.hidden = false;
  clearTimeout(lineTimer);
  lineTimer = setTimeout(() => { if (line) line.hidden = true; }, onAir ? CONFIRM_MILLISECONDS : SHOWN_MILLISECONDS);
  announce(text);
}

/**
 * Picks the change that the key means, as the Tap does: the newest one, not undone, that this window made (redo: that
 * this window undid). `changes` is oldest first.
 *
 * Why: the page must name the change before the Tap sets it back, and then send its rev.
 */
function pickChange(changes: Change[], redo: boolean): Change | undefined {
  const name = clientName();
  return [...changes].reverse().find((change) => !change.undone && (redo ? change.who === 'undo' && change.by === name : change.who === name && change.undoes === undefined));
}

/** Gives "FADERS 3 · LEVEL: -6 → -12": what the press sets back (from the value now to the value before). */
function whatChanges(change: Change): string {
  // A statebase value can be a whole object: then its name alone says more than "{…} → {…}".
  if (typeof change.old === 'object' && typeof change.new === 'object') return change.label;
  return `${change.label}: ${formatValue(change.new)} → ${formatValue(change.old)}`;
}

/** The on-air change that was named and waits for the second press. */
let waiting: { rev: number; redo: boolean; until: number } | null = null;
/** True while a press is answered. Why: a second press counts only after the first one was named on screen. */
let busy = false;

/**
 * Undoes (redo: takes back the undo of) this window's last change with POST /api/params/undo, and says the result.
 *
 * The first press sends no ARM. The Tap then refuses a value that can take signal off air; the line names it, and a second
 * press within 5 seconds for the same change sends ARM.
 *
 * Why: Control+Z and Control+Shift+Z. A change in a view that does not show must not move an on-air value unseen.
 */
async function undoLast(redo: boolean): Promise<void> {
  const word = redo ? 'REDO' : 'UNDO';
  const confirmed = waiting && waiting.redo === redo && Date.now() <= waiting.until ? waiting.rev : null;
  waiting = null;
  try {
    const history = await fetch(`${TAP}/api/params/history`, { cache: 'no-store' });
    if (!history.ok) { say(`NOT ${word}NE: the Tap did not give its change log (${history.status})`); return; }
    const change = pickChange(((await history.json()) as { changes: Change[] }).changes, redo);
    if (!change) { say(`NOTHING TO ${word}: the Tap keeps no such change of this window (5 minutes at most)`); return; }
    const arm = confirmed === change.rev;
    const response = await fetch(`${TAP}/api/params/undo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(arm ? { rev: change.rev, arm: true } : { rev: change.rev }) });
    recent.clear();
    if (response.ok) { say(`${word}NE · ${whatChanges(change)}`); return; }
    const reason = String((await response.json().catch(() => ({})))?.error ?? response.status);
    // The Tap asks for ARM only for an on-air value (and only after its other checks passed).
    if (!arm && reason.includes('"arm": true')) {
      waiting = { rev: change.rev, redo, until: Date.now() + CONFIRM_MILLISECONDS };
      say(`ON AIR · ${whatChanges(change)} · press Control+${redo ? 'Shift+Z' : 'Z'} again to ${word.toLowerCase()}`, true);
      return;
    }
    say(`NOT ${word}NE · ${change.label}: ${reason}`);
  } catch {
    say(`NOT ${word}NE: the Tap does not answer`);
  }
}

/** Tells if the key goes to a text field (it keeps its own undo). Why: Control+Z in a name field undoes the typing. */
function inText(eventTarget: EventTarget | null): boolean {
  const element = eventTarget as HTMLElement | null;
  if (!element?.closest) return false;
  return !!element.closest('textarea, [contenteditable=""], [contenteditable="true"]') || (element instanceof HTMLInputElement && !['button', 'checkbox', 'radio', 'range', 'submit', 'reset'].includes(element.type));
}

/**
 * Installs Control+Z (undo) and Control+Shift+Z / Control+Y (redo) one time.
 *
 * Why: the operator undoes her last change from the keyboard, in any view.
 */
function wireKeys(): void {
  addEventListener('keydown', (keyboardEvent) => {
    if (!(keyboardEvent.ctrlKey || keyboardEvent.metaKey) || keyboardEvent.altKey || keyboardEvent.defaultPrevented || !tapHasLog || inText(keyboardEvent.target)) return;
    const keyName = keyboardEvent.key.toLowerCase();
    if (keyName !== 'z' && keyName !== 'y') return;
    keyboardEvent.preventDefault();
    // A held key repeats: it must not count as the second press of an on-air undo.
    if (keyboardEvent.repeat || busy) return;
    busy = true;
    void undoLast(keyName === 'y' || keyboardEvent.shiftKey).finally(() => { busy = false; });
  });
}

/**
 * Asks the Tap one time if it has the log. Then the header goes with each POST, and the keys work.
 *
 * Why: an older Tap has no /api/params/history and refuses the header in its CORS check.
 */
function probe(): void {
  void fetch(`${TAP}/api/params/history?since=${Number.MAX_SAFE_INTEGER}`, { cache: 'no-store' })
    .then((probeResponse) => { tapHasLog = probeResponse.ok; })
    // No Tap yet: ask again in 30 s.
    .catch(() => { setTimeout(probe, 30_000); });
}

if (typeof window !== 'undefined') {
  wrapFetch();
  wireKeys();
  probe();
}
