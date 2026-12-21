#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-clock-popup.mjs: checks that the clock window connects its keys once (#94).
 *
 *   sweep   after `initialise()` at start and the first open, and after 4 opens, one click on SWEEP changes the label once
 *   close   one click on the close key closes the window, and the next open shows it again
 *   new     a new overlay (the old one removed) gets its listeners
 *
 * Why: `initialise()` runs at start and at each open. Before #94, each run added a second set of listeners, so one click on
 * SWEEP toggled twice and the mode did not change. Runs src/time/clock-popup.ts in jsdom.
 *
 * Usage: node tools/check-clock-popup.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const globalName of ['window', 'document', 'Node', 'HTMLElement', 'requestAnimationFrame', 'cancelAnimationFrame', 'location', 'history']) globalThis[globalName] = dom.window[globalName];
// jsdom has no ResizeObserver: the window opens on the desk clock (2026-12-21), whose Leitch stage fits itself with one;
// here nothing is laid out, so an observer that never fires is enough
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const out = await build({ input: 'src/time/clock-popup.ts', write: false, external: [/Studio-Clock\.WBSps\.ca\/web$/], // the Leitch faces load on a pick, not in this check
   output: { format: 'esm' }, logLevel: 'silent' });
const { ClockModalController } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };
/** Clicks an element of the overlay by id. */
const click = (id) => document.getElementById(id).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));

const controller = new ClockModalController();
const mode = () => document.getElementById('btnClockMode').textContent;
/** Clicks SWEEP twice and checks one change for each click. */
const sweepTwice = (when) => {
  check(mode() === 'SWEEP', `sweep ${when}: starts SWEEP (is ${mode()})`);
  click('btnClockMode');
  check(mode() === 'QUARTZ', `sweep ${when}: one click gives QUARTZ (is ${mode()})`);
  click('btnClockMode');
  check(mode() === 'SWEEP', `sweep ${when}: second click gives SWEEP (is ${mode()})`);
};

// sweep: `initialise()` at start, then the first open (2 runs of `initialise()`), then 3 more opens (an odd count hid the fault)
controller.initialise();
controller.open();
sweepTwice('after the first open');
for (let round = 0; round < 3; round++) { controller.close(); controller.open(); }
sweepTwice('after 4 opens');

// close: one click closes, the next open shows
const overlay = () => document.getElementById('clockModalOverlay');
click('btnCloseClockModal');
check(overlay().style.display === 'none', 'close: the close key hides the window');
controller.open();
check(overlay().style.display === 'flex', 'close: the next open shows the window');
controller.close();

// new: a new overlay gets its listeners
overlay().remove();
controller.open();
click('btnClockMode');
check(mode() === 'QUARTZ', `new: SWEEP works on a new overlay (is ${mode()})`);
controller.close();

if (bad) { console.log(`check-clock-popup: ${bad} fault(s)`); process.exit(1); }
console.log('check-clock-popup: OK (sweep, close, new)');
process.exit(0);
