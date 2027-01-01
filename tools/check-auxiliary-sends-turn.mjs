/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Checks, without a browser, which bucket turns to auxiliary sends at a press of SENDS, and what it gets back
 * (src/app/switcher/auxiliary-sends-turn.ts; XTM (Ward-Beck XTM console) #431).
 *
 *     node --test tools/check-auxiliary-sends-turn.mjs      (Node 24: it reads the TypeScript file itself)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SENDS_VIEW, sendsTurn } from '../src/app/switcher/auxiliary-sends-turn.ts';

test('one bucket: it turns to AUX SENDS, and gives back what it showed', () => {
  assert.deepEqual(sendsTurn('faders', ['faders'], 'faders'), { from: 'faders', to: SENDS_VIEW });
  assert.deepEqual(sendsTurn('consoleeq', ['consoleeq'], 'faders'), { from: 'consoleeq', to: SENDS_VIEW });
  assert.deepEqual(sendsTurn(SENDS_VIEW, [SENDS_VIEW], 'consoleeq'), { from: SENDS_VIEW, to: 'consoleeq' });
  assert.deepEqual(sendsTurn('', ['summing'], 'faders'), { from: 'summing', to: SENDS_VIEW }, 'a printed AUX 3 of the M479');
});

test('two buckets, from FADERS: the other bucket turns and FADERS stays', () => {
  assert.deepEqual(sendsTurn('faders', ['fadersroute', 'faders'], 'faders'), { from: 'fadersroute', to: SENDS_VIEW });
  assert.deepEqual(sendsTurn('faders', ['faders', 'consoleeq'], 'faders'), { from: 'consoleeq', to: SENDS_VIEW });
  assert.deepEqual(sendsTurn('faders', ['loudness', 'faders'], 'faders'), { from: 'loudness', to: SENDS_VIEW }, 'its neighbour');
  assert.deepEqual(sendsTurn('faders', ['faders', 'loudness', 'summing', 'consoleeq'], 'faders'), { from: 'consoleeq', to: SENDS_VIEW }, 'the bucket with the equalisers first, in any column');
  assert.deepEqual(sendsTurn('faders', ['summing', 'loudness', 'routing', 'faders'], 'faders'), { from: 'routing', to: SENDS_VIEW }, 'the neighbour in the column of FADERS');
});

test('two buckets, from FADER ROUTE or the equalisers: that bucket turns', () => {
  assert.deepEqual(sendsTurn('fadersroute', ['fadersroute', 'faders'], 'faders'), { from: 'fadersroute', to: SENDS_VIEW });
  assert.deepEqual(sendsTurn('consoleeq', ['consoleeq', 'fadersroute'], 'faders'), { from: 'consoleeq', to: SENDS_VIEW });
});

test('SENDS again gives the bucket back; a view on screen is not taken twice', () => {
  assert.deepEqual(sendsTurn(SENDS_VIEW, [SENDS_VIEW, 'faders'], 'fadersroute'), { from: SENDS_VIEW, to: 'fadersroute' });
  assert.deepEqual(sendsTurn('faders', [SENDS_VIEW, 'faders'], 'fadersroute'), { from: SENDS_VIEW, to: 'fadersroute' }, 'SENDS on the FADERS bucket gives the other bucket back');
  assert.deepEqual(sendsTurn(SENDS_VIEW, [SENDS_VIEW, 'faders'], 'faders'), { from: SENDS_VIEW, to: 'fadersroute' }, 'FADERS shows already: the next free console view');
  assert.deepEqual(sendsTurn(SENDS_VIEW, ['fadersroute', SENDS_VIEW, 'faders', 'consoleeq'], 'faders'), null, 'nothing free: no turn');
});

test('a printed number while the bucket shows only picks the bus', () => {
  assert.equal(sendsTurn('fadersroute', ['fadersroute', SENDS_VIEW], 'faders', true), null);
  assert.deepEqual(sendsTurn('fadersroute', ['fadersroute', 'faders'], 'faders', true), { from: 'fadersroute', to: SENDS_VIEW });
});

test('no bucket, or FADERS alone twice: no turn', () => {
  assert.equal(sendsTurn('faders', [], 'faders'), null);
});
