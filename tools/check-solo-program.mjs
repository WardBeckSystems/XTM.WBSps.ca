#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-solo-program.mjs: tests the ready LOGIC program SOLO TO MONITOR (src/modules/logic/solo-program.ts, XTM
 * (Ward-Beck XTM console) issue 452). The check runs the program as the Audio Tap would, on stand-in tallies, and
 * reads what it would POST: the PFL (pre-fader listen) bus wins over the AFL (after-fader listen) bus, and no active
 * bus sends "off".
 *
 * The runner here knows only the blocks that the program uses. A new kind of block in the program fails the check,
 * so that the program stays inside what the Tap runs (Audio Tap, apps/logic/src/blocks.rs).
 *
 * Usage: node tools/check-solo-program.mjs   Exit 1 on any fault.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SOLO_PROGRAM_NAME, SOLO_ROUTE, SOLO_TRIGGERS, soloToMonitorWorkspace } from '../src/modules/logic/solo-program.ts';

let count = 0;
const workspace = soloToMonitorWorkspace(() => `b${count++}`);
const tops = workspace.blocks.blocks;

/** Runs one stack on `tallies` and gives each POST that it makes. */
function run(firstBlock, tallies) {
  const posts = [];
  const value = (block) => {
    assert.equal(block.type, 'wbs_tally', `the runner knows no value block ${block.type}`);
    return tallies[block.fields.PATH] === true;
  };
  const step = (block) => {
    if (!block) return;
    if (block.type === 'wbs_post') posts.push({ path: block.fields.PATH, body: JSON.parse(block.fields.BODY) });
    else if (block.type === 'controls_if') {
      const branches = (block.extraState?.elseIfCount ?? 0) + 1;
      let done = false;
      for (let branch = 0; branch < branches && !done; branch++) {
        if (value(block.inputs[`IF${branch}`].block)) { step(block.inputs[`DO${branch}`].block); done = true; }
      }
      if (!done && block.extraState?.hasElse) step(block.inputs.ELSE.block);
    } else assert.fail(`the runner knows no block ${block.type}`);
    step(block.next?.block);
  };
  step(firstBlock);
  return posts;
}

/** Tells if `path` matches a tally pattern, as the Tap does: `*` is a wildcard inside one part. */
const matches = (pattern, path) => new RegExp(`^${pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')}$`).test(path);

test('the program has two hats: at the start, and at each change of a listen bus', () => {
  assert.equal(SOLO_PROGRAM_NAME, 'SOLO TO MONITOR');
  assert.deepEqual(tops.map((hat) => hat.type), ['wbs_when_start', 'wbs_when_tally']);
  assert.deepEqual(tops[1].fields, { PATH: SOLO_TRIGGERS.either, EDGE: 'change' });
  assert.ok(matches(SOLO_TRIGGERS.either, SOLO_TRIGGERS.pfl) && matches(SOLO_TRIGGERS.either, SOLO_TRIGGERS.afl));
  assert.ok(!matches(SOLO_TRIGGERS.either, 'faders/listen/active') && !matches(SOLO_TRIGGERS.either, 'faders/listen/solo_in_place'), 'one change fires the hat one time');
});

test('each block has its own id', () => {
  const ids = JSON.stringify(workspace).match(/"id":"[^"]+"/g);
  assert.equal(new Set(ids).size, ids.length);
});

for (const hat of tops) {
  test(`${hat.type}: PFL wins, then AFL, else off`, () => {
    const stack = hat.next.block;
    const ask = (control) => [{ path: SOLO_ROUTE, body: { solo_control: control } }];
    assert.deepEqual(run(stack, { [SOLO_TRIGGERS.pfl]: true, [SOLO_TRIGGERS.afl]: true }), ask('pfl'));
    assert.deepEqual(run(stack, { [SOLO_TRIGGERS.pfl]: true }), ask('pfl'));
    assert.deepEqual(run(stack, { [SOLO_TRIGGERS.afl]: true }), ask('afl'));
    assert.deepEqual(run(stack, {}), ask('off'));
  });
}

test('the program only sends what the monitor module takes', () => {
  const bodies = [...JSON.stringify(workspace).matchAll(/\\"solo_control\\":\\"(\w+)\\"/g)].map((found) => found[1]);
  assert.deepEqual([...new Set(bodies)].sort(), ['afl', 'off', 'pfl']);
  assert.equal(SOLO_ROUTE, '/api/headphones');
});

test('the examples and the guide name the program', () => {
  const examples = readFileSync(new URL('../src/modules/logic/examples.ts', import.meta.url), 'utf8');
  assert.match(examples, /program\(SOLO_PROGRAM_NAME, soloToMonitorWorkspace\(id\)\)/);
  const guide = readFileSync(new URL('../docs/LOGIC.md', import.meta.url), 'utf8');
  for (const words of ['SOLO TO MONITOR', 'faders/listen/pfl', 'faders/listen/afl', 'faders/listen/active', 'faders/listen/solo_in_place', '"solo_control"', 'DIRECT: NO PROGRAM', 'Only true clears']) {
    assert.ok(guide.includes(words), `docs/LOGIC.md does not say ${words}`);
  }
});
