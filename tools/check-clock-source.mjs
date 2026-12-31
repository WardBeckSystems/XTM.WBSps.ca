#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-clock-source.mjs: which clock the computer follows, on the footer and on the M319
 * (src/core/clock-source.ts, src/app/clock-line.ts, src/views/clock-sources-box.ts; XTM (Ward-Beck XTM console)
 * issue 447).
 *
 *   master   CLOCK MASTER names PTP (Precision Time Protocol) only when the computer follows it; an older Tap
 *            gives "PTP heard"
 *   footer   no line at launch; CLOCK PTP with the first answer; red on a fall; CLOCK - when the Tap goes
 *   older    no Tap from the start, and a Tap from before the clock source (404), give no line
 *   list     the sources in order, the one in use lit; FIRST sends the source; RETURN only when a source is held
 *            and the Tap controls the order; a refusal is told
 *
 * Why: the M319 called PTP the master as soon as a grandmaster was heard. A stand-in answers, never a Tap.
 *
 * Usage: node tools/check-clock-source.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { json, load, openPage, until } from './stand-in-page.mjs';

const window = openPage(`<div class="drawer-toggle"><span class="footer-changes-column"><span id="footerShowState"></span><button id="btnMonitorCheck" hidden></button></span>
  <button id="btnViewTiming"></button></div><section id="clockModule"></section>`);
const { clockMasterWords, clockLineWords, initialiseClockLine, ClockSourcesBox } = await load(
  "export * from './src/core/clock-source'; export * from './src/app/clock-line'; export * from './src/views/clock-sources-box';");

/** An answer of the Tap: PTP in use, learned. */
const followed = {
  in_use: 'ptp', words: 'PTP', first: 'ptp', chosen: false, fallen: false, since: 0, reason: '', alarm: '', service: 'chrony', controls: false,
  sources: [{ name: 'ptp', words: 'PTP', state: 'in_use', held: false }, { name: 'network_time', words: 'NETWORK TIME', state: 'ready', held: false }, { name: 'internal', words: 'INTERNAL', state: 'ready', held: false }],
};
/** The same computer after the grandmaster went. */
const fallen = {
  ...followed, in_use: 'network_time', words: 'NETWORK TIME', fallen: true, since: 1798732800, reason: 'grandmaster 00-1d-c1 is not heard', alarm: 'CLOCK: PTP LOST, ON NETWORK TIME',
  sources: [{ name: 'ptp', words: 'PTP', state: 'lost', held: false }, { name: 'network_time', words: 'NETWORK TIME', state: 'in_use', held: false }, { name: 'internal', words: 'INTERNAL', state: 'ready', held: false }],
};
const leader = { domain: 0, identity: '00-1d-c1-ff-fe-00-00-01' };

test('CLOCK MASTER names PTP only when the computer follows it', () => {
  assert.equal(clockMasterWords(followed, leader), 'PTP domain 0 GM 00-1d-c1-ff-fe-00-00-01');
  assert.equal(clockMasterWords({ ...followed, in_use: 'network_time' }, leader), 'system clock (NTP) · PTP heard, not followed');
  assert.equal(clockMasterWords({ ...followed, in_use: 'network_time' }, null), 'system clock (NTP)');
  assert.equal(clockMasterWords({ ...followed, in_use: 'internal' }, null), 'INTERNAL, no reference');
  assert.equal(clockMasterWords({ ...followed, in_use: 'reference_clock' }, null), 'REFERENCE CLOCK');
  assert.equal(clockMasterWords({ ...followed, in_use: 'unknown' }, leader), 'not known · PTP heard, not followed');
  // an older Tap, and before the first answer: heard, never "master"
  assert.equal(clockMasterWords('older', leader), 'PTP heard: domain 0 GM 00-1d-c1-ff-fe-00-00-01');
  assert.equal(clockMasterWords(null, leader), 'PTP heard: domain 0 GM 00-1d-c1-ff-fe-00-00-01');
  assert.equal(clockMasterWords('older', null), 'system clock (NTP)');
});

test('the words of the footer', () => {
  assert.equal(clockLineWords(followed), 'CLOCK PTP');
  assert.equal(clockLineWords(fallen), 'CLOCK NETWORK TIME');
  assert.equal(clockLineWords({ ...followed, in_use: 'internal', words: 'INTERNAL' }), 'CLOCK INTERNAL');
  assert.equal(clockLineWords('gone'), 'CLOCK -');
  assert.equal(clockLineWords('older'), '');
});

test('no Tap from the start and an older Tap build no line', async () => {
  let asked = 0;
  globalThis.fetch = async () => { asked++; throw new TypeError('no Tap'); };
  let stop = initialiseClockLine();
  assert.ok(await until(() => asked > 0));
  assert.equal(document.getElementById('btnClockLine'), null, 'no Tap: nothing is built');
  stop();
  asked = 0;
  globalThis.fetch = async () => { asked++; return json({ error: 'not found' }, 404); };
  stop = initialiseClockLine();
  assert.ok(await until(() => asked > 0));
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(document.getElementById('btnClockLine'), null, 'an older Tap: nothing is built');
  stop();
});

test('the line is built with the first answer, and a press opens TIMING', async () => {
  const launch = document.querySelectorAll('*').length;
  globalThis.fetch = async (address) => {
    assert.equal(new URL(String(address)).pathname, '/api/clock-source');
    return json(followed);
  };
  const stop = initialiseClockLine();
  assert.equal(document.querySelectorAll('*').length, launch, 'nothing is built at launch');
  assert.ok(await until(() => document.getElementById('btnClockLine')), 'the line was not built');
  const line = document.getElementById('btnClockLine');
  assert.equal(line.textContent, 'CLOCK PTP');
  assert.equal(line.previousElementSibling.id, 'footerShowState', 'the line stands under the console state');
  assert.equal(line.hasAttribute('data-fallen'), false);
  let opened = 0;
  document.getElementById('btnViewTiming').addEventListener('click', () => { opened++; });
  line.click();
  assert.equal(opened, 1, 'a press opens TIMING');
  stop();
});

test('the M319 lists the sources; FIRST and RETURN send, and a refusal is told', async () => {
  const sent = [];
  let state = fallen;
  let refuses = '';
  globalThis.fetch = async (address, options = {}) => {
    if (options.method !== 'POST') return json(state);
    sent.push(JSON.parse(options.body));
    if (refuses) return json({ refused: refuses }, 409);
    if (sent.at(-1).first) state = { ...state, first: sent.at(-1).first, chosen: true, fallen: false, alarm: '', reason: '' };
    return json(state);
  };
  const module = document.getElementById('clockModule');
  const told = [];
  const box = new ClockSourcesBox(module, (answer) => told.push(answer));
  assert.ok(await until(() => module.querySelector('.clock-source-row')), 'the list was not built');
  const rows = () => [...module.querySelectorAll('.clock-source-row')].map((row) => `${row.dataset.clockState}:${row.querySelector('.clock-source-name').textContent}:${row.querySelector('.clock-source-state').textContent}`);
  assert.deepEqual(rows(), ['lost:PTP:LOST', 'in_use:NETWORK TIME:IN USE', 'ready:INTERNAL:READY']);
  assert.match(module.querySelector('.clock-source-alarm').textContent, /^CLOCK: PTP LOST, ON NETWORK TIME: grandmaster 00-1d-c1 is not heard$/);
  assert.equal(module.querySelectorAll('[data-clock-first]').length, 2, 'INTERNAL has no FIRST key');
  assert.equal(module.querySelector('[data-clock-return]'), null, 'no RETURN while the time service returns by itself');
  assert.equal(told.at(-1).in_use, 'network_time');
  module.querySelector('[data-clock-first="network_time"]').click();
  assert.ok(await until(() => module.querySelector('[data-clock-first="network_time"]')?.getAttribute('aria-pressed') === 'true'), 'FIRST did not light');
  assert.deepEqual(sent, [{ first: 'network_time' }]);
  assert.equal(module.querySelector('.clock-source-alarm'), null, 'the alarm left with the new first source');
  // the Tap controls the order and holds PTP: RETURN shows; a refusal is told
  state = { ...fallen, controls: true, sources: fallen.sources.map((source) => (source.name === 'ptp' ? { ...source, held: true } : source)) };
  await box.ask();
  assert.equal(rows()[0], 'lost:PTP:LOST · HELD');
  refuses = 'PTP is not ready';
  module.querySelector('[data-clock-return]').click();
  assert.ok(await until(() => /NOT DONE: PTP is not ready/.test(module.textContent)), `the refusal is not told: ${module.textContent}`);
  assert.deepEqual(sent.at(-1), { return: true });
  // an older Tap after that: the box hides, and CLOCK MASTER gets the word
  globalThis.fetch = async () => json({}, 404);
  await box.ask();
  assert.equal(module.querySelector('.clock-sources-box').hidden, true);
  assert.equal(told.at(-1), 'older');
});

test('the fall and the lost Tap show on the footer line', async () => {
  let state = fallen;
  globalThis.fetch = async () => { if (state === null) throw new TypeError('gone'); return json(state); };
  const stop = initialiseClockLine();
  assert.ok(await until(() => document.getElementById('btnClockLine')?.hasAttribute('data-fallen')), 'the fall is not red');
  assert.equal(document.querySelectorAll('#btnClockLine').length, 1, 'the line is built one time');
  const line = document.getElementById('btnClockLine');
  assert.equal(line.textContent, 'CLOCK NETWORK TIME');
  assert.match(line.title, /CLOCK: PTP LOST, ON NETWORK TIME \(grandmaster 00-1d-c1 is not heard\)/);
  state = null;
  assert.ok(await until(() => line.textContent === 'CLOCK -', 5000), 'the lost Tap is not shown');
  assert.equal(line.hasAttribute('data-fallen'), false);
  stop();
});

test.after(() => window.close());
