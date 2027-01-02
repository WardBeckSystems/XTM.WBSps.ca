#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-hostile-text.mjs: a name from the network, the Tap or the storage of the browser is text on the page, never
 * markup.
 *
 * Each view here draws names that hold quotes and tags. No element or attribute may come from them, and the reader
 * sees the name as it was sent. tools/check-markup-escape.mjs finds a value with no escape in the source; this test
 * shows what the browser makes of it.
 *
 * Views: DISCOVERY, REMOTE PANEL, TELEPHONE, LIGHTING PLACEMENT, OBS (Open Broadcaster Software), the masking tape and the dot keyboard, which the names
 * of the transmitters use. A stand-in Tap answers here, never a Tap.
 *
 * Usage: node tools/check-hostile-text.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { json, load, openPage, until } from './stand-in-page.mjs';

/** Ends an attribute, then ends a tag: each leaves a mark that `clean` finds. */
const HOSTILE = `A&amp;B" data-hostile="1" x='"><b data-hostile>'`;

const window = openPage('<main></main>');
const page = await load(`
  export { DiscoveryView } from './src/views/discovery-view';
  export { RemotePanelView } from './src/views/remote-panel-view';
  export { TelephoneView } from './SUB MODULE - Telephone.WBSps.ca/web';
  export { mount as mountLighting } from './SUB MODULE - MXL-Video.WBSps.ca/LIGHTING-PLACEMENT/web';
  export { ObsView } from './SUB MODULE - Ward-Beck-OBS-Plugin/web';
  export { maskingTape } from './src/modules/masking-tape';
  export { openDotKeyboard } from './src/views/xtm/lib/dot-keyboard';
`);
/** What the stand-in Tap answers: a path to a body. */
let answers = {};
globalThis.fetch = async (address) => {
  const { pathname } = new URL(String(address));
  return pathname in answers ? json(answers[pathname]) : json({}, 404);
};
const host = () => { document.querySelector('main').innerHTML = '<div></div>'; return document.querySelector('main > div'); };
/** Fails when a name made an element or an attribute. */
const clean = (what) => assert.deepEqual([...document.querySelectorAll('[data-hostile]')].map((element) => element.outerHTML.slice(0, 200)), [], what);
const shows = (selector, words, what) => assert.ok([...document.querySelectorAll(selector)].some((element) => element.textContent.includes(words)), `${what}: ${document.querySelector(selector)?.outerHTML.slice(0, 300)}`);

test('DISCOVERY', async () => {
  const SESSION = `v=0\r\ns=${HOSTILE}\r\n`;
  answers = { '/api/discovery': {
    listening: true, auto: {}, events: [],
    wild: [{ key: HOSTILE, name: HOSTILE, state: HOSTILE, protocol: HOSTILE, multicast_ip: HOSTILE, channels: HOSTILE, error: HOSTILE, sdp: SESSION, translatable: true }],
    mine: [{ key: HOSTILE, name: HOSTILE, running: true, engine: HOSTILE, group: HOSTILE, sdp: SESSION, multicast_ip: HOSTILE }],
    wrapped: [{ id: HOSTILE, name: HOSTILE, sap: true, ravenna: true, nmos: true, on_sap: true, sdp: SESSION, multicast_ip: HOSTILE, error: HOSTILE }],
  } };
  const view = new page.DiscoveryView(host()).build();
  assert.ok(await until(() => document.querySelector('#dvWild .dv-row')), 'no row');
  clean('the racks');
  shows('#dvWild .dv-name', HOSTILE, 'the name');
  shows('#dvWild .dv-pill', HOSTILE, 'the protocol');
  shows('#dvWild .dv-state', HOSTILE, 'the state');
  shows('#dvWild .dv-err', HOSTILE, 'the error');
  document.querySelector('#dvWild .dv-row .dv-name').click();
  clean('the open row');
  view.destroy();
});

test('REMOTE PANEL', async () => {
  const parameter = (number, more) => ({ kind: 'parameter', path: [1, number], identifier: HOSTILE, access: 3, ...more });
  answers = {
    '/api/ember': { receive: { providers: [{ addr: HOSTILE, name: HOSTILE }], open: { state: 'open', error: '', elements: [
      { kind: 'node', path: [1], identifier: HOSTILE },
      parameter(1, { type: 1, value: 3, minimum: HOSTILE, maximum: HOSTILE, step: HOSTILE }), parameter(2, { type: 1, value: 3, step: HOSTILE }),
      parameter(3, { type: 3, value: HOSTILE }), parameter(4, { type: 6, value: 0, enumeration: `${HOSTILE}\nB` }), parameter(5, { type: 3, value: HOSTILE, access: 1 }),
    ] } } },
    '/api/is12': { receive: { endpoints: [] } },
  };
  new page.RemotePanelView(host()).build();
  assert.ok(await until(() => document.querySelector('[data-remote-device]')), 'no device');
  document.querySelector('[data-remote-device]').click();
  assert.ok(await until(() => document.querySelectorAll('.remote-control').length === 5), 'no controls');
  clean('the panel');
  shows('.remote-devices', HOSTILE, 'the device');
  shows('.remote-tree', HOSTILE, 'the branch');
  shows('.remote-choice', HOSTILE, 'the choice');
  for (const name of ['min', 'max', 'step']) assert.equal(document.querySelector('input[type="range"]').getAttribute(name), HOSTILE, name);
  assert.equal(document.querySelector('input[type="number"]').getAttribute('step'), HOSTILE);
  assert.equal(document.querySelector('input[type="text"]').value, HOSTILE);
});

test('TELEPHONE', async () => {
  const line = { label: HOSTILE, exchange: HOSTILE, user: HOSTILE, password_set: false, answer_by_itself: false, send: [HOSTILE], left_out: [], receive_flow: '', registration: 'failed', call: 'connected', caller: HOSTILE, on_air: false, held: false, error: HOSTILE, last_end: '', caller_decibels: -20, send_decibels: -20, codec: HOSTILE, waiting: [HOSTILE], presets: [] };
  const chain = [{ module: HOSTILE, on: true }];
  answers = { '/api/telephone': { lines: Array(4).fill(line), chains: { chains: { caller1: chain, send1: chain } }, flows: [{ id: HOSTILE, label: HOSTILE }] } };
  new page.TelephoneView(host()).build();
  assert.ok(await until(() => document.querySelectorAll('[data-tel-insert]').length === 2), 'no chain keys');
  clean('the modules');
  shows('[data-tel-insert]', HOSTILE, 'the insert');
  document.querySelector('[data-tel-source]').click();
  clean('the list of the sources');
});

test('LIGHTING PLACEMENT', async () => {
  answers = { '/api/lighting': { floors: [{ name: HOSTILE, channels: [] }], patch: [] } };
  page.mountLighting(host());
  assert.ok(await until(() => document.querySelector('[data-lp-patch]')?.textContent.includes('A&')), 'no name');
  clean('the patch');
  shows('[data-lp-patch]', HOSTILE, 'the name of the studio');
});

test('OBS', async () => {
  // the tag of the release comes from GitHub, the names of the streams from OBS through the Tap
  const stream = (number) => ({ id: `${HOSTILE}${number}`, label: `OBS ${HOSTILE}${number}`, channels: 2, rate: 48000 });
  answers = {
    '/repos/WardBeckSystems/Ward-Beck-OBS-Plugin/releases/latest': { tag_name: HOSTILE },
    '/api/racks': { modules: {} },
    '/api/racks/flows': { flows: [stream(1), stream(2), { id: 'wbs-faders-master', label: HOSTILE, channels: HOSTILE }] },
  };
  new page.ObsView(host()).build();
  const meters = () => [...document.querySelectorAll('[data-obs-vu-flow]')].filter((element) => element.dataset.obsVuFlow === `${HOSTILE}1`);
  assert.ok(await until(() => meters().length === 2), 'no meters of the stream');
  assert.ok(await until(() => document.querySelector('.obs-ver')?.title === HOSTILE.toUpperCase()), 'no version');
  clean('the modules');
  shows('.obs-ver', HOSTILE.toUpperCase(), 'the version');
  shows('.obs-link .dm-name', `${HOSTILE}2`, 'the stream');
  assert.equal(meters()[0].title, `OBS ${HOSTILE}1 L`);
  shows('.obs-vu-lbl', 'A&AMP;B"', 'the name under the meter');
  assert.equal(document.querySelector('.obs-get').getAttribute('href').split('/releases/')[0], 'https://github.com/WardBeckSystems/Ward-Beck-OBS-Plugin');
});

test('the masking tape', () => {
  const store = { text: { [HOSTILE]: HOSTILE }, colours: { [HOSTILE]: HOSTILE }, ink: { [HOSTILE]: HOSTILE } };
  host().innerHTML = page.maskingTape(store, HOSTILE, HOSTILE, {}) + page.maskingTape(null, '', HOSTILE, { colour: HOSTILE });
  clean('the tapes');
  assert.equal(document.querySelectorAll('main > div > .mtape').length, 2);
  assert.equal(document.querySelector('.mtape').dataset.mtape, HOSTILE);
});

test('the dot keyboard', () => {
  page.openDotKeyboard({ title: HOSTILE, value: '', maximum: 8, words: [HOSTILE], done() {} });
  clean('the keyboard');
  assert.equal(document.querySelector('.dm-kbd-title').textContent, `NAME · ${HOSTILE}`);
  assert.equal(document.querySelector('.dm-kbd').getAttribute('aria-label'), `Name ${HOSTILE}`);
});

test('a title for the dot keyboard is not escaped before', () => {
  // the keyboard escapes its title: one escape more, and the reader sees &quot;
  const source = readFileSync(new URL('../src/views/data-stream-view.ts', import.meta.url), 'utf8');
  const titles = [...source.matchAll(/openDotKeyboard\(\{\s*title: (.*)/g)].map(([, title]) => title);
  assert.equal(titles.length, 2);
  assert.ok(titles.every((title) => !title.startsWith('escapeMarkup(')), titles.join('\n'));
});

test.after(() => { window.close(); });
