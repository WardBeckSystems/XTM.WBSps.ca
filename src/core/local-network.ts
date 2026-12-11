/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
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
 * - One TAP, one flow (user, 2026-12-07: "it is indeed very chatty", "it is one tap", "instead of a request getting
 *   an answer it just adds that request to the data flow"): a plain GET to the TAP is not sent. Its target joins the
 *   page's wants (POST /api/stream/want, only when the list changes), and one stream (/api/stream/flow) brings the
 *   answers, each only when it changed. The GET is answered with the latest. Views poll only while on screen (see
 *   visible-loop), so a want nobody asked for in 3 s leaves the flow: what is shown is what flows. A TAP without the
 *   flow (older) is asked one by one, as before.
 * - If Chrome reports the permission as denied, or never answered (its prompt dismissed or ignored: every request
 *   "Blocked"), the page says so once a session, with a key that asks Chrome from the user's own click (Chrome only
 *   prompts on a user action) and the Site settings way as the fallback.
 */

const LOOPBACK = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/i;
const COOL_MIN_MS = 1000;
const COOL_MAX_MS = 30000;

const cool = new Map<string, { until: number; ms: number }>();
/** A want is dropped from the flow when nobody has asked for it in three of its own gaps (at least 3 s): its view
 *  went off screen or closed. A slow poll (every 5 s) keeps its place; no churn. */
const WANT_IDLE_MS = 3000;
/** An answer the flow has not brought in this long: asked the plain way instead. */
const FLOW_WAIT_MS = 2500;
type Waiter = { resolve: (r: Response) => void; reject: (e: unknown) => void };
type Answer = { s: number; t: string; b: string };
/** One flow per TAP: one stream carries everything the views want; a GET only adds its target to the wants. */
type Flow = {
  id: string;
  es: EventSource | null;
  open: boolean;
  /** the latest answer per target (path + query) */
  latest: Map<string, Answer>;
  /** when each target was last asked for, the gap between its asks, and its latest gap (the pace the TAP sends it at) */
  asked: Map<string, { at: number; gap: number; pace: number }>;
  /** the want list's number: the TAP keeps the newest, whatever order the POSTs land in */
  seq: number;
  waiting: Map<string, Waiter[]>;
  sent: string;
  timer: number;
};
const flows = new Map<string, Flow>();
/** each target's gap between asks, kept after it leaves the flow (a slow poll keeps its place on its return) */
const gaps = new Map<string, number>();
const lastAsk = new Map<string, number>();
/** The flow's own line says whether the TAP is there: no poll needed to know it (lazy flow) */
const linkFns = new Set<(online: boolean) => void>();
export function onTapLink(fn: (online: boolean) => void): () => void { linkFns.add(fn); return () => linkFns.delete(fn); }
const link = (online: boolean) => linkFns.forEach((fn) => { try { fn(online); } catch { /* the listener's own fault */ } });
/** TAPs without the flow (older, or it failed): asked one by one until the flow is tried again (hunting, user
 *  2026-12-10: "it should always be hunting … if the tab is online try for it") */
const noFlow = new Map<string, number>();
const NO_FLOW_RETRY_MS = 15000;
const flowless = (origin: string) => { const t = noFlow.get(origin); if (t && Date.now() > t) noFlow.delete(origin); return noFlow.has(origin); };

function answer(a: Answer): Response {
  const empty = a.s === 204 || a.s === 205 || a.s === 304;
  return new Response(empty ? null : a.b, { status: a.s, headers: a.t ? { 'Content-Type': a.t } : {} });
}

/** The pace a want is sent at: its latest gap rounded down to one of these steps, so the list changes only when a
 *  view's pace does (2026-12-11 HAR: 436 MB in 63 s, every big answer sent 3-10 times a second to views that read it
 *  every 1.5 s). An answer is then at most one step old when its view asks. */
const PACE_STEPS_MS = [100, 250, 500, 1000, 1500, 2000, 3000, 5000, 10000];
const paceOf = (gap: number) => PACE_STEPS_MS.reduce((p, s) => (gap >= s ? s : p), 0);

/** The want list goes to the TAP only when it changed: a view coming, going or changing its pace, nothing else. */
function sendWants(native: typeof fetch, origin: string, f: Flow): void {
  const now = Date.now();
  for (const [t, a] of f.asked) if (now - a.at > Math.max(WANT_IDLE_MS, 3 * a.gap)) { f.asked.delete(t); f.latest.delete(t); }
  const want = [...f.asked.keys()].sort();
  const every: Record<string, number> = {};
  for (const t of want) { const p = f.asked.get(t)!.pace; if (p) every[t] = p; }
  const key = want.map((t) => `${t} ${every[t] ?? 0}`).join('\n');
  if (!f.open || key === f.sent) return;
  f.sent = key;
  const body = JSON.stringify({ id: f.id, n: ++f.seq, want, every });
  native(`${origin}/api/stream/want`, { method: 'POST', body }).catch(() => { f.sent = ''; });
}

function flowFor(native: typeof fetch, Native: typeof EventSource, origin: string): Flow {
  let f = flows.get(origin);
  if (f) return f;
  const g: Flow = { id: Math.random().toString(36).slice(2, 12), es: null, open: false, latest: new Map(), asked: new Map(), seq: 0, waiting: new Map(), sent: '', timer: 0 };
  f = g;
  flows.set(origin, g);
  // raw=1: the TAP sends each answer's head {p, s, t} on the first line and its body as it is after it, so only the
  // head is parsed here; the body is parsed by the view that reads it (an older TAP sends {p, s, t, b} on one line)
  const es = new Native(`${origin}/api/stream/flow?id=${g.id}&raw=1`);
  g.es = es;
  es.onopen = () => { g.open = true; g.sent = ''; sendWants(native, origin, g); link(true); };
  es.onmessage = (e) => {
    let a: Answer & { p: string };
    const data = String(e.data), nl = data.indexOf('\n');
    try { a = nl < 0 ? JSON.parse(data) : { ...JSON.parse(data.slice(0, nl)), b: data.slice(nl + 1) }; } catch { return; }
    if (!g.asked.has(a.p)) return;
    g.latest.set(a.p, a);
    const ws = g.waiting.get(a.p);
    g.waiting.delete(a.p);
    ws?.forEach((w) => w.resolve(answer(a)));
  };
  es.onerror = () => {
    // the TAP went, or it has no flow: drop it; the waiting are asked the plain way; the next GET opens a new one
    es.close();
    if (g.open) link(false);
    clearInterval(g.timer);
    flows.delete(origin);
    if (!g.open) noFlow.set(origin, Date.now() + NO_FLOW_RETRY_MS);
    for (const [t, ws] of g.waiting) ws.forEach((w) => plainOnce(native, origin + t).then(w.resolve, w.reject));
    g.waiting.clear();
  };
  g.timer = window.setInterval(() => sendWants(native, origin, g), 1000);
  return g;
}

/** The plain way, once (user, 2026-12-09: "no tap for a few seconds then it sometimes connects"): every waiter on the
 *  same path shares one request, so a slow flow does not turn seventeen waiters into seventeen requests that hold the
 *  browser's six connections to the TAP for seconds. */
const plainAsks = new Map<string, Promise<Answer>>();
function plainOnce(native: typeof fetch, href: string): Promise<Response> {
  let p = plainAsks.get(href);
  if (!p) {
    p = native(href, { cache: 'no-store' }).then(async (r) => ({ s: r.status, b: await r.text(), t: r.headers.get('Content-Type') ?? '' } as Answer));
    plainAsks.set(href, p);
    const done = () => { plainAsks.delete(href); };
    p.then(done, done);
  }
  return p.then(answer);
}

/** A GET to the TAP: answered from the flow (the latest answer the TAP sent), the first time once it arrives. */
function fromFlow(native: typeof fetch, Native: typeof EventSource, url: URL, signal?: AbortSignal | null): Promise<Response> {
  const origin = url.origin, t = url.pathname + url.search;
  const f = flowFor(native, Native, origin);
  const prev = f.asked.get(t), now = Date.now();
  const isNew = !prev;
  const last = prev?.at ?? lastAsk.get(origin + t);
  if (last) gaps.set(origin + t, Math.max(gaps.get(origin + t) ?? 0, Math.min(60000, now - last)));
  lastAsk.set(origin + t, now);
  f.asked.set(t, { at: now, gap: gaps.get(origin + t) ?? 0, pace: last ? paceOf(now - last) : 0 });
  // a newer cursor (?since=N) leaves the older ones of its path that nobody waits on: the view moved on, and an old
  // since=0 re-sent whole on every change is the heaviest answer the TAP has (/api/is07, 3.4 MB)
  const since = Number(url.searchParams.get('since'));
  if (url.searchParams.has('since') && Number.isFinite(since)) {
    for (const k of [...f.asked.keys()]) {
      if (k === t || f.waiting.get(k)?.length) continue;
      const u = new URL(k, origin);
      if (u.pathname !== url.pathname || !u.searchParams.has('since') || !(Number(u.searchParams.get('since')) < since)) continue;
      f.asked.delete(k); f.latest.delete(k);
    }
  }
  const a = f.latest.get(t);
  if (a) return Promise.resolve(answer(a));
  return new Promise((resolve, reject) => {
    const w: Waiter = { resolve, reject };
    // the caller's own time-out: it stops waiting (the want stays; its answer is kept for the next ask)
    signal?.addEventListener('abort', () => {
      f.waiting.set(t, (f.waiting.get(t) ?? []).filter((x) => x !== w));
      reject(new DOMException('Aborted', 'AbortError'));
    }, { once: true });
    f.waiting.set(t, [...(f.waiting.get(t) ?? []), w]);
    if (isNew) sendWants(native, origin, f);
    setTimeout(() => {
      const ws = f.waiting.get(t);
      if (!ws?.includes(w)) return;
      f.waiting.set(t, ws.filter((x) => x !== w));
      plainOnce(native, url.href).then(resolve, reject);
    }, FLOW_WAIT_MS);
  });
}
const probing = new Set<string>();
let promptShown = false;
/** Chrome has not granted local network access: no requests to this machine until it changes */
let held = false;

export function installLocalNetworkFetch(): void {
  if (typeof window === 'undefined' || (window as any).__wbsLnaFetch) return;
  (window as any).__wbsLnaFetch = true;
  const publicPage = !LOOPBACK.test(location.hostname);
  const raw = window.fetch.bind(window);
  // Chrome's Local Network Access (2026-12-10, every request "Blocked" from ward-beck.com): a request from a public
  // https page to http://localhost says it means the loopback, or it is blocked as mixed content
  const native: typeof fetch = (input, init) => raw(input, { ...init, targetAddressSpace: 'loopback' } as RequestInit);
  const NativeES = window.EventSource;
  // hunt again the moment the tab is back online or back in view: no cooling down, the flow tried again
  const hunt = () => { if (navigator.onLine && document.visibilityState === 'visible') { cool.clear(); noFlow.clear(); } };
  addEventListener('online', hunt);
  document.addEventListener('visibilitychange', hunt);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    let url: URL | null = null;
    try {
      url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
    } catch { /* not a URL we can read */ }
    if (!url || !LOOPBACK.test(url.hostname)) return raw(input, init);
    const key = url.host;
    if (held) throw new TypeError(`Failed to fetch (${key}: local network access not granted)`);
    const c = cool.get(key);
    if (c && (Date.now() < c.until || probing.has(key))) throw new TypeError(`Failed to fetch (${key} cooling down)`);
    if (c) probing.add(key);
    // a plain GET (no body, no headers, no abort of its own) joins the flow; anything else goes now. Never the
    // sample reads (/pcm, /slice): a cursor of their own, binary bodies and X-Cursor / X-Frames / X-Channels headers
    // the flow does not carry (found by the Self-Test, 2026-12-11: a meter on an MXL flow read nothing but noise)
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const plain = method === 'GET' && !(input instanceof Request) && !init?.body && !init?.headers && !!NativeES
      && !flowless(url.origin) && url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/stream')
      && !/\/(pcm|slice)$/.test(url.pathname);
    try {
      const res = plain ? await fromFlow(native, NativeES, url, init?.signal) : await native(input, init);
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
          // allowed: the page again, so every stream and view starts over on the Tap
          st.onchange = () => { if (st.state === 'granted') { held = false; cool.clear(); noFlow.clear(); location.reload(); } };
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
