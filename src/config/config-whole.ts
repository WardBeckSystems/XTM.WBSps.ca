/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Reads and restores the whole console for the .WBS file: the page's settings and the TAP's saved state.
 *
 * Why: the user asked for the whole console in the file (user, 2026-12-07: "it needs rack settings... ins and
 * outs... the path, the story, the routes, the selectors, masking tape, scribble"). A separate file, because the
 * meter's own sections (config-build.ts) do not hold these.
 *
 * Beside the meter's own sections, the file holds:
 * - browser: each setting that this page keeps (localStorage, or sessionStorage without consent), in groups:
 *   - racks: layout, tabs, pairs;
 *   - routes: ins and outs, monitoring, sound cards;
 *   - selectors: the keys and pages of each module;
 *   - scribble: names and labels;
 *   - maskingTape: text, colour and the ink of the pencil;
 *   - look: theme, lamps, knobs.
 * - tap: the Audio Tap's saved state, each app's <name>.json (router, faders, coms, carts, stage, racks, pods …),
 *   from GET /api/settings.
 *
 * An import writes both back. The TAP takes its files and restarts itself to load them. The page reloads.
 *
 * Used by: src/config/config-manager.ts; config-types.ts imports its types.
 */

import { CONSENT_KEY, CONFIG_STORAGE_KEY } from './config-types';
import { tapBase } from '../core/tap-base';

/** The local TAP's address. Why: the TAP's saved state comes from, and goes back to, its /api/settings. */
const TAP = tapBase();

/** The group names in the file, in order, and the keys that each group takes. The first match wins. Why: the file must read by job, not as one long list. */
const GROUPS: [string, RegExp][] = [
  ['maskingTape', /\.tape(s|cols|ink)$/i],
  ['scribble', /name|label|alias|scribble/i],
  ['racks', /rack|lower|quad|apk|tab|footer|backdrop|view|layout|pair|split|stage/i],
  ['routes', /rout|input|output|monitor|src|sink|patch|mtr|sysaudio|sound|device|stream|flow/i],
  ['look', /theme|skin|lamp|mode|knob|needle|mccurdy|mxl|lang|rosetta/i],
  ['selectors', /./],
];
/** True for keys that are not settings: the consent, the meter's profile (the file's console/ballistics/scope hold it), caches. Why: these must not go into the file or come back from it. */
const SKIP = (k: string) => k === CONSENT_KEY || k === CONFIG_STORAGE_KEY || /cache|workbox|update|bundle|^sw[-_.]/i.test(k);
/** The max. length of a stored value that goes into the file (512 KiB). Why: big caches must not fill the file. */
const BIG = 512 * 1024;
/**
 * The page keys that are only a copy of a TAP file, by the TAP file that holds the master.
 *
 * Why: the TAP holds the LOGIC programs (logic.json); the page keeps a copy with each mode OFF (logic/engine.ts).
 * Both copies in the file made it 367 kilobytes bigger (issue #89). The file keeps the TAP's copy only.
 */
const TAP_OWNED: Record<string, string> = { 'xtm.logic.programs': 'logic.json' };

/**
 * Gives true when the page key is a copy of a file that the TAP section holds.
 *
 * Why: the export leaves such a key out, and the import does not write it; the page gets it from the TAP.
 */
export function tapHolds(key: string, tap: WholeTap | null | undefined): boolean {
  const file = TAP_OWNED[key];
  return !!file && !!tap?.files && file in tap.files;
}

/** The page's settings, by group name. Why: the shape of the file's browser section. */
export interface WholeBrowser { [group: string]: Record<string, unknown> }
/** The TAP's saved files by name, and the folder that holds them. Why: the shape of the file's tap section. */
export interface WholeTap { dir?: string; files: Record<string, unknown> }

/**
 * Reads each setting from sessionStorage, then from localStorage (a localStorage value wins).
 *
 * Why: a setting can be in either store, by the consent. Blocked storage gives an empty map.
 */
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

/**
 * Gives each setting that the page keeps, by group, sorted by key. A JSON (JavaScript Object Notation) value goes in as JSON, not as a string.
 * A key that is only a copy of a file in `tap` stays out. When the TAP is off (`tap` null), the copy goes in,
 * because it is then the only copy.
 *
 * Why: the export writes the browser section from it. JSON values as JSON keep the file easy to read.
 */
export function browserSettings(tap?: WholeTap | null): WholeBrowser {
  const groups: WholeBrowser = {};
  for (const [g] of GROUPS) groups[g] = {};
  for (const [k, v] of [...readAll()].sort(([a], [b]) => a.localeCompare(b))) {
    if (tapHolds(k, tap)) continue;
    const g = GROUPS.find(([, re]) => re.test(k))![0];
    let val: unknown = v;
    try { val = JSON.parse(v); } catch { /* a plain string */ }
    groups[g][k] = val;
  }
  for (const [g] of GROUPS) if (!Object.keys(groups[g]).length) delete groups[g];
  return groups;
}

/** Gets the TAP's saved state from GET /api/settings. Gives null when the TAP is off. Why: the export writes the tap section from it. */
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

/**
 * Writes the page's settings back with `set`, and gives their count. Strings stay strings. When `tap` holds the
 * master of a page key, the key is not written, and `remove` removes the old copy of this browser.
 *
 * Why: the import restores the browser section. The page gets a TAP-owned key from the TAP after the restart; an
 * old copy in this browser would send its programs back to the TAP (logic/engine.ts).
 */
export function restoreBrowser(
  b: WholeBrowser | undefined,
  set: (k: string, v: string) => void,
  tap?: WholeTap | null,
  remove?: (k: string) => void,
): number {
  let n = 0;
  for (const k of Object.keys(TAP_OWNED)) if (tapHolds(k, tap)) remove?.(k);
  for (const group of Object.values(b ?? {})) {
    for (const [k, v] of Object.entries(group ?? {})) {
      if (SKIP(k) || tapHolds(k, tap)) continue;
      set(k, typeof v === 'string' ? v : JSON.stringify(v));
      n++;
    }
  }
  return n;
}

/**
 * Sends the TAP its files with POST /api/settings. Gives '' when it worked, else the error text.
 *
 * Why: the import restores the tap section. The TAP restarts itself to load the files.
 */
export async function restoreTap(t: WholeTap | undefined): Promise<string> {
  if (!t?.files || !Object.keys(t.files).length) return '';
  try {
    const r = await fetch(`${TAP}/api/settings`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ files: t.files }) });
    const d = await r.json().catch(() => ({}));
    return r.ok && !d.error ? '' : String(d.error || r.status);
  } catch {
    return 'the TAP is not running: its routes, buckets and modules were not restored';
  }
}
