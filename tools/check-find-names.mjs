/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests the names that FIND lists beside the views (src/app/find-names.ts, issue #324).
 *
 * Usage: node tools/check-find-names.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discoveryRowOf, findNames, noteDiscoveryNames, noteNmosNames, rowTaken, wantRow, wantedRow } from '../src/app/find-names.ts';

const nothing = { instances: [], sessions: [], transmitterNames: {}, receivers: [], inputs: [], channels: [] };
const reply = { wild: [{ key: 'sap|one', name: 'Studio desk' }], mine: [{ key: 'tx|1', name: 'Master Bus' }], wrapped: [{ id: 'w1', name: 'Truck feed' }] };

test('each known stream, receiver and channel is listed once, with where it opens', () => {
  noteDiscoveryNames(reply);
  const names = findNames({
    ...nothing,
    instances: [
      { id: 'aes67-sap-bus', type: 'aes67-node', flows: [{ flowId: 'Studio desk', label: 'Studio desk (2ch @ 48000Hz)' }] },
      { id: 'xmxl-8467', type: 'wbs-router', flows: [{ flowId: 'wbs-pod-1', label: 'POD bus' }] },
    ],
    sessions: [{ name: 'Studio desk' }, { name: 'Remote booth' }],
    transmitterNames: { 'wbs-pod-2': 'ANTHEM' },
    receivers: [{ line: 0, name: 'RX 1' }, { line: 2, name: 'Remote booth' }],
    inputs: ['', 'HOST MIC'],
    channels: [{ channel: 1, name: 'VIOLIN' }, { channel: 2, name: 'VIOLIN' }, { channel: 30, name: 'CH 30' }],
  });
  const said = names.map((entry) => `${entry.name} | ${entry.where}`);
  assert.deepEqual(said, [
    'Studio desk | STREAM · DISCOVERY', 'Master Bus | STREAM · RAV2SAP', 'Truck feed | STREAM · RAV2SAP',
    'POD bus | STREAM · FLUX CAPACITOR', 'Remote booth | STREAM · DISCOVERY', 'ANTHEM | STREAM · TRANSMITTERS',
    'RX 1 | RECEIVER', 'Remote booth | RECEIVER RX 3', 'HOST MIC | ROUTER INPUT',
    'VIOLIN | CHANNEL 1', 'VIOLIN | CHANNEL 2', 'CH 30 | CHANNEL',
  ]);
  assert.deepEqual(names.find((entry) => entry.name === 'POD bus').target, { view: 'data', flow: { instance: 'xmxl-8467', id: 'wbs-pod-1' } });
});

test('the NMOS names of every page read are kept, and forgotten when the Tap stops answering', () => {
  noteDiscoveryNames(null);
  noteNmosNames({ senders: { rows: [{ id: 's1', label: 'Camera 1' }] }, receivers: { rows: [{ id: 'r1', label: 'Wall monitor' }] } });
  noteNmosNames({ receivers: { rows: [{ id: 'r2', label: 'Green room' }] } });
  assert.deepEqual(findNames(nothing).map((entry) => entry.name), ['Camera 1', 'Wall monitor', 'Green room']);
  assert.deepEqual(findNames(nothing)[2].target.row, { list: 'is05', value: 'receivers/r2' });
  noteNmosNames(null);
  assert.deepEqual(findNames(nothing), []);
});

test('a name finds its DISCOVERY row, and a wanted row is taken once', () => {
  assert.equal(discoveryRowOf(reply, 'studio desk'), 'wild|sap|one');
  assert.equal(discoveryRowOf(reply, 'Studio desk Ch 1-8'), 'wild|sap|one');
  assert.equal(discoveryRowOf(reply, 'Truck feed'), 'wrapped|w1');
  assert.equal(discoveryRowOf(reply, 'Studio'), null);
  wantRow('discovery', 'Studio desk');
  assert.equal(wantedRow('discovery'), 'Studio desk');
  rowTaken('discovery');
  assert.equal(wantedRow('discovery'), null);
});
