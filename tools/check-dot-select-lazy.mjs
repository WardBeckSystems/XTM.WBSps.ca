#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-dot-select-lazy.mjs: checks that the red pickers of src/views/xtm/lib/dot-select.ts are lazy (#81).
 *
 *   idle      no picker on screen: no poll runs
 *   follow    a picker on screen follows a value that its view set without an event, at the next poll
 *   hidden    a picker off screen is not drawn; it is drawn when it comes on screen
 *   setSelect writes the screen at once, without the poll
 *   stop      when the last picker on screen goes, the poll stops
 *   forget    a removed screen is no longer watched
 *
 * Why: a trace showed the old 300 ms poll over every picker of the page (hundreds, almost all in hidden views) at
 * 6-8 ms each time. Runs the file in Node with jsdom, a fake IntersectionObserver and a fake setInterval (no browser).
 *
 * Usage: node tools/check-dot-select-lazy.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';
import { placementListing } from './placement-listing-plugin.mjs';

const dom = new JSDOM('<!DOCTYPE html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
const w = dom.window;
for (const k of ['window', 'document', 'Element', 'HTMLElement', 'HTMLSelectElement', 'HTMLOptionElement', 'HTMLOptGroupElement', 'Event', 'FocusEvent', 'CustomEvent', 'MutationObserver', 'Node', 'getComputedStyle', 'localStorage', 'navigator', 'location', 'history', 'addEventListener', 'innerWidth', 'innerHeight']) {
  Object.defineProperty(globalThis, k, { value: k === 'window' ? w : w[k], configurable: true, writable: true });
}

// The fake observer: show(el, on) tells each observer of el that it came on screen or went.
const observed = new Map();
w.IntersectionObserver = globalThis.IntersectionObserver = class {
  constructor(cb) { this.cb = cb; }
  observe(el) { observed.set(el, this); }
  unobserve(el) { observed.delete(el); }
  disconnect() {}
};
/** Tells the observer of el that el is on screen (on) or not. */
const show = (el, on) => { const o = observed.get(el); if (o) o.cb([{ target: el, isIntersecting: on }]); };

// The fake interval: the timers are kept; poll() runs each one one time.
const timers = new Map();
let nextId = 1;
w.setInterval = (fn) => { const id = nextId++; timers.set(id, fn); return id; };
w.clearInterval = (id) => { timers.delete(id); };
/** Runs each running interval one time. */
const poll = () => timers.forEach((fn) => fn());

// What the build of the page gives the file's imports: the light list of the places (virtual:placement-listing), and no
// stylesheet (src/app/view-wait.ts imports one; jsdom has no layout, and rolldown bundles no CSS). One file: no chunks to import.
const noCss = { name: 'no-css', load: (id) => (id.endsWith('.css') ? { code: '', moduleType: 'js' } : null) };
const out = await build({ input: 'src/views/xtm/lib/dot-select.ts', plugins: [placementListing(process.cwd()), noCss], write: false, output: { format: 'esm', codeSplitting: false }, logLevel: 'silent' });
const { initDotSelects, setSelect } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } else console.log(`ok   ${what}`); };
/** Lets the MutationObserver run. */
const settle = () => new Promise((r) => setTimeout(r, 0));

const unit = document.createElement('div');
unit.className = 'routing-unit';
unit.innerHTML = ['a', 'b'].map((n) => `<span class="${n}"><select aria-label="${n}"><option value="1">ONE</option><option value="2">TWO</option></select></span>`).join('');
document.body.appendChild(unit);
initDotSelects();
const [selA, selB] = Array.from(unit.querySelectorAll('select'));
const scrA = selA.nextElementSibling, scrB = selB.nextElementSibling;

check(scrA?.classList.contains('dm-select') && scrA.dataset.dm === 'ONE', `upgrade: each picker gets a red screen (A shows ${scrA?.dataset.dm})`);
check(timers.size === 0, `idle: no picker on screen, no poll (${timers.size} running)`);

show(scrA, true);
check(timers.size === 1, `follow: a picker on screen starts one poll (${timers.size} running)`);
selA.value = '2';
selB.value = '2';
poll();
check(scrA.dataset.dm === 'TWO', `follow: the shown picker follows its value at the next poll (shows ${scrA.dataset.dm})`);
check(scrB.dataset.dm === 'ONE', `hidden: the picker off screen is not drawn (shows ${scrB.dataset.dm})`);
show(scrB, true);
check(scrB.dataset.dm === 'TWO' && timers.size === 1, `hidden: it is drawn when it comes on screen (shows ${scrB.dataset.dm}, ${timers.size} poll)`);

setSelect(selA, '1');
check(scrA.dataset.dm === 'ONE' && selA.value === '1', `setSelect: the screen follows at once (shows ${scrA.dataset.dm})`);

show(scrB, false);
check(timers.size === 1, `stop: one picker still on screen, the poll runs (${timers.size} running)`);
unit.querySelector('.a').remove();
await settle();
check(!observed.has(scrA), 'forget: a removed screen is no longer watched');
check(timers.size === 0, `stop: the last picker on screen went, the poll stopped (${timers.size} running)`);

console.log(bad ? `check-dot-select-lazy: ${bad} fault(s)` : 'check-dot-select-lazy: PASS');
process.exit(bad ? 1 : 0);
