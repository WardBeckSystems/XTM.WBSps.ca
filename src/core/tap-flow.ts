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
 * - The page sends the want list with POST /api/stream/want, only when the list changes. New targets wait 50 milliseconds, so a
 *   view switch that adds 30 targets sends one POST. Small pace changes and drops wait (#78).
 * - One stream (/api/stream/flow) brings the answers. The TAP sends each answer only when it changed.
 * - The GET gets the latest answer.
 * - Views poll only while on screen (src/modules/visible-loop.ts). A want that nobody asked for in 5 s leaves the
 *   flow, so the flow holds only what shows.
 * - An older TAP without the flow gets one request for each GET, as before.
 * - An answer over 256 kilobytes comes as its head alone (too_big). The page then asks for it the plain way, one time for
 *   each change, when its view next asks (XTM (Ward-Beck XTM console) #42).
 * - A GET that the flow does not answer in FLOW_WAIT_MS asks the plain way, one at a time (plainQueued).
 *
 * Used by: src/core/local-network.ts (the fetch hook). WebRouter/src/web-router.ts imports onTapLink through
 * local-network.ts.
 */
import { PAGE_ID } from './page-id';

/**
 * A want leaves the flow when nobody asked for it in three of its own gaps (min. 5 s).
 *
 * Why: its view went off screen or closed. A slow poll (each 5 s) keeps its place, so the list does not change each
 * time. 3 s was too short: targets left and came back, and each time the list was sent again (#78, 74 POSTs in 68 s).
 */
const WANT_IDLE_MS = 5000;
/** The time that new targets wait before the list goes. Why: a view switch adds its targets one by one; one POST carries them all (#78). */
const COALESCE_MS = 50;
/** A smaller pace change is sent only when the new pace held this long. Why: a pace that flaps between two steps must not send the list each time (#78). */
const PACE_HOLD_MS = 5000;
/**
 * A list without new targets (pace changes, drops) goes max. one time in this time after the last POST. A new target
 * takes the waiting changes with it.
 *
 * Why: at launch the main thread is busy, so the gaps of the views jump, and each jump changed a pace (#78: a POST
 * each second in a headless launch).
 */
const MINOR_HOLD_MS = 5000;
/**
 * A list that only drops targets goes max. one time in this time after the last POST.
 *
 * Why: a drop alone is not urgent, but the TAP keeps making the answers of each target in the list, so a drop must
 * reach it in the end. Max. one POST in each 10 s when the page is idle (#78).
 */
const DROP_HOLD_MS = 10000;
/** The time to wait for the flow to bring an answer. After it, the page asks the plain way. Why: a slow flow must not stop a view. */
const FLOW_WAIT_MS = 2500;
/** A caller that waits for the first answer of a target. Why: the first GET of a target has no answer yet. */
type Waiter = { resolve: (r: Response) => void; reject: (e: unknown) => void };
/** One answer from the flow: status, content type, body. Why: the page makes a Response from it for each GET. */
type Answer = { s: number; t: string; b: string };
/** A target whose answer is too big for the flow: the count of its changes, and its plain answer for that count. */
type Big = { n: number; a?: Answer };
/** One flow for each TAP. One stream carries all that the views want. A GET only adds its target to the wants. */
type Flow = {
  id: string;
  es: EventSource | null;
  open: boolean;
  /** The targets whose latest answer was too big for the flow (the TAP sent its head alone). */
  big: Map<string, Big>;
  /** The latest answer for each target (path + query). */
  latest: Map<string, Answer>;
  /** For each target: the time of its last ask, the gap between its asks, and its latest gap (the pace the TAP sends it at). */
  asked: Map<string, { at: number; gap: number; pace: number }>;
  /** The number of the want list. The TAP keeps the newest list, in any order the POSTs arrive. */
  seq: number;
  waiting: Map<string, Waiter[]>;
  sent: string;
  /** The pace sent for each target in the last list (0: no pace). Why: a pace change is measured from it, and a target not in it is new. */
  sentPace: Map<string, number>;
  /** For each target, a smaller pace change that waits, and when it was first seen. Why: it goes after PACE_HOLD_MS. */
  paceSeen: Map<string, { pace: number; at: number }>;
  /** The time of the last want POST. Why: a list without new targets waits MINOR_HOLD_MS or DROP_HOLD_MS from it. */
  sentAt: number;
  /** The 50 milliseconds timer of new targets (0: none). Why: one POST for a burst of new targets. */
  soon: number;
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
 * Why: the list then changes only when a view's pace changes. A HAR (HTTP Archive) of 2026-12-11 showed 436 MB in 63 s: each big
 * answer went 3 to 10 times a second to views that read it each 1.5 s. An answer is now max. one step old when its view asks.
 */
const PACE_STEPS_MS = [100, 250, 500, 1000, 1500, 2000, 3000, 5000, 10000];
/** Rounds a gap down to a step of PACE_STEPS_MS (0 below 100 milliseconds). Why: it gives the pace in the want list. */
const paceOf = (gap: number) => PACE_STEPS_MS.reduce((p, s) => (gap >= s ? s : p), 0);
/** The number of steps between two paces (0 counts as the step below 100 milliseconds). Why: a change of 2 or more steps goes at once. */
const stepsApart = (a: number, b: number) => Math.abs(PACE_STEPS_MS.indexOf(a) - PACE_STEPS_MS.indexOf(b));

/**
 * Notes the pace of one ask of target `t`: when it differs from the sent pace, the time since it first differed in the
 * same way. Each ask that goes back to the sent pace starts it again.
 *
 * Why: paceToSend lets a small change go only when every ask held it for PACE_HOLD_MS. The 1 s timer alone would miss
 * the asks between its ticks.
 */
function notePace(f: Flow, t: string, pace: number, now: number): void {
  const seen = f.paceSeen.get(t);
  if (f.sentPace.get(t) === pace) f.paceSeen.delete(t);
  else if (!seen || seen.pace !== pace) f.paceSeen.set(t, { pace, at: now });
}
/**
 * Gives the pace to send for target `t`: the new pace when it is 2 or more steps from the sent pace, or when it held
 * for PACE_HOLD_MS (notePace). Else the sent pace.
 *
 * Why: the gap between a view's asks jitters, so its pace flapped between two steps (for example 1000 and 1500 milliseconds), and each
 * flap sent the list again (#78).
 */
function paceToSend(f: Flow, t: string, pace: number, now: number): number {
  const sent = f.sentPace.get(t);
  if (sent === undefined || sent === pace || stepsApart(sent, pace) >= 2) return pace;
  const seen = f.paceSeen.get(t);
  return seen?.pace === pace && now - seen.at >= PACE_HOLD_MS ? pace : sent;
}

/**
 * Sends the want list to the TAP, only when it changed: a view came, went or changed its pace.
 *
 * - A new target goes in COALESCE_MS (sendSoon), with the other new targets of that time.
 * - A pace change goes when paceToSend lets it, max. one time each MINOR_HOLD_MS.
 * - A change of drops alone goes max. one time each DROP_HOLD_MS.
 *
 * Why: a POST for each GET is the chatter that the flow removes. It also removes the wants that are idle.
 */
function sendWants(native: typeof fetch, origin: string, f: Flow): void {
  const now = Date.now();
  for (const [t, a] of f.asked) {
    if (now - a.at <= Math.max(WANT_IDLE_MS, 3 * a.gap)) continue;
    // The answer stays until the drop is sent: the TAP still sends the target, and only when it changes.
    f.asked.delete(t); f.paceSeen.delete(t);
  }
  const want = [...f.asked.keys()].sort();
  const every: Record<string, number> = {};
  const paces = new Map<string, number>();
  for (const t of want) { const p = paceToSend(f, t, f.asked.get(t)!.pace, now); paces.set(t, p); if (p) every[t] = p; }
  const key = want.map((t) => `${t} ${every[t] ?? 0}`).join('\n');
  if (!f.open || key === f.sent) return;
  // No new target: the change waits, so an idle page sends max. one list each 10 s.
  if (f.sent && want.every((t) => f.sentPace.has(t))) {
    const dropsOnly = want.every((t) => f.sentPace.get(t) === paces.get(t));
    if (now - f.sentAt < (dropsOnly ? DROP_HOLD_MS : MINOR_HOLD_MS)) return;
  }
  f.sent = key;
  f.sentAt = now;
  f.sentPace = paces;
  for (const [t, p] of paces) if (f.paceSeen.get(t)?.pace === p) f.paceSeen.delete(t);
  for (const t of f.latest.keys()) if (!paces.has(t)) f.latest.delete(t);
  for (const t of f.big.keys()) if (!paces.has(t)) f.big.delete(t);
  const body = JSON.stringify({ id: f.id, n: ++f.seq, want, every });
  native(`${origin}/api/stream/want`, { method: 'POST', body }).catch(() => { f.sent = ''; f.sentPace = new Map(); });
}
/**
 * Sends the want list in COALESCE_MS, once for all the new targets in that time.
 *
 * Why: a view switch adds its targets one by one. Without the wait, each target was its own POST (#78: 12 and 20
 * POSTs in 0.2 s).
 */
function sendSoon(native: typeof fetch, origin: string, f: Flow): void {
  if (f.soon) return;
  f.soon = window.setTimeout(() => { f.soon = 0; sendWants(native, origin, f); }, COALESCE_MS);
}
/**
 * Gives the flow of a TAP origin. Opens the flow (an EventSource) when there is none.
 *
 * Why: all GETs to one TAP share one stream. When the stream fails, the page asks the waiting callers the plain way.
 */
function flowFor(native: typeof fetch, Native: typeof EventSource, origin: string): Flow {
  let f = flows.get(origin);
  if (f) return f;
  const g: Flow = { id: Math.random().toString(36).slice(2, 12), es: null, open: false, latest: new Map(), big: new Map(), asked: new Map(), seq: 0, waiting: new Map(), sent: '', sentPace: new Map(), paceSeen: new Map(), sentAt: 0, soon: 0, timer: 0 };
  f = g;
  flows.set(origin, g);
  // page=: the Tap lists this tab on the CM444 COMPUTER as one page (page-id.ts, #102).
  // raw=1: the TAP sends each answer's head {p, s, t} on the first line, and the body after it as it is.
  // This file parses only the head. The view that reads the body parses it. An older TAP sends {p, s, t, b} on one line.
  const es = new Native(`${origin}/api/stream/flow?id=${g.id}&raw=1&page=${PAGE_ID}`);
  g.es = es;
  es.onopen = () => { g.open = true; g.sent = ''; g.sentPace = new Map(); sendWants(native, origin, g); link(true); };
  es.onmessage = (e) => {
    let a: Answer & { p: string; too_big?: boolean };
    const data = String(e.data), nl = data.indexOf('\n');
    try { a = nl < 0 ? JSON.parse(data) : { ...JSON.parse(data.slice(0, nl)), b: data.slice(nl + 1) }; } catch { return; }
    // A target that left the page's list but not yet the TAP's list keeps its answer: it can come back.
    if (!g.asked.has(a.p) && !g.sentPace.has(a.p)) return;
    const ws = g.waiting.get(a.p);
    g.waiting.delete(a.p);
    if (a.too_big) {
      // Too big for the flow: the answer changed. The waiting callers (and the next ask) get it the plain way.
      g.latest.delete(a.p);
      g.big.set(a.p, { n: (g.big.get(a.p)?.n ?? 0) + 1 });
      ws?.forEach((w) => bigAnswer(native, origin, g, a.p).then(w.resolve, w.reject));
      return;
    }
    g.big.delete(a.p);
    g.latest.set(a.p, a);
    ws?.forEach((w) => w.resolve(answer(a)));
  };
  es.onerror = () => {
    // The TAP stopped, or it has no flow. Drop the flow and ask the waiting callers the plain way.
    // The next GET opens a new flow.
    es.close();
    if (g.open) link(false);
    clearInterval(g.timer);
    clearTimeout(g.soon);
    flows.delete(origin);
    if (!g.open) noFlow.set(origin, Date.now() + NO_FLOW_RETRY_MS);
    for (const [t, ws] of g.waiting) ws.forEach((w) => plainQueued(native, origin + t).then(w.resolve, w.reject));
    g.waiting.clear();
  };
  g.timer = window.setInterval(() => sendWants(native, origin, g), 1000);
  return g;
}

/**
 * Asks the plain way, once: all callers that wait on the same URL (Uniform Resource Locator) share one request.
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
 * Gives the answer of a target too big for the flow: its plain answer for the latest change, asked one time.
 *
 * Why: the flow sends a big answer's head alone (FLOW_MAX_BYTES in the TAP's stream.rs). The plain way brings it
 * only when a view asks, and only one time for each change, not ten times a second into every flow (XTM #42).
 */
function bigAnswer(native: typeof fetch, origin: string, f: Flow, t: string): Promise<Response> {
  const b = f.big.get(t);
  if (b?.a) return Promise.resolve(answer(b.a));
  const n = b?.n ?? 0;
  return plainOnce(native, origin + t).then(async (r) => {
    const a: Answer = { s: r.status, b: await r.clone().text(), t: r.headers.get('Content-Type') ?? '' };
    const now = f.big.get(t);
    if (now && now.n === n) now.a = a;
    return r;
  });
}

/** The plain asks that wait for their turn (one at a time for each TAP origin). */
const plainLine = new Map<string, Promise<unknown>>();
/**
 * Asks the plain way after the plain asks before it to the same TAP: one at a time. When its turn comes, `early`
 * can give an answer that came meanwhile, and `still` false asks nothing.
 *
 * Why: when the flow was slow, every waiter fell back at the same moment, and a dozen big answers came at once on the
 * browser's six connections (XTM #42).
 */
function plainQueued(native: typeof fetch, href: string, still: () => boolean = () => true, early?: () => Response | null): Promise<Response> {
  const origin = new URL(href).origin;
  const turn = (plainLine.get(origin) ?? Promise.resolve()).then(() => {
    const e = early?.();
    if (e) return e;
    if (!still()) throw new DOMException('Aborted', 'AbortError');
    return plainOnce(native, href);
  });
  plainLine.set(origin, turn.catch(() => undefined));
  return turn;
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
  const pace = last ? paceOf(now - last) : 0;
  f.asked.set(t, { at: now, gap: gaps.get(origin + t) ?? 0, pace });
  notePace(f, t, pace, now);
  // A newer cursor (?since=N) removes the older cursors of its path that nobody waits on. The view moved on.
  // An old since=0 is sent again whole at each change, and it is the heaviest answer of the TAP (/api/is07, 3.4 MB).
  const since = Number(url.searchParams.get('since'));
  if (url.searchParams.has('since') && Number.isFinite(since)) {
    for (const k of [...f.asked.keys()]) {
      if (k === t || f.waiting.get(k)?.length) continue;
      const u = new URL(k, origin);
      if (u.pathname !== url.pathname || !u.searchParams.has('since') || !(Number(u.searchParams.get('since')) < since)) continue;
      f.asked.delete(k); f.latest.delete(k); f.big.delete(k);
    }
  }
  const a = f.latest.get(t);
  if (a) return Promise.resolve(answer(a));
  if (f.big.has(t)) return bigAnswer(native, origin, f, t);
  return new Promise((resolve, reject) => {
    const w: Waiter = { resolve, reject };
    // The caller's own time-out stops the wait. The want stays, and its answer is kept for the next ask.
    signal?.addEventListener('abort', () => {
      f.waiting.set(t, (f.waiting.get(t) ?? []).filter((x) => x !== w));
      reject(new DOMException('Aborted', 'AbortError'));
    }, { once: true });
    f.waiting.set(t, [...(f.waiting.get(t) ?? []), w]);
    if (isNew) sendSoon(native, origin, f);
    setTimeout(() => {
      const ws = f.waiting.get(t);
      if (!ws?.includes(w)) return;
      f.waiting.set(t, ws.filter((x) => x !== w));
      // In line behind the other plain asks. When its turn comes, an answer that the flow brought meanwhile wins,
      // and a caller that gave up (abort) asks nothing.
      const early = () => { const l = f.latest.get(t); return l ? answer(l) : null; };
      plainQueued(native, url.href, () => !signal?.aborted, early).then(resolve, reject);
    }, FLOW_WAIT_MS);
  });
}
