#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-listen-clear.mjs: tests SOLO CLEAR, the one action behind every clear key of the console (XTM (Ward-Beck XTM
 * console) issue 404), and the words of the solo inputs on a monitor module (XTM issue 452).
 *
 * - Faders `web/listen-clear.ts`: a PFL (pre-fader listen), AFL (after-fader listen) or SOLO key lit in the answer of
 *   the Tap lights the key and is named; a press sends one POST; an older Tap that refuses it gets one POST for each
 *   lit key; no answer gives false.
 * - M460-Router `web/master-buses.ts`: the key of the rack is lit from the words of the console, and dead without them.
 * - Monitor `web/solo-words.ts`: the line of the face for each state of SOLO ASSIGN.
 *
 * No page and no Tap: the calls go to a stand-in that notes them.
 *
 * Usage: node tools/check-listen-clear.mjs   Exit 1 on any fault.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearKeyName, clearListenKeys, listenKeysLit, listenWords } from '../SUB MODULE - Faders.WBSps.ca/web/listen-clear.ts';
import { rackClearKey } from '../SUB MODULE - M460-Router.WBSps.ca/web/master-buses.ts';
import { busTitle, moduleOf, soloLine } from '../SUB MODULE - Monitor.WBSps.ca/web/solo-words.ts';

const ADDRESS = 'http://tap.test/api/faders';
/** The answer of a Tap with PFL on 3 and 7, AFL on 4 and SOLO on 12. */
const LIT = { listen_clear: true, channels: [{ ch: 1 }, { ch: 3, pfl: true }, { ch: 4, afl: true }, { ch: 7, pfl: true }, { ch: 12, solo: true, solo_safe: true }] };
/** The same keys from a Tap from before SOLO CLEAR: it has no lamp of its own. */
const LIT_OLDER_TAP = { channels: LIT.channels };
const DARK = { listen_clear: false, channels: [{ ch: 1 }, { ch: 2, solo_safe: true }] };

/** Makes a stand-in for `fetch` that notes each body and answers with `answer(body)`. */
function standIn(answer) {
  const sent = [];
  return { sent, send: async (address, request) => { assert.equal(address, ADDRESS); assert.equal(request.method, 'POST'); sent.push(JSON.parse(request.body)); return answer(JSON.parse(request.body)); } };
}

test('a key lit in the answer of the Tap lights the clear key, and is named', () => {
  const lit = listenKeysLit(LIT);
  assert.deepEqual(lit, { any: true, solo: [12], beforeFader: [3, 7], afterFader: [4] });
  assert.equal(listenWords(lit, false), 'PFL 3, 7; AFL 4; SOLO 12');
  assert.equal(clearKeyName('SOLO CLEAR', lit, false), 'SOLO CLEAR: PFL 3, 7; AFL 4; SOLO 12');
  assert.equal(listenWords(lit, true), 'PFL 3, 7; AFL 4; SIP 12', 'solo in place: a SOLO reads SIP');
});

test('nothing lit: the key is dark and says so; SOLO SAFE lights nothing', () => {
  const lit = listenKeysLit(DARK);
  assert.deepEqual(lit, { any: false, solo: [], beforeFader: [], afterFader: [] });
  assert.equal(listenWords(lit, false), '');
  assert.equal(clearKeyName('S/OFF', lit, false), 'S/OFF: no SOLO, PFL or AFL is on');
});

test('an older Tap has no lamp: the channels give it', () => {
  assert.equal(listenKeysLit(LIT_OLDER_TAP).any, true);
  assert.equal(listenKeysLit({ channels: DARK.channels }).any, false);
});

test('the lamp of the Tap wins over the channels of this page', () => {
  // A key lit on a channel that this page does not show still lights the clear key.
  assert.equal(listenKeysLit({ listen_clear: true, channels: [] }).any, true);
});

test('a press sends one POST, whatever is lit', async () => {
  const tap = standIn(() => ({ ok: true }));
  assert.equal(await clearListenKeys(ADDRESS, listenKeysLit(LIT), tap.send), true);
  assert.deepEqual(tap.sent, [{ listen_clear: true }]);
});

test('an older Tap refuses the clear: one POST for each lit key, and SOLO SAFE is not sent', async () => {
  const tap = standIn((body) => ({ ok: !('listen_clear' in body) }));
  assert.equal(await clearListenKeys(ADDRESS, listenKeysLit(LIT_OLDER_TAP), tap.send), true);
  assert.deepEqual(tap.sent, [{ listen_clear: true }, { ch: 12, solo: false }, { ch: 3, pfl: false }, { ch: 7, pfl: false }, { ch: 4, afl: false }]);
});

test('an older Tap that also refuses a key gives false', async () => {
  const tap = standIn(() => ({ ok: false }));
  assert.equal(await clearListenKeys(ADDRESS, listenKeysLit(LIT_OLDER_TAP), tap.send), false);
});

test('no answer gives false, and nothing more is sent', async () => {
  const sent = [];
  const done = await clearListenKeys(ADDRESS, listenKeysLit(LIT), async (_address, request) => { sent.push(request.body); throw new Error('no Tap'); });
  assert.equal(done, false);
  assert.equal(sent.length, 1);
});

test('the M460 in the console: lit from the words of the console, dark with none, dead without the console', () => {
  const lit = rackClearKey(listenWords(listenKeysLit(LIT), false));
  assert.match(lit, /class="m460-toolbar-key lit-amber"/);
  assert.match(lit, /aria-label="SOLO CLEAR: PFL 3, 7; AFL 4; SOLO 12"/);
  assert.match(lit, />SOLO CLEAR<\/button>$/);
  assert.doesNotMatch(lit, /disabled/);
  const dark = rackClearKey('');
  assert.doesNotMatch(dark, /lit-amber|disabled/);
  assert.match(dark, /no SOLO, PFL or AFL is on/);
  const dead = rackClearKey(null);
  assert.match(dead, / disabled /);
  assert.match(dead, /the console gave this rack no listen keys/);
});

test('the words of the console are text, never markup', () => {
  assert.doesNotMatch(rackClearKey('<img src=x onerror=alert(1)>'), /<img/);
});

/** Makes the part of one M475A in GET /api/headphones. */
const monitor = (assign, solo, source = 'wbs_hw1') => ({ solo_assign: assign, source, solo: { control: null, heard: null, by: assign, pfl: false, afl: false, dim: false, mute: false, ...solo } });

test('the line of the face: nothing to say in OFF, in DIRECT and on an older Tap', () => {
  assert.equal(soloLine(null, false), '');
  assert.equal(soloLine({ source: 'wbs_hw1' }, false), '', 'an older Tap has no solo keys');
  assert.equal(soloLine(monitor('off', { pfl: true }), true), '');
  assert.equal(soloLine(monitor('direct', { pfl: true, heard: 'pfl' }), false), '');
});

test('the line of the face: LOGIC with no ARMED program reads DIRECT: NO PROGRAM', () => {
  assert.equal(soloLine(monitor('logic', { by: 'fallback' }), false), 'DIRECT: NO PROGRAM');
  assert.equal(soloLine(monitor('logic', { by: 'logic' }), false), '');
  assert.equal(soloLine(monitor('logic', { by: 'logic', dim: true }), false), 'LOGIC: DIM');
  assert.equal(soloLine(monitor('logic', { by: 'logic', dim: true, mute: true }), false), 'LOGIC: MUTE + DIM');
});

test('the line of the face: an output with no INPUT cannot play a solo', () => {
  assert.equal(soloLine(monitor('direct', { afl: true }, ''), true), 'NO INPUT: SOLO NOT HEARD');
  assert.equal(soloLine(monitor('direct', {}, ''), true), '', 'no solo is active: nothing is missed');
  assert.equal(soloLine(monitor('direct', { afl: true }, ''), false), '', 'the Cue/HP module always has an INPUT');
});

test('the lamp of a solo input says active, heard, and that SOLO ASSIGN is OFF', () => {
  assert.equal(busTitle('pfl', monitor('direct', { pfl: true, heard: 'pfl' })), "This module plays the console's PFL");
  assert.equal(busTitle('afl', monitor('direct', { afl: true })), 'AFL is active');
  assert.equal(busTitle('afl', monitor('off', { afl: true })), 'AFL is active: SOLO ASSIGN is OFF');
  assert.equal(busTitle('pfl', monitor('direct', {})), 'PFL is not active');
  assert.equal(busTitle('pfl', { source: 'wbs_hw1' }), "The console's PFL input");
});

test('the board finds its own M475A in the answer', () => {
  const reply = { ...monitor('direct', {}), outputs: [{ sink: 'alsa_output.one', ...monitor('logic', {}) }] };
  assert.equal(moduleOf(reply, '')?.solo_assign, 'direct');
  assert.equal(moduleOf(reply, 'alsa_output.one')?.solo_assign, 'logic');
  assert.equal(moduleOf(reply, 'alsa_output.gone'), null);
  assert.equal(moduleOf(null, ''), null);
});
