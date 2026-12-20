/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests the true peak (dBTP, decibels true peak) of the meters, issue #116 (DSP (Digital Signal Processing) audit 1.1).
 *
 * Why: the core meter's note said "True Peak" but it measured the sample peak. The done-when of the issue: a 0 dBFS
 * sine at fs/4 with 45 degree phase (samples at +-1.0, crest between them at +3.01 decibels) reads +3.0 +- 0.1 dBTP while
 * the sample peak reads 0.0 +- 0.1 dBFS, in the WASM (WebAssembly) core (public/meter-dsp.wasm) and in the JavaScript path
 * (src/audio/engine/true-peak.ts). The Rust twin is tested in MXL-Explorer.WBSps.ca/rust/src/truepeak.rs.
 *
 * Usage: npm run build:wasm && node tools/check-true-peak.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTruePeakState, truePeakBlockDecibels, TRUE_PEAK_COEFFICIENTS } from '../src/audio/engine/true-peak.ts';

/** The test signal: sqrt(2) sin(pi n / 2 + pi / 4), `sampleCount` samples. Why: sample peak 1.0, true peak sqrt(2). */
const quarter = (sampleCount) => Float32Array.from({ length: sampleCount }, (_, sampleIndex) => Math.SQRT2 * Math.sin(Math.PI / 2 * sampleIndex + Math.PI / 4));
/** A 997 hertz sine at `decibels` dBFS. Why: well below fs/4 the true peak equals the sample peak. */
const sine = (decibels, sampleCount) => Float32Array.from({ length: sampleCount }, (_, sampleIndex) => Math.pow(10, decibels / 20) * Math.sin(2 * Math.PI * 997 * sampleIndex / 48000));

/** Runs `signal` through the WASM core in blocks of `block`: gives [sample peak dBFS, true peak dBTP] of the last block. */
async function wasm(signal, block = 1024) {
  const bytes = readFileSync(new URL('../public/meter-dsp.wasm', import.meta.url));
  const { instance } = await WebAssembly.instantiate(bytes, { env: { abort() {}, trace() {} } });
  const e = instance.exports;
  e.initDsp(48000, 4, 0);
  let out = [];
  for (let at = 0; at + block <= signal.length; at += block) {
    new Float32Array(e.memory.buffer, e.inputBufferL.value, block).set(signal.subarray(at, at + block));
    new Float32Array(e.memory.buffer, e.inputBufferR.value, block).set(signal.subarray(at, at + block));
    e.processBlock(block);
    const t = new Float32Array(e.memory.buffer, e.outputTelemetry.value, 22);
    out = [t[6], t[7], t[20], t[21]];
  }
  return out;
}

test('the 48 coefficients: two phase pairs mirror each other', () => {
  assert.equal(TRUE_PEAK_COEFFICIENTS.length, 48);
  for (let k = 0; k < 12; k++) {
    assert.equal(TRUE_PEAK_COEFFICIENTS[k], TRUE_PEAK_COEFFICIENTS[36 + 11 - k]);
    assert.equal(TRUE_PEAK_COEFFICIENTS[12 + k], TRUE_PEAK_COEFFICIENTS[24 + 11 - k]);
  }
});

test('JS path: fs/4 at 45 degrees reads +3.0 dBTP', () => {
  const st = createTruePeakState();
  const x = quarter(4800);
  truePeakBlockDecibels(st, x.subarray(0, 1024));
  const tp = truePeakBlockDecibels(st, x.subarray(1024, 2048));
  assert.ok(Math.abs(tp - 3.0) <= 0.1, `JS true peak ${tp}`);
});

test('JS path: 997 Hz at -6 dBFS reads -6 dBTP (no over-read in band)', () => {
  const st = createTruePeakState();
  const tp = truePeakBlockDecibels(st, sine(-6, 4800));
  assert.ok(Math.abs(tp + 6) <= 0.1, `JS true peak ${tp}`);
});

test('WASM core: fs/4 at 45 degrees reads 0.0 dBFS sample peak and +3.0 dBTP, both channels', async () => {
  const [sA, sB, tA, tB] = await wasm(quarter(4096));
  assert.ok(Math.abs(sA) <= 0.1 && Math.abs(sB) <= 0.1, `sample peak ${sA} ${sB}`);
  assert.ok(Math.abs(tA - 3.0) <= 0.1 && Math.abs(tB - 3.0) <= 0.1, `true peak ${tA} ${tB}`);
});

test('WASM core and JS read the same true peak to 0.01 dB', async () => {
  const x = sine(-1, 4096);
  for (let i = 0; i < x.length; i += 37) x[i] = 0.99; // a few spikes for inter-sample overs
  const [, , tA] = await wasm(x, 4096);
  const js = truePeakBlockDecibels(createTruePeakState(), x);
  assert.ok(Math.abs(tA - js) < 0.01, `WASM ${tA} JS ${js}`);
});

test('the core note says true peak, and processBlock measures it', () => {
  const pb = readFileSync(new URL('../assembly/core/processBlock.ts', import.meta.url), 'utf8');
  assert.match(pb, /truePeakLeft\(/);
  assert.match(pb, /outputTelemetry\[20\]/);
});
