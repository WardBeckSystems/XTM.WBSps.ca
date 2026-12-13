/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests that a blocked localStorage does not stop src/app/bpm-feed.ts from loading (issue #92).
 *
 * Why: when the browser blocks storage (sandboxed iframe, some private modes), each localStorage call throws a
 * SecurityError. bpm-feed.ts reads its key when it loads, so an unguarded call stops the BPM module and the Loudness
 * dBFS minute markers.
 *
 * How: lsGet and lsSet (src/app/lamp-mode.ts) run against a localStorage that throws. Then the text of bpm-feed.ts
 * must have no direct localStorage call (it imports files with no extension, so Node cannot load it here).
 *
 * Usage: node tools/check-storage-guard.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/** Throws as a blocked browser storage does. Why: the guarded helpers must catch it. */
const blocked = () => { throw new DOMException('The operation is insecure.', 'SecurityError'); };

test('lsGet gives null and lsSet does nothing when storage is blocked', async () => {
  globalThis.localStorage = { getItem: blocked, setItem: blocked };
  const { lsGet, lsSet } = await import('../src/app/lamp-mode.ts');
  assert.equal(lsGet('xtm.bpm.flow'), null);
  assert.doesNotThrow(() => lsSet('xtm.bpm.flow', 'x'));
});

test('lsGet and lsSet use storage when it works', async () => {
  const store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const { lsGet, lsSet } = await import('../src/app/lamp-mode.ts');
  lsSet('k', 'v');
  assert.equal(lsGet('k'), 'v');
});

test('bpm-feed.ts reads and writes its key only through lsGet and lsSet', () => {
  const src = readFileSync(new URL('../src/app/bpm-feed.ts', import.meta.url), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(code, /localStorage\s*\./);
  assert.match(code, /lsGet\(STORE\)/);
  assert.match(code, /lsSet\(STORE, flow\)/);
});
