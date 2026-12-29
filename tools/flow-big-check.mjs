#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Checks two jobs of src/core/tap-flow.ts on a virtual clock, with no TAP and no browser: an answer too big for the
 * flow, and the plain asks after a slow flow.
 *
 * What: it loads tap-flow.ts (Node strips its types) with a fake clock, a fake EventSource and a fake fetch. Then:
 * - the flow sends a target's head alone (too_big). The waiting caller gets the plain answer; the next asks get the
 *   same answer with no new request; after the next too_big, one new plain request.
 * - the flow does not answer 6 targets in FLOW_WAIT_MS. Their plain asks go one at a time, never two at once.
 * It exits with 1 when a check fails.
 *
 * Why: issue #42 (2026-12-12): whole-state answers of 0.3-2.5 MB went into the flow at each change (0.94 MB/s), and
 * at FLOW_WAIT_MS every waiter fell back at the same moment.
 *
 * Usage: node tools/flow-big-check.mjs
 */
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(decodeURIComponent(new URL(import.meta.url).pathname)), '..');
const flush = globalThis.setImmediate;

// The virtual clock. tap-flow.ts reads Date.now and sets timers; this clock owns both.
let now = 1_000_000;
const timers = new Map();
let nextId = 1;
Date.now = () => now;
globalThis.setTimeout = (callback, milliseconds = 0) => { const id = nextId++; timers.set(id, { at: now + milliseconds, callback }); return id; };
globalThis.setInterval = (callback, milliseconds) => { const id = nextId++; timers.set(id, { at: now + milliseconds, callback, every: milliseconds }); return id; };
globalThis.clearTimeout = globalThis.clearInterval = (id) => { timers.delete(id); };
globalThis.window = globalThis;

/** Runs the clock forward `milliseconds`, in steps of 10 milliseconds. Why: each due timer runs, and its promises settle, before the next step. */
async function advance(milliseconds) {
  const end = now + milliseconds;
  while (now < end) {
    now += 10;
    for (const [id, timer] of [...timers]) {
      if (timer.at > now || !timers.has(id)) continue;
      if (timer.every) timer.at += timer.every; else timers.delete(id);
      timer.callback();
    }
    for (let round = 0; round < 5; round++) await new Promise((resolveFlush) => flush(resolveFlush));
  }
}

/** The plain GETs: their paths. Why: the checks count them. */
const gets = [];
/** The plain GETs open now, and the most open at one time. */
let open = 0, most = 0;
/** The body that a plain GET of each path answers with. */
const bodies = new Map();
/** The fake fetch: a want POST is 204; a plain GET takes 300 milliseconds of the clock and answers bodies.get(path). */
const native = async (href, requestOptions) => {
  if (requestOptions?.method === 'POST') return new Response(null, { status: 204 });
  const path = new URL(href).pathname;
  gets.push(path);
  open++; most = Math.max(most, open);
  await new Promise((wake) => setTimeout(wake, 300));
  open--;
  return new Response(bodies.get(path) ?? '{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
};
/** The flows the page opened. Why: the test opens them and sends answers on them. */
const sources = [];
/** The fake EventSource: the test calls onopen and onmessage. */
class FakeES { constructor(url) { this.url = url; sources.push(this); } close() {} }

const { fromFlow } = await import(pathToFileURL(resolve(ROOT, 'src/core/tap-flow.ts')).href);
const ORIGIN = 'http://127.0.0.1:8467';
/** One GET of a view. Gives its body, or null on an error. */
const ask = (path) => fromFlow(native, FakeES, new URL(ORIGIN + path)).then((response) => response.text()).catch(() => null);
/** Sends the head of a too-big answer for `path` on the flow, as the TAP's stream.rs does. */
const tooBig = (path) => sources[0].onmessage?.({ data: JSON.stringify({ p: path, s: 200, t: 'application/json', too_big: true, n: 800000 }) });
let fails = 0;
/** Prints one check. */
const check = (name, ok, detail) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} (${detail})`); if (!ok) fails++; };

// Too big: the waiting caller gets the plain answer.
bodies.set('/api/status', '{"v":1}');
let first = null;
ask('/api/status').then((body) => { first = body; });
sources[0].onopen();
await advance(100);
tooBig('/api/status');
await advance(400);
check('a too_big head brings the plain answer to the waiting caller', first === '{"v":1}' && gets.length === 1, `${first}, ${gets.length} GETs`);
// The next asks of the same change: the kept answer, no request.
let again = null;
ask('/api/status').then((body) => { again = body; });
await advance(50);
check('the next ask of the same change makes no request', again === '{"v":1}' && gets.length === 1, `${again}, ${gets.length} GETs`);
// The next change: one new plain request, shared by two asks.
bodies.set('/api/status', '{"v":2}');
tooBig('/api/status');
const two = [ask('/api/status'), ask('/api/status')];
await advance(400);
const got = await Promise.all(two);
check('a new too_big change is one new request', got.every((body) => body === '{"v":2}') && gets.length === 2, `${got.join(' ')}, ${gets.length} GETs`);

// A slow flow: 6 targets, no answer in FLOW_WAIT_MS. Their plain asks go one at a time.
gets.length = 0; most = 0;
const slow = [];
for (let requestIndex = 0; requestIndex < 6; requestIndex++) slow.push(ask(`/api/slow/${requestIndex}`));
await advance(2500 + 6 * 300 + 500);
const bodiesGot = await Promise.all(slow);
check('six fallbacks: every caller answered', bodiesGot.every((body) => body === '{}'), `${bodiesGot.filter((body) => body === '{}').length} of 6`);
check('six fallbacks go one at a time', most === 1 && gets.length === 6, `max. ${most} open, ${gets.length} GETs`);

process.exit(fails ? 1 : 0);
