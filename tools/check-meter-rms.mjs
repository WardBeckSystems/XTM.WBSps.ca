/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests the meter RMS (Root Mean Square) and the one-writer rule of the levels (issue #77).
 *
 * Why: on an MXL (Media eXchange Layer) feed the WASM (WebAssembly) path never set rmsDecibels (it stayed -60), and the TAP's level stream could also write the
 * levels while the feed metered. This test fails when the RMS of a 1 kHz sine at -20 / -14 dBFS peak is not
 * -23.01 / -17.01 decibels, when the WASM path does not set rmsDecibels, when the two paths do not use the same RMS, when the
 * level stream writes during a feed, or when the coefficients do not follow the feed's rate.
 * It also fails when the page load sets the sensitivity: the cause of the 4.21 VU (Volume Unit) pin stop.
 *
 * How: src/audio/engine/block-rms.ts has no imports, so Node runs it. The other files import files with no
 * extension, so Node cannot load them here: the test reads their text.
 *
 * Usage: node tools/check-meter-rms.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blockRmsDecibels, rmsDecibelsOf, RMS_FLOOR_DECIBELS } from '../src/audio/engine/block-rms.ts';
import { fileURLToPath } from 'node:url';
import { readPage } from './page-parts.mjs';

/** Gives one 1024-frame block of a 1 kHz sine at `peakDecibels` dBFS, 48 kHz. Why: the Self-Test signal. */
const sine = (peakDecibels) => {
  const amplitude = Math.pow(10, peakDecibels / 20);
  return Float32Array.from({ length: 48000 }, (_, sampleIndex) => amplitude * Math.sin(2 * Math.PI * 1000 * sampleIndex / 48000));
};

/** Gives the text of a source file without its comments. Why: a rule in a comment must not pass the test. */
const code = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

test('the RMS of a sine is its peak - 3.01 dB', () => {
  assert.ok(Math.abs(blockRmsDecibels(sine(-20)) - -23.01) < 0.01);
  assert.ok(Math.abs(blockRmsDecibels(sine(-14)) - -17.01) < 0.01);
});

test('silence and an empty block give the floor', () => {
  assert.equal(blockRmsDecibels(new Float32Array(1024)), RMS_FLOOR_DECIBELS);
  assert.equal(rmsDecibelsOf(0, 0), RMS_FLOOR_DECIBELS);
  assert.equal(RMS_FLOOR_DECIBELS, -60);
});

test('the WASM path sets rmsDecibels, and both paths use block-rms.ts', () => {
  const wasm = code('src/audio/engine/wasm-levels.ts');
  assert.match(wasm, /levels\.rmsDecibels\[0\]\s*=\s*blockRmsDecibels\(inputLeft\)/);
  assert.match(wasm, /levels\.rmsDecibels\[1\]\s*=\s*blockRmsDecibels\(inputRight\)/);
  const javascriptLevels = code('src/audio/engine/js-levels.ts');
  assert.match(javascriptLevels, /from '\.\/block-rms'/);
  assert.doesNotMatch(javascriptLevels, /const rmsDecibelsOf/);
});

test('the TAP level stream does not write the levels while an MXL feed meters', () => {
  const deviceSelector = code('src/app/device-selector.ts');
  const writes = deviceSelector.match(/if \(audio\.currentLevels[^)]*\)/g) || [];
  assert.ok(writes.length >= 2, 'the two level-stream writers');
  for (const write of writes) assert.match(write, /!audio\.mxlFeed/);
});

test('the coefficients follow the feed rate', () => {
  assert.match(code('src/audio/engine/coefficients.ts'), /if \(engine\.mxlFeed\) return engine\.mxlRate/);
  assert.match(code('src/audio/engine/sources/mxl-flow.ts'), /tuneMeterRate\(engine\)/);
});

test('the page load does not set the sensitivity (the knobs only draw)', () => {
  // Before #77 the first knob rotation in index.html set the McCurdy attenuator on every theme (-20 decibels): the VU pinned.
  const html = readPage(fileURLToPath(new URL('..', import.meta.url)));
  const first = html.match(/setTimeout\(function\(\) \{\s*if \(window\.xtmModel\) return;[\s\S]*?\}, 120\);/);
  // The script itself is gone since the knobs' detents (commit 7f561536); one that comes back must still only draw.
  if (first) assert.doesNotMatch(first[0], /updateMcCurdyKnob|updateVintageKnob|setSensitivityDecibels|setMccurdyAttenuatorStep/);
});
