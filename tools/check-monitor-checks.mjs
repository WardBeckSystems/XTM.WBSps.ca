#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-monitor-checks.mjs: the footer mark CHECK while a listening check of the monitor is on
 * (src/app/monitor-check-mark.ts; XTM (Ward-Beck XTM console) issue 436), and the small sums of the control room
 * module (SUB MODULE - Monitor.WBSps.ca/web/control-room.ts).
 *
 *   words    the mark names each check one time: Cue/HP, the control room and each output
 *   no mark  no check on, no Tap, and a Tap from before the checks
 *   press    a press sends {"normal": "all"}; the mark goes dark only from the Tap's answer
 *   level    two wheels in a row make one level; the list of trims has the trim that is set
 *
 * Why: a check that is left on changes what the operator hears. A stand-in answers, never a Tap.
 *
 * Usage: node tools/check-monitor-checks.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { json, load, openPage, until } from './stand-in-page.mjs';

const window = openPage('<div class="drawer-toggle"><button id="btnMonitorCheck" hidden></button></div>');
const { checkMarkWords, initialiseMonitorCheckMark, joinLevels, trimChoices, checkWords } = await load(
  "export * from './src/app/monitor-check-mark'; export { joinLevels, trimChoices, checkWords } from './SUB MODULE - Monitor.WBSps.ca/web/control-room';");

/** An answer of the Tap with no check on. */
const normal = { checks: false, mono: false, cut_left: false, cut_right: false, invert_right: false, outputs: [], control_room: { checks: false, cut_left: false } };

test('the mark names each check one time', () => {
  assert.equal(checkMarkWords(normal), '');
  assert.equal(checkMarkWords({ ...normal, checks: true, cut_left: true }), 'CHECK: CUT L');
  assert.equal(checkMarkWords({ ...normal, control_room: { checks: true, cut_left: true, invert_right: true }, outputs: [{ cut_left: true, mono: true }] }), 'CHECK: MONO · CUT L · Ø R');
  assert.equal(checkWords({ mono: true, cut_right: true }).join(' '), 'MONO CUT R');
});

test('no Tap and an older Tap give no mark', () => {
  assert.equal(checkMarkWords(null), '');
  // a Tap from before the checks has MONO, but no `checks` key: its MONO is on its own key, as before
  assert.equal(checkMarkWords({ mono: true, outputs: [] }), '');
});

test('a press clears each check, and the mark follows the Tap', async () => {
  const sent = [];
  let state = { ...normal, checks: true, cut_right: true };
  let refuses = false;
  globalThis.fetch = async (address, options = {}) => {
    assert.equal(new URL(String(address)).pathname, '/api/headphones');
    if (options.method !== 'POST') return json(state);
    sent.push(JSON.parse(options.body));
    if (refuses) return json({ error: 'busy' }, 400);
    state = normal;
    return json(state);
  };
  const mark = document.getElementById('btnMonitorCheck');
  const stop = initialiseMonitorCheckMark();
  assert.ok(await until(() => !mark.hidden), 'the mark did not light');
  assert.equal(mark.textContent, 'CHECK: CUT R');
  refuses = true;
  mark.click();
  assert.ok(await until(() => /^NOT CLEARED: the TAP said busy/.test(mark.title)), `the refusal is not told: ${mark.title}`);
  assert.equal(mark.hidden, false, 'a press that the Tap refused leaves the mark lit');
  refuses = false;
  mark.click();
  assert.ok(await until(() => mark.hidden), 'the mark did not go dark');
  assert.deepEqual(sent, [{ normal: 'all' }, { normal: 'all' }]);
  stop();
});

test('two wheels in a row make one level', () => {
  assert.equal(joinLevels(1, 1), 1);
  assert.equal(joinLevels(0.8, 0.5), 0.3, 'the decibels of the two add: 12 and 30 under full are 42');
  assert.equal(joinLevels(0.6, 0), 0, 'a wheel at the bottom is off');
  assert.equal(joinLevels(0.2, 0.3), 0, 'never under the bottom');
  assert.deepEqual(trimChoices(-4.5, -6), [0, -1, -2, -3, -4, -4.5, -5, -6]);
});

test.after(() => window.close());
