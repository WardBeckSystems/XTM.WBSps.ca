#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-missing-source.mjs: a missing source is kept and comes back by itself (src/modules/flow-options.ts,
 * src/views/xtm/lib/dot-select.ts, stream-manager.ts; XTM (Ward-Beck XTM console) issue 444).
 *
 *   rule     each state of a pick: none, present, gone, not known yet; a flow that a filter hides is not gone;
 *            the window shows the name and GONE, never the id
 *   lists    a short list without the pick focuses itself, not a row; in a long list Enter with nothing typed
 *            picks nothing
 *   pickers  one row for each picker that follows the rule: pick, take the flow away, open the list, return the
 *            flow. The pick stays, GONE comes and goes, no id shows, and no request changes a source.
 *
 * Why: opening a list and pressing Enter could erase a pick whose source was away. A stand-in answers, never a Tap.
 *
 * Usage: node tools/check-missing-source.mjs
 */
import { test as nodeTest } from 'node:test';
import assert from 'node:assert/strict';
import { json, load, openPage, until } from './stand-in-page.mjs';

/** The faults, counted here: the meters keep a frame loop, so the process ends itself and gives the count. */
let faults = 0;
/** Runs one test and says its fault at once. */
const test = (name, work) => nodeTest(name, async () => {
  try { await work(); } catch (fault) { faults++; console.error(`FAULT ${name}: ${String(fault.message).slice(0, 600)}`); throw fault; }
});

const window = openPage('<div class="routing-unit" id="unit"></div><div id="bunch"></div>');
// the insert rack asks for its DSP (Digital Signal Processing) file while it loads: nothing is there
globalThis.fetch = window.fetch = async () => new Response('', { status: 404 });
// jsdom has no scrollIntoView
window.Element.prototype.scrollIntoView = () => {};
// the insert rack says that its DSP file is not there: not a fault of this test
const say = { warn: console.warn, error: console.error };
console.warn = console.error = () => {};
const loaded = await load(`
  export * from './src/modules/flow-options';
  export { racks } from './src/audio/engine/racks';
  export { openDotMenu, closeDotMenu } from './src/views/xtm/lib/dot-select';
  export { STREAM_MANAGER_MINIMUM } from './src/views/xtm/lib/stream-manager';
  export { sourceChoices, sourceName } from './src/modules/nielsen-sources';
  export { installMeterBunch } from './src/views/meter-bunch';
`);
await new Promise((resolve) => setTimeout(resolve, 50));
Object.assign(console, say);
const { racks, presenceOf, pickWindow, heldPick, heldOption, listOf, rackFlowList, openDotMenu, closeDotMenu, STREAM_MANAGER_MINIMUM, sourceChoices, sourceName, installMeterBunch } = loaded;

const STUDIO = { id: 'd72362ef-aec9-5b0f-a18d-912108000000', label: 'STUDIO B', channels: 2, rate: 48000, domain: 'domain-wbs-dmf-01' };
const RECEIVER = { id: 'wbs-rx3', label: 'RX 3', channels: 8, rate: 48000, domain: 'domain-wbs-dmf-01' };
const FILM = { id: 'wbs-film', label: 'FILM 44.1', channels: 2, rate: 44100, domain: 'domain-wbs-dmf-01' };
/** Sets what the stand-in Tap has: its flows, and whether it answered. */
function tapHas(flows, online = true, away = []) {
  racks.raw = flows;
  racks.online = online;
  racks.away = new Map(away.map((gone) => [gone.id, gone.label]));
}
/** Fails when a text shows the id of a flow. */
const noId = (text, what) => assert.doesNotMatch(text, /d72362ef|wbs-rx3/, `${what} shows an id: ${text}`);

test('the rule: each state of a pick', () => {
  tapHas([STUDIO, RECEIVER, FILM]);
  assert.equal(presenceOf(''), 'none');
  assert.equal(presenceOf(STUDIO.id), 'present');
  tapHas([RECEIVER, FILM]);
  assert.equal(presenceOf(STUDIO.id), 'gone');
  tapHas([], false);
  assert.equal(presenceOf(STUDIO.id), 'unknown', 'no Tap: nothing is gone');
  tapHas([], true);
  assert.equal(presenceOf(STUDIO.id), 'unknown', 'an empty list is a list that is not read yet');
  assert.equal(rackFlowList.ready, false);
});

test('the window: the name and GONE, never the id', () => {
  tapHas([RECEIVER]);
  assert.deepEqual(pickWindow(STUDIO.id, 'STUDIO B', 8, 2), { text: 'STUDIO B GONE', title: `STUDIO B · ${STUDIO.id} · gone` });
  assert.equal(pickWindow(STUDIO.id, 'STUDIO B CONTROL', 8, 2).text, 'STUDIO B GONE', 'two lines: the name is cut to line one');
  assert.equal(pickWindow(STUDIO.id, 'STUDIO B CONTROL', 12, 1).text, 'STUDIO GONE', 'one line: the name is cut so that GONE shows');
  assert.equal(pickWindow(STUDIO.id, '', 8, 2).text, 'SOURCE GONE', 'no known name');
  assert.equal(pickWindow(STUDIO.id, STUDIO.id, 8, 2).text, 'SOURCE GONE', 'a label that is the id is no name');
  assert.equal(pickWindow(RECEIVER.id, '', 8, 2).text, 'RX 3', 'present: the name of the list');
  assert.deepEqual(pickWindow('', '', 8, 2), { text: '', title: '' });
  // the Tap kept the name of a flow that is away (after its restart)
  tapHas([RECEIVER], true, [{ id: STUDIO.id, label: 'STUDIO B' }]);
  assert.equal(pickWindow(STUDIO.id, '', 8, 2).text, 'STUDIO B GONE');
  // the list is not read yet: the name alone, or …
  tapHas([], false);
  assert.equal(pickWindow(STUDIO.id, 'STUDIO B', 8, 2).text, 'STUDIO B');
  assert.equal(pickWindow(STUDIO.id, '', 8, 2).text, '…');
});

test('a flow that a filter hides is not gone', () => {
  tapHas([STUDIO, RECEIVER, FILM]);
  // the picker lists only 48 kHz; its pick is the 44.1 kHz flow
  const choices = [{ value: '', label: 'NONE' }, ...[STUDIO, RECEIVER].map((flow) => ({ value: flow.id, label: flow.label }))];
  const held = heldPick('matrix-mixer', choices, FILM.id, 'FILM 44.1');
  assert.deepEqual(held.map((choice) => choice.value), ['', FILM.id, STUDIO.id, RECEIVER.id], 'the pick stands after NONE');
  assert.equal(held[1].label, 'FILM 44.1', 'hidden by the filter, and in the whole list: not GONE');
  assert.equal(heldPick('matrix-mixer', choices, STUDIO.id, 'STUDIO B'), choices, 'a pick that the choices have adds nothing');
  assert.equal(heldPick('matrix-mixer', choices, '', ''), choices);
  // a picker with its own list
  assert.equal(heldPick('pictures', choices, 'camera-9', 'CAMERA 9', listOf(['camera-1']))[1].label, 'CAMERA 9 GONE');
  assert.equal(heldPick('pictures', choices, 'camera-9', 'CAMERA 9', listOf([]))[1].label, 'CAMERA 9', 'its list is not read yet');
});

test('a short list without the pick focuses itself, and the arrows go to its rows', () => {
  const anchor = document.getElementById('unit');
  const picked = [];
  openDotMenu(anchor, [{ value: '', label: 'NONE' }, { value: 'one', label: 'ONE' }, { value: 'two', label: 'TWO' }], 'away', (value) => picked.push(value));
  const menu = document.querySelector('.dm-menu');
  assert.equal(document.activeElement, menu, 'the list itself has the focus, not NONE');
  menu.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.deepEqual(picked, [], 'Enter picks nothing');
  menu.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  assert.equal(document.activeElement.textContent, 'NONE', 'the down arrow goes to the first row');
  document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  assert.equal(document.activeElement.textContent, 'ONE');
  closeDotMenu();
  // a list with the pick focuses the pick
  openDotMenu(anchor, [{ value: '', label: 'NONE' }, { value: 'one', label: 'ONE' }], 'one', () => {});
  assert.equal(document.activeElement.textContent, 'ONE');
  closeDotMenu();
});

test('a long list: Enter with nothing typed picks nothing', () => {
  const anchor = document.getElementById('unit');
  const picked = [];
  const choices = [{ value: '', label: 'NONE' }, ...Array.from({ length: STREAM_MANAGER_MINIMUM + 2 }, (_, place) => ({ value: `cart-${place}`, label: `CART ${place}` }))];
  openDotMenu(anchor, choices, 'cart-3', (value) => picked.push(value));
  const find = document.querySelector('.dm-menu .sm-find');
  assert.ok(find, 'the long list did not open as the STREAM MANAGER');
  find.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.deepEqual(picked, [], 'Enter with nothing typed took a row');
  assert.ok(document.querySelector('.dm-menu'), 'the list stays open');
  find.value = 'CART 7';
  find.dispatchEvent(new window.Event('input', { bubbles: true }));
  find.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.deepEqual(picked, ['cart-7'], 'Enter after typing takes the first match');
  closeDotMenu();
});

/** The pickers that draw a <select>: the fixed name, the columns and the rows of the window. */
const SELECT_PICKERS = [['ir-rx', 12, 1], ['ir-key', 12, 1], ['venue', 8, 2], ['channel-path', 16, 1], ['bpm', 12, 1], ['meter-bunch', 12, 1], ['watermark', 16, 1],
  // the module repositories: A566, COMS, P160, PreMix, PLACE.STAGE, LTC (Linear Timecode; readers and drive returns)
  ['a566', 8, 2], ['coms', 11, 1], ['p160', 8, 2], ['premix', 8, 2], ['stage', 8, 2], ['ltc-reader', 16, 1], ['ltc-drive-return', 16, 1]];

for (const [picker, columns, rows] of SELECT_PICKERS) {
  test(`picker ${picker}: the pick stays, GONE comes and goes, no id shows`, () => {
    tapHas([STUDIO, RECEIVER]);
    assert.deepEqual(heldOption(picker, STUDIO.id, 'STUDIO B', columns, rows), { option: '', title: '' }, 'present: no held option');
    tapHas([RECEIVER]);
    const held = heldOption(picker, STUDIO.id, 'STUDIO B', columns, rows);
    const select = document.createElement('select');
    select.innerHTML = `<option value="">NONE</option>${held.option}<option value="${RECEIVER.id}">RX 3</option>`;
    assert.equal(select.value, STUDIO.id, 'the pick stays picked');
    assert.equal(select.selectedOptions[0].dataset.heldPick, picker);
    assert.match(select.selectedOptions[0].textContent, /^STUDIO ?B? GONE$/);
    noId(select.selectedOptions[0].textContent, picker);
    assert.equal(select.options[1].value, STUDIO.id, 'the held pick stands after NONE');
    tapHas([STUDIO, RECEIVER]);
    assert.equal(heldOption(picker, STUDIO.id, 'STUDIO B', columns, rows).option, '', 'the source is back: no GONE');
  });
}

/** The pickers that are a dot window with a list of their own: the NDI (Network Device Interface) output, the M423C long delay, CODEC LINK, the M419, the matrix mixer. */
for (const picker of ['ndi-out', 'cld', 'codec-link', 'cinema', 'matrix-mixer']) test(`picker ${picker}: a dot window keeps its pick in the list, and its window shows no id`, () => {
  tapHas([RECEIVER]);
  const choices = [{ value: '', label: 'NO INPUT' }, { value: RECEIVER.id, label: 'RX 3 (8)' }];
  const held = heldPick(picker, choices, STUDIO.id, 'STUDIO B');
  assert.deepEqual(held.map((choice) => choice.value), ['', STUDIO.id, RECEIVER.id]);
  assert.equal(held[1].label, 'STUDIO B GONE');
  assert.equal(pickWindow(STUDIO.id, 'STUDIO B', 8, 2).text, 'STUDIO B GONE');
  noId(pickWindow(STUDIO.id, '', 8, 2).text, picker);
  tapHas([STUDIO, RECEIVER]);
  assert.equal(pickWindow(STUDIO.id, 'STUDIO B', 8, 2).text, 'STUDIO B', 'the source is back');
});

test('picker nielsen: the list keeps a source that is gone, and the screen shows no id', () => {
  const flows = [STUDIO, RECEIVER];
  assert.equal(sourceChoices(flows, STUDIO.id).filter((choice) => choice.value === STUDIO.id).length, 1);
  const without = sourceChoices([RECEIVER], STUDIO.id);
  assert.deepEqual(without.map((choice) => choice.value), ['', STUDIO.id, RECEIVER.id], 'the pick stands after NONE');
  assert.equal(without[1].label, 'STUDIO B GONE', 'the name seen before, and GONE');
  assert.equal(sourceName([RECEIVER], STUDIO.id), 'STUDIO B GONE');
  assert.equal(sourceName([RECEIVER], 'wbs-never-seen'), 'SOURCE GONE');
  assert.equal(sourceName([], STUDIO.id), 'STUDIO B', 'the list is not read yet: the name alone');
  assert.equal(sourceName(flows, STUDIO.id), 'STUDIO B');
});

test('picker meter-bunch: starts on the master bus, keeps its pick, and a change of channel stores no empty pick', async () => {
  const MASTER = { flow_id: 'wbs-flow-master-stereo', label: 'Master Bus', channel_count: 6, channels: [] };
  const OTHER = { flow_id: 'wbs-aaa-first', label: 'AAA FIRST', channel_count: 2, channels: [] };
  let flows = [OTHER, MASTER];
  const requests = [];
  globalThis.fetch = async (address, options = {}) => {
    requests.push(`${options.method ?? 'GET'} ${new URL(String(address)).pathname}`);
    return json({ flows });
  };
  globalThis.requestAnimationFrame = window.requestAnimationFrame = (work) => setTimeout(() => work(performance.now()), 5);
  localStorage.removeItem('xtm.meterbunch');
  const stage = document.getElementById('bunch');
  installMeterBunch(stage);
  const source = () => stage.querySelector('[data-mb="0"] .mb-source');
  assert.ok(await until(() => source().options.length >= 2), 'the list did not come');
  assert.equal(source().value, 'wbs-flow-master-stereo', 'a meter that nobody set starts on the master bus, not on the first flow');
  // pick the other flow, then take it away
  source().value = OTHER.flow_id;
  source().dispatchEvent(new window.Event('change', { bubbles: true }));
  flows = [MASTER];
  assert.ok(await until(() => /GONE/.test(source().selectedOptions[0]?.textContent ?? '')), `GONE did not come: ${source().innerHTML}`);
  assert.equal(source().value, OTHER.flow_id, 'the pick stays');
  assert.equal(source().selectedOptions[0].textContent, 'AAA FIR GONE', 'one line of 12: the name is cut so that GONE shows');
  // the Tap goes: the channel changes, and the pick is kept
  flows = [];
  assert.ok(await until(() => source().options[0]?.textContent === 'no TAP'));
  const channel = stage.querySelector('[data-mb="0"] .mb-channel');
  channel.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(JSON.parse(localStorage.getItem('xtm.meterbunch'))[0].flow, OTHER.flow_id, 'an empty pick was stored');
  // the flow returns: GONE goes, by itself
  flows = [OTHER, MASTER];
  assert.ok(await until(() => source().value === OTHER.flow_id && !/GONE/.test(source().selectedOptions[0]?.textContent ?? '')), 'the source did not come back');
  assert.ok(requests.every((request) => request === 'GET /api/mxl/rings'), `a request changed a source: ${[...new Set(requests)]}`);
});

nodeTest.after(() => { window.close(); setTimeout(() => process.exit(faults ? 1 : 0), 1000); });
