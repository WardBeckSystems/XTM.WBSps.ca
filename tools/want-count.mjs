#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Counts the POST /api/stream/want of src/core/tap-flow.ts on a virtual clock, with no TAP and no browser.
 *
 * What: it loads tap-flow.ts (Node strips its types) with a fake clock, a fake EventSource and a fake fetch. Then it
 * plays a launch, a view switch, steady polls with a jittered gap, and a view that goes off screen. It counts the want
 * POSTs and checks the budget of issue #78. It exits with 1 when a check fails.
 *
 * Why: issue #78 (2026-12-12): the page sent the want list 1.09 times each second, half of all its requests. The budget:
 * at most 3 want POSTs in the first 10 seconds, at most 1 in each 10 seconds when idle, and one POST for a burst of new targets.
 *
 * Usage: node tools/want-count.mjs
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
    await new Promise((resolveFlush) => flush(resolveFlush));
  }
}

/** The want POSTs: the time and the list of each. */
const posts = [];
/** The fake fetch: it counts the want POSTs, and answers a plain GET with {}. */
const native = async (href, requestOptions) => {
  if (String(href).endsWith('/api/stream/want')) { posts.push({ at: now, ...JSON.parse(requestOptions.body) }); return new Response(null, { status: 204 }); }
  return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
};
/** The flows the page opened. Why: the test opens them and sends answers on them. */
const sources = [];
/** The fake EventSource: the test calls onopen and onmessage. */
class FakeES { constructor(url) { this.url = url; sources.push(this); } close() {} }

const { fromFlow } = await import(pathToFileURL(resolve(ROOT, 'src/core/tap-flow.ts')).href);
const ORIGIN = 'http://127.0.0.1:8467';
const startedAt = now;
/** One GET of a view. The flow answers each new target at once, as the TAP does. */
const ask = (path) => {
  const pending = fromFlow(native, FakeES, new URL(ORIGIN + path)).catch(() => null);
  return pending;
};
/** Sends the TAP's answer for `path` on the flow. */
const answer = (path) => sources[0].onmessage?.({ data: JSON.stringify({ p: path, s: 200, t: 'application/json', b: '{}' }) });
const between = (from, to) => posts.filter((post) => post.at >= from && post.at < to).length;
let fails = 0;
/** Prints one check. Why: the output reads as the budget. */
const check = (name, ok, detail) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} (${detail})`); if (!ok) fails++; };

// Launch: the first view asks 4 targets, the flow opens, then 30 more targets come in one view switch.
const views = [];
for (let viewIndex = 0; viewIndex < 4; viewIndex++) views.push(`/api/launch/${viewIndex}`);
views.forEach(ask);
sources[0].onopen();
views.forEach(answer);
await advance(200);
const burst = [];
for (let burstIndex = 0; burstIndex < 30; burstIndex++) burst.push(`/api/switch/${burstIndex}`);
const before = posts.length;
burst.forEach(ask);
await advance(200);
burst.forEach(answer);
check('a burst of 30 new targets is one POST', posts.length - before === 1, `${posts.length - before} POSTs`);
check('the burst list carries all 30', burst.every((target) => posts.at(-1).want.includes(target)), `${posts.at(-1).want.length} targets`);

// Steady use: each target polled with a gap that jitters between 1000 and 1600 milliseconds (its pace flaps between 2 steps).
const polled = [...views, ...burst];
const nextAsk = new Map(polled.map((target) => [target, now + 1000]));
let randomSeed = 7;
const jitter = () => { randomSeed = (randomSeed * 1103515245 + 12345) % 2147483648; return 1000 + (randomSeed % 600); };
/** Polls the targets in `set` until `until`. */
async function poll(set, until) {
  while (now < until) {
    for (const target of set) if (now >= nextAsk.get(target)) { ask(target); nextAsk.set(target, now + jitter()); }
    await advance(10);
  }
}
await poll(polled, startedAt + 10_000);
check('max. 3 want POSTs in the first 10 s', between(startedAt, startedAt + 10_000) <= 3, `${between(startedAt, startedAt + 10_000)} POSTs`);
await poll(polled, startedAt + 70_000);
const steady = between(startedAt + 10_000, startedAt + 70_000);
check('steady polls with jitter: max. 1 POST in each 10 s', steady <= 6, `${steady} POSTs in 60 s`);

// A view goes off screen: its 30 targets stop. The drop must reach the TAP, once, within about 20 s.
const dropFrom = now;
await poll(views, dropFrom + 8_000);
// One of them comes back while its drop waits: the TAP still has it, so its kept answer comes at once, with no POST.
let back = false;
const sentBefore = posts.length;
ask(burst[0]).then((response) => { back = !!response; });
await advance(20);
check('a target back before its drop went gets its answer at once', back && posts.length === sentBefore, `answered ${back}, ${posts.length - sentBefore} POSTs`);
await poll(views, dropFrom + 30_000);
// A pace change that held 5 s can go in this time too; a drop is a POST with a shorter list than the one before it.
const drops = posts.filter((post, postIndex) => post.at >= dropFrom && postIndex > 0 && post.want.length < posts[postIndex - 1].want.length);
check('a drop is sent once', drops.length === 1, `${drops.length} POSTs, ${drops.map((drop) => drop.at - dropFrom).join(', ')} ms after the view left`);
// burst[0] stays: its last gap (8 s) makes it a slow poll, which keeps its place for 3 gaps.
check('the drop reached the TAP', drops.length > 0 && drops.at(-1).want.every((target) => views.includes(target) || target === burst[0]), `${drops.at(-1)?.want.length} targets left`);

// Idle: only the launch view polls on.
const idleFrom = now;
await poll(views, idleFrom + 30_000);
const idle = between(idleFrom, idleFrom + 30_000);
check('idle: max. 1 POST in each 10 s', idle <= 3, `${idle} POSTs in 30 s`);

console.log(`${posts.length} want POSTs in ${((now - startedAt) / 1000).toFixed(0)} s`);
process.exit(fails ? 1 : 0);
