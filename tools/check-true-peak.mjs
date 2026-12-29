/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests the true peak (in decibels true peak) of the meters, issue #116 (DSP (Digital Signal Processing) audit 1.1).
 *
 * Why: the core meter's note said "True Peak" but it measured the sample peak. The done-when of the issue: a 0 dBFS
 * sine at fs/4 with 45 degree phase (samples at +-1.0, crest between them at +3.01 decibels) reads +3.0 +- 0.1 decibels true peak while
 * the sample peak reads 0.0 +- 0.1 dBFS, in the WASM (WebAssembly) core (public/meter-dsp.wasm) and in the JavaScript path
 * (src/audio/engine/true-peak.ts). The Rust twin is tested in SUB MODULE - MXL-Explorer.WBSps.ca/rust/src/truepeak.rs.
 *
 * Usage: npm run build:wasm && node tools/check-true-peak.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTruePeakState, truePeakBlockDecibels, TRUE_PEAK_COEFFICIENTS } from '../src/audio/engine/true-peak.ts';

/** The test signal: square root of 2 times sine(pi sampleIndex / 2 + pi / 4), `sampleCount` samples. Why: sample peak 1.0, true peak the square root of 2. */
const quarter = (sampleCount) => Float32Array.from({ length: sampleCount }, (_, sampleIndex) => Math.SQRT2 * Math.sin(Math.PI / 2 * sampleIndex + Math.PI / 4));
/** A 997 hertz sine at `decibels` dBFS. Why: well below fs/4 the true peak equals the sample peak. */
const sine = (decibels, sampleCount) => Float32Array.from({ length: sampleCount }, (_, sampleIndex) => Math.pow(10, decibels / 20) * Math.sin(2 * Math.PI * 997 * sampleIndex / 48000));

/** Runs `signal` through the WASM core in blocks of `block`: gives [sample peak dBFS, true peak in decibels] of the last block. */
async function wasm(signal, block = 1024) {
  const bytes = readFileSync(new URL('../public/meter-dsp.wasm', import.meta.url));
  const { instance } = await WebAssembly.instantiate(bytes, { env: { abort() {}, trace() {} } });
  const exports = instance.exports;
  exports.initDsp(48000, 4, 0);
  let lastReadings = [];
  for (let at = 0; at + block <= signal.length; at += block) {
    new Float32Array(exports.memory.buffer, exports.inputBufferL.value, block).set(signal.subarray(at, at + block));
    new Float32Array(exports.memory.buffer, exports.inputBufferR.value, block).set(signal.subarray(at, at + block));
    exports.processBlock(block);
    const telemetry = new Float32Array(exports.memory.buffer, exports.outputTelemetry.value, 22);
    lastReadings = [telemetry[6], telemetry[7], telemetry[20], telemetry[21]];
  }
  return lastReadings;
}

test('the 48 coefficients: two phase pairs mirror each other', () => {
  assert.equal(TRUE_PEAK_COEFFICIENTS.length, 48);
  for (let tapIndex = 0; tapIndex < 12; tapIndex++) {
    assert.equal(TRUE_PEAK_COEFFICIENTS[tapIndex], TRUE_PEAK_COEFFICIENTS[36 + 11 - tapIndex]);
    assert.equal(TRUE_PEAK_COEFFICIENTS[12 + tapIndex], TRUE_PEAK_COEFFICIENTS[24 + 11 - tapIndex]);
  }
});

test('JS path: fs/4 at 45 degrees reads +3.0 dBTP', () => {
  const state = createTruePeakState();
  const signal = quarter(4800);
  truePeakBlockDecibels(state, signal.subarray(0, 1024));
  const truePeak = truePeakBlockDecibels(state, signal.subarray(1024, 2048));
  assert.ok(Math.abs(truePeak - 3.0) <= 0.1, `JS true peak ${truePeak}`);
});

test('JS path: 997 Hz at -6 dBFS reads -6 dBTP (no over-read in band)', () => {
  const state = createTruePeakState();
  const truePeak = truePeakBlockDecibels(state, sine(-6, 4800));
  assert.ok(Math.abs(truePeak + 6) <= 0.1, `JS true peak ${truePeak}`);
});

test('WASM core: fs/4 at 45 degrees reads 0.0 dBFS sample peak and +3.0 dBTP, both channels', async () => {
  const [samplePeakLeft, samplePeakRight, truePeakLeft, truePeakRight] = await wasm(quarter(4096));
  assert.ok(Math.abs(samplePeakLeft) <= 0.1 && Math.abs(samplePeakRight) <= 0.1, `sample peak ${samplePeakLeft} ${samplePeakRight}`);
  assert.ok(Math.abs(truePeakLeft - 3.0) <= 0.1 && Math.abs(truePeakRight - 3.0) <= 0.1, `true peak ${truePeakLeft} ${truePeakRight}`);
});

test('WASM core and JS read the same true peak to 0.01 dB', async () => {
  const signal = sine(-1, 4096);
  for (let sampleIndex = 0; sampleIndex < signal.length; sampleIndex += 37) signal[sampleIndex] = 0.99; // a few spikes for inter-sample overs
  const [, , truePeakLeft] = await wasm(signal, 4096);
  const javascriptTruePeak = truePeakBlockDecibels(createTruePeakState(), signal);
  assert.ok(Math.abs(truePeakLeft - javascriptTruePeak) < 0.01, `WASM ${truePeakLeft} JS ${javascriptTruePeak}`);
});

test('the core note says true peak, and processBlock measures it', () => {
  const processBlockSource = readFileSync(new URL('../assembly/core/processBlock.ts', import.meta.url), 'utf8');
  assert.match(processBlockSource, /truePeakLeft\(/);
  assert.match(processBlockSource, /outputTelemetry\[20\]/);
});
