#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-bay-fit.mjs: checks that fitBays finds the pitch in few layouts and skips what does not show (#85).
 *
 *   pitch    a bay that spills gets the largest pitch that fits (fixed parts + rows), MIN_ROW at minimum
 *   layouts  one fit of all bays causes at most 5 forced layouts (before: one for each pixels of each bay)
 *   hidden   the modules of a hidden view are not read and their bay gets no pitch
 *   same     a second fit with no change reads no module height
 *   theme    a new theme fits again: a bay with space again goes back to the pitch of the theme
 *   redraw   a view that draws its bay again gives the new bay the old pitch at once, before a frame (the M419 moved
 *            with every change, 2026-12-31)
 *
 * Why: before #85, fitBays read each module of the page and wrote the pitch one pixels at a time with a layout after each
 * write. Runs src/modules/bay-fit.ts in jsdom. A module's height is a model: fixed pixels + rows × the pitch of its bay.
 *
 * Usage: node tools/check-bay-fit.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body class="theme-a"></body>', { pretendToBeVisual: true });
const domWindow = dom.window;
for (const globalName of ['window', 'document', 'Node', 'HTMLElement', 'MutationObserver', 'requestAnimationFrame', 'cancelAnimationFrame']) globalThis[globalName] = domWindow[globalName];

const FULL = 22;
/** The pitch of a holder: its own --wbs-row, else the pitch of the theme. */
const pitchOf = (bay) => parseFloat(bay.style.getPropertyValue('--wbs-row')) || FULL;

// The layout model. A write of a style makes the layout dirty; the next read of a size is one forced layout.
let stale = false, layouts = 0, reads = 0, hiddenReads = 0;
/** Counts a read; a read after a write counts one forced layout. */
const read = (element) => {
  reads++;
  if (element.closest('[data-off]')) hiddenReads++;
  if (stale) { layouts++; stale = false; }
};
const styleDeclarationPrototype = domWindow.CSSStyleDeclaration.prototype;
for (const methodName of ['setProperty', 'removeProperty']) {
  const original = styleDeclarationPrototype[methodName];
  styleDeclarationPrototype[methodName] = function (...parameters) { stale = true; return original.apply(this, parameters); };
}
Object.defineProperty(domWindow.HTMLElement.prototype, 'scrollHeight', {
  get() { read(this); const data = this.dataset; return +data.fixed + +data.rows * pitchOf(this.closest('.wbs-bay')); },
});
Object.defineProperty(domWindow.HTMLElement.prototype, 'clientHeight', { get() { read(this); return +this.dataset.have; } });
domWindow.Element.prototype.getClientRects = function () { read(this); return [{}]; };
globalThis.getComputedStyle = (element) => { read(element); return { getPropertyValue: () => `${pitchOf(element)}px` }; };
// A view shows when it has no data-off. The observer answers in a microtask.
globalThis.IntersectionObserver = class {
  constructor(callback) { this.callback = callback; }
  observe(element) { queueMicrotask(() => this.callback([{ target: element, isIntersecting: !element.hasAttribute('data-off') }])); }
  unobserve() {}
};
globalThis.ResizeObserver = class { observe() {} unobserve() {} };

const out = await build({ input: 'src/modules/bay-fit.ts', write: false, output: { format: 'esm' }, logLevel: 'silent' });
const { fitBays, watchBays } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

let bad = 0;
/** Prints a fault and counts it. */
const check = (ok, what) => { if (!ok) { console.log(`FAIL ${what}`); bad++; } };

/** Adds a view with one bay of modules; each module is [fixed pixels, rows, height]. */
const bay = (id, mods, off = false) => {
  const view = document.createElement('div');
  view.className = 'meter-unit routing-unit';
  if (off) view.setAttribute('data-off', '');
  const bayElement = document.createElement('div');
  bayElement.className = 'wbs-bay';
  bayElement.id = id;
  for (const [fixed, rows, have] of mods) {
    const moduleElement = document.createElement('div');
    moduleElement.className = 'wbs-mod';
    Object.assign(moduleElement.dataset, { fixed, rows, have });
    bayElement.append(moduleElement);
  }
  view.append(bayElement);
  document.body.append(view);
  return bayElement;
};
const row = (bay) => bay.style.getPropertyValue('--wbs-row');

const rowsBay = bay('rows', [[0, 10, 180], [0, 6, 180], [0, 4, 180]]); // 10 × r ≤ 181: 18 pixels
const fixedBay = bay('fixed', [[40, 10, 200], [40, 10, 200], [20, 2, 200]]); // 40 + 10 × r ≤ 201: 16 pixels
const tightBay = bay('tight', [[150, 5, 200]]); // 150 + 5 × r ≤ 201: 10 pixels, so `MIN_ROW` 15 pixels
const fitsBay = bay('fits', [[20, 5, 200]]); // 130 pixels at 22 pixels: no pitch
const offBay = bay('off', [[0, 20, 100]], true);

fitBays(); // The first call starts to watch the views; isShown answers after the observer.
await new Promise((wake) => setTimeout(wake, 0));
stale = true; layouts = 0; reads = 0; hiddenReads = 0;
fitBays();
check(row(rowsBay) === '18px', `pitch: rows only gives 18px (is ${row(rowsBay)})`);
check(row(fixedBay) === '16px', `pitch: fixed parts give 16px (is ${row(fixedBay)})`);
check(row(tightBay) === '15px', `pitch: MIN_ROW 15px (is ${row(tightBay)})`);
check(row(fitsBay) === '', `pitch: a bay that fits keeps the theme pitch (is ${row(fitsBay)})`);
check(layouts <= 5, `layouts: max. 5 for one fit of 4 bays (is ${layouts})`);
check(row(offBay) === '' && hiddenReads === 0, `hidden: no pitch and no read (pitch ${row(offBay)}, ${hiddenReads} reads)`);

reads = 0;
fitBays();
check(reads === rowsBay.children.length + fixedBay.children.length + tightBay.children.length + fitsBay.children.length,
  `same: only the getClientRects of each shown module, no height (is ${reads} reads)`);

fixedBay.querySelectorAll('.wbs-mod').forEach((moduleElement) => { moduleElement.dataset.have = '400'; });
document.body.className = 'theme-b';
fitBays();
check(row(fixedBay) === '', `theme: a bay with space goes back to the theme pitch (is ${row(fixedBay)})`);
check(row(rowsBay) === '18px', `theme: the other bays keep their pitch (is ${row(rowsBay)})`);

watchBays();
const redrawnView = rowsBay.parentElement;
redrawnView.innerHTML = rowsBay.outerHTML.replace(/ style="[^"]*"/, '');
await Promise.resolve(); // the MutationObserver runs; no frame yet
check(row(redrawnView.firstElementChild) === '18px', `redraw: the new bay has the old pitch before a frame (is '${row(redrawnView.firstElementChild)}')`);

console.log(bad ? `${bad} fault(s)` : 'bay-fit: all checks pass');
process.exit(bad ? 1 : 0);
