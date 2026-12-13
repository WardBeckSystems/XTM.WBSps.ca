/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests src/views/pipeline-domains.ts: every MXL DOMAIN card on DMF 1, and no group cut at the rack edge (issue #60).
 *
 * Why: the domain of the TAP has about 330 flows. Before the fix, its flows filled DMF 1 and the other domains
 * started on DMF 2.
 *
 * Usage: node tools/check-pipeline-domains.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { domainCardsFirst, startsNextRack } from '../src/views/pipeline-domains.ts';

/** Makes a lane in domain order: per domain, a hub and then `n` flows. Why: build() gives the lane in this order. */
function lane(...doms) {
  return doms.flatMap(([d, n]) => [{ id: `dom_${d}`, hub: true }, ...Array.from({ length: n }, (_, i) => ({ id: `${d}_${i}` }))]);
}

test('three domains, room for all: the three cards first, flows in their order', () => {
  const l = lane(['tap', 330], ['test', 4], ['ex4', 2]);
  const out = domainCardsFirst(l, 8);
  assert.deepEqual(out.slice(0, 3).map((n) => n.id), ['dom_tap', 'dom_test', 'dom_ex4']);
  assert.equal(out.length, l.length);
  assert.deepEqual(out.filter((n) => !n.hub), l.filter((n) => !n.hub));
});

test('more domains than room: the extra cards stay before their own flows', () => {
  const out = domainCardsFirst(lane(['a', 2], ['b', 2], ['c', 2]), 2).map((n) => n.id);
  assert.deepEqual(out, ['dom_a', 'dom_b', 'a_0', 'a_1', 'b_0', 'b_1', 'dom_c', 'c_0', 'c_1']);
});

test('no room: the old order', () => {
  const l = lane(['a', 1], ['b', 1]);
  assert.deepEqual(domainCardsFirst(l, 0), l);
});

test('rack edge: a group that starts in module 10 after other cards and does not fit goes to DMF 2', () => {
  assert.equal(startsNextRack(9, 10, 200, 40, 300, 400), true);
  assert.equal(startsNextRack(9, 10, 40, 40, 900, 400), false); // An empty module: keep it.
  assert.equal(startsNextRack(9, 10, 200, 40, 100, 400), false); // It fits.
  assert.equal(startsNextRack(8, 10, 200, 40, 300, 400), false); // Not the last module of a rack.
});
