/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests src/views/graph-layout.ts: the origins on the left, the outputs on the right, a tall column goes on in the
 * next one, a loop stays in the view, and a root fault is one alarm (XTM #107).
 *
 * Why: the SIGNAL MAP draws what this layout gives; a wrong column hides where a signal comes from.
 *
 * Usage: node tools/check-graph-layout.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { depths, place, alarmText } from '../src/views/graph-layout.ts';

/** A small map: an origin feeds a mix, the mix feeds a zone and an output; a second output hangs off the origin. */
const nodes = [
  { id: 'origin:mic', label: 'mic', kind: 'origin' },
  { id: 'mix', label: 'MIX' },
  { id: 'zone', label: 'ZONE' },
  { id: 'out-a', label: 'OUT A' },
  { id: 'out-b', label: 'OUT B' },
];
const edges = [
  { from: 'origin:mic', to: 'mix' },
  { from: 'mix', to: 'zone' },
  { from: 'zone', to: 'out-a' },
  { from: 'origin:mic', to: 'out-b' },
];

test('origins left, each flow right of its deepest input, the outputs in the last column', () => {
  const d = depths(nodes, edges);
  assert.equal(d.get('origin:mic'), 0);
  assert.equal(d.get('mix'), 1);
  assert.equal(d.get('zone'), 2);
  assert.equal(d.get('out-a'), 3);
  assert.equal(d.get('out-b'), 3, 'an output goes right, not next to its origin');
});

test('a column taller than the view goes on in the next column', () => {
  const many = [{ id: 'origin:x', kind: 'origin' }, ...Array.from({ length: 5 }, (_, i) => ({ id: `f${i}`, label: `F${i}` }))];
  const e = many.slice(1).map((n) => ({ from: 'origin:x', to: n.id }));
  const p = place(many, e, 2);
  assert.deepEqual(p.filter((q) => q.node.id.startsWith('f')).map((q) => [q.col, q.row]), [[1, 0], [1, 1], [2, 0], [2, 1], [3, 0]]);
});

test('the origins come first in their column, before the flows with no input', () => {
  const p = place([{ id: 'a-island', label: 'A ISLAND' }, { id: 'origin:z', label: 'z', kind: 'origin' }], [], 9);
  assert.deepEqual(p.map((q) => [q.node.id, q.row]), [['origin:z', 0], ['a-island', 1]]);
});

test('a loop stays in the view', () => {
  const d = depths([{ id: 'a' }, { id: 'b' }], [{ from: 'a', to: 'b' }, { from: 'b', to: 'a' }]);
  assert.ok(Math.max(...d.values()) <= 24);
});

test('one alarm for the root fault, with the count of the others and of the flows below', () => {
  assert.equal(alarmText([], nodes), '');
  const t = alarmText([{ id: 'mix', why: 'stalled: the flow is not written', below: ['zone', 'out-a'] }, { id: 'out-b', why: 'x' }], nodes);
  assert.equal(t, 'FAULT MIX (+1 MORE): stalled: the flow is not written; 2 below it');
});
