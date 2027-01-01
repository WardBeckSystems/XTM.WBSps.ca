/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Checks, without a browser, the state of the OWN CONTROLS bucket and how a control is found in the registry
 * (src/core/own-controls.ts, src/core/parameter-of-control.ts; XTM (Ward-Beck XTM console) #442).
 *
 *     node --test tools/check-own-controls.mjs      (Node 24: it reads the TypeScript files themselves)
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const stored = new Map();
globalThis.localStorage = { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => { stored.set(key, String(value)); }, removeItem: (key) => { stored.delete(key); } };
const own = await import('../src/core/own-controls.ts');
const found = await import('../src/core/parameter-of-control.ts');
beforeEach(() => stored.clear());

const pan = { path: 'faders/3/pan', label: 'FADERS 3 · PAN', module: 'faders', kind: 'number', min: -1, max: 1, set: { path: '/api/faders', body: '{"ch": 3, "pan": $v}' }, on_air: true, value: 0, rev: 1 };
const on = { path: 'faders/3/on', label: 'FADERS 3 · CH ON', module: 'faders', kind: 'bool', set: { path: '/api/faders', body: '{"ch": 3, "on": $v}' }, on_air: true, value: true, rev: 1 };
const sendLevel = { path: 'faders/3/aux/1/level', label: 'FADERS 3 · AUX 1 · LEVEL', module: 'faders', kind: 'number', min: -60, max: 10, unit: 'dB', set: { path: '/api/faders', body: '{"ch": 3, "aux": 1, "level_db": $v}' }, on_air: true, value: -60, rev: 1 };
const sendBeforeFader = { path: 'faders/3/aux/1/pre', label: 'FADERS 3 · AUX 1 · PRE', module: 'faders', kind: 'bool', set: { path: '/api/faders', body: '{"ch": 3, "aux": 1, "pre": $v}' }, on_air: true, value: false, rev: 1 };
const rackGain = { path: 'racks/moip/M462B/1/lf_gain_db', label: 'M462B 1 · LF GAIN', module: 'racks', kind: 'number', min: -1e9, max: 1e9, set: { path: '/api/inserts', body: '{"slot": "moip", "module": "M462B", "copy": 1, "settings": {"lf_gain_db": $v}}' }, on_air: true, value: 0, rev: 1 };
const frequency = { path: 'tones/1/frequency', label: 'TONE 1 · FREQUENCY', module: 'tones', kind: 'number', min: 20, max: 20000, unit: 'Hz', set: { path: '/api/tones', body: '{"frequency": $v}' }, on_air: false, value: 1000, rev: 1 };
const mode = { path: 'pods/1/law', label: 'AUTOFADER 1 · LAW', module: 'pods', kind: 'enum', options: ['log', 'cross', 'v'], set: { path: '/api/pods', body: '{"law": $v}' }, on_air: false, value: 'log', rev: 1 };
const name = { path: 'faders/3/input', label: 'FADERS 3 · INPUT', module: 'faders', kind: 'text', set: { path: '/api/faders', body: '{"ch": 3, "flow": $v}' }, on_air: true, value: '', rev: 1 };
const meter = { path: 'faders/3/meter', label: 'FADERS 3 · METER', module: 'faders', kind: 'number', min: -120, max: 0, on_air: false, value: -40, rev: 1 };
const registry = [pan, on, sendLevel, sendBeforeFader, rackGain, frequency, mode, name, meter];
const read = async () => registry;

test('the choices: eight and eight, kept, a broken entry becomes free', () => {
  assert.deepEqual(own.readOwnControls(), own.emptyOwnControls());
  own.setOwnControl('knobs', 0, { path: pan.path, label: pan.label, name: null, range: null });
  own.setOwnControl('keys', 7, { path: on.path, label: on.label, name: '  ANNA  ', range: null });
  const kept = own.readOwnControls();
  assert.equal(kept.knobs[0].path, 'faders/3/pan');
  assert.equal(kept.keys[7].name, 'ANNA');
  assert.equal(kept.knobs.length, 8);
  assert.equal(own.shownName(kept.keys[7]), 'ANNA');
  assert.equal(own.shownName(kept.knobs[0]), 'FADERS 3 · PAN');
  own.setOwnControl('knobs', 0, null);
  assert.equal(own.readOwnControls().knobs[0], null);
  own.setOwnControl('knobs', 12, { path: pan.path, label: pan.label, name: null, range: null });
  assert.equal(own.readOwnControls().knobs.length, 8, 'a place past the row changes nothing');
  stored.set(own.OWN_CONTROLS_KEY, '{"knobs": [{"path": "<img src=x>", "label": 1}, {"path": "faders/3/pan"}, 5, {"path": "faders/3/level", "label": "L", "name": "", "range": {"minimum": 5, "maximum": 1}}], "keys": "no"}');
  const mended = own.readOwnControls();
  assert.equal(mended.knobs[0], null, 'a path with markup is refused');
  assert.deepEqual(mended.knobs[1], { path: 'faders/3/pan', label: 'faders/3/pan', name: null, range: null });
  assert.equal(mended.knobs[2], null);
  assert.deepEqual(mended.knobs[3], { path: 'faders/3/level', label: 'L', name: null, range: null }, 'a range upside down is dropped');
  assert.deepEqual(mended.keys, own.emptyOwnControls().keys);
  stored.set(own.OWN_CONTROLS_KEY, 'not JSON');
  assert.deepEqual(own.readOwnControls(), own.emptyOwnControls());
});

test('what a place may take, with the reason when it may not', () => {
  assert.equal(own.whyNot('knobs', pan), '');
  assert.equal(own.whyNot('knobs', mode), '');
  assert.equal(own.whyNot('keys', on), '');
  assert.match(own.whyNot('knobs', on), /switch/);
  assert.match(own.whyNot('keys', pan), /knob/);
  assert.match(own.whyNot('knobs', name), /text/);
  assert.match(own.whyNot('keys', meter), /read/);
  assert.match(own.whyNot('knobs', rackGain), /no range/, 'the open range of a rack setting is not a range');
  assert.equal(own.whyNot('knobs', rackGain, { minimum: -15, maximum: 15, unit: 'dB' }), '', 'the range of the face makes it turn');
});

test('the range and the travel of a knob', () => {
  assert.deepEqual(own.rangeOfParameter(sendLevel), { minimum: -60, maximum: 10, unit: 'dB' });
  assert.deepEqual(own.rangeOfParameter(mode), { minimum: 0, maximum: 2, step: 1 });
  assert.deepEqual(own.rangeOfParameter(rackGain, { minimum: -15, maximum: 15 }), { minimum: -15, maximum: 15 });
  assert.equal(own.rangeOfParameter(frequency).logarithmic, true);
  const range = own.rangeOfParameter(sendLevel);
  assert.equal(own.knobTravel(-60, range), 0);
  assert.equal(own.knobTravel(10, range), 1);
  assert.equal(own.knobTravel(99, range), 1);
  assert.equal(own.knobValue(0.5, range), -25);
  assert.equal(own.knobValue(own.knobTravel(-11, range), range), -11, 'with no step of its own: 200 steps');
  const hertz = own.rangeOfParameter(frequency);
  assert.ok(Math.abs(own.knobTravel(632.5, hertz) - 0.5) < 0.001, 'a frequency turns logarithmically');
  assert.equal(own.knobValue(0, hertz), 20);
  assert.equal(own.knobValue(1, hertz), 20000);
  assert.equal(own.knobValue(0.4, own.rangeOfParameter(mode)), 1, 'choices are whole steps');
});

test('the value in the window of a place', () => {
  assert.equal(own.shownValue(true, on), 'ON');
  assert.equal(own.shownValue(false, on), 'OFF');
  assert.equal(own.shownValue(-12.5, sendLevel), '-12.5 dB');
  assert.equal(own.shownValue('cross', mode), 'CROSS');
  assert.equal(own.shownValue(null, on), '----');
  assert.equal(own.shownValue(0, null), '----');
});

test('a control that names its path is sure; a path the Tap does not have is not', async () => {
  assert.deepEqual(await found.findParameter('faders/3/pan', null, read), { sure: true, parameter: pan });
  const gone = await found.findParameter('faders/999/pan', null, read);
  assert.equal(gone.sure, false);
  assert.match(gone.reason, /does not have/);
  const none = await found.findParameter('faders/3/pan', null, async () => null);
  assert.equal(none.sure, false);
});

test('the call of a card is sure only when exactly one set template fits', async () => {
  const send = await found.findParameter(null, { path: '/api/faders', body: { ch: 3, aux: 1, level_db: -10 } }, read);
  assert.equal(send.sure && send.parameter.path, 'faders/3/aux/1/level', 'the level of the send, never its PRE');
  const beforeFader = await found.findParameter(null, { path: '/api/faders', body: { ch: 3, aux: 1, pre: true } }, read);
  assert.equal(beforeFader.sure && beforeFader.parameter.path, 'faders/3/aux/1/pre');
  const rack = await found.findParameter(null, { path: '/api/inserts', body: { slot: 'moip', module: 'M462B', copy: 1, settings: { lf_gain_db: 3 } }, range_limits: { minimum: -15, maximum: 15 } }, read);
  assert.equal(rack.sure && rack.parameter.path, rackGain.path);
  assert.deepEqual(rack.sure && rack.range, { minimum: -15, maximum: 15 });
  const other = await found.findParameter(null, { path: '/api/faders', body: { ch: 4, pan: 0 } }, read);
  assert.equal(other.sure, false, 'another channel fits no template');
  const two = await found.findParameter(null, { path: '/api/faders', body: { ch: 3, pan: 0 } }, async () => [pan, { ...pan, path: 'faders/3/balance' }]);
  assert.equal(two.sure, false);
  assert.equal(two.candidates.length, 2);
  const nothing = await found.findParameter(null, null, read);
  assert.match(nothing.reason, /does not name/);
});

const link = await import('../src/core/parameter-link.ts');
/** A stand-in Audio Tap for the link: the registry above, with revisions; it keeps each request. */
function standInTap() {
  const tap = { revision: 5, parameters: registry.map((parameter) => ({ ...parameter, rev: 1 })), gets: [], posts: [], status: 200, refuse: false, hold: null };
  tap.fetcher = async (address, options = {}) => {
    const url = new URL(address);
    if (tap.status !== 200) return tap.status === 0 ? Promise.reject(new Error('no Tap')) : { ok: false, status: tap.status, json: async () => null };
    if (options.method === 'POST') {
      const body = JSON.parse(options.body);
      tap.posts.push(body);
      if (tap.hold) await tap.hold;
      if (tap.refuse) return { ok: false, status: 400, json: async () => ({ error: 'refused' }) };
      const parameter = tap.parameters.find((entry) => entry.path === body.path);
      if (parameter && 'value' in body) { parameter.value = body.value; parameter.rev = ++tap.revision; }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    }
    tap.gets.push(url.search);
    const under = (url.searchParams.get('path') ?? '').split(','), since = +url.searchParams.get('since');
    const params = tap.parameters.filter((parameter) => under.some((prefix) => parameter.path.startsWith(`${prefix}/`)) && (since === 0 || parameter.rev > since));
    return { ok: true, status: 200, json: async () => ({ rev: tap.revision, params }) };
  };
  return tap;
}

test('the link reads what is under its paths, then only what changed', async () => {
  const tap = standInTap();
  let changes = 0;
  const values = new link.ParameterLink(() => 'http://tap.test', () => { changes++; }, tap.fetcher);
  assert.equal(link.pathAbove('faders/3/aux/1/level'), 'faders/3/aux/1');
  values.watch(['faders/3/pan', 'faders/3/aux/1/level', 'gone/1/level']);
  assert.equal(values.parameter('faders/3/pan'), null, 'nothing before the first answer');
  await values.read();
  assert.equal(values.state, 'linked');
  assert.match(decodeURIComponent(tap.gets[0]), /path=faders\/3,faders\/3\/aux\/1,gone\/1&since=0/);
  assert.equal(values.parameter('faders/3/pan').value, 0);
  assert.equal(values.parameter('gone/1/level'), null, 'a module that is gone');
  assert.equal(values.parameter('faders/3/on'), null, 'not watched, though under a watched path');
  assert.equal(changes, 1);
  await values.read();
  assert.match(tap.gets[1], /since=5/);
  assert.equal(changes, 1, 'nothing changed');
  Object.assign(tap.parameters.find((entry) => entry.path === 'faders/3/pan'), { value: 0.5, rev: ++tap.revision });
  await values.read();
  assert.equal(values.parameter('faders/3/pan').value, 0.5);
  assert.equal(changes, 2);
});

test('a Tap that started again, no Tap, and a Tap without the list', async () => {
  const tap = standInTap();
  const values = new link.ParameterLink(() => 'http://tap.test', () => {}, tap.fetcher);
  values.watch(['faders/3/pan']);
  await values.read();
  tap.revision = 2;
  await values.read();
  await values.read();
  assert.match(tap.gets.at(-1), /since=0/, 'after a lower revision it reads all again');
  assert.equal(values.state, 'linked');
  tap.status = 0;
  await values.read();
  assert.equal(values.state, 'no-tap');
  assert.equal(values.parameter('faders/3/pan'), null, 'nothing can be pressed until it returns');
  tap.status = 404;
  await values.read();
  assert.equal(values.state, 'no-registry');
  tap.status = 200;
  await values.read();
  assert.equal(values.state, 'linked');
  assert.match(tap.gets.at(-1), /since=0/, 'after a failed read it reads all again');
  assert.equal(values.parameter('faders/3/pan').value, 0);
});

test('one POST for each path at a time; the newest value waits; a refused value goes back', async () => {
  const tap = standInTap();
  const values = new link.ParameterLink(() => 'http://tap.test', () => {}, tap.fetcher);
  values.watch(['faders/3/pan', 'faders/3/on']);
  await values.read();
  let release;
  tap.hold = new Promise((free) => { release = free; });
  const first = values.set('faders/3/pan', 0.1);
  values.set('faders/3/pan', 0.2);
  values.set('faders/3/pan', 0.3);
  assert.equal(values.parameter('faders/3/pan').value, 0.3, 'the value shows at once');
  assert.equal(tap.posts.length, 1, 'one POST on its way');
  tap.hold = null;
  release();
  assert.equal(await first, true);
  await new Promise((later) => setTimeout(later, 20));
  assert.deepEqual(tap.posts, [{ path: 'faders/3/pan', value: 0.1 }, { path: 'faders/3/pan', value: 0.3 }], 'the value between was dropped');
  tap.refuse = true;
  assert.equal(await values.set('faders/3/on', false), false);
  await values.read();
  assert.equal(values.parameter('faders/3/on').value, true, 'the refused value went back');
  tap.refuse = false;
  // a place copied while a read is on its way: the next read is whole, so the new parameter comes
  let free;
  tap.hold = null;
  const slow = tap.fetcher;
  const waiting = new Promise((open) => { free = open; });
  values.fetcher = async (address, options) => { await waiting; return slow(address, options); };
  const reading = values.read();
  values.watch(['faders/3/pan', 'faders/3/on', 'faders/3/aux/1/level']);
  free();
  await reading;
  values.fetcher = slow;
  await values.read();
  assert.equal(values.parameter('faders/3/aux/1/level')?.path, 'faders/3/aux/1/level', 'a path added during a read is read at the next one');
  await values.set('pods/1/take');
  assert.deepEqual(tap.posts.at(-1), { path: 'pods/1/take' }, 'an action is the path alone');
});
