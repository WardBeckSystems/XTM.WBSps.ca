/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests the meter RMS and the one-writer rule of the levels (issue #77).
 *
 * Why: on an MXL feed the WASM path never set rmsDb (it stayed -60), and the TAP's level stream could also write the
 * levels while the feed metered. This test fails when the RMS of a 1 kHz sine at -20 / -14 dBFS peak is not
 * -23.01 / -17.01 dB, when the WASM path does not set rmsDb, when the two paths do not use the same RMS, when the
 * level stream writes during a feed, or when the coefficients do not follow the feed's rate.
 * It also fails when the page load sets the sensitivity: the cause of the 4.21 VU pin stop.
 *
 * How: src/audio/engine/block-rms.ts has no imports, so Node runs it. The other files import files with no
 * extension, so Node cannot load them here: the test reads their text.
 *
 * Usage: node tools/check-meter-rms.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blockRmsDb, rmsDbOf, RMS_FLOOR_DB } from '../src/audio/engine/block-rms.ts';

/** Gives one 1024-frame block of a 1 kHz sine at `peakDb` dBFS, 48 kHz. Why: the Self-Test signal. */
const sine = (peakDb) => {
  const a = Math.pow(10, peakDb / 20);
  return Float32Array.from({ length: 48000 }, (_, i) => a * Math.sin(2 * Math.PI * 1000 * i / 48000));
};

/** Gives the text of a source file without its comments. Why: a rule in a comment must not pass the test. */
const code = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

test('the RMS of a sine is its peak - 3.01 dB', () => {
  assert.ok(Math.abs(blockRmsDb(sine(-20)) - -23.01) < 0.01);
  assert.ok(Math.abs(blockRmsDb(sine(-14)) - -17.01) < 0.01);
});

test('silence and an empty block give the floor', () => {
  assert.equal(blockRmsDb(new Float32Array(1024)), RMS_FLOOR_DB);
  assert.equal(rmsDbOf(0, 0), RMS_FLOOR_DB);
  assert.equal(RMS_FLOOR_DB, -60);
});

test('the WASM path sets rmsDb, and both paths use block-rms.ts', () => {
  const wasm = code('src/audio/engine/wasm-levels.ts');
  assert.match(wasm, /lv\.rmsDb\[0\]\s*=\s*blockRmsDb\(inputL\)/);
  assert.match(wasm, /lv\.rmsDb\[1\]\s*=\s*blockRmsDb\(inputR\)/);
  const js = code('src/audio/engine/js-levels.ts');
  assert.match(js, /from '\.\/block-rms'/);
  assert.doesNotMatch(js, /const rmsDbOf/);
});

test('the TAP level stream does not write the levels while an MXL feed meters', () => {
  const sel = code('src/app/device-selector.ts');
  const writes = sel.match(/if \(audio\.currentLevels[^)]*\)/g) || [];
  assert.ok(writes.length >= 2, 'the two level-stream writers');
  for (const w of writes) assert.match(w, /!audio\.mxlFeed/);
});

test('the coefficients follow the feed rate', () => {
  assert.match(code('src/audio/engine/coefficients.ts'), /if \(engine\.mxlFeed\) return engine\.mxlRate/);
  assert.match(code('src/audio/engine/sources/mxl-flow.ts'), /tuneMeterRate\(engine\)/);
});

test('the page load does not set the sensitivity (the knobs only draw)', () => {
  // Before #77 the first knob rotation in index.html set the McCurdy attenuator on every theme (-20 dB): the VU pinned.
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const first = html.match(/setTimeout\(function\(\) \{\s*if \(window\.xtmModel\) return;[\s\S]*?\}, 120\);/);
  assert.ok(first, 'the first rotation returns when the model is there');
  assert.doesNotMatch(first[0], /updateMcCurdyKnob|updateVintageKnob|setSensitivityDb|setMccurdyAttenuatorStep/);
});
