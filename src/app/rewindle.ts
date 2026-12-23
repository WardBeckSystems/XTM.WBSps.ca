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
 * - recentOf(path) gives the last changes of one parameter for the API (Application Programming Interface) card (params-api-card.ts). No new page and no
 *   second readout (less is more): the control itself shows the value that comes back.
 *
 * Why it is a separate file: it is one job (the client of the change log). Loaded by params-api-card.ts.
 */

import { tapBase } from '../core/tap-base';

/** The address of the Tap. */
const TAP = tapBase();
/** The sessionStorage key of this window's name. Why: a reload keeps the name, a new window gets its own. */
const NAME_KEY = 'xtm.rewindle.client';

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

/**
 * Gives one line for a change: "-12 → -6 decibels  14:02:11  xtm#3f2c" (an undo: "UNDO …").
 *
 * Why: the API card lists the last changes in the words of the console.
 */
export function changeLine(change: Change, unit = ''): string {
  const formatValue = (value: unknown) => (value === null || value === undefined ? '—' : typeof value === 'boolean' ? (value ? 'ON' : 'OFF') : typeof value === 'object' ? '{…}' : String(value));
  const time = new Date(change.at).toTimeString().slice(0, 8);
  const who = change.who === 'undo' ? `UNDO by ${change.by ?? '?'}` : change.who;
  return `${formatValue(change.old)} → ${formatValue(change.new)}${unit ? ` ${unit}` : ''}  ${time}  ${who}${change.undone ? '  (undone)' : ''}`;
}

/**
 * Sends POST /api/params/undo: the last change of this window ({n: 1}), or the last undo back ({redo: true}).
 *
 * The keys send ARM: the operator's own key press is the arm, as when she moves the control (an on-air fader too).
 *
 * Why: Control+Z and Control+Shift+Z. A refusal (the value changed again, an on-air parameter) goes to the console: the
 * control did not move, and that is the answer on the face.
 */
async function undoLast(redo: boolean): Promise<void> {
  const response = await fetch(`${TAP}/api/params/undo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...(redo ? { redo: true } : { n: 1 }), arm: true }) });
  if (!response.ok) console.info(`[rewindle] ${redo ? 'redo' : 'undo'}: ${(await response.json().catch(() => ({})))?.error ?? response.status}`);
  recent.clear();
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
    void undoLast(keyName === 'y' || keyboardEvent.shiftKey);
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
