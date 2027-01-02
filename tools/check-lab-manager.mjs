#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-lab-manager.mjs: LAB MANAGER and the bucket of an instrument (SUB MODULE - Lab-Bench.WBSps.ca/web/lab-manager.ts, lab-device.ts).
 *
 *   address   an instrument is added by its address; a refused address stays in the field with the reason
 *   forget    only an instrument that a person added has FORGET, here and in its bucket; a refusal is said
 *   error     why an instrument did not answer is shown, as text
 *   held      a stack that the host does not start says so with the reason, and its START stays off
 *   menu      each found instrument is in the menu under its kind, and an empty place is in no list
 *   refusal   a start that the host refuses is said
 *
 * The stand-in host answers in the shapes of LAB/manager of WardBeckSystems/Testing-and-Measurement-Equipment. No
 * request leaves this process.
 *
 * Usage: node tools/check-lab-manager.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { json, load, openPage, until } from './stand-in-page.mjs';

const window = openPage('<div id="manager"></div><div id="bucket"></div>');
Object.defineProperty(window.HTMLElement.prototype, 'offsetParent', { get: () => document.body });
let tick;
window.setInterval = (work) => { tick = work; return 1; };
const { mountManager, mountDevice, slotOf, takeDevices, initialiseBenchBuckets } = await load(`
  export { mount as mountManager } from './SUB MODULE - Lab-Bench.WBSps.ca/web/lab-manager';
  export { mount as mountDevice } from './SUB MODULE - Lab-Bench.WBSps.ca/web/lab-device';
  export { slotOf, takeDevices } from './src/app/bench-devices';
  export { initialiseBenchBuckets } from './src/app/bench-buckets';
`);

const HOSTILE = 'no answer from "10.0.0.5" <b data-hostile>';
const found = { id: 'scan-1', maker: 'Agilent', model: '34401A', serial: '1', firmware: '1', host: '10.0.0.9', link: 'scpi', device: '', through: 'LAN', missed: 0 };
const added = { id: 'address-10-0-0-5-5025', maker: '', model: '', serial: '', firmware: '', host: '10.0.0.5', link: 'scpi', device: '', through: 'LAN', missed: 2, manual: true, error: HOSTILE };
const onBoard = { ...added, id: 'address-gpib-0-22', host: '', link: 'gpib', device: 'gpib:0:22', through: 'GPIB BOARD', missed: 0, model: '3458A', error: undefined };

// this check is of the lists: the collector of each instrument is off, as LIVE can switch it
localStorage.setItem('xtm.bench.liveOff.v1', JSON.stringify([found, added, onBoard, { id: 'one' }, { id: 'two' }].map(({ id }) => id)));

/** What the stand-in host holds, what it was sent, and its answer to the next request that changes something. */
let instruments, stacks, sent = [], refuse = null, away = false;
globalThis.fetch = async (address, request = {}) => {
  if (away) throw new TypeError('Failed to fetch');
  const path = new URL(String(address)).pathname.replace('/api/lab', '');
  if (request.method === 'POST') {
    assert.equal(request.headers['X-Lab-Manager'], '1');
    sent.push(`${path} ${request.body ?? ''}`.trim());
    if (refuse) return refuse();
    if (path === '/instruments/address') instruments = [...instruments, onBoard];
    if (path.endsWith('/forget')) instruments = instruments.filter(({ id }) => id !== path.split('/')[2]);
    return json({ asked: path });
  }
  return json({ '': { docker: { available: true, error: '' } }, '/usb': { devices: [] }, '/ethernet': { ports: [] }, '/gpib': { driver: true, boards: [] }, '/stacks': { stacks }, '/instruments': { scanning: false, scanned: true, instruments } }[path]);
};
/** Puts the host as new and draws LAB MANAGER. */
async function manager(given = {}) {
  ({ instruments = [found, added], stacks = [] } = given);
  sent = []; refuse = null; away = false;
  document.getElementById('manager').innerHTML = '<div></div>';
  mountManager(document.querySelector('#manager > div'));
  assert.ok(await until(() => document.querySelectorAll('#manager [data-open-slot]').length === instruments.length), 'the instruments are not listed');
}
const inManager = (selector) => document.querySelector(`#manager ${selector}`);
const said = (name) => inManager(`[data-lab-said="${name}"]`).textContent;
const rowOf = (device) => inManager(`[data-open-slot="${slotOf(device.id)}"]`)?.closest('li');
/** Types an address and sends it. */
function add(address) {
  inManager('.bench-address input').value = address;
  inManager('.bench-address').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
}

test('an instrument is added by its address', async () => {
  await manager();
  add('   ');
  assert.deepEqual(sent, [], 'nothing is sent for an empty field');
  add(' gpib:0:22 ');
  assert.ok(await until(() => rowOf(onBoard)), 'it is not listed');
  assert.deepEqual(sent, ['/instruments/address gpib:0:22']);
  assert.ok(await until(() => inManager('.bench-address input').value === ''), 'the field is not empty');
  assert.equal(said('instruments'), '');
  assert.match(rowOf(onBoard).textContent, /3458A · GPIB 0\.22/);
});

test('a refused address stays in the field, with the reason', async () => {
  await manager();
  for (const [reply, words] of [[() => json({ error: HOSTILE }, 400), HOSTILE], [() => new Response('', { status: 404 }), 'UPDATE THE HOST'], [() => json({}, 500), 'THE HOST ANSWERED 500']]) {
    refuse = reply;
    add('10.0.0.5');
    assert.ok(await until(() => said('instruments') === `NOT DONE: ${words}`), said('instruments'));
    assert.equal(inManager('.bench-address input').value, '10.0.0.5');
  }
  away = true;
  add('10.0.0.5');
  assert.ok(await until(() => said('instruments') === 'NOT DONE: NO LAB HOST ON THIS COMPUTER'), said('instruments'));
});

test('FORGET and the reason in the list', async () => {
  await manager();
  assert.equal(rowOf(found).querySelector('[data-lab-forget], .bench-why'), null, 'one that SCAN found has neither');
  assert.equal(rowOf(added).querySelector('.bench-why').textContent, HOSTILE);
  assert.match(rowOf(added).textContent, /NOT IDENTIFIED · \.5/);
  assert.equal(document.querySelector('[data-hostile]'), null, 'the reason is text');
  refuse = () => json({ error: 'the list is not written' }, 400);
  rowOf(added).querySelector('[data-lab-forget]').click();
  assert.ok(await until(() => said('instruments') === 'NOT DONE: the list is not written'), said('instruments'));
  assert.ok(rowOf(added));
  refuse = null;
  rowOf(added).querySelector('[data-lab-forget]').click();
  assert.ok(await until(() => !rowOf(added)), 'it is still listed');
  assert.deepEqual(sent, Array(2).fill('/instruments/address-10-0-0-5-5025/forget'));
  assert.ok(rowOf(found));
});

test('the bucket of an instrument: its error and FORGET', async () => {
  await manager();
  const bucket = document.getElementById('bucket');
  const show = (device) => { bucket.innerHTML = '<div></div>'; mountDevice(bucket.firstElementChild, slotOf(device.id)); };
  show(found);
  assert.equal(bucket.querySelector('[data-forget], .bench-why'), null);
  show(added);
  assert.equal(bucket.querySelector('.bench-why').textContent, HOSTILE);
  assert.ok(bucket.textContent.includes('NOT IDENTIFIED'));
  assert.equal(document.querySelector('[data-hostile]'), null);
  for (const [reply, words] of [[() => json({ error: 'the list is not written' }, 400), 'the list is not written'], [() => new Response('', { status: 404 }), 'UPDATE THE HOST']]) {
    refuse = reply;
    bucket.querySelector('[data-forget]').click();
    assert.ok(await until(() => bucket.querySelector('[data-forget-said]').textContent === `NOT FORGOTTEN: ${words}`), bucket.querySelector('[data-forget-said]').textContent);
  }
  refuse = null;
  bucket.querySelector('[data-forget]').click();
  assert.ok(await until(() => bucket.textContent.includes('NO INSTRUMENT HERE')), 'the bucket still shows it');
  assert.equal(slotOf(added.id), -1);
});

test('a held stack says why, and its START stays off', async () => {
  const stack = (id, state, more = {}) => ({ id, state, error: null, ...more });
  await manager({ stacks: [stack('PLUGIN.scope', 'held', { cannot: ['needs /dev/usbtmc', HOSTILE] }), stack('PLUGIN.old', 'held', { error: 'privileged' }), stack('PLUGIN.bare', 'held'), stack('PLUGIN.meter', 'stopped')] });
  const row = (id) => inManager(`[data-lab="PLUGIN.${id}"]`), start = (id) => row(id).querySelector('[data-lab-verb="start"]');
  assert.ok(await until(() => row('meter')));
  for (let round = 0; round < 2; round++) {
    assert.equal(row('scope').querySelector('span').textContent, `scope · HELD${`needs /dev/usbtmc · ${HOSTILE}`}`);
    assert.equal(row('old').querySelector('.bench-why').textContent, 'privileged');
    assert.equal(row('bare').querySelector('.bench-why').textContent, 'THE HOST GIVES NO REASON');
    assert.equal(row('meter').querySelector('.bench-why'), null);
    assert.deepEqual(['scope', 'old', 'bare', 'meter'].map((id) => start(id).disabled), [true, true, true, false]);
    // the next poll of the host draws the stacks again
    const before = row('meter');
    tick();
    assert.ok(await until(() => row('meter') !== before));
  }
  assert.equal(document.querySelector('[data-hostile]'), null);
});

test('a start that the host refuses is said', async () => {
  await manager({ stacks: [{ id: 'PLUGIN.meter', state: 'stopped', error: null }] });
  const start = () => inManager('[data-lab-verb="start"]');
  assert.ok(await until(() => start() && !start().disabled));
  refuse = () => json({ error: 'the stack is held' }, 409);
  start().click();
  assert.ok(await until(() => said('stacks') === 'NOT DONE: the stack is held'), said('stacks'));
  tick();
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(said('stacks'), 'NOT DONE: the stack is held', 'the next poll keeps it');
  refuse = null;
  start().click();
  assert.ok(await until(() => said('stacks') === ''), 'the next press takes it away');
  assert.deepEqual(sent, Array(2).fill('/stacks/PLUGIN.meter/start'));
});

test('the menu has each found instrument under its kind', async () => {
  document.body.insertAdjacentHTML('beforeend', '<div class="fv-group-list"><button id="btnViewCbc"></button></div><div id="cbcStage"></div>');
  const scope = (id, device) => ({ ...found, id, model: '54641D', link: 'vxi11', device, through: 'GPIB' });
  takeDevices([]);
  initialiseBenchBuckets();
  const list = document.querySelector('.fv-group-list');
  const names = (place) => [...place.querySelectorAll('[data-view]:not([data-unused])')].map((key) => key.textContent);
  const folds = () => [...list.querySelectorAll('.menu-fold')].map((fold) => [fold.dataset.fold, ...names(fold)]);
  assert.deepEqual(folds(), []);
  assert.ok(!names(list).some((name) => /benchdevice/i.test(name)) && names(list).includes('oscilloscope'));
  takeDevices([scope('one', 'gpib7,16'), found, scope('two', 'gpib7,6'), { ...found, id: 'box', model: 'E5810', link: 'gateway' }]);
  assert.deepEqual(folds(), [['OSCILLOSCOPE (2)', 'oscilloscope', '54641d · gpib 16', '54641d · gpib 6'], ['MULTIMETER (1)', 'multimeter', '34401a · .9']]);
  assert.ok(names(list).includes('gpib gateway · e5810 · .9'), 'an instrument of no bucket stays in the list');
  list.querySelector('.menu-fold').open = true;
  takeDevices([scope('two', 'gpib7,6')]);
  assert.deepEqual(folds(), [['OSCILLOSCOPE (1)', 'oscilloscope', '54641d · gpib 6']]);
  assert.equal(list.querySelector('.menu-fold').open, true, 'an open kind stays open');
  takeDevices([]);
  assert.deepEqual(folds(), []);
  // the faces of the stages load by themselves: they end before the page closes
  await new Promise((resolve) => setTimeout(resolve, 500));
});

test.after(() => window.close());
