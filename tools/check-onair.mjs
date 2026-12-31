#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-onair.mjs: the rules of the ON AIR screen (src/views/onair/onair-state.ts).
 *
 * Why: a lamp that says ON AIR when nothing says so is worse than no lamp.
 *
 * Usage:
 *     node tools/check-onair.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { canToggle, defaultLayout, endpointsOf, isSource, noAnswers, placed, readSource, safeLayout, sourceChoices, sourceLabel, VENUE_NAMES, warnings } from '../src/views/onair/onair-state.ts';

const line = (change) => ({ call: 'idle', caller: '', on_air: false, held: false, error: '', caller_decibels: -120, ...change });

test('with no answer each source is dark and not known', () => {
  for (const { value } of sourceChoices()) {
    const found = readSource(value, noAnswers(), [1]);
    assert.equal(found.lit, false, value);
    assert.equal(found.known, false, value);
  }
});

test('tally: red only; amber (rehearsal) is not on air', () => {
  const answers = { ...noAnswers(), tally: { lamps: [{ n: 1, colour: 'amber', name: 'ONE' }, { n: 2, colour: 'red', name: 'TWO' }] } };
  assert.equal(readSource('tally', answers, []).words, 'TWO');
  assert.equal(readSource('lamp:1', answers, []).lit, false);
});

test('microphone: a latched announcer, or an open console channel with a microphone', () => {
  const channel = { ch: 3, on: true, flow: 'a', level_db: 0, label: 'HOST', dbfs: [-20] };
  const answers = { ...noAnswers(), intercom: { stn: [{ n: 1, mic: false, talkback: true }] }, faders: { channels: [channel] } };
  assert.equal(readSource('mic', answers, []).lit, false);
  assert.equal(readSource('mic', answers, [3]).words, 'HOST');
  assert.equal(readSource('channel:3', answers, []).level, -20);
  channel.level_db = -80;
  assert.equal(readSource('channel:3', answers, []).lit, false);
});

test('microphone: a channel on its second input reads the source and the microphone of that input (XTM #429)', () => {
  const channel = { ch: 3, on: true, flow: 'a', level_db: 0, label: 'HOST', dbfs: [-20], input_in_use: 2, second: { flow: 'b', label: 'HOST SPARE', sens_db: 0 } };
  const answers = { ...noAnswers(), faders: { channels: [channel] } };
  // The microphone of input 1 does not count while input 2 is heard.
  assert.equal(readSource('mic', answers, [3]).lit, false);
  assert.equal(readSource('mic', answers, { first: [3], second: [] }).lit, false);
  assert.equal(readSource('mic', answers, { first: [], second: [3] }).words, 'HOST SPARE');
  assert.equal(readSource('channel:3', answers, []).words, 'HOST SPARE');
  // Input 2 lost its source: the channel is not open.
  channel.second.flow = '';
  assert.equal(readSource('channel:3', answers, []).lit, false);
  // Back on input 1, and a reply of a Tap from before the second input.
  channel.input_in_use = 1;
  assert.equal(readSource('mic', answers, { first: [3], second: [] }).words, 'HOST');
  delete channel.input_in_use; delete channel.second;
  assert.equal(readSource('mic', answers, [3]).words, 'HOST');
});

test('microphone: a channel on playback is open, but it is no live microphone (XTM #430)', () => {
  const channel = { ch: 3, on: true, flow: 'a', level_db: 0, label: 'HOST', dbfs: [-20], replay: true, replay_flow: 'wbs-sprockets-strip-3' };
  const answers = { ...noAnswers(), faders: { channels: [channel] } };
  assert.equal(readSource('mic', answers, [3]).lit, false);
  assert.equal(readSource('channel:3', answers, []).words, 'PLAYBACK');
  channel.replay = false;
  assert.equal(readSource('mic', answers, [3]).words, 'HOST');
});

test('telephone: ringing blinks; on air only when connected, on air and not held', () => {
  const answers = { ...noAnswers(), telephone: { lines: [line({ call: 'ringing' }), line({ call: 'connected', on_air: true, held: true })] } };
  assert.equal(readSource('line:1', answers, []).blink, true);
  assert.equal(readSource('phone-air', answers, []).lit, false);
  assert.equal(readSource('phone', answers, []).lit, true);
});

test('venue: its ON AIR light is lit for the whole show, amber in REHEARSE, dark OFF AIR, not known with no answer (#450)', () => {
  const shows = (states) => ({ ...noAnswers(), shows: { shows: [], ended: [], venue_states: Object.entries(states).map(([name, state]) => ({ name, state, on_air: state === 'on_air', shows: [] })) } });
  const answers = shows({ arena: 'on_air', studio: 'rehearse', stage: 'off_air' });
  // every microphone is closed (no faders, no intercom in the answers): the light of the arena is lit all the same
  const arena = readSource('venue:arena', answers, []);
  assert.deepEqual([arena.lit, arena.known, arena.words, arena.rehearse], [true, true, 'ON AIR', false]);
  const studio = readSource('venue:studio', answers, []);
  assert.deepEqual([studio.lit, studio.words, studio.rehearse], [true, 'REHEARSE', true], 'REHEARSE is amber, never red');
  const stage = readSource('venue:stage', answers, []);
  assert.deepEqual([stage.lit, stage.known], [false, true]);
  // the Tap did not answer: not lit and not known, the tile shows NO ANSWER and never a false ON AIR
  const silent = readSource('venue:arena', noAnswers(), []);
  assert.deepEqual([silent.lit, silent.known, silent.words], [false, false, 'NO ANSWER']);
  // a Tap from before the venues answers no `venue_states`: not known
  assert.equal(readSource('venue:arena', { ...noAnswers(), shows: { shows: [], ended: [] } }, []).known, false);
  assert.deepEqual(endpointsOf('venue:arena'), ['shows']);
  assert.equal(sourceLabel('venue:concerthall'), 'VENUE CONCERTHALL');
  assert.equal(isSource('venue'), false);
  assert.equal(isSource('venue:nowhere'), false);
  assert.equal(isSource('venue:3'), false);
  assert.deepEqual(sourceChoices().filter((choice) => choice.group === 'VENUE').map((choice) => choice.value), VENUE_NAMES.map((name) => `venue:${name}`));
  assert.equal(safeLayout(JSON.stringify({ width: 6, tiles: [{ key: 'a', kind: 'lamp', source: 'venue:arena' }] })).tiles[0].source, 'venue:arena');
  // a lamp of the other sources is never a rehearsal
  assert.equal(readSource('tally', { ...noAnswers(), tally: { lamps: [{ n: 1, colour: 'red', name: 'CAM 1' }] } }, []).rehearse, false);
});

test('warnings: a silent Tap and a dead air alarm have words', () => {
  assert.equal(warnings(noAnswers(), ['presence'])[0].words, 'NO ANSWER FROM THE AUDIO TAP');
  const answers = { ...noAnswers(), presence: { detectors: [{ n: 1, flow: 'a', label: 'PROGRAM', dead_air: true }] } };
  assert.deepEqual(warnings(answers, ['presence']).map((alarm) => alarm.words), ['PROGRAM: DEAD AIR']);
});

test('the layout: the standard one asks only for what it shows; tiles stay on the grid; bad storage is made safe', () => {
  assert.deepEqual(safeLayout('nonsense'), defaultLayout());
  assert.ok(defaultLayout().tiles.every((tile) => tile.touch === 'nothing'));
  assert.deepEqual(endpointsOf('phone'), ['telephone']);
  const moved = placed(defaultLayout().tiles[2], { column: 99, rows: 0 });
  assert.equal(moved.column + moved.columns, 12);
  assert.equal(moved.rows, 1);
  const kept = safeLayout(JSON.stringify({ width: 7, tiles: [{ key: 'a', kind: 'lamp', source: 'phone', touch: 'toggle' }, { kind: 'bad' }] }));
  assert.equal(kept.width, 6);
  assert.deepEqual(kept.tiles.map((tile) => tile.touch), ['nothing']);
  assert.equal(canToggle('turret:2'), true);
  assert.equal(canToggle('turret'), false);
});
