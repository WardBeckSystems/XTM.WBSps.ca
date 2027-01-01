/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests src/app/tap-choice.ts: the rules of the module checklist (Ward-Beck-Audio-Tap#84).
 *
 * Why: what the checklist saves decides which processes the Tap starts.
 *
 * Usage: node tools/check-tap-choice.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bucketLit, bucketsOf, costOf, namesIn, namesToSave, neededBy, pickedFrom } from '../src/app/tap-choice.ts';

const row = (process, bucket, needs = []) => ({ process, bucket, views: [], needs });
const catalogue = [row('engine', 'CORE'), row('engine', 'INPUTS'), row('router', 'INPUTS'), row('coms', 'INTERCOM', ['filters']),
  row('filters', 'FILTERS'), row('-', 'DOCUMENTATION')];

test('the buckets and what can be ticked in them', () => {
  assert.deepEqual(bucketsOf(catalogue), ['INPUTS', 'INTERCOM', 'FILTERS', 'DOCUMENTATION']);
  assert.deepEqual(namesIn(catalogue, 'INPUTS'), ['engine', 'router']);
  assert.deepEqual(namesIn(catalogue, 'DOCUMENTATION'), ['DOCUMENTATION']);
});

test('no saved choice is everything, and everything is saved as none', () => {
  assert.deepEqual(namesToSave(catalogue, pickedFrom(catalogue, [])), []);
  assert.deepEqual(namesToSave(catalogue, pickedFrom(catalogue, ['all'])), []);
});

test('a bucket goes back as its name, a part of one as its modules', () => {
  assert.deepEqual(namesToSave(catalogue, pickedFrom(catalogue, ['inputs'])), ['INPUTS']);
  assert.deepEqual(namesToSave(catalogue, pickedFrom(catalogue, ['ROUTER'])), ['router']);
});

test('a process and a bucket of one word: the case says which, as on the Tap', () => {
  const two = [row('filters', 'FILTERS'), row('changeover', 'FILTERS'), row('filters', 'DYNAMICS')];
  assert.deepEqual([...pickedFrom(two, ['filters'])], ['filters']);
  assert.deepEqual([...pickedFrom(two, ['FILTERS'])], ['filters', 'changeover']);
  assert.deepEqual([...pickedFrom(two, ['Filters'])], ['filters', 'changeover']);
});

test('needs are followed and counted', () => {
  const picked = pickedFrom(catalogue, ['coms']);
  // a choice saved as PROCESSING ticks what FILTERS and DYNAMICS hold
assert.deepEqual([...pickedFrom(catalogue, ['PROCESSING'])], [...pickedFrom(catalogue, ['FILTERS', 'DYNAMICS'])]);
assert.ok(pickedFrom(catalogue, ['PROCESSING']).size);
assert.deepEqual([...neededBy(catalogue, picked)], [['filters', 'coms']]);
  const one = { awake_percent: 1, asleep_percent: 0.5, megabytes: 10 };
  assert.deepEqual(costOf(catalogue, { engine: one, coms: one, filters: one }, picked), { processes: 3, awake_percent: 3, asleep_percent: 1.5, megabytes: 30 });
});

test('the key of a bucket: on, partly on, off (XTM #409)', () => {
  assert.deepEqual(bucketLit(catalogue, 'INPUTS', new Set(['engine', 'router'])), { lit: true, carried: 2, all: 2 });
  assert.deepEqual(bucketLit(catalogue, 'INPUTS', new Set(['router'])), { lit: 'partly', carried: 1, all: 2 });
  assert.deepEqual(bucketLit(catalogue, 'INPUTS', new Set(['coms'])), { lit: false, carried: 0, all: 2 });
  // a module that a picked one needs is carried, but the key is not on: nobody picked it
  assert.deepEqual(bucketLit(catalogue, 'FILTERS', new Set(['coms'])), { lit: 'partly', carried: 1, all: 1 });
});
