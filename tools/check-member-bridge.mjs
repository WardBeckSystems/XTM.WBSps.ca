#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-member-bridge.mjs: the parts of the meter bridge in a member's build (tools/member-recipe.mjs,
 * tools/member-build-plugin.mjs; XTM (Ward-Beck XTM console) issues 184 and 454).
 *
 *   names     the recipe tool reads the parts from the catalogue's own source
 *   named     a recipe that names parts keeps only those: the import() of each other part is rejected
 *   old       a recipe from before the bridge (no `bridge` field) keeps every part: the source is not changed
 *   none      `"bridge": []` leaves every part out
 *   unknown   a part that the catalogue does not have is an error, never a quiet drop
 *   anchor    a changed catalogue stops the build with the name of the part
 *
 * Why: a member's build has only what it uses, and an older recipe must still build.
 *
 * Usage: node tools/check-member-bridge.mjs   Exit 1 on any fault.
 */
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bridgePartNames, resolveRecipe } from './member-recipe.mjs';
import { dropBridgeParts } from './member-build-plugin.mjs';

const SOURCE = readFileSync(new URL('../src/app/bridge/bridge-parts.ts', import.meta.url), 'utf8');
/** The parts whose import() is still in `code`. */
const kept = (code) => bridgePartNames().filter((part) => {
  const at = code.indexOf(`identifier: '${part}',`), next = code.indexOf("identifier: '", at + 1);
  return /load: \(\) => import\(/.test(code.slice(at, next < 0 ? undefined : next));
});

test('the recipe tool reads the parts of the catalogue', () => {
  const names = bridgePartNames();
  for (const part of ['meters', 'source', 'monitor', 'hear', 'talk', 'clock', 'timer', 'dark']) assert.ok(names.includes(part), part);
  assert.deepEqual(kept(SOURCE), names);
});

test('a recipe that names parts keeps only those', () => {
  const resolved = resolveRecipe({ name: 'ONE', buckets: ['FILTERS'], bridge: ['meters', 'clock', 'clock'] });
  assert.deepEqual(resolved.bridgeParts, ['meters', 'clock']);
  assert.deepEqual([...resolved.droppedBridgeParts].sort(), bridgePartNames().filter((part) => !['meters', 'clock'].includes(part)).sort());
  const built = dropBridgeParts(SOURCE, resolved.droppedBridgeParts);
  assert.deepEqual(kept(built.code), ['meters', 'clock']);
  assert.equal(built.gone.length, resolved.droppedBridgeParts.length);
  for (const part of resolved.droppedBridgeParts) assert.match(built.code, new RegExp(`${part}: not in this member build`));
  assert.doesNotMatch(built.code, /parts\/talk-part|parts\/hear-part|parts\/monitor-part|parts\/timer-part/);
});

test('a recipe from before the bridge keeps every part', () => {
  const resolved = resolveRecipe({ name: 'OLD', buckets: ['FILTERS'], modules: [], looks: [], languages: [] });
  assert.equal(resolved.bridgeParts, null);
  assert.deepEqual(resolved.droppedBridgeParts, []);
  assert.equal(dropBridgeParts(SOURCE, resolved.droppedBridgeParts).code, SOURCE);
});

test('an empty list leaves every part out', () => {
  const resolved = resolveRecipe({ name: 'NONE', buckets: ['FILTERS'], bridge: [] });
  assert.deepEqual(kept(dropBridgeParts(SOURCE, resolved.droppedBridgeParts).code), []);
});

test('an unknown part is an error', () => {
  assert.throws(() => resolveRecipe({ name: 'BAD', buckets: ['FILTERS'], bridge: ['hologram'] }), /unknown bridge part hologram/);
});

test('a changed catalogue stops the build', () => {
  assert.throws(() => dropBridgeParts(SOURCE.replace("import('./parts/clock-part')", "load('./parts/clock-part')"), ['clock']), /bridge part clock/);
  assert.throws(() => dropBridgeParts(SOURCE, ['hologram']), /bridge part hologram/);
});
