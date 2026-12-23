/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The rule that compares this XTM (Ward-Beck XTM console) build with the XTM build that the Tap serves (Ward-Beck-Audio-Tap#4, Tap installs
 * item 5 "Version in step").
 *
 * Why a separate file: the rule is pure (no fetch, no page), so tools/check-version-match.mjs tests it in Node.
 * src/core/tap-version.ts reads GET /api/version and does what this file tells.
 *
 * Rules:
 * - The Tap is older than OLDEST_TAP_VERSION: the alarm REPLACE TAP, before any other rule (user, 2026-12-23: "if the
 *   locally installed tap is in compatible with the ne version, it should say it needs to be replaced").
 * - The Tap has no site, or its site has no site-version.json (xtm_version null): nothing to do.
 * - The two versions are the same: nothing to do.
 * - The page came from the Tap and the versions differ: the browser shows an old copy from its cache. Reload one
 *   time for each Tap site version (the caller keeps the flag, so a reload never loops).
 * - The page came from a different place (the public site, vite) and the versions differ: the yellow dot alarm
 *   VERSION. The two versions go only in the tooltip (the dot alarm rule).
 */

/** The answer of the Tap's GET /api/version (apps/patchbay/src/plugin.rs version_payload). */
export interface TapVersionAnswer {
  tap_version?: string;
  site?: { 'dir'?: string; source?: string; xtm_version?: string | null; xtm_commit?: string | null; built?: string | null } | null;
  /** The install choice (Ward-Beck-Audio-Tap#84), null for every module. */
  modules?: { hidden_views?: string[] } | null;
}

/**
 * The oldest Tap this XTM accepts when the latest release cannot be read (no network). With the network, the limit is
 * the latest released Tap: every version behind it must be replaced (user, 2026-12-23: "any version backwards is
 * dead").
 */
export const OLDEST_TAP_VERSION = '26.12.22';

/** Gives true when `tapVersion` is older than `oldest`, number by number (26.12.9 is older than 26.12.22). */
export function tapTooOld(tapVersion: string, oldest = OLDEST_TAP_VERSION): boolean {
  if (!tapVersion) return false;
  const parts = (version: string): number[] => version.split(/[.-]/).map((part) => Number(part) || 0);
  const has = parts(tapVersion), needs = parts(oldest);
  for (let place = 0; place < needs.length; place += 1) {
    if ((has[place] ?? 0) !== needs[place]) return (has[place] ?? 0) < needs[place]!;
  }
  return false;
}

/** What to do after a read of /api/version. */
export type VersionAct =
  | { act: 'none' }
  | { act: 'reload'; site: string }
  | { act: 'alarm'; message: string };

/**
 * Gives what to do for an answer of /api/version, this page's build version and where the page came from.
 *
 * Why: one pure function holds the three cases of the rules above; the test checks each of them.
 * - `reloaded`: the Tap site version for which this tab already reloaded one time (sessionStorage), or ''.
 */
export function versionAct(answer: TapVersionAnswer | null, appVersion: string, servedByTap: boolean, reloaded = '', needed = OLDEST_TAP_VERSION): VersionAct {
  if (tapTooOld(answer?.tap_version ?? '', needed)) {
    const has = answer!.tap_version === '0' ? 'a Tap too old to tell its version' : `Tap ${answer!.tap_version}`;
    return { act: 'alarm', message: `REPLACE TAP: this computer has ${has}; this XTM needs Tap ${needed} or newer` };
  }
  const site = answer?.site?.xtm_version;
  if (!site || !appVersion || site === appVersion) return { act: 'none' };
  if (servedByTap) return reloaded === site ? { act: 'none' } : { act: 'reload', site };
  const tap = answer?.tap_version ? ` (Tap ${answer.tap_version})` : '';
  return { act: 'alarm', message: `VERSION: this XTM is ${appVersion}; the Tap serves XTM ${site}${tap}` };
}
