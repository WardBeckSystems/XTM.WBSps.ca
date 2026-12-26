/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests src/core/tap-base.ts: a page that a Tap served calls only its own origin (issue #47).
 *
 * Why: the XTM (Ward-Beck XTM console) served from 127.0.0.1:8467 (or a panel socket) must make no request to a different origin. A page from
 * the public site or from vite must still reach http://localhost:8467, and a test override must still work.
 *
 * How: tap-base.ts finds the address one time, when it loads. Each case sets `location` and `localStorage`, then loads
 * a new copy of the file (a different query string makes a new module).
 *
 * Usage: node tools/check-tap-base.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

let copy = 0;
/**
 * Loads a new copy of tap-base.ts as a page at `href`, with the localStorage `store`.
 *
 * Why: the file reads the page address only when it loads.
 */
async function load(href, store = {}, timing = []) {
  globalThis.location = new URL(href);
  globalThis.localStorage = { getItem: (key) => store[key] ?? null };
  const navigationEntries = [{ serverTiming: timing.map((name) => ({ name })) }];
  Object.defineProperty(globalThis, 'performance', { value: { getEntriesByType: (entryType) => (entryType === 'navigation' ? navigationEntries : []) }, configurable: true, writable: true });
  return import(`../src/core/tap-base.ts?case=${++copy}`);
}

test('served by the Tap on :8467: own origin', async () => {
  const tapBase = await load('http://127.0.0.1:8467/#data');
  assert.equal(tapBase.servedByTap(), true);
  assert.equal(tapBase.tapBase(), 'http://127.0.0.1:8467');
  assert.deepEqual(tapBase.tapBases(), ['http://127.0.0.1:8467']);
  assert.equal(tapBase.tapAt(8467), 'http://127.0.0.1:8467');
  assert.equal(tapBase.tapAt(), 'http://127.0.0.1:8467');
});

test('served by the Tap as localhost or a LAN address: own origin, override ignored', async () => {
  assert.equal((await load('http://localhost:8467/')).tapBase(), 'http://localhost:8467');
  const lan = await load('http://192.168.1.20:8467/', { 'xtm.tap': 'http://localhost:9999' });
  assert.equal(lan.tapBase(), 'http://192.168.1.20:8467');
});

test('panel sockets 7881-7888 and 7891-7898 are the Tap, others are not', async () => {
  const tapBase = await load('http://127.0.0.1:7883/');
  assert.equal(tapBase.servedByTap(), true);
  assert.equal(tapBase.tapBase(), 'http://127.0.0.1:7883');
  for (const port of [7881, 7888, 7891, 7898, 8467]) assert.equal(tapBase.isTapPort(port), true, String(port));
  for (const port of [7880, 7889, 7890, 7899, 5173, 443, 80]) assert.equal(tapBase.isTapPort(port), false, String(port));
});

test('public site and vite: http://localhost:8467', async () => {
  for (const href of ['https://ward-beck.ca/', 'http://localhost:5173/']) {
    const tapBase = await load(href);
    assert.equal(tapBase.servedByTap(), false, href);
    assert.equal(tapBase.tapBase(), 'http://localhost:8467', href);
    assert.deepEqual(tapBase.tapBases(), ['http://127.0.0.1:8467', 'http://localhost:8467'], href);
    assert.equal(tapBase.tapAt(9600), 'http://localhost:9600', href);
  }
});

test('localStorage override: xtm.tap, then the old keys', async () => {
  assert.equal((await load('https://ward-beck.ca/', { 'xtm.tap': 'http://localhost:9467/' })).tapBase(), 'http://localhost:9467');
  assert.equal((await load('https://ward-beck.ca/', { 'xtm.params.tap': 'http://localhost:9468' })).tapBase(), 'http://localhost:9468');
  const old = await load('https://ward-beck.ca/', { 'xtm.logic.tap': 'http://localhost:9469' });
  assert.equal(old.tapBase(), 'http://localhost:9469');
  assert.deepEqual(old.tapBases(), ['http://localhost:9469']);
});

test('a Tap on a free port: the Server-Timing wbs-tap mark makes it the own origin (issue #183)', async () => {
  const tapBase = await load('http://127.0.0.1:41234/#data', { 'xtm.tap': 'http://localhost:9999' }, ['wbs-tap']);
  assert.equal(tapBase.servedByTap(), true);
  assert.equal(tapBase.tapBase(), 'http://127.0.0.1:41234');
  assert.deepEqual(tapBase.tapBases(), ['http://127.0.0.1:41234']);
  const other = await load('http://127.0.0.1:41234/', {}, ['cache', 'db']);
  assert.equal(other.servedByTap(), false);
  assert.equal(other.tapBase(), 'http://localhost:8467');
});

test('the lab manager is asked only from a page it answers (#357)', async () => {
  const { labHostAllows } = await load('https://ward-beck.ca/');
  for (const origin of ['https://xtm.wbsps.ca', 'https://wbsps.ca', 'https://ward-beck.ca', 'http://localhost:8467', 'http://127.0.0.1:5173']) assert.equal(labHostAllows(origin), true, origin);
  for (const origin of ['https://ward-beck.com', 'https://leitchclocks.com', 'https://localhost:5173', 'http://192.168.1.20:8467']) assert.equal(labHostAllows(origin), false, origin);
});
