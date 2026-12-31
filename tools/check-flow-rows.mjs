#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-flow-rows.mjs: the flow rows of the M319N PTP NODES module, and the rule of the PTP page
 * (src/views/timing-view.ts). PTP (Precision Time Protocol).
 *
 *   rows   each flow with its slips and its drift: the ones that slipped first, then the ones that drift most; at most
 *          16, with the count of the others; a value that is not measured is a dash
 *   page   one module starts the PTP page: the first PTP-RX, else PTP NODES, else the CLOCK
 *
 * Why: two modules that each start a page make two pages, and a wrong order hides the flow that slips.
 * A stand-in Tap answers here, never a Tap.
 *
 * Usage: node tools/check-flow-rows.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { json, load, openPage } from './stand-in-page.mjs';

const window = openPage('<main></main>');
const { TimingView } = await load("export { TimingView } from './src/views/timing-view';");

/** What the stand-in Tap answers. */
let clocks = [], nodes = [], flows = [];
globalThis.fetch = async (address) => {
  const { pathname } = new URL(String(address));
  if (pathname === '/api/aoip/multicast') return json({ ptp: { clocks } });
  if (pathname === '/api/aoip/clock') return json({ nodes, flows });
  return json({}, 404);
};
/** A new view that has read these answers once. */
async function view(given) {
  ({ clocks = [], nodes = [], flows = [] } = given);
  document.querySelector('main').innerHTML = '<div></div>';
  const timing = new TimingView(document.querySelector('main > div')).build();
  await timing.poll();
  return timing;
}
/** Reads other answers on the same view. */
async function again(timing, given) { ({ clocks = [], nodes = [], flows = [] } = given); await timing.poll(); }
const flow = (id, slips, drift, more = {}) => ({ id, label: id.toUpperCase(), slips, written: true, drift_parts_per_million: drift, window_seconds: 60, ...more });
const rows = () => [...document.querySelectorAll('[data-flows-list] > .tm-co-row')];
const pages = () => [...document.querySelectorAll('[data-rack-break="page"]')];

test.afterEach(() => { document.querySelector('main').innerHTML = ''; });

test('no module while nothing slipped and no node has PTP', async () => {
  const timing = await view({ flows: [flow('one', 0, 3)], nodes: [{ name: 'A', state: 'not_used' }] });
  assert.equal(document.querySelector('.tm-nodes'), null);
  await again(timing, { flows: [flow('one', 1, 3)] });
  assert.equal(rows().length, 1);
  await again(timing, { flows: [flow('one', 0, 3)] });
  assert.equal(document.querySelector('.tm-nodes'), null, 'the module goes away');
  timing.destroy();
});

test('the order, the values and the lamp of the rows', async () => {
  const timing = await view({ flows: [flow('still', 0, 0.04), flow('drifts', 0, -12.34), flow('new', 0, null), flow('worst', 9, 0), flow('idle', 0, 5.25, { written: false, label: '' }), flow('slips', 2, 1)] });
  assert.deepEqual(rows().map((row) => row.title), [
    'WORST: 9 slips\ndrift 0.0 PPM over 60 s', 'SLIPS: 2 slips\ndrift +1.0 PPM over 60 s', 'DRIFTS: 0 slips\ndrift -12 PPM over 60 s',
    'idle: 0 slips\ndrift +5.3 PPM over 60 s\nnot written now', 'STILL: 0 slips\ndrift +0.0 PPM over 60 s', 'NEW: 0 slips\ndrift not measured yet']);
  assert.deepEqual(rows().map((row) => row.querySelector('span').textContent), ['SLIPS 9', 'SLIPS 2', 'SLIPS 0', 'SLIPS 0', 'SLIPS 0', 'SLIPS 0']);
  assert.deepEqual(rows().map((row) => row.classList.contains('on')), [false, false, true, false, true, true], 'lit: written, and no slip');
  timing.destroy();
});

test('sixteen rows and the count of the others', async () => {
  const many = (count) => Array.from({ length: count }, (_, number) => flow(`f${number}`, count - number, 0));
  const timing = await view({ flows: many(16) });
  assert.equal(rows().length, 16);
  assert.ok(!document.querySelector('.tm-nodes').textContent.includes('MORE'));
  await again(timing, { flows: many(19) });
  assert.equal(rows().length, 17);
  assert.equal(rows()[16].textContent.trim(), '+3 MORE');
  assert.match(rows()[0].title, /^F0: 19 slips/);
  timing.destroy();
});

test('a row is drawn again only when what it shows changed', async () => {
  const timing = await view({ flows: [flow('one', 1, 2)] });
  const [before] = rows();
  await again(timing, { flows: [flow('one', 1, 2.01, { window_seconds: 62 })] });
  assert.equal(rows()[0], before, 'the row stays');
  assert.match(before.title, /over 62 s$/, 'its tooltip follows');
  await again(timing, { flows: [flow('one', 2, 2)] });
  assert.notEqual(rows()[0], before);
  timing.destroy();
});

test('one module starts the PTP page', async () => {
  const nodesModule = () => document.querySelector('.tm-nodes');
  const timing = await view({});
  const clock = document.createElement('section');
  clock.className = 'tm-clock-mod'; // the CLOCK of data-stream-view.ts
  document.querySelector('main > div').append(clock);
  await again(timing, {});
  assert.deepEqual(pages(), [clock], 'nothing but the CLOCK');
  await again(timing, { nodes: [{ name: 'A', state: 'locked' }] });
  assert.deepEqual(pages(), [nodesModule()], 'PTP NODES before the CLOCK');
  assert.equal(nodesModule().dataset.rackGroupName, 'PTP');
  assert.equal(clock.dataset.rackGroup, undefined, 'the CLOCK gives all of it up');
  const heard = { version: 2, domain: 0, network: '224.0.1.129', interface: 'lo', clock_identity: '00-11-22', role: 'leader' };
  await again(timing, { nodes: [{ name: 'A', state: 'locked' }], clocks: [heard] });
  assert.equal(pages().length, 1, 'one page');
  assert.ok(pages()[0].closest('#tmRx'), 'the first PTP-RX');
  await again(timing, { nodes: [{ name: 'A', state: 'locked' }] });
  assert.ok(pages().length === 1 && pages()[0].closest('#tmRx'), 'a clock that dropped out keeps the page');
  timing.destroy();
});

test.after(() => window.close());
