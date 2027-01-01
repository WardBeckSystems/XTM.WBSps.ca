/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Reads and restores the whole console for the .WBS file: the page's settings and the TAP's saved state.
 *
 * Why: the user asked for the whole console in the file (user, 2026-12-07: "it needs rack settings... [inputs and
 * outputs]... the path, the story, the routes, the selectors, masking tape, scribble"). A separate file, because the
 * meter's own sections (config-build.ts) do not hold these.
 *
 * Beside the meter's own sections, the file holds:
 * - browser: each setting that this page keeps (localStorage, or sessionStorage without consent), in groups:
 *   - racks: layout, tabs, pairs;
 *   - routes: inputs and outputs, monitoring, sound cards;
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

import { CONSENT_KEY, CONFIGURATION_STORAGE_KEY } from './config-types';
import { holdsMarkup, withKeptSecret, withoutSecret } from './config-safety';
import { tapBase, TAP_ADDRESS_KEYS } from '../core/tap-base';
import { SHARED_SHOWS_KEY } from '../core/shows';
import { fetchConfirmed } from '../core/tap-confirm';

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
/** The access tokens of the page, such as the GitHub token of the placements editor. Why: a console file is made to be shared. */
const ACCESS_TOKEN = /[._-](token|secret|password)$/i;
/**
 * The saved console that this browser's settings came from: its name and its revision (config/consoles.ts).
 * Why here: it is about this browser, so it must not go into a console or come back from one (SKIP).
 */
export const CONSOLE_BASE_KEY = 'xtm.console.base';
/** True for keys that are not settings: the consent, the meter's profile (the file's console/ballistics/scope hold it), the base of
 * the console, caches, access tokens, the address of the Tap, and the Tap's shows with their on-air states (issue 399). Why: these
 * must not go into the file or come back from it. A file from another person must not send this page to their Tap, and must not put a show ON AIR. */
const SKIP = (key: string) => WINDOW_ONLY.test(key) || ACCESS_TOKEN.test(key) || key === CONSENT_KEY || key === CONFIGURATION_STORAGE_KEY || key === CONSOLE_BASE_KEY || TAP_ADDRESS_KEYS.includes(key) || key === SHARED_SHOWS_KEY || /cache|workbox|update|bundle|^sw[-_.]/i.test(key);
/** The keys of one window only (its pinned strips, #441; its picked auxiliary bus, #431): a view, like the bank, so never in the file. */
const WINDOW_ONLY = /^xtm\.window\./;
/** The greatest length of a stored value that goes into the file (512 KiB). Why: big caches must not fill the file. */
const BIG = 512 * 1024;
/** Tells if a stored value goes into the file. Why: the MEMORY module names the settings that are too large. */
export const fitsConsoleFile = (value: string): boolean => value.length <= BIG;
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
/** The TAP's saved files by name. Why: the shape of the file's tap section. */
export interface WholeTap { files: Record<string, unknown> }

/**
 * Reads each setting from sessionStorage, then from localStorage (a localStorage value wins).
 *
 * Why: a setting can be in either store, by the consent. Blocked storage gives an empty map.
 */
function readAll(): Map<string, string> {
  const out = new Map<string, string>();
  for (const st of [sessionStorage, localStorage]) {
    try {
      for (let keyIndex = 0; keyIndex < st.length; keyIndex++) {
        const key = st.key(keyIndex);
        if (key === null || SKIP(key)) continue;
        const value = st.getItem(key);
        if (value !== null && fitsConsoleFile(value)) out.set(key, value);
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
 * A password stays out (config-safety.ts).
 * Why: the export writes the browser section from it. JSON values as JSON keep the file easy to read.
 */
export function browserSettings(tap?: WholeTap | null): WholeBrowser {
  const groups: WholeBrowser = {};
  for (const [group] of GROUPS) groups[group] = {};
  for (const [key, value] of [...readAll()].sort(([first], [second]) => first.localeCompare(second))) {
    if (tapHolds(key, tap)) continue;
    const exported = withoutSecret(key, value);
    const group = GROUPS.find(([, re]) => re.test(key))![0];
    let parsed: unknown = exported;
    try { parsed = JSON.parse(exported); } catch { /* a plain string */ }
    groups[group][key] = parsed;
  }
  for (const [group] of GROUPS) if (!Object.keys(groups[group]).length) delete groups[group];
  return groups;
}

/** Gets the TAP's saved state from GET /api/settings. Gives null when the TAP is off. Why: the export writes the tap section from it. */
export async function tapSettings(): Promise<WholeTap | null> {
  try {
    const response = await fetch(`${TAP}/api/settings`, { cache: 'no-store' });
    if (!response.ok) return null;
    const answer = await response.json();
    return answer && typeof answer.files === 'object' ? answer : null;
  } catch {
    return null;
  }
}

/**
 * Writes the page's settings back with `set`, and gives their count. Strings stay strings. When `tap` holds the
 * master of a page key, the key is not written, and `remove` removes the old copy of this browser.
 *
 * A setting that holds HTML (HyperText Markup Language) markup is not written; its key goes into `refused`. A password that the file does not
 * have comes from `get` (config-safety.ts).
 *
 * Why: the import restores the browser section. The page gets a TAP-owned key from the TAP after the restart; an
 * old copy in this browser would send its programs back to the TAP (logic/engine.ts).
 */
export function restoreBrowser(
  browser: WholeBrowser | undefined,
  set: (key: string, value: string) => void,
  tap?: WholeTap | null,
  remove?: (key: string) => void,
  get?: (key: string) => string | null,
  refused?: string[],
): number {
  let restoredCount = 0;
  for (const key of Object.keys(TAP_OWNED)) if (tapHolds(key, tap)) remove?.(key);
  for (const group of Object.values(browser ?? {})) {
    for (const [key, value] of Object.entries(group ?? {})) {
      if (SKIP(key) || tapHolds(key, tap)) continue;
      if (holdsMarkup(key) || holdsMarkup(value)) {
        refused?.push(key);
        continue;
      }
      const text = typeof value === 'string' ? value : JSON.stringify(value);
      set(key, withKeptSecret(key, text, get?.(key) ?? null));
      restoredCount++;
    }
  }
  return restoredCount;
}

/**
 * Gives the TAP section without the files that hold HTML markup; their names go into `refused`.
 *
 * Why: the TAP gives back what is in its files, and the pages draw those names too, so a file from another person is
 * checked here as the browser section is (`restoreBrowser`). Give the result to `restoreTap` and to `restoreBrowser`,
 * so that the browser keeps its own copy of what was not restored.
 */
export function safeTapSettings(whole: WholeTap | null | undefined, refused: string[]): WholeTap | null | undefined {
  if (!whole?.files) return whole;
  const files = Object.entries(whole.files).filter(([name, state]) => {
    const marked = holdsMarkup(name) || holdsMarkup(state);
    if (marked) refused.push(name);
    return !marked;
  });
  return { ...whole, files: Object.fromEntries(files) };
}

/**
 * Sends the TAP its files with POST /api/settings. Gives '' when it worked, else the error text.
 *
 * Why: the import restores the tap section. The TAP restarts itself to load the files. A TAP holds the request of a
 * hosted page until a person confirms it on the TAP's own page (core/tap-confirm.ts).
 */
export async function restoreTap(whole: WholeTap | undefined): Promise<string> {
  if (!whole?.files || !Object.keys(whole.files).length) return '';
  try {
    const response = await fetchConfirmed(`${TAP}/api/settings`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ files: whole.files }) });
    const answer = await response.json().catch(() => ({}));
    return response.ok && !answer.error ? '' : String(answer.error || response.status);
  } catch {
    return 'the TAP is not running: its routes, buckets and modules were not restored';
  }
}
