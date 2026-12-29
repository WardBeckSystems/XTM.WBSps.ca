/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Hooks fetch() and EventSource for calls to the Ward-Beck Audio Tap on this machine (localhost / 127.0.0.1).
 *
 * Why: Chrome's Local Network Access blocks a public page (WBSps.ca, ward-beck.ca) from localhost until the user
 * allows it, and a stopped TAP makes each poll fail. Without this file, the page fills the Issues panel with blocked
 * requests (user, 2026-12-07: 537 "Blocked" requests with the transmitter meters up). The flow of GETs is in tap-flow.ts.
 *
 * Rules:
 * - Each request to localhost has `targetAddressSpace: 'loopback'`. Without it, Chrome blocks a request from a public
 *   https page to http://localhost as mixed content (2026-12-10, each request "Blocked" from ward-beck.com).
 * - A port that fails (the TAP is not running, or Chrome blocks it) cools down. Each call fails at once, without the
 *   network, for 1 s. The time doubles to at most 30 s, until a call gets through. Without the cool-down, ten polls a
 *   second to a blocked port make ten blocked requests a second.
 * - While a port fails, only one call goes out (a probe). The other calls fail at once. So, when a cool-down ends,
 *   the pollers make one request, not forty.
 * - A plain GET joins the flow (tap-flow.ts). Other calls go at once.
 * - While Chrome has not granted local network access (denied, or its prompt not answered), the page makes no
 *   request to this machine. This stays until the permission changes or the user asks from the prompt below.
 * - EventSource (the meter stream) obeys the same hold. While the hold is on, no stream opens to this machine. A
 *   stream that fails during the hold closes, and does not try again each 3 s.
 * - When Chrome gives the permission as denied or not answered, the page tells the user once a session. The prompt
 *   has a key that asks Chrome from the user's own click (Chrome asks only on a user action). The prompt also shows
 *   the way through Site settings.
 * - A page that a Tap served (tap-base.ts servedByTap) calls only its own origin. It needs no Local Network Access, so
 *   it never checks the permission and never shows the prompt (#47).
 *
 * Used by: src/main.ts (installLocalNetworkFetch). SUB MODULE - WebRouter/src/web-router.ts imports onTapLink from here.
 */

import { onTapLink, noFlow, flowless, fromFlow } from './tap-flow';
import { servedByTap, tapBase, labHostAllows, LAB_PORT } from './tap-base';

export { onTapLink };

/** The host names of this machine. Why: only calls to these go through the hold and the cool-down. */
const LOOPBACK = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/i;
/** The first cool-down of a failed port (1 s). */
const COOL_MINIMUM_MILLISECONDS = 1000;
/** The longest cool-down of a failed port (30 s). */
const COOL_MAXIMUM_MILLISECONDS = 30000;

/** The cool-down of each failed port (host:port): the end time and the length. Why: a failed port must not get a request at each poll. */
const cool = new Map<string, { until: number; milliseconds: number }>();
/** The ports that have one call (the probe) out now. Why: during a failure, only one call goes out. */
const probing = new Set<string>();
/** True after the prompt showed. Why: the prompt shows once a session. */
let promptShown = false;
/** True while Chrome has not granted local network access. While it is true, the page sends no request to this machine. */
let held = false;

/**
 * Replaces window.fetch and window.EventSource with versions that obey the hold, the cool-down and the flow.
 *
 * Why: each view calls fetch() directly. One hook here applies the rules to all of them. A second call does nothing.
 */
export function installLocalNetworkFetch(): void {
  if (typeof window === 'undefined' || (window as any).__wbsLnaFetch) return;
  (window as any).__wbsLnaFetch = true;
  const publicPage = !LOOPBACK.test(location.hostname);
  const raw = window.fetch.bind(window);
  // Chrome's Local Network Access (2026-12-10, each request "Blocked" from ward-beck.com): a request from a public
  // https page to http://localhost must give the loopback address space. Else Chrome blocks it as mixed content.
  const native: typeof fetch = (input, requestOptions) => raw(input, { ...requestOptions, targetAddressSpace: 'loopback' } as RequestInit);
  const NativeES = window.EventSource;
  // An http:// public page is not a secure context: Chrome blocks each local network request from it, and no
  // permission can allow it (2026-12-12, 524 "Blocked" from http://ward-beck.ca). index.html moves such a page to
  // https; if it stays on http, hold every request to this machine.
  if (publicPage && !window.isSecureContext && !servedByTap()) held = true;
  // The flow's own calls (the want POSTs, the plain asks when the flow fails) obey the hold and the cool-down too.
  // Why: before, they went straight to the network; a blocked want was sent again each second (2026-12-12, 524
  // "Blocked", most of them "want"). No probe lock here: the probe GET itself needs its want to go out.
  const gated: typeof fetch = async (input, requestOptions) => {
    const key = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href).host;
    if (held) throw new TypeError(`Failed to fetch (${key}: local network access not granted)`);
    const cooling = cool.get(key);
    if (cooling && Date.now() < cooling.until) throw new TypeError(`Failed to fetch (${key} cooling down)`);
    try {
      const response = await native(input, requestOptions);
      cool.delete(key);
      return response;
    } catch (fetchError) {
      if ((fetchError as any)?.name !== 'AbortError') {
        const milliseconds = Math.min(COOL_MAXIMUM_MILLISECONDS, cooling ? cooling.milliseconds * 2 : COOL_MINIMUM_MILLISECONDS);
        cool.set(key, { until: Date.now() + milliseconds, milliseconds: milliseconds });
        if (publicPage) void checkPermission();
      }
      throw fetchError;
    }
  };
  // When the tab comes back online or into view, try again at once: clear the cool-downs, and try the flow again.
  const hunt = () => { if (navigator.onLine && document.visibilityState === 'visible') { cool.clear(); noFlow.clear(); } };
  addEventListener('online', hunt);
  document.addEventListener('visibilitychange', hunt);
  window.fetch = async (input: RequestInfo | URL, requestOptions?: RequestInit) => {
    let url: URL | null = null;
    try {
      url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
    } catch { /* not a URL (Uniform Resource Locator) we can read */ }
    if (!url || !LOOPBACK.test(url.hostname)) return raw(input, requestOptions);
    const key = url.host;
    const labHost = url.port === String(LAB_PORT);
    if (labHost && !labHostAllows(location.origin)) throw new TypeError(`Failed to fetch (${key}: the lab manager does not answer ${location.origin})`);
    if (held) throw new TypeError(`Failed to fetch (${key}: local network access not granted)`);
    const cooling = cool.get(key);
    if (cooling && (Date.now() < cooling.until || probing.has(key))) throw new TypeError(`Failed to fetch (${key} cooling down)`);
    if (cooling) probing.add(key);
    // A plain GET (no body, no headers, not a Request) joins the flow. All other calls go now.
    // The sample reads (/pcm, /slice) never join the flow. They have their own cursor, binary bodies and
    // X-Cursor / X-Frames / X-Channels headers, and the flow does not carry these.
    // The Self-Test found this (2026-12-11: a meter on an MXL (Media eXchange Layer) flow read nothing but noise).
    const method = (requestOptions?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const plain = method === 'GET' && !(input instanceof Request) && !requestOptions?.body && !requestOptions?.headers && !!NativeES
      && !labHost // the lab manager has no flow: only a Tap does
      && !flowless(url.origin) && url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/stream')
      && !/\/(pcm|slice)$/.test(url.pathname);
    try {
      const response = plain ? await fromFlow(gated, NativeES, url, requestOptions?.signal) : await native(input, requestOptions);
      cool.delete(key);
      return response;
    } catch (fetchError) {
      if ((fetchError as any)?.name === 'AbortError') throw fetchError; // the caller's own time-out, not a port failure
      const milliseconds = Math.min(COOL_MAXIMUM_MILLISECONDS, cooling ? cooling.milliseconds * 2 : COOL_MINIMUM_MILLISECONDS);
      cool.set(key, { until: Date.now() + milliseconds, milliseconds: milliseconds });
      if (publicPage) void checkPermission();
      throw fetchError;
    } finally {
      probing.delete(key);
    }
  };
  installLocalNetworkEventSource(publicPage);
}

/**
 * Replaces window.EventSource on a public page. While the hold is on, a stream to this machine fails at once. A
 * stream that fails closes when Chrome has not granted access.
 *
 * Why: without it, a blocked stream tries again each 3 s and fills the Issues panel.
 */
function installLocalNetworkEventSource(publicPage: boolean): void {
  const Native = window.EventSource;
  if (!publicPage || !Native) return;
  class LocalNetworkEventSource extends Native {
    constructor(url: string | URL, eventSourceOptions?: EventSourceInit) {
      let parsedUrl: URL | null = null;
      try { parsedUrl = new URL(String(url), location.href); } catch { /* let the browser complain */ }
      const local = !!parsedUrl && LOOPBACK.test(parsedUrl.hostname);
      // about:blank fails at once (error event, CLOSED), without the network.
      super(local && held ? 'about:blank' : url, eventSourceOptions);
      if (!local) return;
      this.addEventListener('error', () => {
        if (this.readyState === Native.CLOSED) return;
        void checkPermission().then(() => { if (held) this.close(); });
      });
    }
  }
  window.EventSource = LocalNetworkEventSource as typeof EventSource;
}

/** True while a permission check runs. Why: many failed calls at once must make only one check. */
let checking = false;
/**
 * Asks Chrome for the state of the local network permission, and sets the hold when it is not granted.
 *
 * Why: a failed call can be a stopped TAP or a blocked page. Only a blocked page needs the hold and the prompt.
 * Chrome named the permission 'local-network-access', and later split it into 'loopback-network' and
 * 'local-network'. The check tries each name.
 */
async function checkPermission(): Promise<void> {
  // A page from a Tap calls its own origin: no Local Network Access, so no hold and no prompt (#47).
  if (servedByTap() || checking || held || !navigator.permissions?.query) return;
  checking = true;
  try {
    for (const name of ['loopback-network', 'local-network', 'local-network-access']) {
      try {
        const st = await navigator.permissions.query({ name } as any);
        if (st.state === 'granted') return; // Access is granted, so the TAP is not running.
        if (st.state === 'denied' || st.state === 'prompt') {
          // A request failed and Chrome has not granted access. Hold each request until Chrome grants it.
          held = true;
          // When access is granted, reload the page, so that each stream and view starts again on the Tap.
          st.onchange = () => { if (st.state === 'granted') { held = false; cool.clear(); noFlow.clear(); location.reload(); } };
          return showPrompt(st.state);
        }
      } catch { /* this browser does not know the name */ }
    }
  } finally {
    checking = false;
  }
}

/**
 * Shows the prompt that tells the user how to allow local network access. It shows once a session.
 *
 * Why: the page cannot reach the TAP without the permission, and the user must give it. With `state` = 'prompt',
 * the prompt has a key that asks Chrome from the user's click.
 */
function showPrompt(state: string): void {
  if (promptShown) return;
  promptShown = true;
  const promptElement = document.createElement('div');
  promptElement.className = 'pg-fix-backdrop';
  promptElement.innerHTML = `
    <div class="pg-fix" role="dialog" aria-modal="true" aria-labelledby="lnaTitle">
      <div class="pg-fix-kicker">Ward-Beck Audio Tap</div>
      <h3 id="lnaTitle">Let this page reach the Audio Tap</h3>
      <p class="pg-fix-why">The meters, router and timing views talk to the Ward-Beck Audio Tap running on this
        computer (localhost:8467). Chrome is blocking this site from local network access.</p>
      ${state === 'prompt' ? `<div class="pg-fix-opt">
        <div class="pg-fix-opt-head"><b>Ask Chrome</b><span>it asks once: choose Allow</span></div>
        <div class="pg-fix-actions" style="justify-content:flex-start"><button type="button" data-lna-ask>Allow the Audio Tap…</button></div>
      </div>` : ''}
      <div class="pg-fix-opt">
        <div class="pg-fix-opt-head"><b>${state === 'prompt' ? 'Or allow it by hand' : 'Allow it'}</b><span>once, for this site</span></div>
        <p class="pg-fix-how">Click the site icon left of the address, open <b>Site settings</b>, set
          <b>Local network access</b> to <b>Allow</b>, then reload the page.</p>
      </div>
      <div class="pg-fix-actions"><button type="button" data-lna-reload>Reload</button><button type="button" data-lna-dismiss>Not now</button></div>
    </div>`;
  promptElement.addEventListener('click', (clickEvent) => {
    const target = clickEvent.target as HTMLElement;
    if (target.closest('[data-lna-reload]')) location.reload();
    // Chrome asks for a request made in the user's own click. Make one call to the TAP, then reload the page.
    if (target.closest('[data-lna-ask]')) {
      cool.clear();
      held = false;
      // /api/version: the smallest answer of the TAP (not /api/status, about 800 kilobytes; XTM (Ward-Beck XTM console)#42).
      void fetch(`${tapBase()}/api/version`, { cache: 'no-store' }).then(() => location.reload(), () => {
        const button = target.closest<HTMLButtonElement>('[data-lna-ask]');
        held = true;
        if (button) button.textContent = 'Still blocked: use Site settings below';
      });
    }
    if (target.closest('[data-lna-dismiss]') || target === promptElement) promptElement.remove();
  });
  document.body.appendChild(promptElement);
}