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
 * Why: before #87 a look each 3 seconds ran over the whole page with getBoundingClientRect (up to 243 milliseconds a look), and slot
 * B was a copy of slot A. Runs SUB MODULE - NMOS-BCP-008.WBSps.ca/web/rack-report.ts in jsdom, with a fake IntersectionObserver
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
const domWindow = dom.window;
globalThis.window = domWindow;
globalThis.document = domWindow.document;
globalThis.location = domWindow.location;
globalThis.Element = domWindow.Element;
globalThis.HTMLElement = domWindow.HTMLElement;
globalThis.Event = domWindow.Event;
globalThis.CustomEvent = domWindow.CustomEvent;

// The fake observer: every element shows, except those of the hidden stage (display: none does not intersect).
class FakeIO {
  constructor(callback) { this.fn = callback; }
  observe(element) { queueMicrotask(() => this.fn([{ target: element, isIntersecting: !element.closest('#echoStage') }])); }
  unobserve() {}
}
globalThis.IntersectionObserver = FakeIO;
// No layout may be read
let layout = 0;
domWindow.Element.prototype.getBoundingClientRect = function () { layout++; return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; };
Object.defineProperty(domWindow.HTMLElement.prototype, 'offsetParent', { get() { layout++; return null; } });
// The fake fetch: keeps each body
const posts = [];
globalThis.fetch = async (url, requestOptions) => { posts.push(JSON.parse(requestOptions.body).rack); return { ok: true }; };

const out = await build({ input: 'SUB MODULE - NMOS-BCP-008.WBSps.ca/web/rack-report.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const { startRackReport } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };
/** Waits the given milliseconds. */
const wait = (milliseconds) => new Promise((wake) => setTimeout(wake, milliseconds));
/** Gives the last report of a slot. */
const lastOf = (slot) => posts.filter((post) => post.slot === slot).at(-1);
/**
 * Waits until `ok()` holds and no report came for 400 milliseconds, at most 10 seconds. Why: a fixed 800 milliseconds was too short on a busy
 * machine (the deploy runs its checks side by side), and the test failed with nothing wrong.
 */
const settle = async (ok) => {
  const startedAt = Date.now();
  let postCount = -1;
  while (Date.now() - startedAt < 10_000) {
    if (ok() && posts.length === postCount) return;
    postCount = posts.length;
    await wait(400);
  }
};

startRackReport();
await settle(() => lastOf('A')?.modules === 3 && lastOf('B')?.modules === 2); // the first look, the observer's answers, the look after them
const firstSlotReport = lastOf('A'), secondSlotReport = lastOf('B');
check(firstSlotReport?.name === 'FADERS' && firstSlotReport?.modules === 3, `scope: slot A = FADERS, 3 modules (is ${JSON.stringify(firstSlotReport)})`);
check(secondSlotReport?.name === 'INTERCOM' && secondSlotReport?.modules === 2, `scope: slot B = INTERCOM, 2 modules (is ${JSON.stringify(secondSlotReport)})`);
check(layout === 0, `layout: no getBoundingClientRect / offsetParent (read ${layout} times)`);

const postCount = posts.length;
await wait(1000);
check(posts.length === postCount, `quiet: no report with no change (${posts.length - postCount} sent)`);

// A dot alarm comes on FADER 3, as setDotAlarm does it
const screen = document.querySelector('#fadersStage .scr');
screen.dataset.dmAlarm = 'NO SIGNAL: input 3';
domWindow.dispatchEvent(new domWindow.CustomEvent('dm-alarm', { detail: screen }));
await settle(() => lastOf('A')?.alarms?.length > 0);
const firstSlotReportAgain = lastOf('A');
check(firstSlotReportAgain?.alarms?.[0] === 'FADER 3: NO SIGNAL: input 3', `alarm: the alarm and its module are sent (is ${JSON.stringify(firstSlotReportAgain?.alarms)})`);
check(lastOf('B')?.alarms?.length === 0, 'alarm: slot B has no alarm');
check(layout === 0, `layout: still none after the alarm (read ${layout} times)`);

console.log(bad ? `${bad} fault(s)` : 'rack report: scope, layout, alarm, quiet OK');
process.exit(bad ? 1 : 0);
