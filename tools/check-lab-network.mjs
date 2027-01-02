#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-lab-network.mjs: the NETWORK SCANNER of the LAB TEST BENCH (SUB MODULE - Lab-Bench.WBSps.ca/web/lab-network.ts).
 * The stand-in host answers in the shapes of LAB/manager/src/network.rs. No request leaves this process.
 *
 * Usage: node tools/check-lab-network.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { json, load, openPage, until } from './stand-in-page.mjs';

const window = openPage('<div id="stage"></div>');
Object.defineProperty(window.HTMLElement.prototype, 'offsetParent', { get: () => document.body });
globalThis.IntersectionObserver = window.IntersectionObserver = class { observe() {} };
Object.defineProperty(globalThis, 'localStorage', { value: window.localStorage, configurable: true, writable: true });
let tick;
window.setTimeout = (work) => { tick = work; return 1; };
window.clearTimeout = () => {};
const { mount } = await load("export { mount } from './SUB MODULE - Lab-Bench.WBSps.ca/web/lab-network';");

const HOSTILE = '<b data-hostile>';
const rest = { networks: [{ port: 'enp1s0', address: '44.44.44.175', prefix: 16 }], scanning: false, stopped: false, addresses: '', tried: 0, total: 0, devices: [] };
let state = rest, sent = [], reply = null;
globalThis.fetch = async (address, request = {}) => {
  if (request.method === 'POST') {
    assert.equal(request.headers['X-Lab-Manager'], '1');
    sent.push([new URL(String(address)).pathname, request.body]);
  }
  return reply ? reply(request) : json(state);
};
const part = (selector) => document.querySelector(`#stage ${selector}`);
const host = () => part('.bench-host').textContent;
async function open(given = rest) {
  state = given; sent = []; reply = null;
  document.getElementById('stage').innerHTML = '<div></div>';
  mount(document.querySelector('#stage > div'));
  assert.ok(await until(() => host() !== 'LOOKING FOR THE LAB HOST'), 'the host is not read');
}

test('the field gets the addresses around this computer, and SCAN sends the range', async () => {
  await open();
  assert.equal(part('[data-network-addresses]').value, '44.44.44.1-254');
  part('[data-network-set="1-65535"]').click();
  part('[data-network-addresses]').value = '44.44.44.9';
  part('[data-network-verb="scan"]').click();
  assert.ok(await until(() => sent.length === 1));
  assert.deepEqual([sent[0][0], JSON.parse(sent[0][1])], ['/api/lab/network/scan', { addresses: '44.44.44.9', ports: '1-65535' }]);
  await open();
  assert.equal(part('[data-network-addresses]').value, '44.44.44.9', 'the range is kept');
});

test('a running scan shows its devices and can be stopped', async () => {
  const devices = [{ address: '44.44.44.9', hardware: HOSTILE, ports: [22, 80, 1234], own: false }, { address: '44.44.44.10', hardware: '', ports: [], own: false }, { address: '44.44.44.175', hardware: '', ports: [], own: true }];
  await open({ ...rest, scanning: true, tried: 50, total: 200, devices });
  assert.equal(host(), 'SCANNING · 25 %');
  assert.deepEqual([...document.querySelectorAll('[data-network-devices] tr')].map((row) => row.lastElementChild.textContent), ['22 SSH80 WEB1234', 'ANSWERS, NO OPEN PORT', 'THIS COMPUTER: NOT SCANNED']);
  assert.equal(part('[data-network-devices] a').getAttribute('href'), 'http://44.44.44.9:80/');
  assert.equal(part('[data-hostile]'), null, 'what a device says is text');
  assert.deepEqual([part('[data-network-verb="scan"]').disabled, part('[data-network-verb="stop"]').disabled], [true, false]);
  part('[data-network-verb="stop"]').click();
  assert.ok(await until(() => sent.length === 1 && sent[0][0].endsWith('/stop')));
  state = { ...state, scanning: false, stopped: true };
  tick();
  assert.ok(await until(() => host() === 'STOPPED'), host());
});

test('a refusal, an old host and no host are said', async () => {
  await open();
  reply = (request) => (request.method === 'POST' ? json({ error: '8.8.8.8 is not on a local network of this computer' }, 400) : json(state));
  part('[data-network-verb="scan"]').click();
  assert.ok(await until(() => part('[data-network-said]').textContent.startsWith('NOT DONE: 8.8.8.8')));
  reply = () => json({ error: 'no such address' }, 404);
  tick();
  assert.ok(await until(() => host().startsWith('UPDATE THE HOST')), host());
  assert.equal(part('[data-network-verb="scan"]').disabled, true);
  reply = () => { throw new TypeError('Failed to fetch'); };
  tick();
  assert.ok(await until(() => host().startsWith('NO LAB HOST')), host());
});

test.after(() => window.close());
