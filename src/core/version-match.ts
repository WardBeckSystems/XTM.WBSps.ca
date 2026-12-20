/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The rule that compares this XTM (Ward-Beck XTM console) build with the XTM build that the Tap serves (Ward-Beck-Audio-Tap#4, Tap installs
 * item 5 "Version in step").
 *
 * Why a separate file: the rule is pure (no fetch, no page), so tools/check-version-match.mjs tests it in Node.
 * src/core/tap-version.ts reads GET /api/version and does what this file tells.
 *
 * Rules:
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
  site?: { dir?: string; source?: string; xtm_version?: string | null; xtm_commit?: string | null; built?: string | null } | null;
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
export function versionAct(answer: TapVersionAnswer | null, appVersion: string, servedByTap: boolean, reloaded = ''): VersionAct {
  const site = answer?.site?.xtm_version;
  if (!site || !appVersion || site === appVersion) return { act: 'none' };
  if (servedByTap) return reloaded === site ? { act: 'none' } : { act: 'reload', site };
  const tap = answer?.tap_version ? ` (Tap ${answer.tap_version})` : '';
  return { act: 'alarm', message: `VERSION: this XTM is ${appVersion}; the Tap serves XTM ${site}${tap}` };
}
