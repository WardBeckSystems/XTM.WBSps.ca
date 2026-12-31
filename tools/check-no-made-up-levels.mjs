#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests that a value that nobody measured does not show: not on a needle and not in the telemetry CSV (Comma-Separated Values) (XTM (Ward-Beck XTM console) #165).
 *
 * Why: a level stream without a level put the needles at -2 VU (Volume Unit) and -20 decibels, and the CSV had the phase 1.000 (mono) when
 * no phase was measured.
 *
 * Reads:   src/app/stream-levels.ts, device-selector.ts, telemetry-entry.ts, csv-format.ts
 * Writes:  nothing
 * Rerun:   safe
 * Needs:   Node 22+, the XTM's node_modules (rolldown)
 * Usage:   node tools/check-no-made-up-levels.mjs
 * Related: SUB MODULE - Phase.WBSps.ca/test/check-phase-reading.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'rolldown';

/** Loads a TypeScript file of src/app with its imports. */
const load = async (name) => {
  const out = await build({ input: fileURLToPath(new URL(`../src/app/${name}.ts`, import.meta.url)), write: false, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);
};
/** Levels with a reading on each meter, as an earlier message left them. */
const moving = () => ({ vu: [0.7, 0.7], ppm: [0.5, 0.5], vuDecibels: [0, 0], ppmDecibels: [0, 0], dbfs: [-9, -9, -60, -60], rmsDecibels: [-18, -18], phaseCorrelation: 1, phaseLed: 7, hasAudio: true });

test('a stream without a level: the needles rest, and there is no audio', async () => {
  const { applyStreamLevels } = await load('stream-levels');
  for (const streamLevels of [{}, null, { left_vu: null, left_db: 'x', right_db: NaN }]) {
    const levels = moving();
    applyStreamLevels(levels, streamLevels);
    assert.deepEqual([levels.vu, levels.vuDecibels, levels.ppm, levels.ppmDecibels], [[0, 0], [-Infinity, -Infinity], [-0.12, -0.12], [-Infinity, -Infinity]]);
    assert.deepEqual([levels.dbfs.slice(0, 2), levels.rmsDecibels, levels.phaseCorrelation, levels.phaseLed, levels.hasAudio], [[-60, -60], [-60, -60], undefined, -1, false]);
  }
});

test('a level in the stream shows; the other channel rests', async () => {
  const { applyStreamLevels } = await load('stream-levels');
  const levels = moving();
  applyStreamLevels(levels, { left_vu: -3, left_db: -21, left_peak_db: -12 });
  assert.deepEqual([levels.vuDecibels, levels.ppmDecibels, levels.rmsDecibels, levels.dbfs.slice(0, 2), levels.hasAudio], [[-3, -Infinity], [-12, -Infinity], [-21, -60], [-12, -60], true]);
});

test('each level stream of the device selector uses it', () => {
  const selectorSource = readFileSync(new URL('../src/app/device-selector.ts', import.meta.url), 'utf8');
  assert.equal(selectorSource.match(/applyStreamLevels\(audio\.currentLevels, reply\)/g)?.length, 2);
  assert.doesNotMatch(selectorSource, /currentLevels\.\w+(\[\d\])? = /);
});

test('the CSV field of the phase is empty without a measured phase', async () => {
  const { buildTelemetryEntry } = await load('telemetry-entry'), { formatTelemetryCsv } = await load('csv-format');
  const row = (levels) => formatTelemetryCsv([buildTelemetryEntry({ ...moving(), ...levels })]).trim().split('\n')[1].split(',');
  for (const levels of [{ phaseCorrelation: undefined }, { phaseCorrelation: NaN }, { hasAudio: false }]) assert.deepEqual([row(levels).length, row(levels)[9]], [10, '']);
  assert.equal(row({ phaseCorrelation: -0.25 })[9], '-0.250');
});
