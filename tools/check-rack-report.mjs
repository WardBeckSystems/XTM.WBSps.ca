#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-rack-report.mjs: checks that the BCP-008 rack report counts only in the stage of each slot, reads no layout
 * and looks again only after a change (#87).
 *
 *   scope    slot A and slot B give the counts of their own stage; a hidden stage counts nothing
 *   layout   no getBoundingClientRect and no offsetParent during a look
 *   alarm    a dm-alarm event sends a new report with the alarm and its module
 *   quiet    with no change, the page sends nothing (the keep-alive is 10 s)
 *
 * Why: before #87 a look each 3 s ran over the whole page with getBoundingClientRect (up to 243 ms a look), and slot
 * B was a copy of slot A. Runs NMOS-BCP-008.WBSps.ca/web/rack-report.ts in jsdom, with a fake IntersectionObserver
 * and a fake fetch (nothing goes to the Tap).
 *
 * Usage: node tools/check-rack-report.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM(`<!doctype html><body>
  <button class="footer-view-btn active" data-view="faders"><span class="footer-view-name">FADERS</span></button>
  <button class="footer-view-btn active-b" data-view="coms"><span class="footer-view-name">INTERCOM</span></button>
  <div id="fadersStage" data-rack-slot="A">
    <div class="m"><div class="wbs-mod-does">FADER 1</div></div>
    <div class="m"><div class="wbs-mod-does">FADER 2</div></div>
    <div class="m"><span class="scr"></span><div class="wbs-mod-does">FADER 3</div></div>
  </div>
  <div id="comsStage" data-rack-slot="B">
    <div class="m"><div class="wbs-mod-does">LINE 1</div></div>
    <div class="m"><div class="wbs-mod-does">LINE 2</div></div>
  </div>
  <div id="echoStage" style="display:none">
    ${'<div class="m"><div class="wbs-mod-does">ECHO</div></div>'.repeat(5)}
  </div>
</body>`, { url: 'http://localhost:5173/', pretendToBeVisual: true });
const w = dom.window;
globalThis.window = w;
globalThis.document = w.document;
globalThis.location = w.location;
globalThis.Element = w.Element;
globalThis.HTMLElement = w.HTMLElement;
globalThis.Event = w.Event;
globalThis.CustomEvent = w.CustomEvent;

// The fake observer: every element shows, except those of the hidden stage (display: none does not intersect).
class FakeIO {
  constructor(fn) { this.fn = fn; }
  observe(el) { queueMicrotask(() => this.fn([{ target: el, isIntersecting: !el.closest('#echoStage') }])); }
  unobserve() {}
}
globalThis.IntersectionObserver = FakeIO;
// No layout may be read
let layout = 0;
w.Element.prototype.getBoundingClientRect = function () { layout++; return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; };
Object.defineProperty(w.HTMLElement.prototype, 'offsetParent', { get() { layout++; return null; } });
// The fake fetch: keeps each body
const posts = [];
globalThis.fetch = async (url, init) => { posts.push(JSON.parse(init.body).rack); return { ok: true }; };

const out = await build({ input: 'NMOS-BCP-008.WBSps.ca/web/rack-report.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const { startRackReport } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };
/** Waits ms milliseconds. */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Gives the last report of a slot. */
const lastOf = (slot) => posts.filter((p) => p.slot === slot).at(-1);
/**
 * Waits until `ok()` holds and no report came for 400 ms, at most 10 s. Why: a fixed 800 ms was too short on a busy
 * machine (the deploy runs its checks side by side), and the test failed with nothing wrong.
 */
const settle = async (ok) => {
  const t0 = Date.now();
  let n = -1;
  while (Date.now() - t0 < 10_000) {
    if (ok() && posts.length === n) return;
    n = posts.length;
    await wait(400);
  }
};

startRackReport();
await settle(() => lastOf('A')?.modules === 3 && lastOf('B')?.modules === 2); // the first look, the observer's answers, the look after them
const a = lastOf('A'), b = lastOf('B');
check(a?.name === 'FADERS' && a?.modules === 3, `scope: slot A = FADERS, 3 modules (is ${JSON.stringify(a)})`);
check(b?.name === 'INTERCOM' && b?.modules === 2, `scope: slot B = INTERCOM, 2 modules (is ${JSON.stringify(b)})`);
check(layout === 0, `layout: no getBoundingClientRect / offsetParent (read ${layout} times)`);

const n = posts.length;
await wait(1000);
check(posts.length === n, `quiet: no report with no change (${posts.length - n} sent)`);

// A dot alarm comes on FADER 3, as setDotAlarm does it
const scr = document.querySelector('#fadersStage .scr');
scr.dataset.dmAlarm = 'NO SIGNAL: input 3';
w.dispatchEvent(new w.CustomEvent('dm-alarm', { detail: scr }));
await settle(() => lastOf('A')?.alarms?.length > 0);
const a2 = lastOf('A');
check(a2?.alarms?.[0] === 'FADER 3: NO SIGNAL: input 3', `alarm: the alarm and its module are sent (is ${JSON.stringify(a2?.alarms)})`);
check(lastOf('B')?.alarms?.length === 0, 'alarm: slot B has no alarm');
check(layout === 0, `layout: still none after the alarm (read ${layout} times)`);

console.log(bad ? `${bad} fault(s)` : 'rack report: scope, layout, alarm, quiet OK');
process.exit(bad ? 1 : 0);
