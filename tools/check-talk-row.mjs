#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-talk-row.mjs: the TALK row of the intercom (SUB MODULE - COMS.WBSps.ca/web/talk-row.ts and
 * talk-group-sheet.ts; XTM (Ward-Beck XTM console) issue 435) and its place in the footer (src/app/talk-row.ts).
 *
 *   no row    no Tap, and a Tap from before the talk groups (404): the host stays hidden
 *   keys      four keys with their names; a key is lit only from the Tap's answer
 *   press     a tap latches, a second tap lets go, a hold talks while held (the console's rule, src/core/tap-or-hold.ts); no microphone: the row says so, nothing sent
 *   sheet     the key of an empty group and each name open the sheet; SAVE sends the group, a refusal stays on the
 *             sheet, CANCEL sends nothing
 *   footer    the page has the host, and the row is loaded after the first paint
 *
 * Why: a talk key opens a microphone. A stand-in answers, never a Tap.
 *
 * Usage: node tools/check-talk-row.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { json, load, openPage, until } from './stand-in-page.mjs';

const window = openPage('<span id="row"></span>');
const { mountTalkRow, pressOutcome, TAP_LIMIT_MILLISECONDS, DESTINATION_FAMILIES } = await load(
  "export * from './SUB MODULE - COMS.WBSps.ca/web/talk-row'; export { DESTINATION_FAMILIES } from './SUB MODULE - COMS.WBSps.ca/web/talk-group-sheet'; export { TAP_LIMIT_MILLISECONDS } from './src/core/tap-or-hold';");

/** The state of a stand-in Tap, and what the row sent to it. */
let tap = null;
let answer = 'state';
const sent = [];
const fresh = () => ({ microphone: 'CONTROL ROOM', patched: true, groups: [
  { number: 1, name: 'CREW', destinations: ['TB1', 'PNL3'], talk: false },
  { number: 2, name: 'TALK 2', destinations: [], talk: false },
  { number: 3, name: 'TALK 3', destinations: ['IFB1'], talk: false },
  { number: 4, name: 'TALK 4', destinations: [], talk: false }] });
globalThis.fetch = async (address, options = {}) => {
  assert.equal(new URL(String(address)).pathname, '/api/coms/talk-groups');
  if (answer === 'none') throw new TypeError('Failed to fetch');
  if (answer === 'older') return json({ error: 'not found' }, 404);
  if (options.method !== 'POST') return json(tap);
  const body = JSON.parse(options.body);
  sent.push(body);
  if (answer === 'refuse') return json({ error: 'GONE9 is not a destination' }, 400);
  const group = tap.groups[body.number - 1];
  Object.assign(group, body);
  return json(tap);
};
const row = document.getElementById('row');
const key = (number) => row.querySelector(`[data-talk-key="${number}"]`);
/** A pointer event of pointer 1. The stand-in page has no PointerEvent: a mouse event gets the pointer's number. */
const pointer = (target, type) => {
  const pointerEvent = new window.MouseEvent(type, { bubbles: true, button: 0, detail: 1 });
  Object.defineProperty(pointerEvent, 'pointerId', { value: 1 });
  target.dispatchEvent(pointerEvent);
};
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
/** Mounts the row against the stand-in in the state `kind`, and waits for its first question. */
async function mounted(kind) {
  answer = kind;
  tap = fresh();
  sent.length = 0;
  const unmount = mountTalkRow(row, 'http://localhost:8467');
  await wait(60);
  return unmount;
}

test('what a press does', () => {
  const [crew, empty] = fresh().groups;
  assert.equal(pressOutcome(crew, true), 'talk');
  assert.equal(pressOutcome({ ...crew, talk: true }, true), 'let-go');
  assert.equal(pressOutcome({ ...crew, talk: true }, false), 'let-go', 'a key that is in can always be let go');
  assert.equal(pressOutcome(crew, false), 'no-microphone');
  assert.equal(pressOutcome(empty, true), 'sheet');
  assert.equal(pressOutcome(undefined, true), 'sheet');
  assert.equal(DESTINATION_FAMILIES.reduce((count, [, members]) => count + members.length, 0), 57, 'each destination of the Tap is on the sheet');
});

test('no Tap and an older Tap give no row', async () => {
  for (const kind of ['none', 'older']) {
    const unmount = await mounted(kind);
    assert.equal(row.hidden, true, kind);
    assert.equal(row.childElementCount, 0, `${kind}: no key is made before a Tap with talk groups answers`);
    unmount();
  }
});

test('four keys with their names, lit only from the Tap', async () => {
  const unmount = await mounted('state');
  assert.equal(row.hidden, false);
  assert.deepEqual([...row.querySelectorAll('[data-talk-name]')].map((name) => name.textContent), ['CREW:', 'TALK 2:', 'TALK 3:', 'TALK 4:']);
  assert.equal(row.querySelectorAll('[data-talk-key]').length, 4);
  assert.equal(key(1).getAttribute('aria-pressed'), 'false');
  unmount();
});

test('a tap latches, a second tap lets go, a hold talks while held', async () => {
  const unmount = await mounted('state');
  pointer(key(1), 'pointerdown');
  pointer(window, 'pointerup');
  assert.ok(await until(() => key(1).getAttribute('aria-pressed') === 'true'), 'the key did not light from the answer');
  assert.deepEqual(sent, [{ number: 1, talk: true }], 'a tap: the key stays in');
  pointer(key(1), 'pointerdown');
  pointer(window, 'pointerup');
  assert.ok(await until(() => key(1).getAttribute('aria-pressed') === 'false'));
  assert.deepEqual(sent.at(-1), { number: 1, talk: false });
  sent.length = 0;
  pointer(key(3), 'pointerdown');
  await wait(TAP_LIMIT_MILLISECONDS + 80);
  assert.equal(key(3).getAttribute('aria-pressed'), 'true', 'held: it talks');
  pointer(window, 'pointerup');
  assert.ok(await until(() => key(3).getAttribute('aria-pressed') === 'false'), 'the hold did not let go');
  assert.deepEqual(sent, [{ number: 3, talk: true }, { number: 3, talk: false }]);
  unmount();
});

test('a refusal leaves the key dark and says why', async () => {
  const unmount = await mounted('state');
  answer = 'refuse';
  pointer(key(1), 'pointerdown');
  pointer(window, 'pointerup');
  assert.ok(await until(() => /^NOT TALKING: the TAP said /.test(row.querySelector('.talk-says').textContent)));
  assert.equal(key(1).getAttribute('aria-pressed'), 'false');
  unmount();
});

test('no microphone: NO MIC, and nothing is sent', async () => {
  const unmount = await mounted('state');
  tap.patched = false;
  await wait(1100); // the next question
  assert.equal(row.querySelector('.talk-says').textContent, 'NO MIC');
  pointer(key(1), 'pointerdown');
  pointer(window, 'pointerup');
  key(1).click();
  await wait(40);
  assert.deepEqual(sent, []);
  unmount();
});

test('the sheet: SAVE sends the group, a refusal stays, CANCEL sends nothing', async () => {
  const unmount = await mounted('state');
  // the key of an empty group opens the sheet, and talks to nobody
  pointer(key(2), 'pointerdown');
  pointer(window, 'pointerup');
  key(2).click();
  assert.ok(await until(() => document.querySelector('dialog.talk-sheet')), 'the sheet did not open');
  assert.deepEqual(sent, []);
  let sheet = document.querySelector('dialog.talk-sheet');
  const buttons = () => [...sheet.querySelectorAll('button')];
  buttons().find((button) => button.textContent === 'CANCEL').click();
  assert.equal(document.querySelector('dialog.talk-sheet'), null);
  assert.deepEqual(sent, [], 'CANCEL sends nothing');
  // the name opens it too; the group's own destinations are ticked
  row.querySelector('[data-talk-name="1"]').click();
  assert.ok(await until(() => document.querySelector('dialog.talk-sheet')));
  sheet = document.querySelector('dialog.talk-sheet');
  const ticked = () => [...sheet.querySelectorAll('input[type="checkbox"]')].filter((box) => box.checked).map((box) => box.value);
  assert.deepEqual(ticked(), ['TB1', 'PNL3']);
  sheet.querySelector('input[type="text"]').value = 'FLOOR';
  sheet.querySelector('input[value="IFB2"]').checked = true;
  answer = 'refuse';
  sheet.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  assert.ok(await until(() => /^NOT SAVED: the TAP said GONE9/.test(sheet.querySelector('.talk-sheet-says').textContent)), 'the refusal is not on the sheet');
  assert.ok(document.querySelector('dialog.talk-sheet'), 'a refused SAVE leaves the sheet open');
  answer = 'state';
  sheet.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  assert.ok(await until(() => !document.querySelector('dialog.talk-sheet')), 'SAVE did not close the sheet');
  assert.deepEqual(sent.at(-1), { number: 1, name: 'FLOOR', destinations: ['TB1', 'PNL3', 'IFB2'] });
  assert.equal(row.querySelector('[data-talk-name="1"]').textContent, 'FLOOR:');
  unmount();
});

test('the footer has the host, and the row is loaded after the first paint', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(page, /<span class="footer-talk-row" id="footerTalkRow" hidden/);
  const source = readFileSync(new URL('../src/app/talk-row.ts', import.meta.url), 'utf8');
  assert.match(source, /afterPaint\(\(\) => \{\s*void import\('\.\.\/\.\.\/SUB MODULE - COMS\.WBSps\.ca\/web\/talk-row'\)/);
  assert.match(readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8'), /^\s*void initialiseTalkRow\(\);/m);
});

test.after(() => window.close());
