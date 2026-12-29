#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-route-undo.mjs: checks the route undo of SUB MODULE - WebRouter/src/web-router.ts (XTM (Ward-Beck XTM console) issue 321).
 *
 *   line         after a route the line on screen names it and has the UNDO key
 *   three steps  three changes are undone in turn, by the key and by Control+Z
 *   held key     a repeating Control+Z takes no second step
 *   changed      an output that something else changed since is not set back, and the line says so
 *   no change    a press that changes nothing adds no step
 *
 * Why: a sighted or touch user never learned that undo exists, and it was one step. Runs the router in jsdom with no
 * Tap (every fetch fails), so only the sound card and the browser tab feed the meters and the speakers.
 *
 * Usage: node tools/check-route-undo.mjs   Exit 1 on any fault.
 */
import { menuCard } from './menu-card-plugin.mjs';
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="router"></div></body>', { pretendToBeVisual: true, url: 'http://xtm.test/' });
for (const globalName of ['window', 'document', 'navigator', 'location', 'localStorage', 'sessionStorage', 'Storage', 'Node', 'Element', 'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'SVGElement', 'MutationObserver', 'CustomEvent', 'Event', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  Object.defineProperty(globalThis, globalName, { value: dom.window[globalName], configurable: true, writable: true });
}
for (const globalName of ['addEventListener', 'removeEventListener', 'dispatchEvent']) globalThis[globalName] = dom.window[globalName].bind(dom.window);
globalThis.__APP_VERSION__ = '0';
globalThis.IntersectionObserver = dom.window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.ResizeObserver = dom.window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.fetch = dom.window.fetch = () => Promise.reject(new TypeError('no Tap in this check'));
// The router warns of each part that the missing Tap leaves out: not faults of this check.
console.warn = console.info = () => {};
dom.window.matchMedia = globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
// jsdom has no layout: every element counts as shown.
dom.window.Element.prototype.getClientRects = () => [{}];
dom.window.Element.prototype.checkVisibility = () => true;

// The list of the placements is made by vite (tools/placement-listing-plugin.mjs); the router does not read it.
const noListing = { name: 'no-listing', resolveId: (source) => (source.startsWith('virtual:') ? `\0${source}` : null), load: (moduleName) => (moduleName.startsWith('\0virtual:') ? 'export default {};' : null) };
const out = await build({ input: 'SUB MODULE - WebRouter/src/web-router.ts', plugins: [noListing, menuCard()], write: false, output: { format: 'esm', codeSplitting: false }, moduleTypes: { '.css': 'empty', '.svg': 'dataurl' }, logLevel: 'silent' });
const { WebRouter } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };

const router = new WebRouter(document.getElementById('router'));
router.mount();
/** The rows of the two inputs that need no Tap, and the columns of the two first meter inputs. */
const SOUND_CARD = 0, BROWSER_TAB = 1, METER_1 = 0, METER_2 = 1;
/** Gives the row that feeds output `column`, or -1. */
const fed = (column) => router.matrix.findIndex((matrixRow) => matrixRow[column]);
/** Gives the two meter columns as text. */
const routes = () => `${fed(METER_1)},${fed(METER_2)}`;
/** Gives the words of the line on screen. */
const said = () => document.querySelector('.rewindle-line span')?.textContent ?? '';
/** Gives the UNDO key of the line, when it shows. */
const undoKey = () => document.querySelector('.rewindle-line:not([hidden]) .rewindle-key');
/** Clicks the crosspoint of input `row` on output `column`. */
const route = (row, column) => document.querySelector(`#router button[data-row="${row}"][data-col="${column}"]`).click();
/** Presses Control+Z (more: other fields of the key event). */
const press = (more = {}) => document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true, ...more }));

// Start from two known routes; then three changes by hand.
router.toggleCrosspoint(SOUND_CARD, METER_1);
if (fed(METER_1) !== SOUND_CARD) router.toggleCrosspoint(SOUND_CARD, METER_1);
if (fed(METER_2) >= 0) router.toggleCrosspoint(fed(METER_2), METER_2);
const start = routes();
route(BROWSER_TAB, METER_1);
const first = routes();
check(/to .+: routed$/.test(said()) && !!undoKey(), `after a route the line and the key show (line "${said()}")`);
check(undoKey()?.closest('[aria-hidden="true"]') === null, 'the key is not hidden from a screen reader');
route(SOUND_CARD, METER_2);
const second = routes();
route(BROWSER_TAB, METER_2);
check(routes() === '1,1' && first === '1,-1' && second === '1,0', `three changes: ${start} ${first} ${second} ${routes()}`);

undoKey()?.click();
check(routes() === second && said().startsWith('UNDONE') && !!undoKey(), `undo 1 by the key: ${routes()}, line "${said()}"`);
press({ repeat: true });
check(routes() === second, `a held key takes no step: ${routes()}`);
press();
check(routes() === first, `undo 2 by Control+Z: ${routes()}`);
undoKey()?.click();
check(routes() === start, `undo 3 by the key: ${routes()}, want ${start}`);
check(!undoKey(), 'no key when there is no more to undo');

// A change by something else (a preset, another page) is not overwritten.
route(BROWSER_TAB, METER_1);
router.toggleCrosspoint(SOUND_CARD, METER_1);
press();
check(fed(METER_1) === SOUND_CARD && said().startsWith('NOT UNDONE'), `changed since: ${routes()}, line "${said()}"`);
check(!undoKey(), 'changed since: the step is dropped');

// A press on a lit crosspoint changes nothing and adds no step.
route(SOUND_CARD, METER_1);
press();
check(fed(METER_1) === SOUND_CARD, `a lit crosspoint adds no step: ${routes()}`);

// Each route by hand, and each undo of one, is in the list of recent changes (XTM (Ward-Beck XTM console) issue 328).
const listed = JSON.parse(sessionStorage.getItem('xtm.recent.changes') ?? '[]');
check(listed.length > 0 && listed.every((entry) => entry.label.startsWith('ROUTE · ') && entry.at > 0 && entry.from !== entry.to), `the routes are in the recent changes: ${JSON.stringify(listed[0])}`);

console.log(bad ? `${bad} fault(s)` : 'check-route-undo: all passed');
process.exit(bad ? 1 : 0);
