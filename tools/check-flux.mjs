/**
 * Tests the clock and the kept audio of the audio flux capacitors (SUB MODULE - Audio-Flux-Capacitor.WBSps.ca/web/flux-history.ts).
 *
 *   clock   each hand is at the top at the top of the hour; the 8-channel eye's pairs are a quarter turn apart
 *   audio   the steps of a short ring (2 s) are kept for 15 s, each at the time that it was heard, through the laps
 *   gap     a tab that was hidden leaves a gap, not old audio
 *
 * Why: the user asked for it (user, 2026-12-16: "make them 15 seconds and be sure that at the top of the clock is always
 * where they point at the top of the hour").
 * Run: node tools/check-flux.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'rolldown';

const out = join(mkdtempSync(join(tmpdir(), 'eyes-')), 'e.mjs');
await build({ input: decodeURIComponent(new URL('../SUB MODULE - Audio-Flux-Capacitor.WBSps.ca/web/flux-history.ts', import.meta.url).pathname), output: { file: out }, logLevel: 'silent' });
const { FluxTrack, fluxAngle, fluxLanes, fitText, FLUX_TURN_SECONDS, QUAD_TURN_SECONDS } = await import(out);
const TOP = -Math.PI / 2, near = (actual, expected, tolerance = 1e-6) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not ${expected}`);

test('clock: the hands are at the top at the top of the hour', () => {
  const hour = Date.UTC(2026, 11, 16, 14) / 1000;
  for (const turn of [FLUX_TURN_SECONDS, QUAD_TURN_SECONDS]) near(fluxAngle(hour, turn), TOP);
  for (const seconds of [15, 30, 45, 60]) near(fluxAngle(hour + seconds, FLUX_TURN_SECONDS), TOP);
  near(fluxAngle(hour + 15, QUAD_TURN_SECONDS), 0); // a quadrant in 15 s, clockwise: the right
  near(fluxAngle(hour + 30, QUAD_TURN_SECONDS), Math.PI / 2);
});

test('lanes: more than one pair goes into swim lanes, two channels a hand, a hand a pair (6 channels: thirds)', () => {
  const of = (handCount) => { const lanes = fluxLanes(handCount); return [lanes.hands, lanes.used, lanes.per]; };
  assert.deepEqual([1, 2, 3, 4, 6, 8, 9, 16].map(of), [[1, 1, 2], [1, 1, 2], [2, 2, 2], [2, 2, 2], [3, 3, 2], [4, 4, 2], [5, 5, 2], [8, 8, 2]]);
  for (const handCount of [17, 32, 64]) { const lanes = fluxLanes(handCount); assert.ok(lanes.hands === 8 && lanes.used * lanes.per >= handCount && lanes.used <= 8, `${handCount}`); }
});

test('text: a cut label always ends, also when the … is wide', () => {
  const context = { measureText: (text) => ({ width: [...text].reduce((width, letter) => width + (letter === '…' ? 30 : 10), 0) }) };
  assert.equal(fitText(context, 'ABB-1', 50), 'ABB-1');
  assert.equal(fitText(context, 'Ward-Beck ABB-1', 100), 'Ward-Be…');
  assert.ok(fitText(context, 'Ward-Beck', 0).length <= 3);
});

/** A 2 s ring of 80 steps: a click of one step at each second `t`, loud `t % 7 + 1` tenths. */
const SAMPLE_RATE = 48000, RING_LENGTH = 2 * SAMPLE_RATE, BINS = 80;
const ring = (now) => {
  const head = Math.round(now * SAMPLE_RATE), maximum = new Array(BINS).fill(0);
  for (let binIndex = 0; binIndex < BINS; binIndex++) {
    const bin = Math.floor(head / 1200) - binIndex, time = (bin * 1200) / SAMPLE_RATE;
    if (Number.isInteger(time) && time >= 0) maximum[((bin % BINS) + BINS) % BINS] = ((time % 7) + 1) / 10;
  }
  return { sample_rate: SAMPLE_RATE, buffer_length: RING_LENGTH, write_head: head % RING_LENGTH, channel_count: 1, channels: [{ max: maximum, min: maximum.map(() => 0) }] };
};
const heard = (track, now, age) => { const heardPoints = []; track.each(0, now, age, 1, (time, _low, high) => heardPoints.push([time, high])); return heardPoints; };

test('audio: 15 s of a 2 s ring, each click at its own time, one time', () => {
  const track = new FluxTrack(1), ringStart = 1_800_000_000; // the ring's clock is not the wall clock
  for (let time = 3; time < 30; time += 0.1) track.take(ring(time), ringStart + time);
  const heardPoints = heard(track, ringStart + 30, 14);
  assert.ok(heardPoints.length >= 13 && heardPoints.length <= 14, `${heardPoints.length} clicks`);
  for (const [time, high] of heardPoints) { const second = Math.round(time - ringStart); near(time - ringStart, second + 0.0125, 0.03); near(high, ((second % 7) + 1) / 10); }
  assert.equal(heard(track, ringStart + 30, 3).length, 3, 'a shorter trail');
});

test('gap: a hidden tab leaves a gap', () => {
  const track = new FluxTrack(1), ringStart = 1_800_000_000;
  for (let time = 3; time < 12; time += 0.1) track.take(ring(time), ringStart + time);
  for (let time = 18; time < 20; time += 0.1) track.take(ring(time), ringStart + time);
  const at = heard(track, ringStart + 20, 14).map(([time]) => Math.round(time - ringStart));
  assert.ok(!at.some((second) => second > 12 && second < 16), `audio in the gap: ${at}`);
  assert.ok(at.includes(18) && at.includes(8), `${at}`);
});
