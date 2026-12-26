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
 * Why: a trace showed the old 300 milliseconds poll over every picker of the page (hundreds, almost all in hidden views) at
 * 6-8 milliseconds each time. Runs the file in Node with jsdom, a fake IntersectionObserver and a fake setInterval (no browser).
 *
 * Usage: node tools/check-dot-select-lazy.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';
import { placementListing } from './placement-listing-plugin.mjs';
import { menuCard } from './menu-card-plugin.mjs';

const dom = new JSDOM('<!DOCTYPE html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
const domWindow = dom.window;
for (const globalName of ['window', 'document', 'Element', 'HTMLElement', 'HTMLSelectElement', 'HTMLOptionElement', 'HTMLOptGroupElement', 'Event', 'FocusEvent', 'CustomEvent', 'MutationObserver', 'Node', 'getComputedStyle', 'localStorage', 'navigator', 'location', 'history', 'addEventListener', 'innerWidth', 'innerHeight']) {
  Object.defineProperty(globalThis, globalName, { value: globalName === 'window' ? domWindow : domWindow[globalName], configurable: true, writable: true });
}

// The fake observer: show(element, on) tells each observer of the element that it came on screen or went.
const observed = new Map();
domWindow.IntersectionObserver = globalThis.IntersectionObserver = class {
  constructor(callback) { this.callback = callback; }
  observe(element) { observed.set(element, this); }
  unobserve(element) { observed.delete(element); }
  disconnect() {}
};
/** Tells the observer of the element that it is on screen (on) or not. */
const show = (element, on) => { const observer = observed.get(element); if (observer) observer.callback([{ target: element, isIntersecting: on }]); };

// The fake interval: the timers are kept; poll() runs each one one time.
const timers = new Map();
let nextId = 1;
domWindow.setInterval = (callback) => { const id = nextId++; timers.set(id, callback); return id; };
domWindow.clearInterval = (id) => { timers.delete(id); };
/** Runs each running interval one time. */
const poll = () => timers.forEach((callback) => callback());

// What the build of the page gives the file's imports: the light list of the places (virtual:placement-listing), and no
// stylesheet (src/app/view-wait.ts imports one; jsdom has no layout, and rolldown bundles no CSS (Cascading Style Sheets)). One file: no chunks to import.
const noCss = { name: 'no-css', load: (id) => (id.endsWith('.css') ? { code: '', moduleType: 'js' } : null) };
const out = await build({ input: 'src/views/xtm/lib/dot-select.ts', plugins: [placementListing(process.cwd()), menuCard(), noCss], write: false, output: { format: 'esm', codeSplitting: false }, logLevel: 'silent' });
const { initialiseDotSelects, setSelect } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } else console.log(`ok   ${what}`); };
/** Lets the MutationObserver run. */
const settle = () => new Promise((wake) => setTimeout(wake, 0));

const unit = document.createElement('div');
unit.className = 'routing-unit';
unit.innerHTML = ['a', 'b'].map((name) => `<span class="${name}"><select aria-label="${name}"><option value="1">ONE</option><option value="2">TWO</option></select></span>`).join('');
document.body.appendChild(unit);
initialiseDotSelects();
const [firstSelect, secondSelect] = Array.from(unit.querySelectorAll('select'));
const firstScreen = firstSelect.nextElementSibling, secondScreen = secondSelect.nextElementSibling;

check(firstScreen?.classList.contains('dm-select') && firstScreen.dataset.dm === 'ONE', `upgrade: each picker gets a red screen (A shows ${firstScreen?.dataset.dm})`);
check(timers.size === 0, `idle: no picker on screen, no poll (${timers.size} running)`);

show(firstScreen, true);
check(timers.size === 1, `follow: a picker on screen starts one poll (${timers.size} running)`);
firstSelect.value = '2';
secondSelect.value = '2';
poll();
check(firstScreen.dataset.dm === 'TWO', `follow: the shown picker follows its value at the next poll (shows ${firstScreen.dataset.dm})`);
check(secondScreen.dataset.dm === 'ONE', `hidden: the picker off screen is not drawn (shows ${secondScreen.dataset.dm})`);
show(secondScreen, true);
check(secondScreen.dataset.dm === 'TWO' && timers.size === 1, `hidden: it is drawn when it comes on screen (shows ${secondScreen.dataset.dm}, ${timers.size} poll)`);

setSelect(firstSelect, '1');
check(firstScreen.dataset.dm === 'ONE' && firstSelect.value === '1', `setSelect: the screen follows at once (shows ${firstScreen.dataset.dm})`);

show(secondScreen, false);
check(timers.size === 1, `stop: one picker still on screen, the poll runs (${timers.size} running)`);
unit.querySelector('.a').remove();
await settle();
check(!observed.has(firstScreen), 'forget: a removed screen is no longer watched');
check(timers.size === 0, `stop: the last picker on screen went, the poll stopped (${timers.size} running)`);

console.log(bad ? `check-dot-select-lazy: ${bad} fault(s)` : 'check-dot-select-lazy: PASS');
process.exit(bad ? 1 : 0);
