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
 * - A GET that the flow does not answer in FLOW_WAIT_MILLISECONDS asks the plain way, one at a time (plainQueued).
 *
 * Used by: src/core/local-network.ts (the fetch hook). SUB MODULE - WebRouter/src/web-router.ts imports onTapLink through
 * local-network.ts.
 */
import { PAGE_ID } from './page-id.ts';

/**
 * A want leaves the flow when nobody asked for it in three of its own gaps (at least 5 s).
 *
 * Why: its view went off screen or closed. A slow poll (each 5 s) keeps its place, so the list does not change each
 * time. 3 s was too short: targets left and came back, and each time the list was sent again (#78, 74 POSTs in 68 s).
 */
const WANT_IDLE_MILLISECONDS = 5000;
/** The time that new targets wait before the list goes. Why: a view switch adds its targets one by one; one POST carries them all (#78). */
const COALESCE_MILLISECONDS = 50;
/** A smaller pace change is sent only when the new pace held this long. Why: a pace that flaps between two steps must not send the list each time (#78). */
const PACE_HOLD_MILLISECONDS = 5000;
/**
 * A list without new targets (pace changes, drops) goes at most one time in this time after the last POST. A new target
 * takes the waiting changes with it.
 *
 * Why: at launch the main thread is busy, so the gaps of the views jump, and each jump changed a pace (#78: a POST
 * each second in a headless launch).
 */
const MINOR_HOLD_MILLISECONDS = 5000;
/**
 * A list that only drops targets goes at most one time in this time after the last POST.
 *
 * Why: a drop alone is not urgent, but the TAP keeps making the answers of each target in the list, so a drop must
 * reach it in the end. At most one POST in each 10 s when the page is idle (#78).
 */
const DROP_HOLD_MILLISECONDS = 10000;
/** The time to wait for the flow to bring an answer. After it, the page asks the plain way. Why: a slow flow must not stop a view. */
const FLOW_WAIT_MILLISECONDS = 2500;
/** A caller that waits for the first answer of a target. Why: the first GET of a target has no answer yet. */
type Waiter = { resolve: (response: Response) => void; reject: (reason: unknown) => void };
/** One answer from the flow: status, content type, body. Why: the page makes a Response from it for each GET. */
type Answer = { s: number; t: string; b: string };
/** A target whose answer is too big for the flow: the count of its changes, and its plain answer for that count. */
type Big = { changeCount: number; plainAnswer?: Answer };
/** One flow for each TAP. One stream carries all that the views want. A GET only adds its target to the wants. */
type Flow = {
  id: string;
  eventSource: EventSource | null;
  open: boolean;
  /** The targets whose latest answer was too big for the flow (the TAP sent its head alone). */
  big: Map<string, Big>;
  /** The latest answer for each target (path + query). */
  latest: Map<string, Answer>;
  /** For each target: the time of its last ask, the gap between its asks, and its latest gap (the pace the TAP sends it at). */
  asked: Map<string, { at: number; gap: number; pace: number }>;
  /** The number of the want list. The TAP keeps the newest list, in any order the POSTs arrive. */
  sequence: number;
  waiting: Map<string, Waiter[]>;
  sent: string;
  /** The pace sent for each target in the last list (0: no pace). Why: a pace change is measured from it, and a target not in it is new. */
  sentPace: Map<string, number>;
  /** For each target, a smaller pace change that waits, and when it was first seen. Why: it goes after PACE_HOLD_MILLISECONDS. */
  paceSeen: Map<string, { pace: number; at: number }>;
  /** The time of the last want POST. Why: a list without new targets waits MINOR_HOLD_MILLISECONDS or DROP_HOLD_MILLISECONDS from it. */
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
const linkListeners = new Set<(online: boolean) => void>();
/** Calls `fn` with true when the flow opens and false when it fails. Gives the function that stops the calls. Why: the router shows the TAP link without a poll of its own. */
export function onTapLink(listener: (online: boolean) => void): () => void { linkListeners.add(listener); return () => linkListeners.delete(listener); }
/** Tells each link listener the TAP's state. A listener that throws does not stop the others. */
const link = (online: boolean) => linkListeners.forEach((listener) => { try { listener(online); } catch { /* the listener's own fault */ } });
/**
 * The TAPs without a flow (older, or the flow failed), and when to try the flow again. Until then, each GET goes alone.
 *
 * Why: the page must always try again (user, 2026-12-10: "it should always be hunting … if the tab is online try for
 * it"). local-network.ts clears it when the tab comes back online or into view.
 */
export const noFlow = new Map<string, number>();
/** The time before the page tries the flow again on a TAP without one (15 s). */
const NO_FLOW_RETRY_MILLISECONDS = 15000;
/** True when the TAP at `origin` has no flow now. Removes the entry when its retry time has passed. Why: the fetch hook sends such a GET alone. */
export const flowless = (origin: string) => { const retryAt = noFlow.get(origin); if (retryAt && Date.now() > retryAt) noFlow.delete(origin); return noFlow.has(origin); };

/** Makes a Response from an answer. Statuses 204, 205 and 304 get no body. Why: a Response with one of these statuses and a body throws. */
function answer(flowAnswer: Answer): Response {
  const empty = flowAnswer.s === 204 || flowAnswer.s === 205 || flowAnswer.s === 304;
  return new Response(empty ? null : flowAnswer.b, { status: flowAnswer.s, headers: flowAnswer.t ? { 'Content-Type': flowAnswer.t } : {} });
}
/**
 * The steps of the pace at which a want is sent. A want's latest gap is rounded down to one of these steps.
 *
 * Why: the list then changes only when a view's pace changes. A HAR (HTTP (HyperText Transfer Protocol) Archive) of 2026-12-11 showed 436 MB in 63 s: each big
 * answer went 3 to 10 times a second to views that read it each 1.5 s. An answer is now at most one step old when its view asks.
 */
const PACE_STEPS_MILLISECONDS = [100, 250, 500, 1000, 1500, 2000, 3000, 5000, 10000];
/** Rounds a gap down to a step of PACE_STEPS_MS (0 below 100 milliseconds). Why: it gives the pace in the want list. */
const paceOf = (gap: number) => PACE_STEPS_MILLISECONDS.reduce((pace, step) => (gap >= step ? step : pace), 0);
/** The number of steps between two paces (0 counts as the step below 100 milliseconds). Why: a change of 2 or more steps goes at once. */
const stepsApart = (firstStep: number, secondStep: number) => Math.abs(PACE_STEPS_MILLISECONDS.indexOf(firstStep) - PACE_STEPS_MILLISECONDS.indexOf(secondStep));

/**
 * Notes the pace of one ask of target `t`: when it differs from the sent pace, the time since it first differed in the
 * same way. Each ask that goes back to the sent pace starts it again.
 *
 * Why: paceToSend lets a small change go only when every ask held it for PACE_HOLD_MILLISECONDS. The 1 s timer alone would miss
 * the asks between its ticks.
 */
function notePace(flow: Flow, target: string, pace: number, now: number): void {
  const seen = flow.paceSeen.get(target);
  if (flow.sentPace.get(target) === pace) flow.paceSeen.delete(target);
  else if (!seen || seen.pace !== pace) flow.paceSeen.set(target, { pace, at: now });
}
/**
 * Gives the pace to send for target `t`: the new pace when it is 2 or more steps from the sent pace, or when it held
 * for PACE_HOLD_MILLISECONDS (notePace). Else the sent pace.
 *
 * Why: the gap between a view's asks jitters, so its pace flapped between two steps (for example 1000 and 1500 milliseconds), and each
 * flap sent the list again (#78).
 */
function paceToSend(flow: Flow, target: string, pace: number, now: number): number {
  const sent = flow.sentPace.get(target);
  if (sent === undefined || sent === pace || stepsApart(sent, pace) >= 2) return pace;
  const seen = flow.paceSeen.get(target);
  return seen?.pace === pace && now - seen.at >= PACE_HOLD_MILLISECONDS ? pace : sent;
}

/** Tells if the console logs why the want list changed: localStorage `xtm.debug.want` is set. */
function tracesWants(): boolean {
  try { return !!localStorage.getItem('xtm.debug.want'); } catch { return false; }
}
/** Gives what a new want list changes against the sent one. Why: to find what sends POST /api/stream/want (XTM.WBSps.ca#356). */
export function wantChange(sent: ReadonlyMap<string, number>, next: ReadonlyMap<string, number>): { added: string[]; dropped: string[]; paced: string[] } {
  return {
    added: [...next.keys()].filter((target) => !sent.has(target)),
    dropped: [...sent.keys()].filter((target) => !next.has(target)),
    paced: [...next].filter(([target, pace]) => sent.has(target) && sent.get(target) !== pace).map(([target, pace]) => `${target} ${sent.get(target)} to ${pace}`),
  };
}

/**
 * Sends the want list to the TAP, only when it changed: a view came, went or changed its pace.
 *
 * - A new target goes in COALESCE_MILLISECONDS (sendSoon), with the other new targets of that time.
 * - A pace change goes when paceToSend lets it, at most one time each MINOR_HOLD_MILLISECONDS.
 * - A change of drops alone goes at most one time each DROP_HOLD_MILLISECONDS.
 *
 * Why: a POST for each GET is the chatter that the flow removes. It also removes the wants that are idle.
 */
function sendWants(native: typeof fetch, origin: string, flow: Flow): void {
  const now = Date.now();
  for (const [target, asked] of flow.asked) {
    if (now - asked.at <= Math.max(WANT_IDLE_MILLISECONDS, 3 * asked.gap)) continue;
    // The answer stays until the drop is sent: the TAP still sends the target, and only when it changes.
    flow.asked.delete(target); flow.paceSeen.delete(target);
  }
  const want = [...flow.asked.keys()].sort();
  const every: Record<string, number> = {};
  const paces = new Map<string, number>();
  for (const target of want) { const pace = paceToSend(flow, target, flow.asked.get(target)!.pace, now); paces.set(target, pace); if (pace) every[target] = pace; }
  const key = want.map((target) => `${target} ${every[target] ?? 0}`).join('\n');
  if (!flow.open || key === flow.sent) return;
  // No new target: the change waits, so an idle page sends at most one list each 10 s.
  if (flow.sent && want.every((target) => flow.sentPace.has(target))) {
    const dropsOnly = want.every((target) => flow.sentPace.get(target) === paces.get(target));
    if (now - flow.sentAt < (dropsOnly ? DROP_HOLD_MILLISECONDS : MINOR_HOLD_MILLISECONDS)) return;
  }
  if (tracesWants()) console.debug('[want]', JSON.stringify(wantChange(flow.sentPace, paces)));
  flow.sent = key;
  flow.sentAt = now;
  flow.sentPace = paces;
  for (const [target, pace] of paces) if (flow.paceSeen.get(target)?.pace === pace) flow.paceSeen.delete(target);
  for (const target of flow.latest.keys()) if (!paces.has(target)) flow.latest.delete(target);
  for (const target of flow.big.keys()) if (!paces.has(target)) flow.big.delete(target);
  const body = JSON.stringify({ id: flow.id, n: ++flow.sequence, want, every });
  native(`${origin}/api/stream/want`, { method: 'POST', body }).catch(() => { flow.sent = ''; flow.sentPace = new Map(); });
}
/**
 * Sends the want list in COALESCE_MILLISECONDS, once for all the new targets in that time.
 *
 * Why: a view switch adds its targets one by one. Without the wait, each target was its own POST (#78: 12 and 20
 * POSTs in 0.2 s).
 */
function sendSoon(native: typeof fetch, origin: string, flow: Flow): void {
  if (flow.soon) return;
  flow.soon = window.setTimeout(() => { flow.soon = 0; sendWants(native, origin, flow); }, COALESCE_MILLISECONDS);
}
/**
 * Gives the flow of a TAP origin. Opens the flow (an EventSource) when there is none.
 *
 * Why: all GETs to one TAP share one stream. When the stream fails, the page asks the waiting callers the plain way.
 */
function flowFor(native: typeof fetch, Native: typeof EventSource, origin: string): Flow {
  let flow = flows.get(origin);
  if (flow) return flow;
  const newFlow: Flow = { id: Math.random().toString(36).slice(2, 12), eventSource: null, open: false, latest: new Map(), big: new Map(), asked: new Map(), sequence: 0, waiting: new Map(), sent: '', sentPace: new Map(), paceSeen: new Map(), sentAt: 0, soon: 0, timer: 0 };
  flow = newFlow;
  flows.set(origin, newFlow);
  // page=: the Tap lists this tab on the CM444 COMPUTER as one page (page-id.ts, #102).
  // raw=1: the TAP sends each answer's head {p, s, t} on the first line, and the body after it as it is.
  // This file parses only the head. The view that reads the body parses it. An older TAP sends {p, s, t, b} on one line.
  const eventSource = new Native(`${origin}/api/stream/flow?id=${newFlow.id}&raw=1&page=${PAGE_ID}`);
  newFlow.eventSource = eventSource;
  eventSource.onopen = () => { newFlow.open = true; newFlow.sent = ''; newFlow.sentPace = new Map(); sendWants(native, origin, newFlow); link(true); };
  eventSource.onmessage = (messageEvent) => {
    let received: Answer & { p: string; too_big?: boolean };
    const data = String(messageEvent.data), newlineIndex = data.indexOf('\n');
    try { received = newlineIndex < 0 ? JSON.parse(data) : { ...JSON.parse(data.slice(0, newlineIndex)), b: data.slice(newlineIndex + 1) }; } catch { return; }
    // A target that left the page's list but not yet the TAP's list keeps its answer: it can come back.
    if (!newFlow.asked.has(received.p) && !newFlow.sentPace.has(received.p)) return;
    const waiters = newFlow.waiting.get(received.p);
    newFlow.waiting.delete(received.p);
    if (received.too_big) {
      // Too big for the flow: the answer changed. The waiting callers (and the next ask) get it the plain way.
      newFlow.latest.delete(received.p);
      newFlow.big.set(received.p, { changeCount: (newFlow.big.get(received.p)?.changeCount ?? 0) + 1 });
      waiters?.forEach((waiter) => bigAnswer(native, origin, newFlow, received.p).then(waiter.resolve, waiter.reject));
      return;
    }
    newFlow.big.delete(received.p);
    newFlow.latest.set(received.p, received);
    waiters?.forEach((waiter) => waiter.resolve(answer(received)));
  };
  eventSource.onerror = () => {
    // The TAP stopped, or it has no flow. Drop the flow and ask the waiting callers the plain way.
    // The next GET opens a new flow.
    eventSource.close();
    if (newFlow.open) link(false);
    clearInterval(newFlow.timer);
    clearTimeout(newFlow.soon);
    flows.delete(origin);
    if (!newFlow.open) noFlow.set(origin, Date.now() + NO_FLOW_RETRY_MILLISECONDS);
    for (const [target, waiters] of newFlow.waiting) waiters.forEach((waiter) => plainQueued(native, origin + target).then(waiter.resolve, waiter.reject));
    newFlow.waiting.clear();
  };
  newFlow.timer = window.setInterval(() => sendWants(native, origin, newFlow), 1000);
  return newFlow;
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
  let asking = plainAsks.get(href);
  if (!asking) {
    asking = native(href, { cache: 'no-store' }).then(async (response) => ({ s: response.status, b: await response.text(), t: response.headers.get('Content-Type') ?? '' } as Answer));
    plainAsks.set(href, asking);
    const done = () => { plainAsks.delete(href); };
    asking.then(done, done);
  }
  return asking.then(answer);
}
/**
 * Gives the answer of a target too big for the flow: its plain answer for the latest change, asked one time.
 *
 * Why: the flow sends a big answer's head alone (FLOW_MAX_BYTES in the TAP's stream.rs). The plain way brings it
 * only when a view asks, and only one time for each change, not ten times a second into every flow (XTM #42).
 */
function bigAnswer(native: typeof fetch, origin: string, flow: Flow, target: string): Promise<Response> {
  const bigEntry = flow.big.get(target);
  if (bigEntry?.plainAnswer) return Promise.resolve(answer(bigEntry.plainAnswer));
  const changeCount = bigEntry?.changeCount ?? 0;
  return plainOnce(native, origin + target).then(async (response) => {
    const plainAnswer: Answer = { s: response.status, b: await response.clone().text(), t: response.headers.get('Content-Type') ?? '' };
    const now = flow.big.get(target);
    if (now && now.changeCount === changeCount) now.plainAnswer = plainAnswer;
    return response;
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
    const earlyResponse = early?.();
    if (earlyResponse) return earlyResponse;
    if (!still()) throw new DOMException('Aborted', 'AbortError');
    return plainOnce(native, href);
  });
  plainLine.set(origin, turn.catch(() => undefined));
  return turn;
}

/**
 * Answers a GET to the TAP from the flow: with the latest answer, or with the first answer when it comes.
 *
 * Why: the fetch hook in local-network.ts calls it for each plain GET. After FLOW_WAIT_MILLISECONDS without an answer, it asks
 * the plain way. An abort of the caller stops the wait; the want stays, and its answer is kept for the next ask.
 */
export function fromFlow(native: typeof fetch, Native: typeof EventSource, url: URL, signal?: AbortSignal | null): Promise<Response> {
  const origin = url.origin, target = url.pathname + url.search;
  const flow = flowFor(native, Native, origin);
  const previousAsk = flow.asked.get(target), now = Date.now();
  const isNew = !previousAsk;
  const last = previousAsk?.at ?? lastAsk.get(origin + target);
  if (last) gaps.set(origin + target, Math.max(gaps.get(origin + target) ?? 0, Math.min(60000, now - last)));
  lastAsk.set(origin + target, now);
  const pace = last ? paceOf(now - last) : 0;
  flow.asked.set(target, { at: now, gap: gaps.get(origin + target) ?? 0, pace });
  notePace(flow, target, pace, now);
  // A newer cursor (?since=N) removes the older cursors of its path that nobody waits on. The view moved on.
  // An old since=0 is sent again whole at each change, and it is the heaviest answer of the TAP (/api/is07, 3.4 MB).
  const since = Number(url.searchParams.get('since'));
  if (url.searchParams.has('since') && Number.isFinite(since)) {
    for (const askedTarget of [...flow.asked.keys()]) {
      if (askedTarget === target || flow.waiting.get(askedTarget)?.length) continue;
      const askedUrl = new URL(askedTarget, origin);
      if (askedUrl.pathname !== url.pathname || !askedUrl.searchParams.has('since') || !(Number(askedUrl.searchParams.get('since')) < since)) continue;
      flow.asked.delete(askedTarget); flow.latest.delete(askedTarget); flow.big.delete(askedTarget);
    }
  }
  const latestAnswer = flow.latest.get(target);
  if (latestAnswer) return Promise.resolve(answer(latestAnswer));
  if (flow.big.has(target)) return bigAnswer(native, origin, flow, target);
  return new Promise((resolve, reject) => {
    const waiter: Waiter = { resolve, reject };
    // The caller's own time-out stops the wait. The want stays, and its answer is kept for the next ask.
    signal?.addEventListener('abort', () => {
      flow.waiting.set(target, (flow.waiting.get(target) ?? []).filter((other) => other !== waiter));
      reject(new DOMException('Aborted', 'AbortError'));
    }, { once: true });
    flow.waiting.set(target, [...(flow.waiting.get(target) ?? []), waiter]);
    if (isNew) sendSoon(native, origin, flow);
    setTimeout(() => {
      const waiters = flow.waiting.get(target);
      if (!waiters?.includes(waiter)) return;
      flow.waiting.set(target, waiters.filter((other) => other !== waiter));
      // In line behind the other plain asks. When its turn comes, an answer that the flow brought meanwhile wins,
      // and a caller that gave up (abort) asks nothing.
      const early = () => { const broughtAnswer = flow.latest.get(target); return broughtAnswer ? answer(broughtAnswer) : null; };
      plainQueued(native, url.href, () => !signal?.aborted, early).then(resolve, reject);
    }, FLOW_WAIT_MILLISECONDS);
  });
}
