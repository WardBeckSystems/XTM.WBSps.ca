/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * The STATEBASE's client (the TAP's apps/statebase, /api/statebase; user, 2026-12-09: "the channel names and selected
 * placement should be only 1 copy on the state a base", "the want and get", "a modules that just handles the state the
 * pipe growing thing... this is the statebase").
 *
 * What the user names and picks lives once, in the TAP: every window, every machine the same. The shared keys (SHARED)
 * are still read from this browser's storage, but a write is a WANT sent to the statebase, and the statebase's pipe
 * (GET ?since=rev, twice a second) GETS every change back into each window's storage, then says so (STATE_EVENT, the
 * key in its detail) for the views to draw again. Without the TAP: this browser's own, as before; when the TAP comes,
 * its copy wins, and a key only this browser has is given to it.
 */

const DAEMON = 'http://localhost:8467';
/** the keys the statebase holds: the placement on the map, its inputs, every name and tape, the router's picks */
const SHARED = [/^xtm\.placement\.(v1|inputs)$/, /\.names$/, /\.(tapes|tapecols|tapeink)$/, /^wr\.(fallback|rowRx)$/];
export const STATE_EVENT = 'xtm-state';
export const isShared = (k: string) => SHARED.some((r) => r.test(k));

let rev = 0;
let online = false;
/** a change from the statebase being written in: not sent back */
let applying = false;
const setRaw = Storage.prototype.setItem, removeRaw = Storage.prototype.removeItem;

const parse = (v: string): unknown => { try { return JSON.parse(v); } catch { return v; } };
const raw = (v: unknown): string => (typeof v === 'string' ? v : JSON.stringify(v));

function want(body: Record<string, unknown>): void {
  if (!online) return;
  void fetch(`${DAEMON}/api/statebase`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then((r) => r.json()).catch(() => {});
}

/** the statebase's values into this window's storage; the views told */
function apply(values: Record<string, unknown>): void {
  const keys = Object.keys(values).filter(isShared);
  if (!keys.length) return;
  applying = true;
  try {
    for (const k of keys) {
      const v = values[k];
      if (v === null) removeRaw.call(localStorage, k);
      else if (localStorage.getItem(k) !== raw(v)) setRaw.call(localStorage, k, raw(v));
    }
  } catch { /* private window */ } finally { applying = false; }
  window.dispatchEvent(new CustomEvent(STATE_EVENT, { detail: { keys } }));
}

async function pull(): Promise<void> {
  try {
    const first = !online;
    const d = await (await fetch(`${DAEMON}/api/statebase${first ? '' : `?since=${rev}`}`, { cache: 'no-store' })).json() as { rev: number; values: Record<string, unknown> };
    online = true;
    if (first) {
      // the TAP's copy wins; what only this browser has is given to it
      const mine: Record<string, unknown> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        if (isShared(k) && !(k in d.values)) mine[k] = parse(localStorage.getItem(k)!);
      }
      if (Object.keys(mine).length) want(mine);
    }
    rev = d.rev;
    apply(d.values);
  } catch {
    online = false;
  }
}

/** Start: writes of the shared keys become wants, the pipe read twice a second. */
export function startStatebase(): void {
  Storage.prototype.setItem = function (this: Storage, k: string, v: string) {
    setRaw.call(this, k, v);
    if (this === localStorage && !applying && isShared(k)) want({ [k]: parse(v) });
  };
  Storage.prototype.removeItem = function (this: Storage, k: string) {
    removeRaw.call(this, k);
    if (this === localStorage && !applying && isShared(k)) want({ [k]: null });
  };
  void pull();
  window.setInterval(() => { if (!document.hidden) void pull(); }, 500);
}

/** `cb` on a change to a key `test` picks (from the statebase, another window or machine) */
export function onState(test: (k: string) => boolean, cb: () => void): true {
  window.addEventListener(STATE_EVENT, (e) => { if ((e as CustomEvent).detail.keys.some(test)) cb(); });
  return true;
}
