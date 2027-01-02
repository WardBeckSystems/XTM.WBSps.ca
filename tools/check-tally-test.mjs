#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-tally-test.mjs: tests src/core/held-test.ts, the page's half of the held TEST key of an outgoing tally (XTM
 * (Ward-Beck XTM console) issue 449), under `tapOrHold`, and the words of the WALK of X749 TALLY LAMPS.
 *
 * Each row of the table at the top of held-test.ts is a test. The Tap is a stand-in that notes each request; the
 * clock and the repeat timer are the test's own, so that no test waits. The Tap's half (the test ends by itself) is
 * tested in Rust: Module-Core `utils/tally/src/holds.rs` and the Audio Tap `apps/x-tally`.
 *
 * Usage: node tools/check-tally-test.mjs   Exit 1 on any fault.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'rolldown';

// one bundle: held-test.ts takes the address of the Tap from tap-base.ts, and shares the presses of tap-or-hold.ts
globalThis.location ??= { protocol: 'http:', hostname: 'localhost', port: '5173', origin: 'http://localhost:5173', pathname: '/', search: '', hash: '' };
const root = decodeURIComponent(new URL('..', import.meta.url).pathname);
const files = ['src/core/tap-or-hold.ts', 'src/core/held-test.ts', 'SUB MODULE - MXL-Video.WBSps.ca/TALLY/web/lamp-walk.ts'];
const bundled = join(mkdtempSync(join(tmpdir(), 'tally-test-')), 'tally-test.mjs');
const entry = { name: 'entry', resolveId: (id) => (id === 'tally-test' ? id : null), load: (id) => (id === 'tally-test' ? files.map((file) => `export * from ${JSON.stringify(`${root}${file}`)};`).join('\n') : null) };
await build({ input: 'tally-test', plugins: [entry], output: { file: bundled }, logLevel: 'silent' });
const { tapOrHold, heldTestKey, holdsTest, windowHolder, HOLD_REPEAT_MILLISECONDS, walkWords } = await import(bundled);

mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
const { window } = new JSDOM('<!doctype html><body><div id="rack"></div></body>');
const rack = window.document.getElementById('rack');

/** Every request that the stand-in Tap got, in turn, and the repeat timers that run. */
const sent = [];
const timers = new Map();
let nextTimer = 1;
/** The answers of the Tap: the state after the request. */
const answers = [];
const world = {
  send(route, body, keepalive) { sent.push({ route, body, keepalive }); return Promise.resolve({ lamps: [{ test: body.on }] }); },
  every(milliseconds, action) { timers.set(nextTimer, { milliseconds, action }); return nextTimer++; },
  stop(timer) { timers.delete(timer); },
};
/** Lets one second pass: each repeat timer acts one time. */
const second = () => { for (const timer of [...timers.values()]) timer.action(); };
/** The lamp that the face shows. Why: the key is made new from it at each press. */
let picked = 3;
/** Draws the face again, as the module does while a key is held: every element is new. */
function draw() {
  rack.innerHTML = '<button type="button" data-test>TEST</button><button type="button" data-other>WALK</button>';
}
let clicksSeenByTheModule = 0;
tapOrHold(rack, (target) => {
  if (!target.closest('[data-test]')) return null;
  const lamp = picked;
  return heldTestKey({ name: `tally/lamp/${lamp}/test`, route: '/api/tally', body: (on, holder) => ({ test_lamp: lamp, on, holder }), answered: (reply) => { answers.push(reply); draw(); } }, world);
});
rack.addEventListener('click', () => { clicksSeenByTheModule += 1; });

function pointer(type, pointerId = 1) {
  const event = new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0 });
  Object.defineProperty(event, 'pointerId', { value: pointerId });
  return event;
}
const settle = () => new Promise((resolve) => setImmediate(resolve));
const down = () => rack.querySelector('[data-test]').dispatchEvent(pointer('pointerdown'));
async function up() {
  window.dispatchEvent(pointer('pointerup'));
  await settle();
}
function fresh() {
  sent.length = 0;
  answers.length = 0;
  timers.clear();
  picked = 3;
  clicksSeenByTheModule = 0;
  draw();
}

test('the hand goes down: the hold, with the name of this window', async () => {
  fresh();
  down();
  await settle();
  assert.deepEqual(sent, [{ route: '/api/tally', body: { test_lamp: 3, on: true, holder: windowHolder }, keepalive: false }]);
  assert.match(windowHolder, /^window-[0-9a-f]{4}$/);
  assert.equal(holdsTest('tally/lamp/3/test'), true);
  assert.equal(timers.size, 1);
  assert.equal([...timers.values()][0].milliseconds, HOLD_REPEAT_MILLISECONDS);
  await up();
});

test('the hand stays down: the same hold again each second, also when the face is drawn again', async () => {
  fresh();
  down();
  await settle();
  assert.equal(answers.length, 1, 'the answer drew the face again: the key that went down is gone');
  second();
  second();
  await settle();
  assert.deepEqual(sent.map((request) => request.body.on), [true, true, true]);
  assert.ok(sent.every((request) => request.body.test_lamp === 3 && request.body.holder === windowHolder));
  await up();
  assert.deepEqual(sent.at(-1), { route: '/api/tally', body: { test_lamp: 3, on: false, holder: windowHolder }, keepalive: true }, 'the release leaves a closing page');
  assert.equal(timers.size, 0, 'no repeat after the release');
  assert.equal(holdsTest('tally/lamp/3/test'), false);
});

test('a short press: still a hold and a release, in that order; the Tap shows it for half a second', async () => {
  fresh();
  down();
  mock.timers.tick(20);
  await up();
  assert.deepEqual(sent.map((request) => request.body.on), [true, false]);
});

test('the lamp picked at the press is the lamp released, also when the pick changes meanwhile', async () => {
  fresh();
  down();
  await settle();
  picked = 9;
  draw();
  await up();
  assert.deepEqual(sent.map((request) => [request.body.test_lamp, request.body.on]), [[3, true], [3, false]]);
});

test('the page is hidden while holding: the release is sent; the click after a press does nothing', async () => {
  fresh();
  down();
  await settle();
  Object.defineProperty(window.document, 'hidden', { value: true, configurable: true });
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  await settle();
  Object.defineProperty(window.document, 'hidden', { value: false, configurable: true });
  assert.deepEqual(sent.map((request) => request.body.on), [true, false]);
  assert.equal(timers.size, 0);
  rack.querySelector('[data-test]').dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  assert.equal(clicksSeenByTheModule, 0, 'the module needs no click code for a TEST key');
  rack.querySelector('[data-other]').dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  assert.equal(clicksSeenByTheModule, 1, 'another key of the module clicks as before');
});

test('a click with no press (a screen reader) holds nothing: a TEST is never latched', async () => {
  fresh();
  mock.timers.tick(5_000);
  rack.querySelector('[data-test]').dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
  await settle();
  assert.deepEqual(sent, []);
});

test('the words of the WALK: where it is, then what was not received', () => {
  assert.equal(walkWords({ lamp: 4, position: 2, count: 12, seconds: 2, running: true, not_received: [2] }), 'WALK 2 OF 12: LAMP 4');
  assert.equal(walkWords({ lamp: 0, position: 0, count: 12, seconds: 2, running: false, not_received: [2, 7] }), 'WALK: NOT RECEIVED 2, 7');
  assert.equal(walkWords({ lamp: 0, position: 0, count: 12, seconds: 2, running: false, not_received: [] }), 'WALK: ALL 12 RECEIVED');
  assert.equal(walkWords({ lamp: 0, position: 0, count: 0, seconds: 0, running: false, not_received: [] }), '', 'no walk yet: no words');
});
