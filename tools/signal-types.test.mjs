/**
 * The types of signal of the dot-matrix screens (src/core/signal-types.ts): each type has its colour, its token and its
 * rule, and a screen with no type keeps the colour that it has.
 *
 * Run: node --test tools/signal-types.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SIGNAL_TYPES, signalTypeAttribute, withSignalType } from '../src/core/signal-types.ts';
import { flowSignalType } from '../src/views/channel-path.ts';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const styleSheet = read('css/components/dot-name.css');
const names = Object.keys(SIGNAL_TYPES);

test('each type has the colour of the table that the user gave', () => {
  const wanted = {
    red: ['input', 'main', 'vca-master'],
    teal: ['equaliser', 'group'],
    purple: ['dynamics', 'automixer', 'talkback'],
    green: ['aux', 'layer-a', 'vca-slave'],
    blue: ['track', 'assign'],
    yellow: ['layer-b', 'fader-touch', 'stereo-width'],
    orange: ['monitor', 'mix-minus'],
  };
  assert.deepEqual(SIGNAL_TYPES, Object.fromEntries(Object.entries(wanted).flatMap(([colour, types]) => types.map((type) => [type, colour]))));
});

test('each type has one token, one rule, and a dark shade for the white page theme', () => {
  const tokens = read('css/base/tokens.css'), whitePage = read('css/themes/mccurdy-com.css');
  for (const type of names) {
    assert.equal(tokens.split(`--signal-type-${type}:`).length, 2, `token of ${type}`);
    assert.equal(whitePage.split(`--signal-type-${type}:`).length, 2, `white page shade of ${type}`);
    assert.ok(styleSheet.includes(`[data-signal-type="${type}"] { --signal-ink: var(--signal-type-${type},`), `rule of ${type}`);
  }
});

test('types of one colour have one shade, and the colours differ', () => {
  const tokens = read('css/base/tokens.css');
  const shades = new Map(names.map((type) => [SIGNAL_TYPES[type], new RegExp(`--signal-type-${type}: (#[0-9a-f]{6});`).exec(tokens)[1]]));
  for (const type of names) assert.ok(tokens.includes(`--signal-type-${type}: ${shades.get(SIGNAL_TYPES[type])};`), type);
  assert.equal(new Set(shades.values()).size, shades.size);
});

test('a screen with no type keeps the colour that it has', () => {
  assert.equal(signalTypeAttribute(undefined), '');
  assert.equal(withSignalType('<span class="dm-name"></span>', undefined), '<span class="dm-name"></span>');
  const painting = styleSheet.split('\n').filter((line) => /(fill|stroke): var\(--signal-ink/.test(line));
  assert.equal(painting.length, 1);
  assert.ok(painting[0].startsWith('[data-signal-type] '), 'the paint rule needs a declared type');
});

test('a status colour wins over the type', () => {
  const painting = styleSheet.split('\n').find((line) => line.startsWith('[data-signal-type] '));
  assert.ok(painting.includes(':not(.dm-edit *)'), 'a window that shows a state keeps the state colour');
  assert.ok(painting.includes(':not([data-dm^="no tap" i] *)'), 'NO TAP keeps its colour');
  assert.ok(painting.includes('[fill="#ff3b2f"]'), 'only a red name screen takes the type');
});

test('the declared type goes on the first element', () => {
  assert.equal(withSignalType('<div class="coms-screen"><svg></svg></div>', 'talkback'), '<div data-signal-type="talkback" class="coms-screen"><svg></svg></div>');
});

test('a flow of the channel path has the type of its Tap id or of its place, never of its label', () => {
  assert.equal(flowSignalType('wbs-faders-master', 'bus'), 'main');
  assert.equal(flowSignalType('wbs-faders-sub', 'bus'), 'group');
  assert.equal(flowSignalType('wbs-faders-s3', 'output'), 'group');
  assert.equal(flowSignalType('wbs-faders-a2', 'output'), 'aux');
  assert.equal(flowSignalType('wbs-faders-filt-3', 'insert'), 'equaliser');
  assert.equal(flowSignalType('wbs-faders-gcomp-8', 'insert'), 'dynamics');
  assert.equal(flowSignalType('some-microphone', 'source'), 'input');
  assert.equal(flowSignalType('TALKBACK MONITOR', 'output'), undefined);
  assert.equal(flowSignalType('wbs-faders-ins-1', 'insert'), undefined);
});
