/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The whole console in the .WBS file (user, 2026-12-07: "it needs rack settings... ins and outs... the path, the
 * story, the routes, the selectors, masking tape, scribble"): beside the meter's own sections it carries
 *
 * - browser: every setting this page keeps (localStorage, or sessionStorage without consent), grouped by what it is:
 *   racks (layout, tabs, pairs), routes (ins and outs, monitoring, sound cards), selectors (each module's keys and
 *   pages), scribble (names and labels), maskingTape (text, colour and the pencil's ink), look (theme, lamps, knobs);
 * - tap: the Audio Tap's saved state, every app's <name>.json (router, faders, coms, carts, stage, racks, pods …)
 *   from GET /api/settings.
 *
 * Importing writes both back: the TAP takes its files and restarts itself to load them, the page reloads.
 */

import { CONSENT_KEY, CONFIG_STORAGE_KEY } from './config-types';

const TAP = 'http://localhost:8467';

/** Group names in the file, in order, and the keys each takes (the first that matches). */
const GROUPS: [string, RegExp][] = [
  ['maskingTape', /\.tape(s|cols|ink)$/i],
  ['scribble', /name|label|alias|scribble/i],
  ['racks', /rack|lower|quad|apk|tab|footer|backdrop|view|layout|pair|split|stage/i],
  ['routes', /rout|input|output|monitor|src|sink|patch|mtr|sysaudio|sound|device|stream|flow/i],
  ['look', /theme|skin|lamp|mode|knob|needle|mccurdy|mxl|lang|rosetta/i],
  ['selectors', /./],
];
/** Not settings: consent, the meter's own section (written from the file's console/ballistics/scope), caches. */
const SKIP = (k: string) => k === CONSENT_KEY || k === CONFIG_STORAGE_KEY || /cache|workbox|update|bundle|^sw[-_.]/i.test(k);
const BIG = 512 * 1024;

export interface WholeBrowser { [group: string]: Record<string, unknown> }
export interface WholeTap { dir?: string; files: Record<string, unknown> }

function readAll(): Map<string, string> {
  const out = new Map<string, string>();
  for (const st of [sessionStorage, localStorage]) {
    try {
      for (let i = 0; i < st.length; i++) {
        const k = st.key(i);
        if (k === null || SKIP(k)) continue;
        const v = st.getItem(k);
        if (v !== null && v.length <= BIG) out.set(k, v);
      }
    } catch { /* storage blocked */ }
  }
  return out;
}

/** Every setting the page keeps, by group; JSON values as themselves so the file reads. */
export function browserSettings(): WholeBrowser {
  const groups: WholeBrowser = {};
  for (const [g] of GROUPS) groups[g] = {};
  for (const [k, v] of [...readAll()].sort(([a], [b]) => a.localeCompare(b))) {
    const g = GROUPS.find(([, re]) => re.test(k))![0];
    let val: unknown = v;
    try { val = JSON.parse(v); } catch { /* a plain string */ }
    groups[g][k] = val;
  }
  for (const [g] of GROUPS) if (!Object.keys(groups[g]).length) delete groups[g];
  return groups;
}

/** The TAP's saved state, or null with the TAP off. */
export async function tapSettings(): Promise<WholeTap | null> {
  try {
    const r = await fetch(`${TAP}/api/settings`, { cache: 'no-store' });
    if (!r.ok) return null;
    const d = await r.json();
    return d && typeof d.files === 'object' ? d : null;
  } catch {
    return null;
  }
}

/** Put the page's settings back (as they were written: strings stay strings). */
export function restoreBrowser(b: WholeBrowser | undefined, set: (k: string, v: string) => void): number {
  let n = 0;
  for (const group of Object.values(b ?? {})) {
    for (const [k, v] of Object.entries(group ?? {})) {
      if (SKIP(k)) continue;
      set(k, typeof v === 'string' ? v : JSON.stringify(v));
      n++;
    }
  }
  return n;
}

/** Give the TAP its files back; it restarts itself to load them. */
export async function restoreTap(t: WholeTap | undefined): Promise<string> {
  if (!t?.files || !Object.keys(t.files).length) return '';
  try {
    const r = await fetch(`${TAP}/api/settings`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ files: t.files }) });
    const d = await r.json().catch(() => ({}));
    return r.ok && !d.error ? '' : String(d.error || r.status);
  } catch {
    return 'the TAP is not running: its routes, racks and modules were not restored';
  }
}
