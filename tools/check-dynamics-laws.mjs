/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Checks that the drawn transfer curve of each dynamics module is what its DSP (Digital Signal Processing) does.
 *
 * It takes the line that the chart draws (src/modules/dynamics/laws.ts curvePath), reads the output level back at
 * several input levels, and compares it with the module's own DSP (public/wbs-web-dsp.wasm) on a steady test signal.
 * It also checks the reading: no Tap, no source and no signal give no point.
 *
 *     node tools/check-dynamics-laws.mjs
 */
import { readFileSync } from 'node:fs';
import { curvePath, dynamicsLaw, dynamicsReading, plotAcross, PLOT_SIZE } from '../src/modules/dynamics/laws.ts';
import { ownFilter } from '../src/modules/dynamics/sidechain.ts';

const RATE = 48000, BLOCK = 128;
const { instance } = await WebAssembly.instantiate(readFileSync(new URL('../public/wbs-web-dsp.wasm', import.meta.url)), {});
const wasm = instance.exports;

/** Sends one command to the DSP and gives its reply. */
function command(message) {
  const bytes = new TextEncoder().encode(JSON.stringify(message));
  const pointer = wasm.wbs_alloc(bytes.length);
  new Uint8Array(wasm.memory.buffer, pointer, bytes.length).set(bytes);
  const length = wasm.wbs_command(pointer, bytes.length);
  return JSON.parse(new TextDecoder().decode(new Uint8Array(wasm.memory.buffer, wasm.wbs_reply(), length)));
}

const square = (frequency) => (time) => (Math.floor((2 * frequency * time) / RATE) % 2 ? -1 : 1);
const sine = (frequency) => (time) => Math.sin((2 * Math.PI * frequency * time) / RATE);

/** Runs `model` on a steady signal of peak `level` dBFS. Gives the peak of the last tenth of a second, dBFS, and the meters. */
function run(model, settings, level, wave, seconds) {
  const reply = command({ load: { 8: [{ module: model, on: true, settings }] } });
  if (reply?.error) throw new Error(`${model}: ${reply.error}`);
  const amplitude = 10 ** (level / 20), blocks = Math.ceil((seconds * RATE) / BLOCK), tail = blocks - Math.ceil((0.1 * RATE) / BLOCK);
  let peak = 0, time = 0;
  for (let block = 0; block < blocks; block++) {
    const samples = new Float32Array(wasm.memory.buffer, wasm.wbs_io(), 2 * BLOCK);
    for (let index = 0; index < BLOCK; index++, time++) samples[index] = samples[BLOCK + index] = amplitude * wave(time);
    wasm.wbs_process(8, BLOCK, RATE);
    if (block >= tail) for (const sample of new Float32Array(wasm.memory.buffer, wasm.wbs_io(), 2 * BLOCK)) peak = Math.max(peak, Math.abs(sample));
  }
  return { output: 20 * Math.log10(Math.max(1e-9, peak)), meters: command({ meters: true })['8'][0] };
}

/** Reads the output level that the drawn line has at input `level`. */
function drawn(law, curve, level) {
  const points = curvePath(law, curve.output).slice(1).split('L').map((point) => point.split(' ').map(Number));
  const across = plotAcross(law, level);
  const nearest = points.reduce((best, point) => (Math.abs(point[0] - across) < Math.abs(best[0] - across) ? point : best));
  return law.floor + ((PLOT_SIZE - nearest[1]) / PLOT_SIZE) * (law.top - law.floor);
}

/** [name, model, settings, input levels, test signal, seconds, tolerance in decibels, curve index] */
const CASES = [
  ['M466 compressor and limiter', 'M466', { sens_db: 4, comp_thld_db: -10, slope: 4, lim_thld_db: 6, comp_rls_s: 0.1, lim_rls_s: 0.1 }, [-48, -36, -26, -18, -10, -4], square(1000), 1, 0.3],
  ['M466 soft knee', 'M466', { comp_thld_db: -6, slope: 3, knee_db: 12, lim: false, comp_rls_s: 0.1 }, [-36, -30, -26, -22, -10], square(1000), 1, 0.3],
  ['M466 out', 'M466', { insert: false }, [-30, -6], square(1000), 0.3, 0.2],
  ['M466C with make-up', 'M466C', { comp_thld_db: -14, slope: 6, makeup_db: 8, sens_db: -2, comp_rls_s: 0.1 }, [-48, -30, -18, -6], square(1000), 1, 0.3],
  ['M466L limiter', 'M466L', { lim_thld_db: 4, makeup_db: 3, lim_rls_s: 0.1 }, [-30, -18, -12, -3], square(1000), 1, 0.3],
  ['M466L true peak', 'M466L', { tp: true, drive_db: 6, ceiling_dbtp: -8 }, [-30, -18, -10, -3], sine(997), 1.5, 0.5],
  ['M406B 3:1', 'M406B', { threshold: 6, slope: 1, recovery: 0 }, [-40, -26, -20, -10, -2], square(1000), 2, 0.3],
  ['M406B limit, range', 'M406B', { threshold: 10, slope: 4, recovery: 0 }, [-30, -10, 0], square(1000), 2, 0.3],
  ['M406K 6:1', 'M406K', { sens_db: 18, comp_l: 2, output_db: 5, release_ms: 50 }, [-40, -24, -18, -6], square(1000), 1, 0.3],
  ['M406K limit', 'M406K', { sens_db: 12, comp_l: 4, release_ms: 50 }, [-30, -12, -3], square(1000), 1, 0.3],
  ['M467 gate', 'M467', { thld_db: -10, atten_db: 30, rls_s: 0.1 }, [-60, -36, -32, -30, -28, -24, -10], square(12000), 2, 0.8],
  ['M467E expander', 'M467E', { thld_db: -36, ratio: 2.5, range_db: 24, release_ms: 100 }, [-60, -48, -42, -36, -20], square(1000), 2, 0.3],
  ['M466R RMS limiter', 'M466R', { thld_db: -14, window_s: 0.1, release_s: 0.5 }, [-30, -18, -10, -3], square(1000), 4, 0.3],
  ['M406L leveler', 'M406L', { target_lufs: -20, max_gain_db: 9, rise_s: 1, fall_s: 1, gate_lufs: -50 }, [-40, -26, -20, -12, -4], sine(1000), 15, 0.6],
  ['M466X band 2', 'M466X', { bands: 3, corner_1_hz: 40, corner_2_hz: 9000, threshold_2_db: -18, makeup_2_db: 4, ceiling_dbtp: -1 }, [-30, -20, -10, -4], sine(600), 2, 0.6, 1],
];

let failures = 0, checks = 0;
const check = (ok, words) => { checks++; if (!ok) { failures++; console.log(`FAIL ${words}`); } };

for (const [name, model, changes, levels, wave, seconds, tolerance, curveIndex = 0] of CASES) {
  command({ load: {} });
  const settings = { ...command({ defaults: model }), ...changes };
  const law = dynamicsLaw(model, settings), worst = [];
  for (const level of levels) {
    const { output } = run(model, changes, level, wave, seconds);
    const line = drawn(law, law.curves[curveIndex], level);
    worst.push(Math.abs(line - Math.min(law.top, Math.max(law.floor, output))));
    // (a level past the plot is drawn on its edge)
    check(Math.abs(line - Math.min(law.top, Math.max(law.floor, output))) <= tolerance, `${name}: ${level} dBFS in: drawn ${line.toFixed(2)}, the DSP gives ${output.toFixed(2)}`);
  }
  console.log(`${name}: ${levels.length} levels, largest difference ${Math.max(...worst).toFixed(2)} dB`);
}

// DE-ESS of the M406B: the detector hears 6 kHz that much louder
const reduction = (position) => run('M406B', { threshold: 8, slope: 4, recovery: 0, de_ess: position }, -20, sine(6000), 2).meters.gr_db;
const heard = (reduction(4) - reduction(0)) / 0.95, said = ownFilter('M406B', { de_ess: 4 }).decibels(6000);
check(Math.abs(heard - said) < 1, `M406B DE-ESS at 6 kHz: drawn ${said.toFixed(1)} dB, the DSP hears ${heard.toFixed(1)} dB more`);
// DS-NG of the M466D: its band-pass is on the rectified level, so the audio near half of DS-NG drives it most
const taken = (frequency) => run('M466D', { ds_hz: 6000, comp_thld_db: -20 }, -6, sine(frequency), 1).meters.comp_gr_db;
const curve = ownFilter('M466D', { ds_hz: 6000 }).decibels;
check(taken(3000) > taken(6000) && curve(3000) > curve(6000), 'M466D DS-NG 6 kHz: 3 kHz drives it more than 6 kHz, in the DSP and on the curve');

// the reading: no number without a Tap, a source or a signal
const law = dynamicsLaw('M466', {});
const live = { on: true, settings: {}, meters: { comp_gr_db: 6, lim_gr_db: 0 }, in_dbfs: [-12, -14] };
check(dynamicsReading('M466', law, false, null).state === 'NO TAP' && !dynamicsReading('M466', law, false, null).point, 'no Tap: no point');
check(dynamicsReading('M466', law, true, null).state === 'NO SOURCE', 'no source');
check(dynamicsReading('M466', law, true, { ...live, in_dbfs: [-120, -120] }).point === null, 'silence: no point');
check(dynamicsReading('M466', law, true, { ...live, on: false }).state === 'MODULE IS OFF', 'module off');
const reading = dynamicsReading('M466', law, true, live);
check(reading.point.input === -12 && reading.point.output === -18 && reading.bars[0].value === 6, 'the point is the level in and the level less the reduction');
check(dynamicsReading('M466', law, true, { ...live, meters: {} }).point === null, 'no reduction meter: no point');
check(dynamicsReading('M466', law, true, { ...live, key: 'voice', key_dbfs: [-8] }).detector === -8, 'a KEY: the detector level is that of the KEY');

console.log(failures ? `${failures} of ${checks} checks failed` : `all ${checks} checks pass`);
process.exit(failures ? 1 : 0);
