/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Keeps this XTM (Ward-Beck XTM console) in step with the Tap: it reads the Tap's GET /api/version at start, each 5 minutes, and when the Tap
 * comes back (Ward-Beck-Audio-Tap#4, Tap installs item 5).
 *
 * Why a separate file: one read for the whole page, and the faces that show the Tap's version listen here.
 * - The rule is in version-match.ts: same version, or no site: nothing. A page from the Tap with a different
 *   version: one reload (a stale cache). A page from elsewhere: the VERSION alarm.
 * - The reload flag is in sessionStorage (one reload for each Tap site version), so a reload never loops.
 * - A listener gets the Tap's version and the alarm (or null: no Tap).
 * - No read while the browser tab is hidden.
 * - No reload while the screen is dark (src/core/screen-dark.ts): it comes when the screen is lit again.
 *
 * Used by: src/app.ts (startTapVersionCheck), SUB MODULE - WebRouter/src/profile-face.ts (onTapVersion: the alarm on its screen).
 */
import { servedByTap, tapBase } from './tap-base';
import { onTapLink } from './tap-flow';
import { OLDEST_TAP_VERSION, tapTooOld, versionAct, type TapVersionAnswer } from './version-match';

/** The time between two reads, in milliseconds (5 minutes). Why: the plan of #4; the version changes only with a new install. */
const EVERY_MILLISECONDS = 5 * 60 * 1000;
/** The sessionStorage key of the Tap site version for which this tab reloaded. Why: one reload, never a loop. */
const RELOADED_KEY = 'xtm.tapVersionReload';

/** The state that a listener gets. */
export interface TapVersionState {
  /** The Tap's own version (tap_version), or ''. */
  tap: string;
  /** The XTM version of the Tap's site, or '' with no site. */
  site: string;
  /** The VERSION alarm (its whole text is the tooltip), or null. */
  alarm: string | null;
  /** The Tap version this computer must have, when the installed one is behind it; else ''. */
  replace: string;
}
/** A listener: the state, or null for no Tap. */
type Listener = (state: TapVersionState | null) => void;

/** All listeners. */
const listeners = new Set<Listener>();
/** The last state (undefined before the first answer). */
let last: TapVersionState | null | undefined;
/** True after the timer and the hooks are set. */
let started = false;
/** True while the last answer had an install choice. Why: the keys come back when a later answer has none. */
let tapWasLimited = false;

/** Gives the reload flag, or ''. Why: storage can be blocked. */
function reloadedFor(): string {
  try { return sessionStorage.getItem(RELOADED_KEY) ?? ''; } catch { return ''; }
}

/** Where GitHub tells the latest release of the Tap. A plain read: nothing about the user goes with it. */
const LATEST_RELEASE = 'https://api.github.com/repos/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest';
const LATEST_KEY = 'xtm.latestTapRelease';

/** Gives the latest released Tap version, read one time for each tab; the fixed oldest version when it cannot be read. */
async function latestTap(): Promise<string> {
  try {
    const kept = sessionStorage.getItem(LATEST_KEY);
    if (kept) return kept;
  } catch { /* storage blocked: read again */ }
  try {
    const response = await fetch(LATEST_RELEASE);
    const tag = response.ok ? String((await response.json() as { tag_name?: string }).tag_name ?? '').replace(/^v/, '') : '';
    if (tag) {
      try { sessionStorage.setItem(LATEST_KEY, tag); } catch { /* storage blocked */ }
      return tag;
    }
  } catch { /* no network */ }
  return OLDEST_TAP_VERSION;
}

/** Reads GET /api/version one time, does what the rule says and tells each listener. Why: the timer and the hooks call it. */
async function read(): Promise<void> {
  if (document.hidden) return;
  let answer: TapVersionAnswer | null = null;
  try {
    const response = await fetch(`${tapBase()}/api/version`, { cache: 'no-store' });
    if (response.ok) answer = await response.json();
    // a Tap from before /api/version answers 404: it is there, and it is too old
    else if (response.status === 404) answer = { tap_version: '0' };
  } catch {
    // No Tap: null.
  }
  const needed = answer ? await latestTap() : OLDEST_TAP_VERSION;
  const act = versionAct(answer, __APP_VERSION__, servedByTap(), reloadedFor(), needed);
  if (act.act === 'reload') {
    // A dark screen (DARK, XTM issue 448) is not lit by a reload: the reload waits until the screen is lit again.
    if (document.documentElement.classList.contains('xtm-dark')) {
      window.addEventListener('xtm:screen-lit', () => void read(), { once: true });
      return;
    }
    try { sessionStorage.setItem(RELOADED_KEY, act.site); } catch { /* no storage: the flag cannot hold, so no reload */ return; }
    location.reload();
    return;
  }
  // no answer keeps the last choice: a Tap that restarts must not put the keys back for that time
  // The code of the install choice comes only for a Tap that has one (the launch script stays small).
  if (answer && (answer.modules || tapWasLimited)) {
    tapWasLimited = !!answer.modules;
    const { modules } = answer;
    void import('../app/tap-modules').then(({ applyTapModules }) => applyTapModules(modules));
  }
  last = answer ? { tap: answer.tap_version ?? '', site: answer.site?.xtm_version ?? '', alarm: act.act === 'alarm' ? act.message : null, replace: tapTooOld(answer.tap_version ?? '', needed) ? needed : '' } : null;
  listeners.forEach((listener) => { try { listener(last!); } catch { /* the listener's own fault */ } });
}

/**
 * Reads the version now, outside the 5-minute timer. Why: after the install choice was changed (tap-choice-face.ts) the
 * footer's keys follow at once.
 */
export function readTapVersion(): Promise<void> {
  return read();
}

/**
 * Starts the reads: now, each 5 minutes, when the tab shows again and when the Tap link comes back. A second call does
 * nothing.
 *
 * Why: src/app.ts calls it at start, so the check runs also when no face listens.
 */
export function startTapVersionCheck(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  window.setInterval(() => void read(), EVERY_MILLISECONDS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && last === undefined) void read(); });
  let online = true;
  onTapLink((up) => { if (up && !online) void read(); online = up; });
  void read();
}

/**
 * Adds a listener of the Tap's version state. Gives the function that removes it.
 *
 * Why: a face (the Profile face) shows the Tap's version and the VERSION alarm without a read of its own.
 */
export function onTapVersion(listener: Listener): () => void {
  listeners.add(listener);
  if (last !== undefined) listener(last);
  startTapVersionCheck();
  return () => { listeners.delete(listener); };
}
