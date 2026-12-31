/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests src/time/ntp-receipts.ts: a time receipt has only the values of a real answer (issue #95).
 *
 * Why: before, each receipt named an NRC (National Research Council Canada) stratum-1 server and said LOCKED with random values. This test proves that a
 * Tap receipt keeps chrony's server, stratum and offset, is LOCKED only when chrony is synchronized, and that an HTTP (HyperText Transfer Protocol)
 * check names the page host and says COARSE.
 *
 * Usage: node tools/check-ntp-receipts.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { durationMilliseconds, nrcHostOf, tapReceipts, httpDateReceipt } from '../src/time/ntp-receipts.ts';

/** An answer of GET /api/ntp, in the shape of the Tap (apps/ntp, 2026-12-12). */
const API = {
  synchronized: true,
  nrc_servers: [
    { name: 'time.nrc.ca', addresses: ['132.246.11.238', '132.246.11.229'] },
    { name: 'time.chu.nrc.ca', addresses: ['209.87.228.6'] },
  ],
  probes: { '173.206.97.100': { refid: '216.6.2.70' } },
  receipts: [
    { t: 1797132779.5835795, server: '173.206.97.100', stratum: '2', offset: '+845us', delay: null, jitter: '+508us', synchronized: true },
    { t: 1797131000.25, server: '132.246.11.229 (time.nrc.ca)', stratum: '1', offset: '-1.292ms', delay: '28.699ms', jitter: null, synchronized: false },
    { t: 1797130000, server: '209.87.228.6', stratum: '1', offset: '+2ms', delay: null, jitter: null, synchronized: true },
  ],
};

test('durationMilliseconds reads chrony units', () => {
  assert.equal(durationMilliseconds('+845us'), 0.845);
  assert.equal(durationMilliseconds('-1.292ms'), -1.292);
  assert.equal(durationMilliseconds('1032.5s'), 1032500);
  assert.equal(durationMilliseconds(null), null);
  assert.equal(durationMilliseconds('?'), null);
});

test('nrcHostOf finds NRC servers by name or address', () => {
  assert.equal(nrcHostOf('132.246.11.229 (time.nrc.ca)', API.nrc_servers), 'time.nrc.ca');
  assert.equal(nrcHostOf('209.87.228.6', API.nrc_servers), 'time.chu.nrc.ca');
  assert.equal(nrcHostOf('173.206.97.100', API.nrc_servers), null);
});

test('Tap receipts keep the real server and values, oldest first', () => {
  const receipts = tapReceipts(API);
  assert.equal(receipts.length, 3);
  assert.deepEqual(receipts.map(receipt => receipt.timestamp), [1797130000000, 1797131000250, 1797132779584]);
  const pool = receipts[2];
  assert.equal(pool.server, '173.206.97.100');
  assert.equal(pool.nrc, false);
  assert.equal(pool.stratum, 2);
  assert.equal(pool.offsetMilliseconds, 0.845);
  assert.equal(pool.jitterMilliseconds, 0.508);
  assert.equal(pool.roundTripDelayMilliseconds, null);
  assert.equal(pool.referenceId, '216.6.2.70');
  assert.equal(pool.status, 'LOCKED');
  assert.equal(pool.syncSource, 'tap');
  assert.equal(receipts[1].nrc, true);
  assert.equal(receipts[1].status, 'UNSYNCED', 'LOCKED only when chrony is synchronized');
  assert.equal(receipts[0].serverName, 'NRC-CNRC CHU, Ottawa');
});

test('the same Tap receipt gives the same id on each fetch', () => {
  assert.deepEqual(tapReceipts(API).map(receipt => receipt.id), tapReceipts(API).map(receipt => receipt.id));
});

test('no receipts from a Tap answer without receipts', () => {
  assert.deepEqual(tapReceipts({}), []);
  assert.deepEqual(tapReceipts(null), []);
});

test('an HTTP check names the page host and is COARSE', () => {
  const receipt = httpDateReceipt('xtm.wbsps.ca', 1000_000, 1000_040, 1000_000);
  assert.equal(receipt.server, 'xtm.wbsps.ca');
  assert.equal(receipt.status, 'COARSE');
  assert.equal(receipt.stratum, null);
  assert.equal(receipt.protocol, 'HTTP Date header (1 s)');
  assert.equal(receipt.roundTripDelayMilliseconds, 40);
  assert.equal(receipt.offsetMilliseconds, 480, 'the middle of the Date second minus the middle of the trip');
});
