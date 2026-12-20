/**
 * Tests the clock and the kept audio of the audio flux capacitors (FluxCapacitor.WBSps.ca/web/flux-history.ts).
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
await build({ input: new URL('../FluxCapacitor.WBSps.ca/web/flux-history.ts', import.meta.url).pathname, output: { file: out }, logLevel: 'silent' });
const { FluxTrack, fluxAngle, fluxLanes, fitText, FLUX_TURN_S, QUAD_TURN_S } = await import(out);
const TOP = -Math.PI / 2, near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);

test('clock: the hands are at the top at the top of the hour', () => {
  const hour = Date.UTC(2026, 11, 16, 14) / 1000;
  for (const turn of [FLUX_TURN_S, QUAD_TURN_S]) near(fluxAngle(hour, turn), TOP);
  for (const s of [15, 30, 45, 60]) near(fluxAngle(hour + s, FLUX_TURN_S), TOP);
  near(fluxAngle(hour + 15, QUAD_TURN_S), 0); // a quadrant in 15 s, clockwise: the right
  near(fluxAngle(hour + 30, QUAD_TURN_S), Math.PI / 2);
});

test('lanes: more than one pair goes into swim lanes, two channels a hand, a hand a pair (6 channels: thirds)', () => {
  const of = (n) => { const l = fluxLanes(n); return [l.hands, l.used, l.per]; };
  assert.deepEqual([1, 2, 3, 4, 6, 8, 9, 16].map(of), [[1, 1, 2], [1, 1, 2], [2, 2, 2], [2, 2, 2], [3, 3, 2], [4, 4, 2], [5, 5, 2], [8, 8, 2]]);
  for (const n of [17, 32, 64]) { const l = fluxLanes(n); assert.ok(l.hands === 8 && l.used * l.per >= n && l.used <= 8, `${n}`); }
});

test('text: a cut label always ends, also when the … is wide', () => {
  const ctx = { measureText: (t) => ({ width: [...t].reduce((w, l) => w + (l === '…' ? 30 : 10), 0) }) };
  assert.equal(fitText(ctx, 'ABB-1', 50), 'ABB-1');
  assert.equal(fitText(ctx, 'Ward-Beck ABB-1', 100), 'Ward-Be…');
  assert.ok(fitText(ctx, 'Ward-Beck', 0).length <= 3);
});

/** A 2 s ring of 80 steps: a click of one step at each second `t`, loud `t % 7 + 1` tenths. */
const SR = 48000, LEN = 2 * SR, BINS = 80;
const ring = (now) => {
  const head = Math.round(now * SR), max = new Array(BINS).fill(0);
  for (let i = 0; i < BINS; i++) {
    const b = Math.floor(head / 1200) - i, t = (b * 1200) / SR;
    if (Number.isInteger(t) && t >= 0) max[((b % BINS) + BINS) % BINS] = ((t % 7) + 1) / 10;
  }
  return { sample_rate: SR, buffer_length: LEN, write_head: head % LEN, channel_count: 1, channels: [{ max, min: max.map(() => 0) }] };
};
const heard = (tr, now, age) => { const o = []; tr.each(0, now, age, 1, (t, _lo, hi) => o.push([t, hi])); return o; };

test('audio: 15 s of a 2 s ring, each click at its own time, one time', () => {
  const tr = new FluxTrack(1), t0 = 1_800_000_000; // the ring's clock is not the wall clock
  for (let t = 3; t < 30; t += 0.1) tr.take(ring(t), t0 + t);
  const o = heard(tr, t0 + 30, 14);
  assert.ok(o.length >= 13 && o.length <= 14, `${o.length} clicks`);
  for (const [t, hi] of o) { const s = Math.round(t - t0); near(t - t0, s + 0.0125, 0.03); near(hi, ((s % 7) + 1) / 10); }
  assert.equal(heard(tr, t0 + 30, 3).length, 3, 'a shorter trail');
});

test('gap: a hidden tab leaves a gap', () => {
  const tr = new FluxTrack(1), t0 = 1_800_000_000;
  for (let t = 3; t < 12; t += 0.1) tr.take(ring(t), t0 + t);
  for (let t = 18; t < 20; t += 0.1) tr.take(ring(t), t0 + t);
  const at = heard(tr, t0 + 20, 14).map(([t]) => Math.round(t - t0));
  assert.ok(!at.some((s) => s > 12 && s < 16), `audio in the gap: ${at}`);
  assert.ok(at.includes(18) && at.includes(8), `${at}`);
});
