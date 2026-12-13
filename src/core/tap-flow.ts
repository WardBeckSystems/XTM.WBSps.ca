/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * One TAP, one flow: a plain GET to the TAP becomes a want, and one stream brings the answers.
 *
 * Why: the user found the page "very chatty" (user, 2026-12-07: "it is indeed very chatty", "it is one tap",
 * "instead of a request getting an answer it just adds that request to the data flow"). A separate file, because the
 * flow is one job, and the access hold and the cool-down in local-network.ts are another.
 *
 * How it works:
 * - A plain GET to the TAP is not sent. Its target joins the page's wants.
 * - The page sends the want list with POST /api/stream/want, only when the list changes.
 * - One stream (/api/stream/flow) brings the answers. The TAP sends each answer only when it changed.
 * - The GET gets the latest answer.
 * - Views poll only while on screen (src/modules/visible-loop.ts). A want that nobody asked for in 3 s leaves the
 *   flow, so the flow holds only what shows.
 * - An older TAP without the flow gets one request for each GET, as before.
 *
 * Used by: src/core/local-network.ts (the fetch hook). WebRouter/src/web-router.ts imports onTapLink through
 * local-network.ts.
 */

/**
 * A want leaves the flow when nobody asked for it in three of its own gaps (min. 3 s).
 *
 * Why: its view went off screen or closed. A slow poll (each 5 s) keeps its place, so the list does not change each time.
 */
const WANT_IDLE_MS = 3000;
/** The time to wait for the flow to bring an answer. After it, the page asks the plain way. Why: a slow flow must not stop a view. */
const FLOW_WAIT_MS = 2500;
/** A caller that waits for the first answer of a target. Why: the first GET of a target has no answer yet. */
type Waiter = { resolve: (r: Response) => void; reject: (e: unknown) => void };
/** One answer from the flow: status, content type, body. Why: the page makes a Response from it for each GET. */
type Answer = { s: number; t: string; b: string };
/** One flow for each TAP. One stream carries all that the views want. A GET only adds its target to the wants. */
type Flow = {
  id: string;
  es: EventSource | null;
  open: boolean;
  /** The latest answer for each target (path + query). */
  latest: Map<string, Answer>;
  /** For each target: the time of its last ask, the gap between its asks, and its latest gap (the pace the TAP sends it at). */
  asked: Map<string, { at: number; gap: number; pace: number }>;
  /** The number of the want list. The TAP keeps the newest list, in any order the POSTs arrive. */
  seq: number;
  waiting: Map<string, Waiter[]>;
  sent: string;
  timer: number;
};
/** The open flow of each TAP origin. Why: all GETs to one TAP share one stream. */
const flows = new Map<string, Flow>();
/** The gap between asks of each target. It stays after the target leaves the flow, so a slow poll gets its place back. */
const gaps = new Map<string, number>();
/** The time of the last ask of each target (origin + path). Why: the gap is measured from it, also after the target left the flow. */
const lastAsk = new Map<string, number>();
/** The listeners of the TAP link. The flow's own stream tells if the TAP is there, so no poll is needed (lazy flow). */
const linkFns = new Set<(online: boolean) => void>();
/** Calls `fn` with true when the flow opens and false when it fails. Gives the function that stops the calls. Why: the router shows the TAP link without a poll of its own. */
export function onTapLink(fn: (online: boolean) => void): () => void { linkFns.add(fn); return () => linkFns.delete(fn); }
/** Tells each link listener the TAP's state. A listener that throws does not stop the others. */
const link = (online: boolean) => linkFns.forEach((fn) => { try { fn(online); } catch { /* the listener's own fault */ } });
/**
 * The TAPs without a flow (older, or the flow failed), and when to try the flow again. Until then, each GET goes alone.
 *
 * Why: the page must always try again (user, 2026-12-10: "it should always be hunting … if the tab is online try for
 * it"). local-network.ts clears it when the tab comes back online or into view.
 */
export const noFlow = new Map<string, number>();
/** The time before the page tries the flow again on a TAP without one (15 s). */
const NO_FLOW_RETRY_MS = 15000;
/** True when the TAP at `origin` has no flow now. Removes the entry when its retry time has passed. Why: the fetch hook sends such a GET alone. */
export const flowless = (origin: string) => { const t = noFlow.get(origin); if (t && Date.now() > t) noFlow.delete(origin); return noFlow.has(origin); };

/** Makes a Response from an answer. Statuses 204, 205 and 304 get no body. Why: a Response with one of these statuses and a body throws. */
function answer(a: Answer): Response {
  const empty = a.s === 204 || a.s === 205 || a.s === 304;
  return new Response(empty ? null : a.b, { status: a.s, headers: a.t ? { 'Content-Type': a.t } : {} });
}
/**
 * The steps of the pace at which a want is sent. A want's latest gap is rounded down to one of these steps.
 *
 * Why: the list then changes only when a view's pace changes. A HAR of 2026-12-11 showed 436 MB in 63 s: each big
 * answer went 3 to 10 times a second to views that read it each 1.5 s. An answer is now max. one step old when its view asks.
 */
const PACE_STEPS_MS = [100, 250, 500, 1000, 1500, 2000, 3000, 5000, 10000];
/** Rounds a gap down to a step of PACE_STEPS_MS (0 below 100 ms). Why: it gives the pace in the want list. */
const paceOf = (gap: number) => PACE_STEPS_MS.reduce((p, s) => (gap >= s ? s : p), 0);

/**
 * Sends the want list to the TAP, only when it changed: a view came, went or changed its pace.
 *
 * Why: a POST for each GET is the chatter that the flow removes. It also removes the wants that are idle.
 */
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
/**
 * Gives the flow of a TAP origin. Opens the flow (an EventSource) when there is none.
 *
 * Why: all GETs to one TAP share one stream. When the stream fails, the page asks the waiting callers the plain way.
 */
function flowFor(native: typeof fetch, Native: typeof EventSource, origin: string): Flow {
  let f = flows.get(origin);
  if (f) return f;
  const g: Flow = { id: Math.random().toString(36).slice(2, 12), es: null, open: false, latest: new Map(), asked: new Map(), seq: 0, waiting: new Map(), sent: '', timer: 0 };
  f = g;
  flows.set(origin, g);
  // raw=1: the TAP sends each answer's head {p, s, t} on the first line, and the body after it as it is.
  // This file parses only the head. The view that reads the body parses it. An older TAP sends {p, s, t, b} on one line.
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
    // The TAP stopped, or it has no flow. Drop the flow and ask the waiting callers the plain way.
    // The next GET opens a new flow.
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

/**
 * Asks the plain way, once: all callers that wait on the same URL share one request.
 *
 * Why: the user saw "no tap for a few seconds then it sometimes connects" (user, 2026-12-09). Without this, a slow
 * flow made seventeen waiters into seventeen requests. These held the browser's six connections to the TAP for seconds.
 */
const plainAsks = new Map<string, Promise<Answer>>();
/** Gives the plain answer for `href`. A second caller for the same URL waits on the same request. */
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
/**
 * Answers a GET to the TAP from the flow: with the latest answer, or with the first answer when it comes.
 *
 * Why: the fetch hook in local-network.ts calls it for each plain GET. After FLOW_WAIT_MS without an answer, it asks
 * the plain way. An abort of the caller stops the wait; the want stays, and its answer is kept for the next ask.
 */
export function fromFlow(native: typeof fetch, Native: typeof EventSource, url: URL, signal?: AbortSignal | null): Promise<Response> {
  const origin = url.origin, t = url.pathname + url.search;
  const f = flowFor(native, Native, origin);
  const prev = f.asked.get(t), now = Date.now();
  const isNew = !prev;
  const last = prev?.at ?? lastAsk.get(origin + t);
  if (last) gaps.set(origin + t, Math.max(gaps.get(origin + t) ?? 0, Math.min(60000, now - last)));
  lastAsk.set(origin + t, now);
  f.asked.set(t, { at: now, gap: gaps.get(origin + t) ?? 0, pace: last ? paceOf(now - last) : 0 });
  // A newer cursor (?since=N) removes the older cursors of its path that nobody waits on. The view moved on.
  // An old since=0 is sent again whole at each change, and it is the heaviest answer of the TAP (/api/is07, 3.4 MB).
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
    // The caller's own time-out stops the wait. The want stays, and its answer is kept for the next ask.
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
