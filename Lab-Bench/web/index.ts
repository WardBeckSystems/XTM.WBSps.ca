/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The faces of the LAB TEST BENCH: the usual front panel of each bench instrument, ten units wide. The panel's keys and
 * knobs are blank structure: a mode key lights and names what the screen would show; a knob turns. The instrument itself
 * is read and set through the link strip of the big module (instrument-link.ts).
 *
 * Why one file of tables: the instruments differ only in their groups of keys, knobs and jacks.
 */
import { elmaKnobSvg, installKnobDefs } from '../../src/modules/insert-rack';
import type { BenchBucketId } from '../../src/app/bench-buckets';
import { LINK_HTML, mountLink } from './instrument-link';
import { PRESETS_HTML, mountPresets } from './presets';
import './lab-bench.css';

/** The bench buckets this file draws: the instruments (LAB MANAGER is lab-manager.ts). */
type InstrumentId = Exclude<BenchBucketId, 'manager'>;
/** One group on a control module. `keys`: one of them is lit; a key is its legend, or legend|unit for the readout. */
type Group =
  | { title: string; keys: string[]; lit?: number }
  | { title: string; knobs: string[] }
  | { title: string; jacks: string[] };
/** What the big module shows: a graticule (columns by rows), or number readouts. */
type Screen =
  | { graticule: [number, number]; legend: string }
  | { readouts: [string, string][] };
/** One instrument: its screen (`units` wide) and its control modules; the units add to ten. */
interface Instrument { title: string; units: number; screen: Screen; modules: { name: string; units?: number; groups: Group[] }[] }

const INSTRUMENTS: Record<InstrumentId, Instrument> = {
  scope: { title: 'OSCILLOSCOPE', units: 4, screen: { graticule: [10, 8], legend: 'CH1 · CH2 · CH3 · CH4' }, modules: [
    { name: 'VERTICAL 1-2', groups: [{ title: 'CH 1', knobs: ['VOLTS / DIV', 'POSITION'] }, { title: 'CH 2', knobs: ['VOLTS / DIV', 'POSITION'] }, { title: 'COUPLING', keys: ['DC', 'AC', 'GND'] }] },
    { name: 'VERTICAL 3-4', groups: [{ title: 'CH 3', knobs: ['VOLTS / DIV', 'POSITION'] }, { title: 'CH 4', knobs: ['VOLTS / DIV', 'POSITION'] }, { title: 'MATH', keys: ['OFF', 'A+B', 'A−B', 'FFT'] }] },
    { name: 'HORIZONTAL', groups: [{ title: 'TIME BASE', knobs: ['TIME / DIV', 'DELAY'] }, { title: 'MODE', keys: ['Y-T', 'X-Y', 'ROLL', 'ZOOM'] }] },
    { name: 'TRIGGER', groups: [{ title: 'LEVEL', knobs: ['LEVEL'] }, { title: 'TYPE', keys: ['EDGE', 'PULSE', 'VIDEO', 'SERIAL'] }, { title: 'SWEEP', keys: ['AUTO', 'NORMAL', 'SINGLE'] }] },
    { name: 'ACQUIRE', groups: [{ title: 'RUN', keys: ['RUN', 'STOP'] }, { title: 'MEASURE', keys: ['V PP', 'V RMS', 'FREQ', 'RISE'] }, { title: 'CURSORS', keys: ['OFF', 'VOLTS', 'TIME'] }] },
    { name: 'INPUTS', groups: [{ title: 'PROBES', jacks: ['CH 1', 'CH 2', 'CH 3', 'CH 4'] }, { title: 'AUX', jacks: ['EXT TRIG', 'PROBE COMP'] }] },
  ] },
  spectrum: { title: 'SPECTRUM ANALYZER', units: 4, screen: { graticule: [10, 10], legend: 'dBm · CENTER · SPAN' }, modules: [
    { name: 'FREQUENCY', groups: [{ title: 'TUNE', knobs: ['CENTER', 'SPAN'] }, { title: 'SET', keys: ['CENTER', 'SPAN', 'START', 'STOP'] }] },
    { name: 'AMPLITUDE', groups: [{ title: 'LEVEL', knobs: ['REFERENCE', 'ATTEN'] }, { title: 'SCALE', keys: ['10 dB', '5 dB', '2 dB', '1 dB'] }] },
    { name: 'BANDWIDTH', groups: [{ title: 'FILTERS', knobs: ['RBW', 'VBW'] }, { title: 'TRACE', keys: ['CLEAR', 'MAX HOLD', 'MIN HOLD', 'AVERAGE'] }] },
    { name: 'MARKER', groups: [{ title: 'MARKER', keys: ['NORMAL', 'DELTA', 'PEAK', 'OFF'] }, { title: 'SWEEP', keys: ['CONTINUOUS', 'SINGLE'] }] },
    { name: 'PORTS', groups: [{ title: 'RF', jacks: ['RF IN 50 Ω', 'TRACK OUT'] }, { title: 'REFERENCE', jacks: ['10 MHz IN', '10 MHz OUT'] }] },
  ] },
  multimeter: { title: 'MULTIMETER', units: 4, screen: { readouts: [['READING', 'V DC'], ['SECOND', 'Hz']] }, modules: [
    { name: 'VOLTS AMPS', units: 1, groups: [{ title: 'FUNCTION', keys: ['DC V|V DC', 'AC V|V AC', 'DC A|A DC', 'AC A|A AC'] }] },
    { name: 'OHMS', groups: [{ title: 'FUNCTION', keys: ['Ω 2W|Ω', 'Ω 4W|Ω 4W', 'CONT|Ω ♪', 'DIODE|V ▷|'] }] },
    { name: 'MORE', groups: [{ title: 'FUNCTION', keys: ['CAP|F', 'FREQ|Hz', 'PERIOD|s', 'TEMP|°C'] }, { title: 'LEVEL', keys: ['dB', 'dBm'] }] },
    { name: 'RANGE', groups: [{ title: 'RANGE', keys: ['AUTO', 'UP', 'DOWN'] }, { title: 'RATE', keys: ['SLOW', 'MEDIUM', 'FAST'] }] },
    { name: 'MATH', groups: [{ title: 'READING', keys: ['LIVE', 'HOLD', 'NULL', 'MIN MAX'] }, { title: 'LOG', keys: ['OFF', 'LOG', 'TREND'] }] },
    { name: 'INPUTS', groups: [{ title: 'SENSE 4W', jacks: ['HI', 'LO'] }, { title: 'INPUT', jacks: ['V Ω ▷|', 'COM'] }, { title: 'CURRENT', jacks: ['3 A', '10 A'] }] },
  ] },
  function: { title: 'FUNCTION GENERATOR', units: 4, screen: { readouts: [['FREQUENCY', 'Hz'], ['AMPLITUDE', 'V PP'], ['OFFSET', 'V'], ['PHASE', '°']] }, modules: [
    { name: 'WAVEFORM', groups: [{ title: 'SHAPE', keys: ['SINE', 'SQUARE', 'RAMP', 'PULSE', 'NOISE', 'DC', 'ARB'] }] },
    { name: 'FREQUENCY', groups: [{ title: 'SET', knobs: ['FREQUENCY', 'PHASE'] }, { title: 'PULSE', knobs: ['DUTY'] }] },
    { name: 'LEVEL', groups: [{ title: 'SET', knobs: ['AMPLITUDE', 'OFFSET'] }, { title: 'LOAD', keys: ['50 Ω', 'HIGH Z'] }] },
    { name: 'MODULATION', groups: [{ title: 'TYPE', keys: ['OFF', 'AM', 'FM', 'PM', 'FSK', 'PWM'] }] },
    { name: 'SWEEP BURST', groups: [{ title: 'MODE', keys: ['CONTINUOUS', 'SWEEP', 'BURST'] }, { title: 'TRIGGER', keys: ['INTERNAL', 'EXTERNAL', 'MANUAL'] }] },
    { name: 'OUTPUTS', groups: [{ title: 'CH 1', keys: ['OFF', 'ON'] }, { title: 'CH 2', keys: ['OFF', 'ON'] }, { title: 'JACKS', jacks: ['CH 1', 'CH 2', 'SYNC', 'TRIG IN'] }] },
  ] },
  signal: { title: 'RF SIGNAL GENERATOR', units: 5, screen: { readouts: [['CARRIER', 'MHz'], ['LEVEL', 'dBm'], ['MODULATION', '%']] }, modules: [
    { name: 'CARRIER', groups: [{ title: 'TUNE', knobs: ['FREQUENCY', 'STEP'] }] },
    { name: 'LEVEL', groups: [{ title: 'OUTPUT', knobs: ['LEVEL'] }, { title: 'UNIT', keys: ['dBm', 'mV', 'dBµV'] }] },
    { name: 'MODULATION', groups: [{ title: 'TYPE', keys: ['OFF', 'AM', 'FM', 'PM', 'PULSE', 'IQ'] }, { title: 'DEPTH', knobs: ['DEPTH', 'RATE'] }] },
    { name: 'SWEEP', groups: [{ title: 'SWEEP', keys: ['OFF', 'FREQUENCY', 'LEVEL', 'LIST'] }] },
    { name: 'PORTS', groups: [{ title: 'RF', keys: ['RF OFF', 'RF ON'] }, { title: 'JACKS', jacks: ['RF OUT 50 Ω', 'MOD IN', '10 MHz'] }] },
  ] },
  supply: { title: 'DC POWER SUPPLY', units: 4, screen: { readouts: [['OUTPUT 1', 'V'], ['OUTPUT 1', 'A'], ['OUTPUT 2', 'V'], ['OUTPUT 2', 'A'], ['OUTPUT 3', 'V'], ['OUTPUT 3', 'A']] }, modules: [
    { name: 'OUTPUT 1', groups: [{ title: '0-32 V · 3 A', knobs: ['VOLTAGE', 'CURRENT'] }, { title: 'OUTPUT', keys: ['OFF', 'ON'] }, { title: 'TERMINALS', jacks: ['+', '−'] }] },
    { name: 'OUTPUT 2', groups: [{ title: '0-32 V · 3 A', knobs: ['VOLTAGE', 'CURRENT'] }, { title: 'OUTPUT', keys: ['OFF', 'ON'] }, { title: 'TERMINALS', jacks: ['+', '−'] }] },
    { name: 'OUTPUT 3', groups: [{ title: '0-6 V · 5 A', knobs: ['VOLTAGE', 'CURRENT'] }, { title: 'OUTPUT', keys: ['OFF', 'ON'] }, { title: 'TERMINALS', jacks: ['+', '−'] }] },
    { name: 'TRACKING', groups: [{ title: 'MODE', keys: ['INDEPENDENT', 'SERIES', 'PARALLEL'] }, { title: 'EARTH', jacks: ['GND'] }] },
    { name: 'PROTECT', groups: [{ title: 'OVP', knobs: ['VOLTS'] }, { title: 'OCP', knobs: ['AMPS'] }, { title: 'SENSE', keys: ['LOCAL', 'REMOTE'] }] },
    { name: 'MEMORY', groups: [{ title: 'RECALL', keys: ['M1', 'M2', 'M3', 'M4'] }, { title: 'ALL', keys: ['ALL OFF', 'ALL ON'] }] },
  ] },
  load: { title: 'ELECTRONIC LOAD', units: 5, screen: { readouts: [['VOLTAGE', 'V'], ['CURRENT', 'A'], ['POWER', 'W'], ['RESISTANCE', 'Ω']] }, modules: [
    { name: 'MODE', groups: [{ title: 'CONSTANT', keys: ['CURRENT', 'VOLTAGE', 'RESISTANCE', 'POWER'] }] },
    { name: 'SET', groups: [{ title: 'LEVEL', knobs: ['SET', 'SLEW'] }] },
    { name: 'DYNAMIC', groups: [{ title: 'TRANSIENT', keys: ['OFF', 'CONTINUOUS', 'PULSE', 'TOGGLE'] }, { title: 'TEST', keys: ['BATTERY', 'LIST', 'SHORT'] }] },
    { name: 'PROTECT', groups: [{ title: 'LIMITS', knobs: ['AMPS', 'WATTS'] }] },
    { name: 'INPUT', groups: [{ title: 'INPUT', keys: ['OFF', 'ON'] }, { title: 'TERMINALS', jacks: ['+', '−'] }, { title: 'SENSE', jacks: ['S+', 'S−'] }] },
  ] },
  impedance: { title: 'LCR METER', units: 5, screen: { readouts: [['PRIMARY', 'H / F / Ω'], ['SECONDARY', 'D / Q / θ']] }, modules: [
    { name: 'MEASURE', groups: [{ title: 'PART', keys: ['AUTO', 'L', 'C', 'R', 'Z'] }, { title: 'SECOND', keys: ['D', 'Q', 'ESR', 'θ'] }] },
    { name: 'TEST SIGNAL', groups: [{ title: 'FREQUENCY', keys: ['100 Hz', '120 Hz', '1 kHz', '10 kHz', '100 kHz'] }] },
    { name: 'LEVEL', groups: [{ title: 'VOLTS', keys: ['0.3 V', '0.6 V', '1 V'] }, { title: 'BIAS', knobs: ['DC BIAS'] }] },
    { name: 'MODEL', groups: [{ title: 'CIRCUIT', keys: ['SERIES', 'PARALLEL'] }, { title: 'CALIBRATE', keys: ['OPEN', 'SHORT', 'LOAD'] }] },
    { name: 'FIXTURE', groups: [{ title: '4 TERMINAL', jacks: ['H CUR', 'H POT', 'L POT', 'L CUR'] }] },
  ] },
  logic: { title: 'LOGIC ANALYZER', units: 6, screen: { graticule: [16, 8], legend: 'D0 … D15' }, modules: [
    { name: 'CAPTURE', groups: [{ title: 'RUN', keys: ['RUN', 'STOP'] }, { title: 'RATE', knobs: ['SAMPLES'] }] },
    { name: 'TRIGGER', groups: [{ title: 'ON', keys: ['RISE', 'FALL', 'PATTERN', 'PROTOCOL'] }] },
    { name: 'DECODE', groups: [{ title: 'BUS', keys: ['UART', 'I²C', 'SPI', 'CAN', 'I²S'] }] },
    { name: 'PODS', groups: [{ title: 'THRESHOLD', keys: ['1.8 V', '3.3 V', '5 V'] }, { title: 'INPUTS', jacks: ['D0-7', 'D8-15', 'CLK', 'GND'] }] },
  ] },
  counter: { title: 'FREQUENCY COUNTER', units: 6, screen: { readouts: [['CHANNEL A', 'Hz'], ['CHANNEL B', 'Hz']] }, modules: [
    { name: 'FUNCTION', groups: [{ title: 'MEASURE', keys: ['FREQUENCY', 'PERIOD', 'RATIO', 'INTERVAL', 'TOTAL'] }] },
    { name: 'GATE', groups: [{ title: 'TIME', keys: ['10 ms', '100 ms', '1 s', '10 s'] }] },
    { name: 'INPUT', groups: [{ title: 'CONDITION', keys: ['DC', 'AC', '50 Ω', '1 MΩ'] }, { title: 'LEVEL', knobs: ['TRIGGER'] }] },
    { name: 'PORTS', groups: [{ title: 'INPUTS', jacks: ['A', 'B', 'C RF'] }, { title: 'REFERENCE', jacks: ['10 MHz IN'] }] },
  ] },
  audio: { title: 'AUDIO ANALYZER', units: 5, screen: { graticule: [10, 8], legend: '20 Hz … 20 kHz' }, modules: [
    { name: 'GENERATOR', groups: [{ title: 'TONE', knobs: ['FREQUENCY', 'LEVEL'] }, { title: 'SIGNAL', keys: ['SINE', 'TWIN', 'SWEEP', 'PINK'] }] },
    { name: 'MEASURE', groups: [{ title: 'READ', keys: ['LEVEL', 'THD+N', 'SINAD', 'SNR', 'CROSSTALK', 'IMD'] }] },
    { name: 'WEIGHTING', groups: [{ title: 'FILTER', keys: ['FLAT', 'A', 'C', 'CCIR', 'AES17'] }] },
    { name: 'VIEW', groups: [{ title: 'PLOT', keys: ['RESPONSE', 'FFT', 'SCOPE', 'METERS'] }] },
    { name: 'PORTS', groups: [{ title: 'OUTPUTS', jacks: ['OUT L', 'OUT R'] }, { title: 'INPUTS', jacks: ['IN L', 'IN R'] }] },
  ] },
  network: { title: 'NETWORK ANALYZER', units: 5, screen: { graticule: [10, 10], legend: 'S11 · S21' }, modules: [
    { name: 'STIMULUS', groups: [{ title: 'SWEEP', knobs: ['START', 'STOP'] }, { title: 'POWER', knobs: ['LEVEL'] }] },
    { name: 'MEASURE', groups: [{ title: 'PARAMETER', keys: ['S11', 'S21', 'S12', 'S22'] }] },
    { name: 'FORMAT', groups: [{ title: 'TRACE', keys: ['LOG MAG', 'PHASE', 'SWR', 'SMITH', 'DELAY'] }] },
    { name: 'CALIBRATE', groups: [{ title: 'STANDARD', keys: ['OPEN', 'SHORT', 'LOAD', 'THRU'] }] },
    { name: 'PORTS', groups: [{ title: 'TEST', jacks: ['PORT 1', 'PORT 2'] }] },
  ] },
  daq: { title: 'DATA ACQUISITION', units: 10, screen: { readouts: [['CHANNEL', 'V']] }, modules: [] },
  router: { title: 'SWITCH ROUTER', units: 10, screen: { readouts: [['CLOSED', 'CH']] }, modules: [] },
  serial: { title: 'SERIAL INSTRUMENTS', units: 10, screen: { readouts: [['READING', '']] }, modules: [] },
};

const escapeText = (value: string): string => value.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));
/** A key's legend and the unit it puts on the first readout (after its first |). */
const legendOf = (key: string): [string, string] => { const split = key.indexOf('|'); return split < 0 ? [key, ''] : [key.slice(0, split), key.slice(split + 1)]; };

/** Gives the HTML (HyperText Markup Language) of one group. */
function groupHtml(group: Group): string {
  const body = 'keys' in group
    ? `<div class="bench-keys">${group.keys.map((key, place) => {
      const [legend, unit] = legendOf(key), lit = place === (group.lit ?? 0);
      return `<button type="button" class="wbs-key bench-key${lit ? ' active' : ''}" data-bench-unit="${escapeText(unit)}" aria-pressed="${lit}">${escapeText(legend)}</button>`;
    }).join('')}</div>`
    : 'knobs' in group
      ? `<div class="bench-knobs">${group.knobs.map((label) => `<div class="bench-knob"><div class="wr-pan" style="--rot:0deg"><span class="wr-elma ir-knob">${elmaKnobSvg('white')}</span>
        <input type="range" class="wr-mix-pan" min="-1" max="1" step="0.01" value="0" aria-label="${escapeText(label)}" title="${escapeText(label)}: no instrument connected"></div><span class="bench-label">${escapeText(label)}</span></div>`).join('')}</div>`
      : `<div class="bench-jacks">${group.jacks.map((label) => `<span class="bench-jack"><i></i><span class="bench-label">${escapeText(label)}</span></span>`).join('')}</div>`;
  return `<div class="wbs-mod-grp" data-title="${escapeText(group.title)}">${body}</div>`;
}

/** Gives the drawing of an empty graticule of `columns` by `rows` divisions. */
function graticuleSvg(columns: number, rows: number): string {
  const lines = [
    ...Array.from({ length: columns + 1 }, (_, column) => `M${column * 40} 0V${rows * 40}`),
    ...Array.from({ length: rows + 1 }, (_, row) => `M0 ${row * 40}H${columns * 40}`),
  ].join('');
  return `<svg class="bench-graticule" viewBox="-2 -2 ${columns * 40 + 4} ${rows * 40 + 4}" role="img" aria-label="an empty screen"><path d="${lines}"/>
    <path class="bench-axis" d="M${columns * 20} 0V${rows * 40}M0 ${rows * 20}H${columns * 40}"/></svg>`;
}

/** Gives the HTML of one module of `units` width. */
const moduleHtml = (title: string, units: number, name: string, body: string): string =>
  `<section class="wbs-mod ir-mod bench-mod" data-rack-units="${units}" style="--rack-units:${units}" aria-label="${escapeText(`${title} ${name}`)}">
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>BENCH</span></div>${body}<div class="wbs-mod-does">${escapeText(name)}</div></section>`;

/** Draws the instrument `id` on `stage`. Its keys light one at a time in their group. */
export function mount(stage: HTMLElement, id: InstrumentId): void {
  installKnobDefs();
  const instrument = INSTRUMENTS[id], screen = instrument.screen;
  const shown = 'graticule' in screen
    ? `<div class="bench-screen">${graticuleSvg(...screen.graticule)}<span class="bench-nothing">NOT CONNECTED</span></div><div class="bench-legend">${escapeText(screen.legend)}</div>${LINK_HTML}`
    : `<div class="bench-readouts">${screen.readouts.map(([label, unit]) => `<div class="bench-readout"><span class="bench-label">${escapeText(label)}</span><output>- - . - - -</output><b>${escapeText(unit)}</b></div>`).join('')}</div>
      <span class="bench-nothing">NOT CONNECTED</span>${LINK_HTML}`;
  stage.innerHTML = `<div class="wbs-bay ir-bay bench-bay">${moduleHtml(instrument.title, instrument.units, instrument.title, shown)}${
    instrument.modules.map((module) => moduleHtml(instrument.title, module.units ?? 1, module.name, module.groups.map(groupHtml).join(''))).join('')}${
    id === 'spectrum' ? moduleHtml(instrument.title, 1, 'PRESETS', PRESETS_HTML) : ''}</div>`;
  mountLink(stage, id, id === 'spectrum' ? mountPresets(stage) : undefined);
  stage.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as Element).closest<HTMLElement>('.bench-key');
    if (!key) return;
    key.parentElement!.querySelectorAll('.bench-key').forEach((other) => { other.classList.toggle('active', other === key); other.setAttribute('aria-pressed', String(other === key)); });
    const unit = key.dataset.benchUnit, readout = stage.querySelector('.bench-readout b');
    if (!unit || !readout) return;
    // one function of the meter at a time: the keys of the other function modules go out
    stage.querySelectorAll<HTMLElement>('.bench-key[data-bench-unit]:not([data-bench-unit=""])').forEach((other) => { if (other !== key) { other.classList.remove('active'); other.setAttribute('aria-pressed', 'false'); } });
    readout.textContent = unit;
  });
  stage.addEventListener('input', (inputEvent) => {
    const range = (inputEvent.target as Element).closest<HTMLInputElement>('input[type="range"]');
    range?.closest<HTMLElement>('.wr-pan')?.style.setProperty('--rot', `${+range.value * 135}deg`);
  });
}
