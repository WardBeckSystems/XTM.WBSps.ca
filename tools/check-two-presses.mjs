#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-two-presses.mjs: the second press while a show is ON AIR (XTM (Ward-Beck XTM console) issue 400).
 *
 *   rows       each row of the table in each state: OFF AIR and REHEARSE act on one press, ON AIR arms first
 *   window     the same key within the window acts; one millisecond later it arms again
 *   other key  another key arms that key; the first is no longer armed
 *   repeat     a key that repeats while held is not a second press
 *   off        the rule is asked only for turning on (the callers); a row not in the table takes one press
 *   older Tap  no table (404): one press for all
 *   two shows  a row of one strip follows the show that owns the strip; a shared row follows the console
 *   fader      CONTROL + click asks only for a channel fader that would rise; never for a send, a sub-group or a knob
 *
 * Why: this rule stands between one wrong touch and the programme. Runs the page's own files with stub storage.
 *
 * Usage: node tools/check-two-presses.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'rolldown';

const kept = new Map();
globalThis.localStorage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: (key) => kept.delete(key) };
globalThis.window = new EventTarget();
globalThis.location ??= { protocol: 'http:', hostname: 'localhost', port: '5173', origin: 'http://localhost:5173', pathname: '/', search: '', hash: '' };
const root = decodeURIComponent(new URL('..', import.meta.url).pathname);
const files = ['src/core/shows.ts', 'src/core/show-sync.ts', 'src/core/two-presses.ts', 'src/modules/ctrl-reset.ts'];
const bundled = join(mkdtempSync(join(tmpdir(), 'two-presses-')), 'two-presses.mjs');
const entry = { name: 'entry', resolveId: (id) => (id === 'rule' ? id : null), load: (id) => (id === 'rule' ? files.map((file) => `export * from ${JSON.stringify(`${root}${file}`)};`).join('\n') : null) };
await build({ input: 'rule', plugins: [entry], output: { file: bundled }, logLevel: 'silent' });
const page = await import(bundled);

/** The table as the Audio Tap gives it (Module-Core plugin/src/two_presses.rs). */
const TABLE = {
  window_milliseconds: 3000,
  rows: [
    { row: 'tone_to_main', label: 'TONE TO A MAIN', state_of: 'console' },
    { row: 'talkback_to_main', label: 'TALKBACK TO A MAIN', state_of: 'console' },
    { row: 'solo_mode', label: 'SOLO MODE ON', state_of: 'console' },
    { row: 'test_mode', label: 'TEST MODE ON', state_of: 'console' },
    { row: 'fader_to_unity', label: 'FADER UP TO UNITY', state_of: 'show' },
    { row: 'strips_to_playback', label: 'STRIPS TO PLAYBACK', state_of: 'show' },
    { row: 'tally_test', label: 'TALLY TEST', state_of: 'console' },
    { row: 'fade_rehearsal', label: 'FADE REHEARSAL', state_of: 'console' },
    { row: 'clock_return', label: 'CLOCK RETURN', state_of: 'console' },
  ],
};
/** One show as the Tap gives it: show 1 owns the banks 0 to 2 (strips 1 to 24), show 2 the banks 3 to 5. */
const tapShow = (slot, id, state) => ({ slot, id, label: id.toUpperCase(), sport: 'hockey', venue: 'arena', banks: 3, first_bank: (slot - 1) * 3, state, since: slot });
/** Puts the shows where show-sync keeps the answer of the Tap. */
const shows = (...states) => {
  const list = states.map((state, index) => tapShow(index + 1, `show${index + 1}`, state));
  kept.set(page.SHARED_SHOWS_KEY, JSON.stringify({ revision: 1, known: true, console: page.strictest(states), limit: 2, shows: list, ended: [], venue_states: [] }));
};
/** A place for a key: the rule only keeps it. */
const place = { isConnected: false, querySelectorAll: () => [] };
const press = (row, target, change = {}) => page.mayAct({ row, target, root: place, selector: '.key', words: target, ...change });
/** Runs `run` with the clock at `at`. */
const realNow = Date.now;
const at = (milliseconds) => { Date.now = () => milliseconds; };
test.after(() => { Date.now = realNow; });
/** Ends what is armed: a press far later of a key that is not in the table acts and disarms. */
const clear = () => { page.setTable(TABLE); at(9e12); press('nothing', 'clear'); };

test('rows: each row takes one press OFF AIR and in REHEARSE, and two presses ON AIR', () => {
  page.setTable(TABLE);
  assert.equal(TABLE.rows.length, 9);
  for (const listed of TABLE.rows) {
    for (const state of ['off_air', 'rehearse']) {
      shows(state);
      at(1000);
      assert.equal(press(listed.row, `${listed.row}/a`, { channel: 1 }), true, `${listed.row} in ${state}`);
      assert.equal(page.armedKey(), null);
    }
    shows('on_air');
    at(1000);
    assert.equal(press(listed.row, `${listed.row}/a`, { channel: 1 }), false, `${listed.row} ON AIR: the first press only arms`);
    assert.equal(page.armedKey().target, `${listed.row}/a`);
    at(2500);
    assert.equal(press(listed.row, `${listed.row}/a`, { channel: 1 }), true, `${listed.row} ON AIR: the second press acts`);
    assert.equal(page.armedKey(), null, 'a key that acted is no longer armed');
  }
});

test('window: the same key at 3000 milliseconds acts; at 3001 it arms again', () => {
  clear(); shows('on_air');
  at(10_000);
  assert.equal(press('solo_mode', 'faders/solo_in_place'), false);
  at(13_000);
  assert.equal(press('solo_mode', 'faders/solo_in_place'), true);
  at(20_000);
  assert.equal(press('solo_mode', 'faders/solo_in_place'), false);
  at(23_001);
  assert.equal(press('solo_mode', 'faders/solo_in_place'), false, 'too late: the press arms again');
  assert.equal(page.armedKey().at, 23_001);
  at(23_500);
  assert.equal(press('solo_mode', 'faders/solo_in_place'), true);
  // the pure rule says the same
  const row = TABLE.rows[2];
  assert.equal(page.decide('on_air', row, 'a', { target: 'a', at: 0 }, 3000, 3000), 'act');
  assert.equal(page.decide('on_air', row, 'a', { target: 'a', at: 0 }, 3001, 3000), 'arm');
  assert.equal(page.decide('on_air', row, 'a', null, 0, 3000), 'arm');
});

test('other key: a press of another key arms that key, and the first key starts again', () => {
  clear(); shows('on_air');
  at(1000);
  assert.equal(press('solo_mode', 'faders/solo_in_place'), false);
  at(1500);
  assert.equal(press('test_mode', 'profile/test_mode'), false);
  assert.equal(page.armedKey().target, 'profile/test_mode');
  at(2000);
  assert.equal(press('solo_mode', 'faders/solo_in_place'), false, 'the first key was disarmed by the other key');
  at(2100);
  assert.equal(press('solo_mode', 'faders/solo_in_place'), true);
  // two keys of one row are two keys: channel 3 does not confirm channel 4
  at(5000);
  assert.equal(press('fader_to_unity', 'faders/3/level', { channel: 3 }), false);
  assert.equal(press('fader_to_unity', 'faders/4/level', { channel: 4 }), false);
  assert.equal(press('fader_to_unity', 'faders/4/level', { channel: 4 }), true);
});

test('repeat: a held key that repeats is not a second press, and does not arm', () => {
  clear(); shows('on_air');
  at(1000);
  assert.equal(press('test_mode', 'profile/test_mode', { event: { repeat: false } }), false);
  at(1600);
  assert.equal(press('test_mode', 'profile/test_mode', { event: { repeat: true } }), false);
  assert.equal(page.armedKey().at, 1000, 'the repeat changed nothing');
  at(1700);
  assert.equal(press('test_mode', 'profile/test_mode', { event: { repeat: false } }), true);
  assert.equal(page.decide('on_air', TABLE.rows[3], 'a', null, 0, 3000, true), 'nothing');
  assert.equal(page.decide('off_air', TABLE.rows[3], 'a', null, 0, 3000, true), 'act', 'OFF AIR a repeat is the business of the key');
});

test('off, and a row that the table does not have: one press', () => {
  clear(); shows('on_air');
  at(1000);
  assert.equal(press('channel_on', 'faders/3/on'), true, 'not in the table: one press also ON AIR');
  assert.equal(page.decide('on_air', undefined, 'a', null, 0, 3000), 'act');
  // a table of a later Tap with one row less: that row takes one press
  page.setTable({ window_milliseconds: 3000, rows: TABLE.rows.filter((listed) => listed.row !== 'test_mode') });
  assert.equal(press('test_mode', 'profile/test_mode'), true);
  assert.equal(press('solo_mode', 'faders/solo_in_place'), false);
});

test('older Tap: no table is one press for all; an answer that is no table is no table', () => {
  clear(); shows('on_air');
  page.setTable(null);
  at(1000);
  for (const listed of TABLE.rows) assert.equal(press(listed.row, listed.row, { channel: 1 }), true);
  assert.equal(page.parseTable(null), null);
  assert.equal(page.parseTable({ error: 'not found' }), null);
  assert.deepEqual(page.parseTable({ window_milliseconds: 5, rows: [{ row: 'a', label: 'A', state_of: 'show' }, { row: 3 }, null, { row: 'b', label: 'B', state_of: 'other' }] }),
    { window_milliseconds: 3000, rows: [{ row: 'a', label: 'A', state_of: 'show' }, { row: 'b', label: 'B', state_of: 'console' }] });
  assert.equal(page.parseTable(TABLE).rows.length, 9);
  assert.equal(page.parseTable({ window_milliseconds: 5000, rows: [] }).window_milliseconds, 5000);
});

test('two shows: a strip follows its own show; a shared row follows the strictest state', () => {
  clear();
  // show 1 in REHEARSE owns the first block of strips (1 to 24), show 2 ON AIR the next (25 to 48)
  shows('rehearse', 'on_air');
  const fader = TABLE.rows[4], solo = TABLE.rows[2];
  assert.equal(page.onAirState(fader, 3), 'rehearse');
  assert.equal(page.onAirState(fader, 25), 'on_air');
  assert.equal(page.onAirState(solo, 3), 'on_air', 'a shared row has the console state, whatever the strip');
  assert.equal(page.onAirState(fader), 'on_air', 'a strip row with no strip has the console state');
  at(1000);
  assert.equal(press('fader_to_unity', 'faders/3/level', { channel: 3 }), true, 'the strip of the show in REHEARSE: one press');
  assert.equal(press('fader_to_unity', 'faders/25/level', { channel: 25 }), false, 'the strip of the show ON AIR: two');
  assert.equal(press('fader_to_unity', 'faders/25/level', { channel: 25 }), true);
  assert.equal(press('solo_mode', 'faders/solo_in_place'), false, 'SOLO IN PLACE is shared: two presses while any show is ON AIR');
  shows('rehearse', 'off_air');
  assert.equal(press('solo_mode', 'faders/solo_in_place'), true);
});

test('armed: the drawing is told when a key is armed, when another is, and when the window ends', async () => {
  clear(); shows('on_air');
  page.setTable({ ...TABLE, window_milliseconds: 1000 });
  Date.now = realNow;
  const told = [];
  page.onArmed((now) => told.push(now?.target ?? null));
  press('solo_mode', 'faders/solo_in_place');
  press('test_mode', 'profile/test_mode');
  assert.deepEqual(told, ['faders/solo_in_place', 'profile/test_mode']);
  await new Promise((resolve) => setTimeout(resolve, 1100));
  assert.deepEqual(told, ['faders/solo_in_place', 'profile/test_mode', null], 'the window ended: the key is dark again');
  assert.equal(page.armedKey(), null);
  page.onArmed(() => undefined);
});

test('fader: CONTROL + click asks only for a fader that would rise, and never for a send', () => {
  /** A stand-in for a fader: what it matches, the strip around it, its unity mark and its cap. */
  const fader = ({ channel = '7', value = '0.2', unity = '0.72', send = false, strip = true, range = true, name = '7 level' } = {}) => ({
    matches: (selector) => range && selector === 'input.pgf-range',
    closest: (selector) => (selector === '[data-mf-send]' ? (send ? {} : null) : strip ? { dataset: { stripMeter: channel } } : null),
    getAttribute: () => name,
    dataset: { detents: unity },
    value,
  });
  assert.deepEqual(page.raisedFader(fader()), { channel: 7, target: 'faders/7/level', selector: '.pgf:has(> input.pgf-range[aria-label="7 level"])', words: 'CHANNEL 7 FADER UP TO UNITY' });
  assert.equal(page.raisedFader(fader({ value: '0.72' })), null, 'at unity: nothing rises');
  assert.equal(page.raisedFader(fader({ value: '0.9' })), null, 'above unity: the reset lowers it');
  assert.equal(page.raisedFader(fader({ send: true })), null, 'never for a send (data-mf-send)');
  assert.equal(page.raisedFader(fader({ range: false })), null, 'never for a knob');
  assert.equal(page.raisedFader(fader({ unity: '' })), null, 'a fader with no unity mark');
  // a fader of no channel strip (a sub-group, a GCA (Group Control Amplifier)): it asks, and follows the console
  const group = page.raisedFader(fader({ strip: false, name: 'SUB 1 level' }));
  assert.deepEqual([group.channel, group.target, group.words], [undefined, 'fader/SUB 1 level', 'SUB 1 LEVEL UP TO UNITY']);
  clear(); shows('rehearse', 'on_air');
  at(1000);
  const place = { isConnected: false, querySelectorAll: () => [] };
  assert.equal(page.mayAct({ row: 'fader_to_unity', root: place, ...page.raisedFader(fader({ channel: '3', name: '3 level' })) }), true, 'a strip of the show in REHEARSE');
  assert.equal(page.mayAct({ row: 'fader_to_unity', root: place, ...page.raisedFader(fader({ channel: '25', name: '25 level' })) }), false, 'a strip of the show ON AIR');
  assert.equal(page.mayAct({ row: 'fader_to_unity', root: place, ...group }), false, 'a sub-group is shared: the console is ON AIR');
});
