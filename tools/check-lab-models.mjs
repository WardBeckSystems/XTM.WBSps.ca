#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-lab-models.mjs: each of the twelve instrument buckets of the LAB TEST BENCH, with the model it was built for
 * (APK.audio issues 4 to 15, issue 293 of the XTM (Ward-Beck XTM console)).
 *
 *   identity    the screen names the instrument: its kind, model, maker, serial number and firmware
 *   headlines   the large values are filled from the model's own questions
 *   picture     the oscilloscope's waveforms, the spectrum and network traces, the levels of the logic lines
 *   panel       the front panel's keys light and its knobs show from the answers
 *   steady      the timer asks only the host's steady snapshot; what changes the instrument is asked on READ ALL only,
 *               and is marked as read on a press, then as held
 *   old host    a host with no steady snapshot is asked nothing by the timer, and the screen says so
 *   both        an oscilloscope with digital channels shows in OSCILLOSCOPE and in LOGIC ANALYZER
 *
 * The snapshots are the files of SUB MODULE - Lab-Bench.WBSps.ca/fixtures. They were recorded from the simulated bench of
 * WardBeckSystems/Testing-and-Measurement-Equipment (LAB/manager/src/simulated_bench.rs): the real lab host asking a
 * pretended instrument, whose identity and answers were written by hand from the maker's manual. They are not
 * recordings of an instrument: they prove the spellings and the drawing, not the instrument.
 *
 * Usage: node tools/check-lab-models.mjs   Exit 1 on any fault.
 */
import { readFileSync } from 'node:fs';
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost:5173/', pretendToBeVisual: true });
for (const globalName of ['window', 'document', 'localStorage', 'Node', 'Element', 'HTMLElement', 'Event']) globalThis[globalName] = dom.window[globalName];
globalThis.CSS = { escape: (text) => String(text) };

let bad = 0;
/** Prints a fault and counts it. */
const check = (good, what) => { if (!good) { console.log(`FAIL ${what}`); bad++; } };

const BUCKETS = ['scope', 'spectrum', 'multimeter', 'function', 'signal', 'supply', 'load', 'impedance', 'logic', 'counter', 'audio', 'network'];
const fixtures = Object.fromEntries(BUCKETS.map((bucket) => [bucket, JSON.parse(readFileSync(new URL(`../SUB MODULE - Lab-Bench.WBSps.ca/fixtures/${bucket}.json`, import.meta.url), 'utf8'))]));
// each instrument as the lab host lists it, its identifier the bucket's name
localStorage.setItem('xtm.bench.devices', JSON.stringify(BUCKETS.map((bucket) => ({ id: bucket, ...fixtures[bucket].instrument, host: '192.168.1.20', link: 'scpi', device: '', through: 'LAN' }))));

// this check is of the snapshots: the collector of each instrument is off, as LIVE can switch it
localStorage.setItem('xtm.bench.liveOff.v1', JSON.stringify(BUCKETS));
/** The pretend host: what each instrument's last snapshot was, every asking, and whether it knows the steady snapshot. */
const held = new Map(BUCKETS.map((bucket) => [bucket, { running: false, done: 0, total: 0, readings: [], stopped: '' }]));
const pressed = new Set();
const asked = [];
let oldHost = false;
globalThis.fetch = async (address, options) => {
  const [, id, steady] = /instruments\/([^/]+)\/snapshot(\/steady)?$/.exec(address);
  if (options?.method === 'POST') {
    asked.push(`${id}${steady ? ' steady' : ' whole'}`);
    if (steady && oldHost) return { ok: false, status: 404, json: async () => ({ error: 'no such address' }) };
    if (!steady) pressed.add(id);
    // a steady snapshot holds only what a whole one before it read
    const readings = steady ? fixtures[id].steady.filter((reading) => !reading.held || pressed.has(id)) : fixtures[id].whole;
    Object.assign(held.get(id), { done: readings.length, total: readings.length, readings });
  }
  return { ok: true, status: 200, json: async () => structuredClone(held.get(id)) };
};
let now = 1_000_000;
Date.now = () => now;
let tick;
window.setInterval = (work) => { tick = work; return 1; };
window.clearInterval = () => {};

const out = await build({ input: 'SUB MODULE - Lab-Bench.WBSps.ca/web/lab-readings.ts', write: false, output: { format: 'esm', codeSplitting: false }, moduleTypes: { '.css': 'empty' }, logLevel: 'silent' });
const { mountReadings, devicesOfKind } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

/** Lets the answers of the host arrive. */
const settle = () => new Promise((done) => setTimeout(done, 5));
/** A screen for one kind alone, the host as new, with its own timer; `card` is the instrument looked at. */
async function screen(kind, card) {
  document.body.replaceChildren();
  for (const state of held.values()) Object.assign(state, { running: false, done: 0, total: 0, readings: [] });
  pressed.clear();
  asked.length = 0;
  const stage = document.createElement('div');
  document.body.append(stage);
  Object.defineProperty(stage, 'offsetParent', { get: () => document.body });
  mountReadings(stage, kind);
  const run = tick;
  const turn = async (milliseconds = 2000) => { now += milliseconds; run(); await settle(); };
  const home = () => stage.querySelector(`[data-device="${card}"]`);
  await settle();
  await turn();
  return {
    stage, turn, home,
    readAll: async () => { stage.querySelector('[data-read-all]').dispatchEvent(new Event('click')); await settle(); await turn(); },
    box: (legend) => [...home().querySelectorAll('.bench-heads div')].find((found) => found.querySelector('span').textContent === legend),
    text: (selector) => home().querySelector(selector)?.textContent,
  };
}
/** Checks the large values of a screen: each legend's words, or `[words, mark]` for one that is marked. */
function heads(view, what, wanted) {
  for (const [legend, expected] of Object.entries(wanted)) {
    const [words, mark] = [expected].flat();
    const box = view.box(legend);
    const small = box?.querySelector('small');
    const shows = [box?.querySelector('output').textContent, small && !small.hidden ? small.textContent : ''];
    check(shows[0] === words && shows[1] === (mark ?? ''), `${what} ${legend}: '${shows[0]}' marked '${shows[1]}', not '${words}' marked '${mark ?? ''}'`);
  }
}
/** Checks the front panel of a screen: the lit keys of each group, and a knob as `MODULE/GROUP|KNOB`. */
function panel(view, what, keys, knobs = {}) {
  for (const [group, wanted] of Object.entries(keys)) {
    const lit = [...view.home().querySelectorAll(`[data-group="${group}"] .bench-key.active`)].map((key) => key.textContent).join();
    check(lit === wanted, `${what} panel ${group}: lit '${lit}', not '${wanted}'`);
  }
  for (const [path, wanted] of Object.entries(knobs)) {
    const cut = path.lastIndexOf('|');
    const shows = view.home().querySelector(`[data-group="${path.slice(0, cut)}"] [data-knob="${path.slice(cut + 1)}"] output`)?.textContent;
    check(shows === wanted, `${what} panel ${path}: ${shows}, not ${wanted}`);
  }
}
/** The places of a trace's points, each as [across, down]. */
const placesOf = (view, selector) => (view.home().querySelector(selector)?.getAttribute('points') ?? '').split(' ').filter(Boolean).map((place) => place.split(',').map(Number));
const downs = (places) => places.map(([, down]) => down);
/** Checks that the screen says who the instrument is. */
function identity(view, bucket, kind) {
  const { maker, model, serial, firmware } = fixtures[bucket].instrument;
  // the last module is CONTROL: who it is, LIVE and READ ALL, the values over time and the list
  const modules = [...view.home().querySelectorAll('.bench-mod')], control = modules.at(-1);
  check(control.querySelector('.wbs-mod-does').textContent === 'CONTROL', `${bucket}: the last module is not CONTROL`);
  for (const part of ['.bench-open', '.bench-identity', '[data-live]', '[data-read-all]', '.bench-progress', '.bench-age', '.bench-history', '.bench-values'])
    check(control.querySelector(part) && !modules[0].querySelector(part), `${bucket}: ${part} is not in CONTROL alone`);
  check(view.text('.bench-open') === `${kind} · ${model} · .20`, `${bucket} name: ${view.text('.bench-open')}`);
  check(view.text('.bench-identity') === `${maker} · SERIAL ${serial} · FIRMWARE ${firmware}`, `${bucket} identity: ${view.text('.bench-identity')}`);
}
/** Checks that the fixture says what it is, so that nobody takes it for a recording of an instrument. */
for (const bucket of BUCKETS) {
  const { recorded, issue, instrument } = fixtures[bucket];
  check(/Not a recording of an instrument/.test(recorded) && Number.isInteger(issue) && /^SIMULATED|\/SIMULATED/.test(instrument.serial), `${bucket}: the fixture does not say that it is simulated`);
}

// OSCILLOSCOPE, the Keysight DSO-X 3034A (APK.audio 4): settings by the timer, measurements and waveforms on a press
const scope = await screen('OSCILLOSCOPE', 'scope');
identity(scope, 'scope', 'OSCILLOSCOPE');
check(asked.join() === 'scope steady', `oscilloscope: the timer asked '${asked.join()}'`);
heads(scope, 'oscilloscope by the timer', { 'TIME / DIV': '1 ms', 'CH 1 / DIV': '500 mV', 'CH 2 / DIV': '1 V', 'TRIGGER': 'EDGE', 'TRIGGER LEVEL': '250 mV', 'ACQUISITION': 'RUN', 'V PP': '—', 'FREQUENCY': '—' });
check(scope.text('.bench-trace') === 'NO WAVEFORM', `oscilloscope by the timer: ${scope.text('.bench-trace')}`);
panel(scope, 'oscilloscope', { 'ACQUIRE/RUN': 'RUN', 'TRIGGER/TYPE': 'EDGE', 'TRIGGER/SWEEP': 'AUTO', 'VERTICAL 1-2/COUPLING': 'DC', 'HORIZONTAL/MODE': 'Y-T', 'ACQUIRE/CURSORS': 'OFF' },
  { 'HORIZONTAL/TIME BASE|TIME / DIV': '1 ms', 'TRIGGER/LEVEL|LEVEL': '250 mV', 'VERTICAL 1-2/CH 2|POSITION': '1.5 V', 'VERTICAL 3-4/CH 3|VOLTS / DIV': '5 V' });
await scope.readAll();
check(asked.slice(1).join() === 'scope whole', `oscilloscope: READ ALL asked '${asked.slice(1).join()}'`);
heads(scope, 'oscilloscope after a press', { 'V PP': ['2.01 V', 'READ ON A PRESS'], 'FREQUENCY': ['200 Hz', 'READ ON A PRESS'], 'TIME / DIV': '1 ms' });
const first = placesOf(scope, 'polyline[data-channel="1"]'), second = placesOf(scope, 'polyline[data-channel="2"]');
// a sine of 1 volt at 0.5 volts a division: two divisions each way about the middle row, 4
check(first.length === 200 && first[0].join() === '0,4' && Math.min(...downs(first)) < 2.01 && Math.max(...downs(first)) > 5.99, `oscilloscope trace 1: ${first.length} points from ${first[0]}, rows ${Math.min(...downs(first))} to ${Math.max(...downs(first))}`);
// a square between 0.5 and 2.5 volts at 1 volt a division about an offset of 1.5 volts: rows 3 and 5
check(second.length === 200 && new Set(downs(second).filter((down) => down !== 4)).size === 2 && Math.min(...downs(second)) === 3 && Math.max(...downs(second)) === 5, `oscilloscope trace 2: rows ${[...new Set(downs(second))]}`);
check(scope.home().querySelectorAll('.bench-values li.bench-pressed').length === fixtures.scope.whole.filter((reading) => reading.changes).length, 'oscilloscope: the values read on a press are not marked in the list');
// the next timed asking is steady again, and keeps what the press read
await scope.turn(30_000);
await scope.turn();
check(asked.slice(2).join() === 'scope steady', `oscilloscope: after the refresh time the timer asked '${asked.slice(2).join()}'`);
heads(scope, 'oscilloscope after the next timed asking', { 'V PP': ['2.01 V', 'HELD FROM THE LAST PRESS'], 'TIME / DIV': '1 ms' });
check(placesOf(scope, 'polyline[data-channel="1"]').length === 200, 'oscilloscope: the waveform of the press did not stay');

// LOGIC ANALYZER, the digital channels of the Keysight MSO-X 3014T (APK.audio 12): the same instrument is an oscilloscope too
check(devicesOfKind('OSCILLOSCOPE').map((device) => device.id).join() === 'scope,logic' && devicesOfKind('LOGIC ANALYZER').map((device) => device.id).join() === 'logic', 'a mixed signal oscilloscope is not in both buckets');
const logic = await screen('LOGIC ANALYZER', 'logic');
identity(logic, 'logic', 'OSCILLOSCOPE');
heads(logic, 'logic', { 'D0-7 THRESHOLD': '1.4 V', 'D8-15 THRESHOLD': '1.4 V', 'SAMPLE RATE': '1 GSa/s', 'TIME / DIV': '100 µs', 'TRIGGER': 'EDGE', 'BUS': 'IIC', 'ACQUISITION': 'RUN' });
const line = (number) => logic.home().querySelector(`.bench-lines [data-line="${number}"]`)?.className;
// levels 43690 is every odd line high; edges 255 is lines 0 to 7
check(line(1) === 'high edges' && line(0) === 'low edges' && line(15) === 'high' && line(14) === 'low' && logic.home().querySelectorAll('.bench-lines i').length === 16, `logic lines: D1 '${line(1)}', D0 '${line(0)}', D15 '${line(15)}', D14 '${line(14)}'`);
panel(logic, 'logic', { 'CAPTURE/RUN': 'RUN', 'TRIGGER/ON': 'RISE', 'DECODE/BUS': 'I²C' }, { 'CAPTURE/RATE|SAMPLES': '1 GSa/s' });

// SPECTRUM ANALYZER, the Rigol DSA815 (APK.audio 5): its trace changes nothing, so the timer draws it
const spectrum = await screen('SPECTRUM ANALYZER', 'spectrum');
identity(spectrum, 'spectrum', 'SPECTRUM ANALYZER');
check(asked.join() === 'spectrum steady', `spectrum: the timer asked '${asked.join()}'`);
// its graph fills the screen, so its values stand in the modules beside it
check(!spectrum.home().querySelector('.bench-heads div'), 'spectrum: values stand over the graph');
const trace = placesOf(spectrum, 'polyline[data-trace]');
// the reference level of -10 is the top line, at 10 a division: a peak of about -20 is one division down, a floor of about -85 seven and a half
const peak = trace.reduce((best, place) => (place[1] < best[1] ? place : best), [0, 99]);
check(trace.length === 601 && Math.abs(peak[0] - 5) < 0.05 && peak[1] > 0.6 && peak[1] < 1.1 && trace[0][1] > 7.1 && trace[0][1] < 7.6, `spectrum trace: ${trace.length} points, peak at ${peak}, floor at row ${trace[0]?.[1]}`);
const scale = (side) => [...spectrum.home().querySelectorAll(`.bench-${side} span`)].map((line) => line.textContent).join();
check(scale('hertz') === '90 MHz,94 MHz,98 MHz,102 MHz,106 MHz,110 MHz', `spectrum scale at the bottom: ${scale('hertz')}`);
check(scale('levels') === '-10,-20,-30,-40,-50,-60,-70,-80,-90,-100,-110', `spectrum scale on the side: ${scale('levels')}`);
panel(spectrum, 'spectrum', { 'TRACE/TRACE 1': 'CLEAR', 'BANDWIDTH/SWEEP': 'CONTINUOUS' }, { 'AMPLITUDE/LEVEL|REFERENCE': '-10', 'MARKER/MARKER 1|FREQUENCY': '100 MHz', 'MARKER/MARKER 1|LEVEL': '-20.1', 'MARKER/MARKER 2|FREQUENCY': '—', 'FREQUENCY/TUNE|CENTER': '100 MHz', 'FREQUENCY/TUNE|SPAN': '20 MHz', 'AMPLITUDE/LEVEL|ATTEN': '10 dB', 'BANDWIDTH/FILTERS|RBW': '100 kHz' });
check(/^\d+ POINTS$/.test([...spectrum.home().querySelectorAll('.bench-values li')].find((row) => row.title.startsWith('trace_data_1'))?.querySelector('b').textContent), 'spectrum: the list writes out the points of the trace');

// MULTIMETER, the Keysight 34461A (APK.audio 6): the timer shows the reading the meter already holds; READ? is a press
const meter = await screen('MULTIMETER', 'multimeter');
identity(meter, 'multimeter', 'MULTIMETER');
heads(meter, 'multimeter by the timer', { 'FUNCTION': 'VOLT', 'READING': ['4.998709 V DC', 'EARLIER READING'], 'TERMINALS': 'FRON' });
await meter.readAll();
heads(meter, 'multimeter after a press', { 'READING': ['4.998712 V DC', 'READ ON A PRESS'] });
await meter.turn(30_000);
await meter.turn();
heads(meter, 'multimeter after the next timed asking', { 'READING': ['4.998712 V DC', 'HELD FROM THE LAST PRESS'] });
panel(meter, 'multimeter', { 'VOLTS AMPS/FUNCTION': 'DC V' });

// FUNCTION GENERATOR, the Agilent 33522A with the command file of the 33522B (APK.audio 7)
const generator = await screen('FUNCTION GENERATOR', 'function');
identity(generator, 'function', 'FUNCTION GENERATOR');
heads(generator, 'function generator', { 'SHAPE': 'SIN', 'FREQUENCY': '1 kHz', 'AMPLITUDE': '1 V', 'OFFSET': '0 V', 'OUTPUT': '1' });
panel(generator, 'function generator', { 'WAVEFORM/SHAPE': 'SINE', 'LEVEL/LOAD': '50 Ω', 'MODULATION/TYPE': 'OFF', 'SWEEP BURST/MODE': 'CONTINUOUS', 'SWEEP BURST/TRIGGER': 'INTERNAL', 'OUTPUTS/CH 1': 'ON' },
  { 'FREQUENCY/SET|FREQUENCY': '1 kHz', 'LEVEL/SET|AMPLITUDE': '1 V', 'FREQUENCY/PULSE|DUTY': '10 %' });

// RF (Radio Frequency) SIGNAL GENERATOR, the Keysight N5171B (APK.audio 8)
const radio = await screen('RF SIGNAL GENERATOR', 'signal');
identity(radio, 'signal', 'RF SIGNAL GENERATOR');
heads(radio, 'signal generator', { 'CARRIER': '1 GHz', 'LEVEL': '-10 dBm', 'MODULATION': '1', 'OUTPUT': '1' });
panel(radio, 'signal generator', { 'LEVEL/UNIT': 'dBm', 'MODULATION/TYPE': 'AM', 'SWEEP/SWEEP': 'OFF', 'PORTS/RF': 'RF ON' },
  { 'CARRIER/TUNE|FREQUENCY': '1 GHz', 'LEVEL/OUTPUT|LEVEL': '-10 dBm', 'MODULATION/DEPTH|DEPTH': '30 %', 'MODULATION/DEPTH|RATE': '400 Hz' });

// DC POWER SUPPLY, the Rigol DP832 (APK.audio 9)
const supply = await screen('DC POWER SUPPLY', 'supply');
identity(supply, 'supply', 'DC POWER SUPPLY');
heads(supply, 'supply', { 'VOLTS': '4.999 V', 'AMPS': '250.3 mA', 'SET VOLTS': '5 V', 'SET AMPS': '1 A', 'OUTPUT': 'ON' });
panel(supply, 'supply', { 'SELECTED OUTPUT/OUTPUT': 'ON' }, { 'SELECTED OUTPUT/SET|VOLTAGE': '5 V', 'SELECTED OUTPUT/SET|CURRENT': '1 A', 'PROTECT/OVP|VOLTS': '33 V' });

// ELECTRONIC LOAD, the Rigol DL3021 (APK.audio 10)
const load = await screen('ELECTRONIC LOAD', 'load');
identity(load, 'load', 'ELECTRONIC LOAD');
heads(load, 'load', { 'VOLTS': '12 V', 'AMPS': '1.5 A', 'WATTS': '18 W', 'MODE': 'CURR', 'INPUT': '1' });
panel(load, 'load', { 'MODE/CONSTANT': 'CURRENT', 'INPUT/INPUT': 'ON', 'DYNAMIC/TRANSIENT': 'OFF' }, { 'SET/LEVEL|SET': '1.5 A' });

// LCR METER, the Keysight E4980A (APK.audio 11): one word names both parts, and the last measurement is fetched
const impedance = await screen('LCR METER', 'impedance');
identity(impedance, 'impedance', 'LCR METER');
heads(impedance, 'impedance', { 'PRIMARY': 'CP', 'SECONDARY': 'D', 'PRIMARY VALUE': '100.25 nF', 'SECONDARY VALUE': '0.0012', 'TEST FREQUENCY': '1 kHz', 'TEST LEVEL': '1 V' });
panel(impedance, 'impedance', { 'MEASURE/PART': 'C', 'MEASURE/SECOND': 'D', 'TEST SIGNAL/FREQUENCY': '1 kHz', 'LEVEL/VOLTS': '1 V', 'MODEL/CIRCUIT': 'PARALLEL' });

// FREQUENCY COUNTER, the Agilent 53220A (APK.audio 13)
const counter = await screen('FREQUENCY COUNTER', 'counter');
identity(counter, 'counter', 'FREQUENCY COUNTER');
heads(counter, 'counter by the timer', { 'READING': ['10000001.234', 'EARLIER READING'] });
await counter.readAll();
heads(counter, 'counter after a press', { 'READING': ['10000001.2345', 'READ ON A PRESS'] });

// AUDIO ANALYZER, the Rohde & Schwarz UPV (APK.audio 14)
const audio = await screen('AUDIO ANALYZER', 'audio');
identity(audio, 'audio', 'AUDIO ANALYZER');
heads(audio, 'audio', { 'FUNCTION': 'THD+N', 'RESULT 1': '-85.123', 'RESULT 2': '-84.79', 'INPUT LEVEL': '998.7 mV', 'FREQUENCY': '1 kHz', 'WEIGHTING': 'A', 'GENERATOR': '1 kHz', 'GENERATOR LEVEL': '1 V' });
panel(audio, 'audio', { 'GENERATOR/SIGNAL': 'SINE', 'MEASURE/READ': 'THD+N', 'WEIGHTING/FILTER': 'A', 'VIEW/PLOT': 'FFT' }, { 'GENERATOR/TONE|FREQUENCY': '1 kHz', 'GENERATOR/TONE|LEVEL': '1 V' });

// NETWORK ANALYZER, the Keysight E5071C (APK.audio 15): the trace of formatted data, the first number of each pair
const network = await screen('NETWORK ANALYZER', 'network');
identity(network, 'network', 'NETWORK ANALYZER');
heads(network, 'network', { 'START': '300 kHz', 'STOP': '8.5 GHz', 'PARAMETER': 'S21', 'SWEEP TIME': '120 ms' });
const response = placesOf(network, 'polyline[data-trace]');
// scaled to fit, a division free at the top and at the bottom: from row 1 down to row 9
check(response.length === 201 && response[0].join() === '0,1' && response[200].join() === '10,9', `network trace: ${response.length} points from ${response[0]} to ${response[200]}`);
check(network.text('.bench-trace span') === 'S21 · 300 kHz TO 8.5 GHz · SCALED TO FIT · TOP 5.063 · 5.563 / DIV', `network trace legend: ${network.text('.bench-trace span')}`);
panel(network, 'network', { 'MEASURE/PARAMETER': 'S21' }, { 'STIMULUS/SWEEP|START': '300 kHz', 'STIMULUS/SWEEP|STOP': '8.5 GHz' });

// a host from before the steady snapshot: the timer asks once, is told there is no such address, and asks no more
oldHost = true;
const old = await screen('ELECTRONIC LOAD', 'load');
await old.turn(60_000);
await old.turn(60_000);
check(asked.join() === 'load steady', `old host: the timer asked '${asked.join()}'`);
check(old.text('.bench-age') === 'UPDATE THE HOST FOR THE TIMED REFRESH · PRESS READ ALL', `old host: ${old.text('.bench-age')}`);
heads(old, 'old host before a press', { 'VOLTS': '—' });
await old.readAll();
check(asked.join() === 'load steady,load whole', `old host: READ ALL asked '${asked.join()}'`);
heads(old, 'old host after a press', { 'VOLTS': '12 V', 'INPUT': '1' });
await old.turn(60_000);
check(asked.length === 2, `old host: asked again by the timer after a press, ${asked.slice(2).join()}`);
oldHost = false;

console.log(bad ? `${bad} faults` : `lab models: all checks pass, ${BUCKETS.length} buckets`);
process.exit(bad ? 1 : 0);
