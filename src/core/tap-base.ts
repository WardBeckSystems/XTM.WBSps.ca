/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The address of the Ward-Beck Audio Tap. All of the XTM (Ward-Beck XTM console) and its module repositories get the Tap address from this file.
 *
 * Why: the Tap serves the XTM at / on :8467 (Tap installs 1). A page that came from a Tap must call its own origin.
 * Then the page makes no request to a different origin, and Chrome asks for no Local Network Access (issue #47).
 * A page from the public site (ward-beck.ca) or from vite (localhost:5173) calls http://localhost:8467, as before.
 *
 * Rules:
 * - Served by a Tap = the page's own port is 8467 or a panel socket (Tap host/src/panels.rs PANEL_SOCKETS:
 *   M7880 line n on 7880+n, M7886 announcer n on 7890+n, n = 1 … 8). Each of these serves /api/… of the Tap.
 * - Also served by a Tap = the page came with the response header `Server-Timing: wbs-tap` (Tap host/src/site.rs
 *   TAP_MARK). A Tap on any port (a test Tap with WBS_PORT on a free port) sends it with every page (issue #183).
 * - Served by a Tap: the Tap address is the page's own origin (also for a Tap bound to a LAN (Local Area Network) address, WBS_BIND).
 * - Else: localStorage `xtm.tap` (a test can point the XTM at a different Tap), then the old keys
 *   `xtm.params.tap` and `xtm.logic.tap`, else http://localhost:8467.
 * - The address is found one time, when the file loads.
 *
 * Used by: every file that calls the Tap (src/ and the module repositories, as `../../src/core/tap-base`).
 * tools/modular-check.mjs fails on a new literal Tap address outside this file.
 */

/** The port of the Tap. */
export const TAP_PORT = 8467;
/** The port of the lab manager (Testing-and-Measurement-Equipment, LAB/manager): a host on this computer, not a Tap. */
export const LAB_PORT = 8791;
/** The public pages that the lab manager answers (its ORIGINS list in LAB/manager/src/main.rs). */
const LAB_ORIGINS = ['https://xtm.wbsps.ca', 'https://wbsps.ca', 'https://ward-beck.ca'];

/**
 * Tells if the lab manager answers a page of `origin`: a listed public page, or a plain page of this computer.
 *
 * Why: from any other public page the browser blocks the answer (CORS (Cross-Origin Resource Sharing)), and each
 * poll writes errors in the console (#357). Such a page sends no request at all.
 */
export function labHostAllows(origin: string): boolean {
  return LAB_ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:\d+)?$/i.test(origin);
}

/** The address of the Tap when the page did not come from a Tap. */
const LOCAL_TAP = `http://localhost:${TAP_PORT}`;

/**
 * Tells if `port` is a port that the Tap serves the XTM on: 8467, 7881 … 7888 or 7891 … 7898.
 *
 * Why: the panel sockets serve the full XTM and the Tap API (Application Programming Interface). A page on one of them is served by a Tap.
 */
export function isTapPort(port: number): boolean {
  if (port === TAP_PORT) return true;
  const portDigit = port % 10;
  return portDigit >= 1 && portDigit <= 8 && (port - portDigit === 7880 || port - portDigit === 7890);
}

/** The Server-Timing name that the Tap puts on each page it serves (Tap host/src/site.rs TAP_MARK). */
export const TAP_MARK = 'wbs-tap';

/**
 * Tells if the page came with the header `Server-Timing: wbs-tap`.
 *
 * Why: a Tap on a port that is not 8467 (a test Tap on a free port) is still the page's own Tap. The navigation entry
 * has the header at once, so the answer is known when this file loads. A page on plain http from a LAN address has no
 * Server-Timing (secure contexts only); such a Tap is on 8467, and the port rule finds it.
 */
function markedByTap(): boolean {
  try {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    return !!navigation?.serverTiming?.some((timing) => timing.name === TAP_MARK);
  } catch { return false; }
}

/**
 * Finds if this page came from a Tap. Computed one time.
 *
 * Why: tapBase() and the Local Network Access prompt need it. Outside a browser (a test in Node), the answer is no.
 */
const SERVED_BY_TAP: boolean = (() => {
  try {
    if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return false;
    const port = Number(location.port || (location.protocol === 'https:' ? 443 : 80));
    return isTapPort(port) || markedByTap();
  } catch { return false; }
})();

/** The settings that name another Tap, the first one wins. A .WBS file does not carry them (config/config-whole.ts). */
export const TAP_ADDRESS_KEYS = ['xtm.tap', 'xtm.params.tap', 'xtm.logic.tap'];

/** The Tap address. Computed one time (see the rules at the top). */
const BASE: string = (() => {
  if (SERVED_BY_TAP) return location.origin;
  try {
    const set = TAP_ADDRESS_KEYS.map((key) => localStorage.getItem(key)).find(Boolean);
    if (set) return set.replace(/\/$/, '');
  } catch { /* no localStorage (a test, or blocked storage) */ }
  return LOCAL_TAP;
})();

/**
 * Tells if this page came from a Tap (its port is 8467 or a panel socket, or it has the `wbs-tap` mark).
 *
 * Why: such a page needs no Local Network Access, and has no use for a "download the Tap" link.
 */
export function servedByTap(): boolean {
  return SERVED_BY_TAP;
}

/**
 * Gives the address of the Tap, without a slash at the end: the page's own origin when a Tap served it, else
 * http://localhost:8467 (or the localStorage `xtm.tap` override).
 *
 * Why: one place for the Tap address, so that a page from a Tap calls only its own origin.
 */
export function tapBase(): string {
  return BASE;
}

/**
 * Gives the addresses to probe for the Tap: tapBase() alone, or, on a page that no Tap served and with no override,
 * the Tap on both names (http://localhost:8467, then http://127.0.0.1:8467).
 *
 * Why: Chrome's Local Network Access treats the two names apart, so the discovery probes both from a public page. A
 * page that a Tap served must probe only its own origin.
 */
export function tapBases(): string[] {
  // localhost first: it is the name that every other request uses, so a Tap that answers is asked by one name only
  // (XTM.WBSps.ca#356: the trace showed the Tap asked by both); 127.0.0.1 only when localhost does not answer.
  return BASE === LOCAL_TAP ? [LOCAL_TAP, `http://127.0.0.1:${TAP_PORT}`] : [BASE];
}

/**
 * Gives the address of a Tap on `port` on this machine. With no port, or with the Tap's own port, it is tapBase().
 *
 * Why: some views can watch a second Tap (an xMXL instance on another port). The main Tap must still come from
 * tapBase(), so that a page from a Tap stays on its own origin.
 */
export function tapAt(port?: number): string {
  return !port || port === TAP_PORT ? BASE : `http://localhost:${port}`;
}
