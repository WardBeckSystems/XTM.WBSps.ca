#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests what a page tells the Tap about its own input (XTM (Ward-Beck XTM console) issue 260): `null` with no source,
 * a level only with signal, and nothing from a view that does not meter the input.
 *
 * Reads:   src/app/page-input.ts
 * Writes:  nothing
 * Rerun:   safe
 * Needs:   Node 22+, the XTM's node_modules (rolldown)
 * Usage:   node tools/check-page-input.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'rolldown';

const out = await build({ input: fileURLToPath(new URL('../src/app/page-input.ts', import.meta.url)), write: false, logLevel: 'silent' });
const { pageInput } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

test('a source with signal gives its peak', () => {
  assert.deepEqual(pageInput('loudness', 'TAB', true, true, [-20.4, -31]), { view: 'loudness', source: 'TAB', state: 'active', level_db: -20 });
});

test('a source without signal is silent and has no level', () => {
  assert.deepEqual(pageInput('data', 'TAB', true, false, [-60, -60]), { view: 'data', source: 'TAB', state: 'silent', level_db: null });
});

test('no source reads null', () => {
  assert.deepEqual(pageInput('analyzer', 'TAB', false, true, [-3]), { view: 'analyzer', source: '', state: 'null', level_db: null });
});

test('another view reports nothing', () => {
  assert.equal(pageInput('faders', 'TAB', true, true, [-3]), null);
});
