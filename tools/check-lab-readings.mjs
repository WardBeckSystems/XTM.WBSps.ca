#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-lab-readings.mjs: checks the instrument screens of the LAB TEST BENCH (SUB MODULE - Lab-Bench.WBSps.ca/web/lab-readings.ts, issue 293).
 *
 *   headlines   each kind's large values are filled from the questions its command files ask, in either spelling
 *   panel       the front panel's keys light and its knobs show from the answers, and stay dark with none
 *   trace       an oscilloscope's waveform is drawn at its volts per division and offset, with each maker's offset sign
 *   earlier     a reading from before the snapshot (FETCh?, when READ? has no answer) is marked as one
 *   age         each screen says how old its values are, from two minutes on in minutes
 *   refresh     a snapshot is taken again after REFRESH_MILLISECONDS, not while one runs, and not while hidden
 *   running     the values of the last whole snapshot stay while the next is under way; one found running has no age
 *   select      one instrument of a kind shows at a time, and a key shows another
 *   live        LIVE shows each new reading with its unit, and stops with a mark when the instrument does not answer
 *   asking      a refused or failed asking waits its time, and READ ALL does not date old values as new
 *
 * The snapshots here are written by hand in the shape the lab host sends (LAB/manager/src/snapshot.rs of
 * WardBeckSystems/Testing-and-Measurement-Equipment), with the question spellings of its command files. They are not
 * recordings of an instrument. The lab host is only a fetch in this file.
 *
 * Usage: node tools/check-lab-readings.mjs   Exit 1 on any fault.
 */
import { build } from 'rolldown';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost:5173/', pretendToBeVisual: true });
for (const globalName of ['window', 'document', 'localStorage', 'Node', 'Element', 'HTMLElement', 'Event']) globalThis[globalName] = dom.window[globalName];
globalThis.CSS = { escape: (text) => String(text) };

let bad = 0;
/** Prints a fault and counts it. */
const check = (good, what) => { if (!good) { console.log(`FAIL ${what}`); bad++; } };

const device = (id, model, maker = 'Test') => ({ id, maker, model, serial: '1', firmware: '1', host: '127.0.0.1', link: 'scpi', device: '', through: 'LAN' });
// the meter is on USB (Universal Serial Bus), the counter on a GPIB (General Purpose Interface Bus) board: both are queried like the rest
localStorage.setItem('xtm.bench.devices', JSON.stringify([device('load', '6060B'), device('scope', '54622D'), device('rigol', 'DS1054Z', 'RIGOL TECHNOLOGIES'), { ...device('meter', '34401A'), link: 'usb' },
  { ...device('counter', '53230A'), link: 'gpib' }, device('spectrum', 'N9010B'), device('network', 'E5071C'), device('supply', '6632B'), device('generator', '33220A'), device('lcr', '4263A'), device('radio', 'SMB100A')]));

const answered = (group, question, value) => ({ group, name: group, question, value });
const SNAPSHOTS = {
  load: [answered('Get_Inp_Shor_Stat', 'INP:SHOR:STAT?', '0'), answered('Get_Inp_Stat', 'INP:STAT?', '1'), answered('Get_Meas_Volt', 'MEAS:VOLT?', '+1.200000E+01')],
  scope: [answered('channel_settings_1', ':CHANnel1:SCALe?', '+1.00E+00'), answered('channel_settings_1', ':CHANnel1:OFFSet?', '+1.00E+00'),
    answered('waveform_1', ':WAVeform:DATA?', '#800000023 1.0E+00, 2.0E+00, 0.0E+00'), answered('waveform_1', ':WAVeform:XORigin?', '0'),
    answered('waveform_2', ':WAVeform:DATA?', '-1,1'), answered('Get_Display_Data', ':DISPlay:DATA?', 'x')],
  // a positive offset on a Rigol moves the trace up, so the centre of the screen is at minus the offset
  rigol: [answered('channel_settings_1', ':CHANnel1:SCALe?', '1'), answered('channel_settings_1', ':CHANnel1:OFFSet?', '1'),
    answered('waveform_1', ':WAVeform:DATA?', '-1,0,1')],
  meter: [answered('Fetch_Existing', ':FETCh?', '+1.000000E+00'), answered('meter_reading', 'FUNCtion?', '"VOLT"'), answered('meter_reading', ':READ?', '+2.500000E+00')],
  counter: [answered('Read_Next', ':READ?', '+1.000000E+07')],
  spectrum: [answered('Get_Sense_Frequency_Center', ':SENSe:FREQuency:CENTer?', '1E9'), answered('Get_Sense_Frequency_Span', ':FREQuency:SPAN?', '2E6'),
    answered('Get_Center_Step', ':SENSe:FREQuency:CENTer:STEP:INCRement?', '5'), answered('Reference_Level', ':DISPlay:WINDow:TRACe:Y:RLEVel?', '-10'),
    answered('Get_Bwidth_Resolution', 'BWIDth:RESolution?', '3000'), answered('marker', ':CALCulate:MARKer1:X?', '1.5E9'), answered('marker', ':CALCulate:MARKer1:Y?', '-42')],
  network: [answered('Read_Frequency_Range', ':SENSe:FREQuency:STARt?', '3E5'), answered('Read_Frequency_Range', ':SENSe:FREQuency:STOP?', '8.5E9')],
  supply: [answered('Get_Outp_Stat', 'OUTPut:STATe?', '1'), answered('Get_Volt', ':VOLTage?', '5')],
  generator: [answered('shape', 'FUNCtion?', 'SQU'), answered('frequency', ':SOURce:FREQuency?', '+1.0E+03'), answered('amplitude', 'VOLTage?', '2'), answered('offset', 'VOLTage:OFFSet?', '0.25'),
    answered('load', 'OUTPut:LOAD?', '+9.9E+37'), answered('am', 'AM:STATe?', '0'), answered('fm', 'FM:STATe?', '1'), answered('sweep', 'SWEep:STATe?', '0'), answered('burst', 'BURSt:STATe?', '0'),
    answered('trigger', 'TRIGger:SOURce?', 'BUS'), answered('output', 'OUTPut?', '0'), answered('duty', 'FUNCtion:SQUare:DCYCle?', '50')],
  radio: [answered('frequency', ':FREQuency:CW?', '+1.0E+09'), answered('level', ':POWer:LEVel?', '-10'), answered('modulation', ':OUTPut:MODulation:STATe?', '0'), answered('output', ':OUTPut:STATe?', '1')],
  lcr: [answered('primary', ':CALCulate1:FORMat?', 'CS'), answered('secondary', ':CALCulate2:FORMat?', 'D'), answered('frequency', ':SOURce:FREQuency?', '+1.000E+03'), answered('level', ':SOURce:VOLTage?', '0.6')],
};

/** The pretend host: each instrument's snapshot, and every snapshot asked. */
const host = new Map(Object.entries(SNAPSHOTS).map(([id, readings]) => [id, { running: false, done: 0, total: 0, readings: [], stopped: '', next: readings }]));
const asked = [];
/** The questions of LIVE, and the answers of the pretend instruments to them. */
const questions = [];
let answers = {};
globalThis.fetch = async (address, options) => {
  const live = /instruments\/([^/]+)\/query/.exec(address);
  if (live) {
    questions.push(`${live[1]} ${options.body}`);
    const answer = answers[options.body];
    return { ok: !!answer, status: answer ? 200 : 502, json: async () => (answer ? { answer } : { error: 'no answer' }) };
  }
  const id = /instruments\/([^/]+)\/snapshot/.exec(address)[1];
  const held = host.get(id);
  if (options?.method === 'POST') {
    asked.push(id);
    if (held.fault === 'throws') throw new Error('no host');
    if (held.fault === 'refuses') return { ok: false, status: 503, json: async () => ({}) };
    Object.assign(held, { done: held.next.length, total: held.next.length, readings: held.next });
  }
  const { next, fault, gate, ...state } = held;
  // the answer is what the host held when it was asked, however late it arrives
  const answer = structuredClone(state);
  if (options?.method !== 'POST') await gate;
  return { ok: true, status: 200, json: async () => answer };
};
let now = 1_000_000;
Date.now = () => now;
let tick;
window.setInterval = (work) => { tick = work; return 1; };
window.clearInterval = () => {};

const out = await build({ input: 'SUB MODULE - Lab-Bench.WBSps.ca/web/lab-readings.ts', write: false, output: { format: 'esm', codeSplitting: false }, moduleTypes: { '.css': 'empty' }, logLevel: 'silent' });
const { mountReadings } = await import(`data:text/javascript;base64,${Buffer.from(out.output[0].code).toString('base64')}`);

/** Lets the answers of the host arrive. */
const settle = () => new Promise((done) => setTimeout(done, 5));
/** A screen for one kind, with its own timer. */
async function screen(kind) {
  const stage = document.createElement('div');
  document.body.append(stage);
  let shows = true;
  Object.defineProperty(stage, 'offsetParent', { get: () => (shows ? document.body : null) });
  mountReadings(stage, kind);
  const run = tick;
  const turn = async (milliseconds = 2000) => { now += milliseconds; run(); await settle(); };
  await settle();
  await turn();
  return {
    stage, turn,
    hide: (hidden) => { shows = !hidden; },
    head: (legend) => [...stage.querySelectorAll('.bench-heads div')].find((box) => box.querySelector('span').textContent === legend)?.querySelector('output').textContent,
    text: (selector) => stage.querySelector(selector)?.textContent,
  };
}
const heads = (view, kind, wanted) => { for (const [legend, value] of Object.entries(wanted)) check(view.head(legend) === value, `${kind} ${legend}: ${view.head(legend)}, not ${value}`); };

const radio = await screen('RF SIGNAL GENERATOR');
heads(radio, 'radio', { CARRIER: '1 GHz', LEVEL: '-10 dBm', MODULATION: '0', OUTPUT: '1' });
const load = await screen('ELECTRONIC LOAD');
heads(load, 'load', { INPUT: '1', VOLTS: '12 V' });
check(load.text('.bench-age') === 'READ 2 S AGO', `age: ${load.text('.bench-age')}`);
await load.turn(10_000);
check(load.text('.bench-age') === 'READ 12 S AGO', `age after 10 s: ${load.text('.bench-age')}`);
check(asked.filter((id) => id === 'load').length === 1, `refresh: asked ${asked.filter((id) => id === 'load').length} times before the refresh time`);
load.hide(true);
await load.turn(60_000);
check(asked.filter((id) => id === 'load').length === 1, 'refresh: asked while hidden');
load.hide(false);
host.get('load').next = [answered('Get_Inp_Stat', 'INP:STAT?', '0'), ...SNAPSHOTS.load.slice(2)];
await load.turn();
await load.turn();
check(asked.filter((id) => id === 'load').length === 2, `refresh: asked ${asked.filter((id) => id === 'load').length} times, not 2`);
check(load.head('INPUT') === '0', `refresh: a snapshot with as many values is drawn, INPUT is ${load.head('INPUT')}`);
check(/^READ [0-9] S AGO$/.test(load.text('.bench-age')), `age after a refresh: ${load.text('.bench-age')}`);
// one under way, its values not yet in
Object.assign(host.get('load'), { running: true, done: 0, readings: [] });
await load.turn();
check(load.head('INPUT') === '0' && load.text('.bench-progress') === 'READING 0 OF 2', `running: INPUT ${load.head('INPUT')}, ${load.text('.bench-progress')}`);
const before = asked.length;
await load.turn(60_000);
check(asked.length === before, 'running: asked again while one runs');

const scope = await screen('OSCILLOSCOPE');
const points = (channel) => scope.stage.querySelector(`polyline[data-channel="${channel}"]`)?.getAttribute('points');
// 1 volt per division about an offset of 1 volt: the middle row is 4
check(points(1) === '0,4 5,3 10,5', `trace 1: ${points(1)}`);
check(points(2) === '0,7 10,1', `trace 2, no scale of its own: ${points(2)}`);
check(scope.text('.bench-trace span') === 'CH 2 SCALED TO FIT', `trace: ${scope.text('.bench-trace span')}`);
check(scope.text('.bench-values').includes('3 POINTS'), 'trace: the list gives the count of points');

heads(await screen('MULTIMETER'), 'multimeter', { FUNCTION: 'VOLT', READING: '2.5 V DC' });
heads(await screen('FREQUENCY COUNTER'), 'counter', { READING: '10000000' });
heads(await screen('SPECTRUM ANALYZER'), 'spectrum', { CENTER: '1 GHz', SPAN: '2 MHz', 'RESOLUTION BANDWIDTH': '3 kHz', 'REFERENCE LEVEL': '-10', 'MARKER 1 AT': '1.5 GHz', 'MARKER 1 LEVEL': '-42' });
heads(await screen('NETWORK ANALYZER'), 'network', { START: '300 kHz', STOP: '8.5 GHz' });
heads(await screen('DC POWER SUPPLY'), 'supply', { OUTPUT: '1', 'SET VOLTS': '5 V' });

// two oscilloscopes: one shows at a time, and its key shows the other
scope.stage.querySelector('[data-select="rigol"]').dispatchEvent(new Event('click'));
const showRigol = tick;
for (let turn = 0; turn < 3; turn++) { now += 2000; showRigol(); await settle(); }
check(!scope.stage.querySelector('[data-device="scope"]') && scope.stage.querySelector('[data-select="rigol"]').getAttribute('aria-pressed') === 'true', 'select: the second oscilloscope does not show');
const rigol = scope.stage.querySelector('[data-device="rigol"] polyline')?.getAttribute('points');
check(rigol === '0,4 5,3 10,2', `trace, Rigol offset: ${rigol}`);
// the later screens look at the first oscilloscope
scope.stage.querySelector('[data-select="scope"]').dispatchEvent(new Event('click'));

const times = (id) => asked.filter((asking) => asking === id).length;
/** A screen of the electronic load alone, its host as new but for what is given. */
async function loadScreen(held = {}) {
  document.body.replaceChildren();
  Object.assign(host.get('load'), { running: false, done: 0, total: 0, readings: [], next: SNAPSHOTS.load, fault: undefined, gate: undefined }, held);
  asked.length = 0;
  return screen('ELECTRONIC LOAD');
}

let tabHidden = false;
Object.defineProperty(document, 'hidden', { configurable: true, get: () => tabHidden });
const unseen = await loadScreen();
tabHidden = true;
await unseen.turn(60_000);
check(times('load') === 1, `hidden tab: asked ${times('load')} times`);
tabHidden = false;

for (const fault of ['refuses', 'throws']) {
  const refused = await loadScreen({ fault });
  check(times('load') === 1, `asking that ${fault}: asked ${times('load')} times at once`);
  await refused.turn(30_000);
  check(times('load') === 2, `asking that ${fault}: asked ${times('load')} times after the refresh time`);
}

// found running: asked by someone else, at a time this screen does not know
const found = await loadScreen({ running: true, total: 3 });
await found.turn(60_000);
Object.assign(host.get('load'), { running: false, done: 3, readings: SNAPSHOTS.load });
await found.turn();
check(found.text('.bench-age') === 'AGE NOT KNOWN', `found running: ${found.text('.bench-age')}`);
check(times('load') === 0, `found running: asked ${times('load')} times as it ended`);
await found.turn(30_000);
check(times('load') === 1, `found running: asked ${times('load')} times after the refresh time`);

// READ ALL while an answer is on its way: that answer must not end the new snapshot
const raced = await loadScreen();
await raced.turn(10_000);
let release;
host.get('load').gate = new Promise((done) => { release = done; });
await raced.turn();
raced.stage.querySelector('[data-read-all]').dispatchEvent(new Event('click'));
await settle();
host.get('load').gate = undefined;
release();
await settle();
check(raced.text('.bench-age') === 'READ 14 S AGO', `READ ALL with an answer on its way: ${raced.text('.bench-age')}`);
await raced.turn();
check(raced.text('.bench-age') === 'READ 2 S AGO', `READ ALL: ${raced.text('.bench-age')}`);

/** The lit keys of one group of a screen's panel, and what a knob shows. */
const lit = (view, group) => [...view.stage.querySelectorAll(`[data-group="${group}"] .bench-key.active`)].map((key) => key.textContent).join();
const knob = (view, group, name) => view.stage.querySelector(`[data-group="${group}"] [data-knob="${name}"] output`)?.textContent;
/** Draws a screen of `kind` alone, each host as new, and checks its panel: lit keys, then knobs. */
async function panel(kind, id, keys, knobs, readings = SNAPSHOTS[id]) {
  document.body.replaceChildren();
  Object.assign(host.get(id), { running: false, done: 0, total: 0, readings: [], next: readings, fault: undefined, gate: undefined });
  const view = await screen(kind);
  for (const [group, wanted] of Object.entries(keys)) check(lit(view, group) === wanted, `panel ${kind} ${group}: lit '${lit(view, group)}', not '${wanted}'`);
  for (const [path, wanted] of Object.entries(knobs)) {
    const cut = path.lastIndexOf('|');
    const shows = knob(view, path.slice(0, cut), path.slice(cut + 1));
    check(shows === wanted, `panel ${kind} ${path}: ${shows}, not ${wanted}`);
  }
  return view;
}

await panel('FUNCTION GENERATOR', 'generator',
  { 'WAVEFORM/SHAPE': 'SQUARE', 'LEVEL/LOAD': 'HIGH Z', 'MODULATION/TYPE': 'FM', 'SWEEP BURST/MODE': 'CONTINUOUS', 'SWEEP BURST/TRIGGER': 'MANUAL', 'OUTPUTS/CH 1': 'OFF' },
  { 'FREQUENCY/SET|FREQUENCY': '1 kHz', 'LEVEL/SET|AMPLITUDE': '2 V', 'LEVEL/SET|OFFSET': '250 mV', 'FREQUENCY/PULSE|DUTY': '50 %', 'FREQUENCY/SET|PHASE': '—' });
await panel('ELECTRONIC LOAD', 'load',
  { 'MODE/CONSTANT': 'CURRENT', 'INPUT/INPUT': 'ON', 'DYNAMIC/TRANSIENT': 'OFF' }, { 'SET/LEVEL|SET': '1.5 A' },
  [answered('mode', 'MODE?', 'CURR'), answered('level', 'CURR?', '1.5'), answered('measured', 'MEAS:CURR?', '1.4'), answered('input', 'INP:STAT?', '1'), answered('transient', 'TRAN:STAT?', '0')]);
await panel('MULTIMETER', 'meter', { 'VOLTS AMPS/FUNCTION': 'AC V', 'OHMS/FUNCTION': '' }, {}, [answered('function', 'SENSe:FUNCtion?', '"VOLT:AC"')]);
await panel('OSCILLOSCOPE', 'scope', {}, { 'VERTICAL 1-2/CH 1|VOLTS / DIV': '1 V', 'VERTICAL 1-2/CH 1|POSITION': '1 V', 'VERTICAL 1-2/CH 2|VOLTS / DIV': '—' });
await panel('LCR METER', 'lcr', { 'MEASURE/PART': 'C', 'MEASURE/SECOND': 'D', 'TEST SIGNAL/FREQUENCY': '1 kHz', 'LEVEL/VOLTS': '0.6 V', 'MODEL/CIRCUIT': 'SERIES' }, {});
await panel('DC POWER SUPPLY', 'supply', { 'SELECTED OUTPUT/OUTPUT': 'ON' }, { 'SELECTED OUTPUT/SET|VOLTAGE': '5 V', 'SELECTED OUTPUT/SET|CURRENT': '—' });
// nothing answered: every key dark, every knob a dash
const silent = await panel('ELECTRONIC LOAD', 'load', {}, {}, []);
check(!silent.stage.querySelector('[data-group] .bench-key.active') && [...silent.stage.querySelectorAll('[data-knob] output')].every((value) => value.textContent === '—'), 'panel with no answers: something is lit or shown');

// the short spelling of the load's input
heads(await loadScreen({ next: [answered('input', 'INP?', '1')] }), 'load, short spelling', { INPUT: '1', VOLTS: '—' });

// 119 seconds are seconds, 120 are minutes
const old = await loadScreen();
old.hide(true);
await old.turn(117_000 - 2000);
old.hide(false);
host.get('load').gate = new Promise(() => {}); // no answer comes: only the age is drawn again
await old.turn();
check(old.text('.bench-age') === 'READ 119 S AGO', `age before two minutes: ${old.text('.bench-age')}`);
await old.turn(1000);
check(old.text('.bench-age') === 'READ 2 MIN AGO', `age at two minutes: ${old.text('.bench-age')}`);
await old.turn(3_599_000 - 120_000);
check(old.text('.bench-age') === 'READ 59 MIN AGO', `age after 59 minutes: ${old.text('.bench-age')}`);

/** Draws a screen with these answers alone and gives it. */
async function alone(kind, id, readings) {
  document.body.replaceChildren();
  Object.assign(host.get(id), { running: false, done: 0, total: 0, readings: [], next: readings, fault: undefined, gate: undefined });
  return screen(kind);
}
/** The legends that are marked as an earlier reading. */
const earlier = (view) => [...view.stage.querySelectorAll('.bench-heads small:not([hidden])')].map((mark) => `${mark.previousElementSibling.previousElementSibling.textContent}: ${mark.textContent}`).join();

for (const [kind, id, question] of [['MULTIMETER', 'meter', ':FETCh?'], ['MULTIMETER', 'meter', 'DATA?'], ['FREQUENCY COUNTER', 'counter', 'FETC?']]) {
  const kept = answered('fetch', question, '+1.0E+00'), taken = answered('read', ':READ?', '+2.0E+00'), other = answered('other', 'FUNCtion?', '"VOLT"');
  const view = await alone(kind, id, [kept, other]);
  heads(view, `${kind} with no READ?`, { READING: kind === 'MULTIMETER' ? '1 V DC' : '1' });
  check(earlier(view) === 'READING: EARLIER READING', `${kind} ${question}: marked '${earlier(view)}'`);
  host.get(id).next = [kept, taken, other];
  await view.turn(30_000);
  await view.turn();
  heads(view, `${kind} with READ?`, { READING: kind === 'MULTIMETER' ? '2 V DC' : '2' });
  check(earlier(view) === '', `${kind} with READ?: marked '${earlier(view)}'`);
  check(earlier(await alone(kind, id, [other])) === '', `${kind} with no reading: marked`);
}

/** The trace of channel 1 of these answers. */
const traceOf = async (...readings) => {
  const view = await alone('OSCILLOSCOPE', 'scope', readings);
  const line = view.stage.querySelector('[data-device="scope"] polyline')?.getAttribute('points');
  return { line, says: view.text('[data-device="scope"] .bench-trace') };
};
const scale = answered('channel', ':CHANnel1:SCALe?', '1'), waveform = (value) => answered('waveform_1', ':WAVeform:DATA?', value);
const drawnAs = async (what, wanted, ...readings) => { const { line } = await traceOf(...readings); check(line === wanted, `trace, ${what}: ${line}, not ${wanted}`); };
await drawnAs('clipped at both edges', '0,0 5,4 10,8', scale, answered('channel', ':CHANnel1:OFFSet?', '0'), waveform('99,0,-99'));
await drawnAs('no offset', '0,3 10,5', scale, waveform('1,-1'));
await drawnAs('flat, no scale', '0,4 5,4 10,4', waveform('2,2,2'));
// the digit after # says how many digits of the length follow, and they are no points
for (const header of ['#15', '#3005', '#9000000005', '#0', '']) await drawnAs(`header '${header}'`, '0,3 10,5', scale, waveform(`${header}1,-1`));
const none = await traceOf(scale, waveform('#11'));
check(none.line === undefined && none.says === 'NO WAVEFORM', `trace, no points: ${none.says}`);

// LIVE: a multimeter starts it with its key, as READ? starts a measurement; an LCR (inductance, capacitance, resistance) meter is live at once
/** Waits until the value of a legend is `wanted`. */
const until = async (view, legend, wanted) => { for (let wait = 0; wait < 200 && view.head(legend) !== wanted; wait++) await settle(); heads(view, 'live', { [legend]: wanted }); };
const markOf = (view) => view.text('.bench-large small');
questions.length = 0;
answers = { 'FUNCtion?': '"VOLT:AC"', 'READ?': '-2.05948000E-04', 'FETCh?': '+0,+8.87578E-12,+4.39148E-03' };
const meter = await alone('MULTIMETER', 'meter', SNAPSHOTS.meter);
check(questions.length === 0, `live: the multimeter was asked '${questions}' with no press`);
const liveKey = meter.stage.querySelector('[data-live]');
liveKey.dispatchEvent(new Event('click'));
await until(meter, 'READING', '-205.948 µV AC');
check(markOf(meter) === 'LIVE' && lit(meter, 'VOLTS AMPS/FUNCTION') === 'AC V' && liveKey.getAttribute('aria-pressed') === 'true', `live: marked '${markOf(meter)}', lit '${lit(meter, 'VOLTS AMPS/FUNCTION')}'`);
answers = {};
for (let wait = 0; wait < 200 && liveKey.getAttribute('aria-pressed') === 'true'; wait++) await settle();
check(markOf(meter) === 'LIVE STOPPED' && liveKey.getAttribute('aria-pressed') === 'false', `live: an instrument that does not answer is marked '${markOf(meter)}'`);
// the answer of an HP 4263A starts with its status
answers = { 'FETCh?': '+0,+8.87578E-12,+4.39148E-03' };
const impedance = await alone('LCR METER', 'lcr', SNAPSHOTS.lcr);
await until(impedance, 'PRIMARY VALUE', '8.87578 pF');
heads(impedance, 'live', { 'SECONDARY VALUE': '0.00439148' });

console.log(bad ? `${bad} faults` : 'lab readings: all checks pass');
process.exit(bad ? 1 : 0);
