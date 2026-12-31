#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-tone-identity.mjs: the stereo identity patterns of the POD-33 on the page (src/core/tone-identity.ts; XTM
 * (Ward-Beck XTM console) issue 434).
 *
 *   edges     each edge of the table, the millisecond before it and the millisecond of it: the same edges as the
 *             Tap's test (Generators rust/src/identity.rs)
 *   clock     the pattern counts from 1970
 *   words     an unknown or missing word of the Tap is no pattern
 *   body      the Web Router sends `identity`, and never asks an older Tap again and again for it
 *
 * Why: the page's meter and scope must show the gaps that the Tap makes.
 *
 * Usage: node tools/check-tone-identity.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, openPage } from './stand-in-page.mjs';

const window = openPage('');
const { identityGate, identityOf, IDENTITY_CYCLE_MILLISECONDS, STEREO_IDENTITIES } = await load("export * from './src/core/tone-identity';");

/** The edges of one cycle in milliseconds: [place, left, right] at each change. */
function edges(identity) {
  const found = [];
  let last = '';
  for (let place = 0; place < IDENTITY_CYCLE_MILLISECONDS[identity]; place++) {
    const [left, right] = identityGate(identity, place / 1000);
    if (`${left}${right}` !== last) found.push([place, left, right]);
    last = `${left}${right}`;
  }
  return found;
}

test('each edge of the table', () => {
  assert.deepEqual(edges('ebu_stereo'), [[0, false, true], [250, true, true]]);
  assert.deepEqual(edges('glits'), [[0, false, true], [250, true, true], [500, true, false], [750, true, true], [1000, true, false], [1250, true, true]]);
  assert.deepEqual(identityGate('ebu_stereo', 0.249999), [false, true]);
  assert.deepEqual(identityGate('ebu_stereo', 0.25), [true, true]);
  assert.deepEqual(identityGate('none', 0.1), [true, true]);
});

test('the pattern counts from 1970', () => {
  const start = 1_800_000_000; // a whole number of each pattern
  assert.equal(start % 3, 0);
  assert.equal(start % 4, 0);
  assert.deepEqual(identityGate('ebu_stereo', start + 0.1), [false, true]);
  assert.deepEqual(identityGate('ebu_stereo', start + 3.1), [false, true]);
  assert.deepEqual(identityGate('glits', start + 0.6), [true, false]);
  assert.deepEqual(identityGate('glits', start + 4 + 1.1), [true, false]);
  assert.deepEqual(identityGate('glits', start + 2), [true, true]);
});

test('an unknown or missing word is no pattern', () => {
  assert.deepEqual(STEREO_IDENTITIES, ['none', 'ebu_stereo', 'glits']);
  assert.equal(identityOf('glits'), 'glits');
  assert.equal(identityOf(undefined), 'none');
  assert.equal(identityOf('spoken'), 'none');
  assert.deepEqual(identityGate('spoken', 0.1), [true, true]);
});

test('the Web Router sends the pattern, and an older Tap is not asked again and again', () => {
  const generators = readFileSync(new URL('../SUB MODULE - WebRouter/src/router/generators.ts', import.meta.url), 'utf8');
  assert.match(generators, /identity: settings\.identity \?\? 'none'/);
  const client = readFileSync(new URL('../SUB MODULE - WebRouter/src/router/tap-client.ts', import.meta.url), 'utf8');
  assert.match(client, /sent\.identity !== undefined && sent\.identity !== \(settings\.identity \?\? 'none'\)/);
  const meters = readFileSync(new URL('../SUB MODULE - WebRouter/src/router/meters.ts', import.meta.url), 'utf8');
  assert.match(meters, /identityGate\(/);
});

test.after(() => window.close());
