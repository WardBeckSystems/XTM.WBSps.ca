#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Checks that the hover card words a two-state control as ON and OFF, and that the card uses that wording (issue #307).
 *
 * It loads src/app/two-state.ts (Node strips its types) and reads src/app/api-hover.ts. It exits with 1 when a check fails.
 *
 * Usage: node tools/check-two-state-words.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wordedRange, wordedValue } from '../src/app/two-state.ts';

assert.equal(wordedRange('true | false'), 'ON | OFF');
assert.equal(wordedRange('true / false'), 'ON | OFF');
assert.equal(wordedRange('down true / false'), 'down ON | OFF');
assert.equal(wordedRange('true | false (TX on also plays the song)'), 'ON | OFF (TX on also plays the song)');
assert.equal(wordedRange('-80 … 0 dB, step 0.1'), '-80 … 0 dB, step 0.1');
assert.equal(wordedValue('true'), 'ON');
assert.equal(wordedValue('false'), 'OFF');
assert.equal(wordedValue('playing'), 'playing');
const card = readFileSync(new URL('../src/app/api-hover.ts', import.meta.url), 'utf8');
assert.ok(card.includes('wordedRange(target.range)'), 'the card shows the range without its wording');
assert.ok(card.includes('wordedValue(target.value)'), 'the card shows the value without its wording');
console.log('✔ the hover card words a two-state control as ON and OFF');
