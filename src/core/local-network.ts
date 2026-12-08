/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * Calls to the Ward-Beck Audio Tap on this machine (localhost / 127.0.0.1).
 *
 * - Chrome's Local Network Access: a public page (WBSps.ca, ward-beck.ca) needs the user's
 *   permission to reach localhost. No `targetAddressSpace` option: it only lifts mixed-content blocking for plain
 *   http to private addresses, localhost is never mixed content, and Chrome's enum has changed names (private/local
 *   vs local/loopback): a name it does not know makes fetch() throw before any request.
 * - EventSource (the meter stream) goes through the same hold: no stream to this machine while access is not
 *   granted, and a stream that fails while it is held is closed instead of retrying every 3 s.
 * - A port that fails (TAP not running, or Chrome blocking it) cools down: further calls fail
 *   at once, without touching the network, for 1 s, doubling to 30 s, until one gets through.
 *   Ten polls a second against a blocked port would otherwise be ten blocked requests a second.
 * - Only one call per port goes out while it is failing (a probe): the rest fail at once, so the pollers waking
 *   together when a cool-down ends make one request, not forty (user, 2026-12-07: 537 "Blocked" requests in the
 *   Issues panel with the transmitter meters up).
 * - While Chrome has not granted local network access (denied, or its prompt never answered) the page makes no
 *   request to this machine at all, until the permission changes or the user asks from the prompt below.
 * - If Chrome reports the permission as denied, or never answered (its prompt dismissed or ignored: every request
 *   "Blocked"), the page says so once a session, with a key that asks Chrome from the user's own click (Chrome only
 *   prompts on a user action) and the Site settings way as the fallback.
 */

const LOOPBACK = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/i;
const COOL_MIN_MS = 1000;
const COOL_MAX_MS = 30000;

const cool = new Map<string, { until: number; ms: number }>();
const probing = new Set<string>();
let promptShown = false;
/** Chrome has not granted local network access: no requests to this machine until it changes */
let held = false;

export function installLocalNetworkFetch(): void {
  if (typeof window === 'undefined' || (window as any).__wbsLnaFetch) return;
  (window as any).__wbsLnaFetch = true;
  const publicPage = !LOOPBACK.test(location.hostname);
  const native = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    let url: URL | null = null;
    try {
      url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
    } catch { /* not a URL we can read */ }
    if (!url || !LOOPBACK.test(url.hostname)) return native(input, init);
    const key = url.host;
    if (held) throw new TypeError(`Failed to fetch (${key}: local network access not granted)`);
    const c = cool.get(key);
    if (c && (Date.now() < c.until || probing.has(key))) throw new TypeError(`Failed to fetch (${key} cooling down)`);
    if (c) probing.add(key);
    try {
      const res = await native(input, init);
      cool.delete(key);
      return res;
    } catch (err) {
      if ((err as any)?.name === 'AbortError') throw err; // our own timeout, not the port
      const ms = Math.min(COOL_MAX_MS, c ? c.ms * 2 : COOL_MIN_MS);
      cool.set(key, { until: Date.now() + ms, ms });
      if (publicPage) void checkPermission();
      throw err;
    } finally {
      probing.delete(key);
    }
  };
  installLocalNetworkEventSource(publicPage);
}

/** Streams to this machine: none while held; a failing one closes once Chrome has not granted access. */
function installLocalNetworkEventSource(publicPage: boolean): void {
  const Native = window.EventSource;
  if (!publicPage || !Native) return;
  class LnaEventSource extends Native {
    constructor(url: string | URL, init?: EventSourceInit) {
      let u: URL | null = null;
      try { u = new URL(String(url), location.href); } catch { /* let the browser complain */ }
      const local = !!u && LOOPBACK.test(u.hostname);
      // about:blank fails at once (error event, CLOSED), without touching the network
      super(local && held ? 'about:blank' : url, init);
      if (!local) return;
      this.addEventListener('error', () => {
        if (this.readyState === Native.CLOSED) return;
        void checkPermission().then(() => { if (held) this.close(); });
      });
    }
  }
  window.EventSource = LnaEventSource as typeof EventSource;
}

/** Chrome names the permission 'local-network-access' (later split into loopback / local). */
let checking = false;
async function checkPermission(): Promise<void> {
  if (checking || held || !navigator.permissions?.query) return;
  checking = true;
  try {
    for (const name of ['loopback-network', 'local-network', 'local-network-access']) {
      try {
        const st = await navigator.permissions.query({ name } as any);
        if (st.state === 'granted') return; // allowed: the TAP is just not running
        if (st.state === 'denied' || st.state === 'prompt') {
          // a request failed and Chrome has not granted access: hold every request until it does
          held = true;
          st.onchange = () => { if (st.state === 'granted') { held = false; cool.clear(); } };
          return showPrompt(st.state);
        }
      } catch { /* this browser does not know the name */ }
    }
  } finally {
    checking = false;
  }
}

function showPrompt(state: string): void {
  if (promptShown) return;
  promptShown = true;
  const el = document.createElement('div');
  el.className = 'pg-fix-backdrop';
  el.innerHTML = `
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
  el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-lna-reload]')) location.reload();
    // Chrome prompts for a request made in the user's own click: one call to the TAP, then the page again
    if (t.closest('[data-lna-ask]')) {
      cool.clear();
      held = false;
      void fetch('http://localhost:8467/api/status', { cache: 'no-store' }).then(() => location.reload(), () => {
        const b = t.closest<HTMLButtonElement>('[data-lna-ask]');
        held = true;
        if (b) b.textContent = 'Still blocked: use Site settings below';
      });
    }
    if (t.closest('[data-lna-dismiss]') || t === el) el.remove();
  });
  document.body.appendChild(el);
}
