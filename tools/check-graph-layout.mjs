/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests src/views/graph-layout.ts: the origins on the left, the outputs on the right, a tall column goes on in the
 * next one, a loop stays in the view, and a root fault is one alarm (XTM (Ward-Beck XTM console) #107).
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
  const depthOf = depths(nodes, edges);
  assert.equal(depthOf.get('origin:mic'), 0);
  assert.equal(depthOf.get('mix'), 1);
  assert.equal(depthOf.get('zone'), 2);
  assert.equal(depthOf.get('out-a'), 3);
  assert.equal(depthOf.get('out-b'), 3, 'an output goes right, not next to its origin');
});

test('a column taller than the view goes on in the next column', () => {
  const many = [{ id: 'origin:x', kind: 'origin' }, ...Array.from({ length: 5 }, (_, flowIndex) => ({ id: `f${flowIndex}`, label: `F${flowIndex}` }))];
  const edges = many.slice(1).map((node) => ({ from: 'origin:x', to: node.id }));
  const placed = place(many, edges, 2);
  assert.deepEqual(placed.filter((placement) => placement.node.id.startsWith('f')).map((placement) => [placement.column, placement.row]), [[1, 0], [1, 1], [2, 0], [2, 1], [3, 0]]);
});

test('the origins come first in their column, before the flows with no input', () => {
  const placed = place([{ id: 'a-island', label: 'A ISLAND' }, { id: 'origin:z', label: 'z', kind: 'origin' }], [], 9);
  assert.deepEqual(placed.map((placement) => [placement.node.id, placement.row]), [['origin:z', 0], ['a-island', 1]]);
});

test('a loop stays in the view', () => {
  const depthOf = depths([{ id: 'a' }, { id: 'b' }], [{ from: 'a', to: 'b' }, { from: 'b', to: 'a' }]);
  assert.ok(Math.max(...depthOf.values()) <= 24);
});

test('one alarm for the root fault, with the count of the others and of the flows below', () => {
  assert.equal(alarmText([], nodes), '');
  const text = alarmText([{ id: 'mix', why: 'stalled: the flow is not written', below: ['zone', 'out-a'] }, { id: 'out-b', why: 'x' }], nodes);
  assert.equal(text, 'FAULT MIX (+1 MORE): stalled: the flow is not written; 2 below it');
});

test('a turret is one bunch: its flows fold into turret:<n>, the edges in and out meet it', async () => {
  const { turretGroups } = await import('../src/views/graph-layout.ts');
  const turretNodes = [
    { id: 'origin:prog', kind: 'origin' },
    { id: 'wbs-coms-stnin1', peak_db: -120, idle: true },
    { id: 'wbs-rack-m462b-41', peak_db: -30 },
    { id: 'wbs-rack-m466-41', peak_db: -20 },
    { id: 'wbs-rack-m467-41', peak_db: -25 },
    { id: 'wbs-coms-mic1', peak_db: -22 },
    { id: 'wbs-coms-stn1', peak_db: -5 },
    { id: 'matrix' },
  ];
  const turretEdges = [
    { from: 'wbs-coms-stnin1', to: 'wbs-rack-m462b-41' }, { from: 'wbs-rack-m462b-41', to: 'wbs-rack-m466-41' },
    { from: 'wbs-rack-m466-41', to: 'wbs-rack-m467-41' }, { from: 'wbs-rack-m466-41', to: 'wbs-coms-mic1' },
    { from: 'wbs-coms-mic1', to: 'matrix' }, { from: 'origin:prog', to: 'wbs-coms-stn1' }, { from: 'matrix', to: 'wbs-coms-stn1' },
  ];
  const grouped = turretGroups(turretNodes, turretEdges);
  assert.deepEqual(grouped.nodes.map((node) => node.id), ['origin:prog', 'matrix', 'turret:1']);
  const turret = grouped.nodes.find((node) => node.id === 'turret:1');
  assert.equal(turret.members.length, 6);
  assert.equal(turret.peak_db, -5, 'the loudest of its flows');
  assert.deepEqual(grouped.edges, [{ from: 'turret:1', to: 'matrix' }, { from: 'origin:prog', to: 'turret:1' }, { from: 'matrix', to: 'turret:1' }]);
  const placed = place(grouped.nodes, grouped.edges, 4);
  assert.ok(placed.every((placement) => placement.row + (placement.node.span ?? 1) <= 4), 'a group stays inside its column');
});

test('live: level on a flow, never on an origin or an idle flow, not under the silent limit', async () => {
  const { live } = await import('../src/views/graph-layout.ts');
  assert.equal(live({ id: 'a', peak_db: -18 }), true);
  assert.equal(live({ id: 'b', peak_db: -18, idle: true }), false, 'idle carries nothing by design');
  assert.equal(live({ id: 'origin:x', kind: 'origin', peak_db: 0 }), false);
  assert.equal(live({ id: 'c', peak_db: -120 }), false);
  assert.equal(live({ id: 'd' }), false);
});
