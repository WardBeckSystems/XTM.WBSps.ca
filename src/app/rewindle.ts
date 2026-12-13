/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * REWINDLE in the XTM: who this window is, Ctrl+Z / Ctrl+Shift+Z, and the last changes of a parameter (XTM #63).
 *
 * Why: the Tap keeps five minutes or 1,000 parameter changes (who, old, new, when) and undoes them
 * (GET /api/params/history, POST /api/params/undo; Tap plugin/src/rewindle.rs + undo.rs). This file connects the
 * page to that log:
 * - Each POST of this window to the Tap carries the header `X-WBS-Client` (this window's name), so that the log knows
 *   who made a change. The header goes only after the Tap answered GET /api/params/history: an older Tap does not
 *   allow the header, and its CORS check would refuse every POST.
 * - Ctrl+Z undoes this window's last change. Ctrl+Shift+Z (or Ctrl+Y) takes the last undo back. A text field keeps
 *   its own undo.
 * - recentOf(path) gives the last changes of one parameter for the API card (params-api-card.ts). No new page and no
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
 * Gives this window's name: "xtm#" and 4 hex digits, kept for the life of the window.
 *
 * Why: the Tap tags each change with it, and Ctrl+Z undoes only the changes of this window.
 */
export function clientName(): string {
  try {
    const had = sessionStorage.getItem(NAME_KEY);
    if (had) return had;
    const n = `xtm#${Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0')}`;
    sessionStorage.setItem(NAME_KEY, n);
    return n;
  } catch { return 'xtm'; }
}

/** One change of the log, as GET /api/params/history sends it. */
export interface Change {
  rev: number;
  path: string;
  label: string;
  old: unknown;
  new: unknown;
  /** unix time in ms */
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
function isTapPost(input: RequestInfo | URL, init?: RequestInit): boolean {
  if ((init?.method ?? 'GET').toUpperCase() !== 'POST') return false;
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  return url.startsWith(TAP) || (url.startsWith('/api/') && location.origin === TAP);
}

/**
 * Wraps window.fetch one time: a POST to the Tap gets the X-WBS-Client header when the Tap has the log.
 *
 * Why: the module faces POST with their own fetch calls. One wrapper here tags them all, with no change in each repo.
 */
function wrapFetch(): void {
  if (typeof window === 'undefined' || (window.fetch as { rewindle?: boolean }).rewindle) return;
  const plain = window.fetch.bind(window);
  const name = clientName();
  const tagged = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (!tapHasLog || !isTapPost(input, init) || input instanceof Request) return plain(input, init);
    const headers = new Headers(init?.headers);
    headers.set('X-WBS-Client', name);
    return plain(input, { ...init, headers });
  };
  (tagged as { rewindle?: boolean }).rewindle = true;
  window.fetch = tagged;
}

/** The last history of each path (read time, changes). Why: the API card reads it with no wait. */
const recent = new Map<string, { at: number; list: Change[] }>();

/**
 * Gives the last changes of `path` (newest first, max. 3) that were read, and reads them again (max. each 2 s).
 *
 * Why: the API card of a parameter shows what changed it last. The card is synchronous; the next card has the read.
 */
export function recentOf(path: string): Change[] {
  const c = recent.get(path);
  if (tapHasLog && (!c || performance.now() - c.at > 2000)) {
    recent.set(path, { at: performance.now(), list: c?.list ?? [] });
    void fetch(`${TAP}/api/params/history?path=${encodeURIComponent(path)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d && Array.isArray(d.changes)) recent.set(path, { at: performance.now(), list: (d.changes as Change[]).slice(-3).reverse() }); })
      .catch(() => {});
  }
  return c?.list ?? [];
}

/**
 * Gives one line for a change: "-12 → -6 dB  14:02:11  xtm#3f2c" (an undo: "UNDO …").
 *
 * Why: the API card lists the last changes in the words of the console.
 */
export function changeLine(c: Change, unit = ''): string {
  const v = (x: unknown) => (x === null || x === undefined ? '—' : typeof x === 'boolean' ? (x ? 'ON' : 'OFF') : typeof x === 'object' ? '{…}' : String(x));
  const t = new Date(c.at).toTimeString().slice(0, 8);
  const who = c.who === 'undo' ? `UNDO by ${c.by ?? '?'}` : c.who;
  return `${v(c.old)} → ${v(c.new)}${unit ? ` ${unit}` : ''}  ${t}  ${who}${c.undone ? '  (undone)' : ''}`;
}

/**
 * Sends POST /api/params/undo: the last change of this window ({n: 1}), or the last undo back ({redo: true}).
 *
 * The keys send ARM: the operator's own key press is the arm, as when she moves the control (an on-air fader too).
 *
 * Why: Ctrl+Z and Ctrl+Shift+Z. A refusal (the value changed again, an on-air parameter) goes to the console: the
 * control did not move, and that is the answer on the face.
 */
async function undoLast(redo: boolean): Promise<void> {
  const r = await fetch(`${TAP}/api/params/undo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...(redo ? { redo: true } : { n: 1 }), arm: true }) });
  if (!r.ok) console.info(`[rewindle] ${redo ? 'redo' : 'undo'}: ${(await r.json().catch(() => ({})))?.error ?? r.status}`);
  recent.clear();
}

/** Tells if the key goes to a text field (it keeps its own undo). Why: Ctrl+Z in a name field undoes the typing. */
function inText(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el?.closest) return false;
  return !!el.closest('textarea, [contenteditable=""], [contenteditable="true"]') || (el instanceof HTMLInputElement && !['button', 'checkbox', 'radio', 'range', 'submit', 'reset'].includes(el.type));
}

/**
 * Installs Ctrl+Z (undo) and Ctrl+Shift+Z / Ctrl+Y (redo) one time.
 *
 * Why: the operator undoes her last change from the keyboard, in any view.
 */
function wireKeys(): void {
  addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.defaultPrevented || !tapHasLog || inText(e.target)) return;
    const k = e.key.toLowerCase();
    if (k !== 'z' && k !== 'y') return;
    e.preventDefault();
    void undoLast(k === 'y' || e.shiftKey);
  });
}

/**
 * Asks the Tap one time if it has the log. Then the header goes with each POST, and the keys work.
 *
 * Why: an older Tap has no /api/params/history and refuses the header in its CORS check.
 */
function probe(): void {
  void fetch(`${TAP}/api/params/history?since=${Number.MAX_SAFE_INTEGER}`, { cache: 'no-store' })
    .then((r) => { tapHasLog = r.ok; })
    // No Tap yet: ask again in 30 s.
    .catch(() => { setTimeout(probe, 30_000); });
}

if (typeof window !== 'undefined') {
  wrapFetch();
  wireKeys();
  probe();
}
