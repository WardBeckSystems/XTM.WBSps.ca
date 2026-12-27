#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-level-window.mjs: the floor and the ceiling of the displays (src/modules/level-window.ts, issue 341).
 *
 * It checks that the lines stay inside the scale and apart, that they are kept and read back, that blocked or bad
 * storage gives the start values, and that the start values remove nothing.
 *
 * Usage: node tools/check-level-window.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map([['xtm.level-window', '{"floor":-40,"ceiling":-12}']]);
globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => { store.set(key, String(value)); } };
const levels = await import('../src/modules/level-window.ts');

test('the kept lines are read back', () => {
  assert.deepEqual(levels.levelWindow(), { floor: -40, ceiling: -12 });
});

test('a line stops 1 decibel from the other and at the ends of the scale', () => {
  assert.deepEqual(levels.fitLevelWindow(-10, -30, 'floor'), { floor: -31, ceiling: -30 });
  assert.deepEqual(levels.fitLevelWindow(-30, -50, 'ceiling'), { floor: -30, ceiling: -29 });
  assert.deepEqual(levels.fitLevelWindow(-200, 40), { floor: -96, ceiling: 0 });
  assert.deepEqual(levels.fitLevelWindow(Number.NaN, Number.NaN), { floor: -96, ceiling: 0 });
});

test('a moved line is kept and the listeners hear of each change once', () => {
  let changes = 0;
  levels.onLevelWindowChange(() => { changes++; });
  levels.setLevelLine('floor', -60.4);
  levels.setLevelLine('floor', -60);
  assert.equal(changes, 1);
  assert.equal(store.get('xtm.level-window'), '{"floor":-60,"ceiling":-12}');
  assert.equal(levels.isBelowFloor(-61), true);
  assert.equal(levels.isBelowFloor(-60), false);
  assert.equal(levels.isAboveCeiling(-11), true);
  assert.equal(levels.isAboveCeiling(-12), false);
});

test('the start values remove nothing and highlight nothing', () => {
  levels.resetLevelWindow();
  assert.deepEqual(levels.levelWindow(), { floor: -96, ceiling: 0 });
  assert.equal(levels.isBelowFloor(-200), false);
  assert.equal(levels.isAboveCeiling(0), false);
});

test('bad or blocked storage gives the start values and does not throw', async () => {
  store.set('xtm.level-window', 'not JSON');
  const bad = await import('../src/modules/level-window.ts?bad');
  assert.deepEqual(bad.levelWindow(), { floor: -96, ceiling: 0 });
  globalThis.localStorage = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  const blocked = await import('../src/modules/level-window.ts?blocked');
  assert.deepEqual(blocked.levelWindow(), { floor: -96, ceiling: 0 });
  assert.doesNotThrow(() => blocked.setLevelLine('floor', -50));
});
