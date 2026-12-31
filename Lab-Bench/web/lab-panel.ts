/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The front panel's keys and knobs on an instrument's data screen, set from what was read (issue 293). A key lights
 * when the instrument answers that it is so; a knob shows the value answered. They show only: nothing here is pressed
 * or turned, and nothing is sent to the instrument. A control with no answer stays dark, or shows a dash.
 *
 * The questions are those of the lab host's command files, in SCPI (Standard Commands for Programmable Instruments),
 * in their short or long spelling.
 */
import { runWord } from './lab-headlines';
import { INSTRUMENTS } from './lab-panel-tables';
import { escapeMarkup } from '../../src/core/escape-markup';

/** One value of a snapshot, as far as the panel needs it. */
export interface PanelReading { question: string; name: string; value: string }
/** Gives the answer to the first question that matches, in capitals and without quotes, or nothing. A question is met
 *  with its leading `SOURce` or `SENSe` taken off; `whole` meets it as it was asked, for an instrument where that word
 *  tells two questions apart (an audio analyzer's generator and its analyzer). */
type Ask = (question: RegExp, whole?: boolean) => string | undefined;
/** Which keys of a group are lit: their legends. */
type Lamps = (ask: Ask) => (string | undefined)[];
/** What a knob shows: the answer and its unit; `whole` as for `Ask`. */
type Dial = [question: RegExp | ((ask: Ask) => RegExp | undefined), unit: string, whole?: boolean];

const isOn = (answer: string | undefined): boolean => answer === '1' || answer === 'ON';
const isOff = (answer: string | undefined): boolean => answer === '0' || answer === 'OFF';
/** The legend of the first word the answer starts with. */
const word = (answer: string | undefined, words: [string, string][]): string | undefined =>
  answer === undefined ? undefined : words.find(([start]) => answer.startsWith(start))?.[1];
const oneOf = (question: RegExp, words: [string, string][], whole = false): Lamps => (ask) => [word(ask(question, whole), words)];
const offOrOn = (question: RegExp): Lamps => (ask) => [isOn(ask(question)) ? 'ON' : isOff(ask(question)) ? 'OFF' : undefined];
/** The legend whose number is the answer's. */
const nearest = (question: RegExp, values: [number, string][]): Lamps => (ask) => {
  const number = Number(ask(question) ?? NaN);
  return [values.find(([value]) => Math.abs(number - value) <= value / 100)?.[1]];
};
/** The word after `OFF` whose state answers on; `OFF` only when every state asked for was answered off. */
const switchedOn = (states: [RegExp, string][], none: string): Lamps => (ask) => {
  const answers = states.map(([question, legend]) => [ask(question), legend] as const);
  const on = answers.find(([answer]) => isOn(answer));
  if (on) return [on[1]];
  const answered = answers.filter(([answer]) => answer !== undefined);
  return [answered.length && answered.every(([answer]) => isOff(answer)) ? none : undefined];
};

/** A meter's function, from `FUNCtion?` or the first word of `CONFigure?`. */
const METER: Lamps = (ask) => {
  const answer = (ask(/^FUNC[A-Z]*\?$/) ?? ask(/^CONF[A-Z]*\?$/))?.split(/[ ,]/)[0];
  return [word(answer, [['VOLT:AC', 'AC V'], ['VOLT', 'DC V'], ['CURR:AC', 'AC A'], ['CURR', 'DC A'], ['FRES', 'Ω 4W'], ['RES', 'Ω 2W'],
    ['CONT', 'CONT'], ['DIOD', 'DIODE'], ['CAP', 'CAP'], ['FREQ', 'FREQ'], ['PER', 'PERIOD'], ['TEMP', 'TEMP']])];
};
/** The load's mode, which says which level its SET knob is. */
const loadMode = (ask: Ask): string | undefined => word(ask(/^(MODE|FUNC[A-Z]*)\?$/), [['CURR', 'CURRENT'], ['VOLT', 'VOLTAGE'], ['RES', 'RESISTANCE'], ['POW', 'POWER']]);
const LOAD_LEVEL: Record<string, [RegExp, string]> = {
  CURRENT: [/^CURR[A-Z]*(:LEV[A-Z]*)?(:IMM[A-Z]*)?\?$/, 'A'], VOLTAGE: [/^VOLT[A-Z]*(:LEV[A-Z]*)?(:IMM[A-Z]*)?\?$/, 'V'],
  RESISTANCE: [/^RES[A-Z]*(:LEV[A-Z]*)?(:IMM[A-Z]*)?\?$/, 'Ω'], POWER: [/^POW[A-Z]*(:LEV[A-Z]*)?(:IMM[A-Z]*)?\?$/, 'W'],
};
/** RUN or STOP, from whichever question about the acquisition was answered. */
const RUNNING: Lamps = (ask) => {
  for (const [question, asked] of [[/^OPER[A-Z]*:COND[A-Z]*\?$/, 'OPER:COND?'], [/^(RST[A-Z]*|TRIG[A-Z]*:STAT[A-Z]*|ACQ[A-Z]*:STATE)\?$/, 'STATE?']] as const) {
    const answer = ask(question);
    if (answer !== undefined) return [runWord(asked, answer)];
  }
  return [undefined];
};
/** The impedance function, of a 4263A (`CALCulate1:FORMat?`) or an E4980A (`FUNCtion:IMPedance:TYPE?`). */
const IMPEDANCE = /^(CALC[A-Z]*1:FORM[A-Z]*|FUNC[A-Z]*:IMP[A-Z]*(:TYPE)?)\?$/;
const channelScale = (channel: number): [string, Dial][] => [
  [`CH ${channel}/VOLTS / DIV`, [new RegExp(`^CHAN[A-Z]*${channel}:SCAL[A-Z]*\\?$`), 'V']],
  [`CH ${channel}/POSITION`, [new RegExp(`^CHAN[A-Z]*${channel}:OFFS[A-Z]*\\?$`), 'V']],
];

/** For each kind: its key groups as `MODULE/GROUP` and its knobs as `MODULE/GROUP/KNOB`. */
const PANELS: Record<string, { keys: Record<string, Lamps>; knobs: Record<string, Dial> }> = {
  'OSCILLOSCOPE': {
    keys: {
      'VERTICAL 1-2/COUPLING': oneOf(/^CHAN[A-Z]*1:COUP[A-Z]*\?$/, [['DC', 'DC'], ['AC', 'AC'], ['GND', 'GND']]),
      'HORIZONTAL/MODE': oneOf(/^TIM[A-Z]*:MODE\?$/, [['MAIN', 'Y-T'], ['NORM', 'Y-T'], ['XY', 'X-Y'], ['ROLL', 'ROLL'], ['WIND', 'ZOOM']]),
      'TRIGGER/TYPE': oneOf(/^TRIG[A-Z]*:MODE\?$/, [['EDGE', 'EDGE'], ['PULS', 'PULSE'], ['GLIT', 'PULSE'], ['VID', 'VIDEO'], ['TV', 'VIDEO'],
        ['CAN', 'SERIAL'], ['LIN', 'SERIAL'], ['IIC', 'SERIAL'], ['SPI', 'SERIAL'], ['UART', 'SERIAL']]),
      'TRIGGER/SWEEP': oneOf(/^TRIG[A-Z]*:SWE[A-Z]*\?$/, [['AUTO', 'AUTO'], ['NORM', 'NORMAL'], ['SING', 'SINGLE']]),
      'ACQUIRE/RUN': RUNNING,
      'ACQUIRE/CURSORS': oneOf(/^MARK[A-Z]*:MODE\?$/, [['OFF', 'OFF'], ['MAN', 'VOLTS'], ['WAV', 'TIME'], ['MEAS', 'TIME']]),
    },
    knobs: Object.fromEntries([
      ...[1, 2].flatMap((channel) => channelScale(channel).map(([name, dial]) => [`VERTICAL 1-2/${name}`, dial])),
      ...[3, 4].flatMap((channel) => channelScale(channel).map(([name, dial]) => [`VERTICAL 3-4/${name}`, dial])),
      ['HORIZONTAL/TIME BASE/TIME / DIV', [/^TIM[A-Z]*:SCAL[A-Z]*\?$/, 's']],
      ['HORIZONTAL/TIME BASE/DELAY', [/^TIM[A-Z]*:(POS|DEL|OFFS)[A-Z]*\?$/, 's']],
      ['TRIGGER/LEVEL/LEVEL', [/^TRIG[A-Z]*(:EDGE)?:LEV[A-Z]*\?$/, 'V']],
    ]) as Record<string, Dial>,
  },
  'SPECTRUM ANALYZER': {
    keys: {
      'BANDWIDTH/TRACE': oneOf(/^TRAC[A-Z]*\d?:(TYPE|MODE)\?$/, [['WRIT', 'CLEAR'], ['MAXH', 'MAX HOLD'], ['MINH', 'MIN HOLD'], ['AVER', 'AVERAGE']]),
      'MARKER/SWEEP': (ask) => { const answer = ask(/^INIT[A-Z]*:CONT[A-Z]*\?$/); return [isOn(answer) ? 'CONTINUOUS' : isOff(answer) ? 'SINGLE' : undefined]; },
    },
    knobs: {
      'FREQUENCY/TUNE/CENTER': [/^FREQ[A-Z]*:CENT[A-Z]*\?$/, 'Hz'], 'FREQUENCY/TUNE/SPAN': [/^FREQ[A-Z]*:SPAN\?$/, 'Hz'],
      'AMPLITUDE/LEVEL/REFERENCE': [/^DISP[A-Z]*:.*:RLEV[A-Z]*\?$/, ''], 'AMPLITUDE/LEVEL/ATTEN': [/^(POW[A-Z]*(:RF)?:)?ATT[A-Z]*\?$/, 'dB'],
      'BANDWIDTH/FILTERS/RBW': [/^(BAND|BWID)[A-Z]*(:RES[A-Z]*)?\?$/, 'Hz'], 'BANDWIDTH/FILTERS/VBW': [/^(BAND|BWID)[A-Z]*:VID[A-Z]*\?$/, 'Hz'],
    },
  },
  'MULTIMETER': {
    keys: { 'VOLTS AMPS/FUNCTION': METER, 'OHMS/FUNCTION': METER, 'MORE/FUNCTION': METER },
    knobs: {},
  },
  'FUNCTION GENERATOR': {
    keys: {
      'WAVEFORM/SHAPE': oneOf(/^FUNC[A-Z]*\?$/, [['SIN', 'SINE'], ['SQU', 'SQUARE'], ['RAMP', 'RAMP'], ['PULS', 'PULSE'], ['NOIS', 'NOISE'], ['DC', 'DC'], ['USER', 'ARB'], ['ARB', 'ARB']]),
      'LEVEL/LOAD': (ask) => { const number = Number(ask(/^OUTP[A-Z]*:LOAD\?$/) ?? NaN); return [number === 50 ? '50 Ω' : number >= 9.9e37 ? 'HIGH Z' : undefined]; },
      'MODULATION/TYPE': switchedOn([[/^AM:STAT[A-Z]*\?$/, 'AM'], [/^FM:STAT[A-Z]*\?$/, 'FM'], [/^PM:STAT[A-Z]*\?$/, 'PM'], [/^FSK[A-Z]*:STAT[A-Z]*\?$/, 'FSK'], [/^PWM:STAT[A-Z]*\?$/, 'PWM']], 'OFF'),
      'SWEEP BURST/MODE': switchedOn([[/^SWE[A-Z]*:STAT[A-Z]*\?$/, 'SWEEP'], [/^BURS[A-Z]*:STAT[A-Z]*\?$/, 'BURST']], 'CONTINUOUS'),
      'SWEEP BURST/TRIGGER': oneOf(/^TRIG[A-Z]*:SOUR[A-Z]*\?$/, [['IMM', 'INTERNAL'], ['EXT', 'EXTERNAL'], ['BUS', 'MANUAL']]),
      'OUTPUTS/CH 1': offOrOn(/^OUTP[A-Z]*(:STAT[A-Z]*)?\?$/),
    },
    knobs: {
      'FREQUENCY/SET/FREQUENCY': [/^FREQ[A-Z]*\?$/, 'Hz'], 'FREQUENCY/SET/PHASE': [/^PHAS[A-Z]*\?$/, '°'],
      'FREQUENCY/PULSE/DUTY': [/^(FUNC[A-Z]*:(SQU|PULS)[A-Z]*:)?DCYC[A-Z]*\?$/, '%'],
      'LEVEL/SET/AMPLITUDE': [/^VOLT[A-Z]*\?$/, 'V'], 'LEVEL/SET/OFFSET': [/^VOLT[A-Z]*:OFFS[A-Z]*\?$/, 'V'],
    },
  },
  // a supply of several outputs answers for the output selected on it, which may not be the first
  'DC POWER SUPPLY': {
    keys: { 'SELECTED OUTPUT/OUTPUT': offOrOn(/^OUTP[A-Z]*(:STAT[A-Z]*)?\?$/) },
    knobs: {
      'SELECTED OUTPUT/SET/VOLTAGE': [/^VOLT[A-Z]*(:LEV[A-Z]*)?(:IMM[A-Z]*)?(:AMPL[A-Z]*)?\?$/, 'V'],
      'SELECTED OUTPUT/SET/CURRENT': [/^CURR[A-Z]*(:LEV[A-Z]*)?(:IMM[A-Z]*)?(:AMPL[A-Z]*)?\?$/, 'A'],
      'PROTECT/OVP/VOLTS': [/^VOLT[A-Z]*:PROT[A-Z]*(:LEV[A-Z]*)?\?$/, 'V'],
    },
  },
  'ELECTRONIC LOAD': {
    keys: {
      'MODE/CONSTANT': (ask) => [loadMode(ask)],
      'DYNAMIC/TRANSIENT': (ask) => {
        const state = ask(/^TRAN[A-Z]*(:STAT[A-Z]*)?\?$/);
        return [isOff(state) ? 'OFF' : isOn(state) ? word(ask(/^TRAN[A-Z]*:MODE\?$/), [['CONT', 'CONTINUOUS'], ['PULS', 'PULSE'], ['TOGG', 'TOGGLE']]) : undefined];
      },
      'DYNAMIC/TEST': (ask) => [isOn(ask(/^INP[A-Z]*:SHOR[A-Z]*(:STAT[A-Z]*)?\?$/)) ? 'SHORT' : undefined],
      'INPUT/INPUT': offOrOn(/^INP[A-Z]*(:STAT[A-Z]*)?\?$/),
    },
    knobs: {
      'SET/LEVEL/SET': [(ask) => LOAD_LEVEL[loadMode(ask) ?? '']?.[0], ''],
      'SET/LEVEL/SLEW': [/^CURR[A-Z]*:SLEW\?$/, 'A/µs'],
      'PROTECT/LIMITS/AMPS': [/^CURR[A-Z]*:PROT[A-Z]*:LEV[A-Z]*\?$/, 'A'],
    },
  },
  'LCR METER': {
    keys: {
      'MEASURE/PART': oneOf(IMPEDANCE, [['LP', 'L'], ['LS', 'L'], ['CP', 'C'], ['CS', 'C'], ['REAL', 'R'], ['MLIN', 'Z'], ['R', 'R'], ['Z', 'Z']]),
      // an E4980A names both parts in one word: what follows the first part is the second (`CPD` is C with D)
      'MEASURE/SECOND': (ask) => {
        const second = ask(/^CALC[A-Z]*2:FORM[A-Z]*\?$/) ?? /^(?:CP|CS|LP|LS|R|Z)(.+)$/.exec(ask(/^FUNC[A-Z]*:IMP[A-Z]*(:TYPE)?\?$/) ?? '')?.[1];
        return [word(second, [['D', 'D'], ['Q', 'Q'], ['ESR', 'ESR'], ['RS', 'ESR'], ['PHAS', 'θ'], ['TD', 'θ'], ['TR', 'θ']])];
      },
      'TEST SIGNAL/FREQUENCY': nearest(/^FREQ[A-Z]*(:CW)?\?$/, [[100, '100 Hz'], [120, '120 Hz'], [1000, '1 kHz'], [10_000, '10 kHz'], [100_000, '100 kHz']]),
      'LEVEL/VOLTS': nearest(/^VOLT[A-Z]*(:LEV[A-Z]*)?\?$/, [[0.3, '0.3 V'], [0.6, '0.6 V'], [1, '1 V']]),
      'MODEL/CIRCUIT': oneOf(IMPEDANCE, [['LS', 'SERIES'], ['CS', 'SERIES'], ['LP', 'PARALLEL'], ['CP', 'PARALLEL']]),
    },
    knobs: {},
  },
  'FREQUENCY COUNTER': {
    keys: {
      'FUNCTION/MEASURE': (ask) => [word(ask(/^(FUNC|CONF)[A-Z]*\?$/), [['FREQ', 'FREQUENCY'], ['PER', 'PERIOD'], ['RAT', 'RATIO'], ['TINT', 'INTERVAL'], ['TOT', 'TOTAL']])],
      'GATE/TIME': nearest(/^(FREQ[A-Z]*:)?GATE:TIME\?$/, [[0.01, '10 ms'], [0.1, '100 ms'], [1, '1 s'], [10, '10 s']]),
      'INPUT/CONDITION': oneOf(/^INP[A-Z]*1?:COUP[A-Z]*\?$/, [['DC', 'DC'], ['AC', 'AC']]),
    },
    knobs: { 'INPUT/LEVEL/TRIGGER': [/^INP[A-Z]*1?:LEV[A-Z]*\?$/, 'V'] },
  },
  'NETWORK ANALYZER': {
    keys: {
      // an analyzer answers the parameter itself (`S21`) or the name of its measurement (`CH1_S21_1`)
      'MEASURE/PARAMETER': (ask) => [/S[12][12]/.exec(ask(/^CALC[A-Z]*\d*:PAR[A-Z]*\d*:(DEF[A-Z]*|SEL[A-Z]*)\?$/) ?? '')?.[0]],
      'FORMAT/TRACE': oneOf(/^CALC[A-Z]*\d*(:SEL[A-Z]*)?:FORM[A-Z]*\?$/, [['MLOG', 'LOG MAG'], ['PHAS', 'PHASE'], ['SWR', 'SWR'], ['SMIT', 'SMITH'], ['GDEL', 'DELAY']]),
    },
    knobs: {
      'STIMULUS/SWEEP/START': [/^FREQ[A-Z]*:STAR[A-Z]*\?$/, 'Hz'], 'STIMULUS/SWEEP/STOP': [/^FREQ[A-Z]*:STOP\?$/, 'Hz'],
      'STIMULUS/POWER/LEVEL': [/^POW[A-Z]*(:LEV[A-Z]*)?\?$/, 'dBm'],
    },
  },
  // the standard questions of a radio frequency generator, in the spellings of the Keysight EXG and MXG X-Series
  'RF SIGNAL GENERATOR': {
    keys: {
      'LEVEL/UNIT': oneOf(/^UNIT:POW[A-Z]*\?$/, [['DBM', 'dBm'], ['MV', 'mV'], ['DBUV', 'dBµV']]),
      'MODULATION/TYPE': switchedOn([[/^AM\d*:STAT[A-Z]*\?$/, 'AM'], [/^FM\d*:STAT[A-Z]*\?$/, 'FM'], [/^PM\d*:STAT[A-Z]*\?$/, 'PM'], [/^PULM:STAT[A-Z]*\?$/, 'PULSE']], 'OFF'),
      'SWEEP/SWEEP': (ask) => {
        const frequency = ask(/^FREQ[A-Z]*:MODE\?$/), level = ask(/^POW[A-Z]*:MODE\?$/);
        if (frequency === 'LIST' || level === 'LIST') return ['LIST'];
        if (frequency?.startsWith('SWE')) return ['FREQUENCY'];
        if (level?.startsWith('SWE')) return ['LEVEL'];
        return [frequency === undefined ? undefined : 'OFF'];
      },
      'PORTS/RF': (ask) => { const answer = ask(/^OUTP[A-Z]*\d*(:STAT[A-Z]*)?\?$/); return [isOn(answer) ? 'RF ON' : isOff(answer) ? 'RF OFF' : undefined]; },
    },
    knobs: {
      'CARRIER/TUNE/FREQUENCY': [/^FREQ[A-Z]*(:CW|:FIX[A-Z]*)?\?$/, 'Hz'], 'LEVEL/OUTPUT/LEVEL': [/^POW[A-Z]*(:LEV[A-Z]*)?(:IMM[A-Z]*)?(:AMPL[A-Z]*)?\?$/, 'dBm'],
      'MODULATION/DEPTH/DEPTH': [/^AM\d*(:DEPT[A-Z]*)?(:LIN[A-Z]*)?\?$/, '%'], 'MODULATION/DEPTH/RATE': [/^LFO[A-Z]*:FUNC[A-Z]*\d*:FREQ[A-Z]*\?$/, 'Hz'],
    },
  },
  // the digital channels of a mixed signal oscilloscope (the Keysight MSO-X 3000 X-Series)
  'LOGIC ANALYZER': {
    keys: {
      'CAPTURE/RUN': RUNNING,
      'TRIGGER/ON': (ask) => {
        const mode = ask(/^TRIG[A-Z]*:MODE\?$/);
        if (mode?.startsWith('EDGE')) return [word(ask(/^TRIG[A-Z]*:EDGE:SLOP[A-Z]*\?$/), [['POS', 'RISE'], ['NEG', 'FALL']])];
        return [word(mode, [['PATT', 'PATTERN'], ['SBUS', 'PROTOCOL']])];
      },
      'DECODE/BUS': (ask) => [isOn(ask(/^SBUS1:DISP[A-Z]*\?$/)) ? word(ask(/^SBUS1:MODE\?$/), [['UART', 'UART'], ['IIC', 'I²C'], ['SPI', 'SPI'], ['CAN', 'CAN'], ['I2S', 'I²S']]) : undefined],
    },
    knobs: { 'CAPTURE/RATE/SAMPLES': [/^ACQ[A-Z]*:SRAT[A-Z]*\?$/, 'Sa/s'] },
  },
  // the Rohde & Schwarz UPV: its generator answers under SOURce and its analyzer under SENSe1, so the whole question is met
  'AUDIO ANALYZER': {
    keys: {
      'GENERATOR/SIGNAL': oneOf(/^SOUR[A-Z]*:FUNC[A-Z]*\?$/, [['SIN', 'SINE'], ['MDIS', 'TWIN']], true),
      'MEASURE/READ': (ask) => {
        const measured = ask(/^SENS[A-Z]*1:FUNC[A-Z]*\?$/, true);
        if (measured === 'THDN') return [ask(/^SENS[A-Z]*1:FUNC[A-Z]*:MMOD[A-Z]*\?$/, true)?.startsWith('SIN') ? 'SINAD' : 'THD+N'];
        return [word(measured, [['RMS', 'LEVEL'], ['SN', 'SNR'], ['MDIS', 'IMD']])];
      },
      'WEIGHTING/FILTER': oneOf(/^SENS[A-Z]*1:FILT[A-Z]*1\?$/, [['OFF', 'FLAT'], ['AWE', 'A'], ['CWE', 'C'], ['CCIR', 'CCIR'], ['AES17', 'AES17']], true),
      'VIEW/PLOT': (ask) => {
        const spectrum = ask(/^SENS[A-Z]*1:FUNC[A-Z]*:FFT:STAT[A-Z]*\?$/, true), waveform = ask(/^SENS[A-Z]*7:FUNC[A-Z]*\?$/, true);
        return [isOn(spectrum) ? 'FFT' : isOn(waveform) ? 'SCOPE' : isOff(spectrum) && isOff(waveform) ? 'METERS' : undefined];
      },
    },
    knobs: { 'GENERATOR/TONE/FREQUENCY': [/^SOUR[A-Z]*:FREQ[A-Z]*\?$/, 'Hz', true], 'GENERATOR/TONE/LEVEL': [/^SOUR[A-Z]*:VOLT[A-Z]*\?$/, 'V', true] },
  },
};

/** The units that take no prefix (a meter does not show thousandths of a percent or of a degree). */
const PLAIN_UNITS = ['%', '°', 'dB', 'dBm', 'A/µs'];

/** The groups of a kind's panel. A supply's controls are those of the one output it answers for. */
function groupsOf(kind: string): { path: string; keys?: string[]; knobs?: string[] }[] {
  if (kind === 'DC POWER SUPPLY') return [
    { path: 'SELECTED OUTPUT/SET', knobs: ['VOLTAGE', 'CURRENT'] }, { path: 'SELECTED OUTPUT/OUTPUT', keys: ['OFF', 'ON'] }, { path: 'PROTECT/OVP', knobs: ['VOLTS'] }];
  const instrument = Object.values(INSTRUMENTS).find((found) => found.title === kind);
  return (instrument?.modules ?? []).flatMap((module) => module.groups.map((group) => ({
    path: `${module.name}/${group.title}`,
    // a key of the front panel is its legend, or legend|unit
    keys: 'keys' in group ? group.keys.map((key) => key.split('|')[0]!) : undefined,
    knobs: 'knobs' in group ? group.knobs : undefined,
  })));
}

/**
 * The panel of `kind` with what `readings` say: each group that can be read, its keys lit and its knobs' values.
 * `shown` writes a number with its unit. Gives an empty string for a kind with no panel.
 */
export function panelHtml(kind: string, readings: PanelReading[], shown: (value: string, unit: string) => string): string {
  const panel = PANELS[kind];
  if (!panel) return '';
  const questions = readings.map((reading) => ({
    // the words that lead a question without changing it are taken off, so one pattern meets both spellings
    question: (reading.question || reading.name).toUpperCase().replace(/^:/, '').replace(/^(SOUR|SENS)[A-Z]*\d?:/, ''),
    whole: (reading.question || reading.name).toUpperCase().replace(/^:/, ''),
    answer: reading.value.trim().replace(/^["']|["']$/g, '').toUpperCase(),
  }));
  const ask: Ask = (question, whole = false) => questions.find((found) => question.test(whole ? found.whole : found.question))?.answer;
  return groupsOf(kind).map(({ path, keys, knobs }) => {
    const title = path.replace('/', ' · ');
    if (keys) {
      if (!panel.keys[path]) return '';
      const lit = panel.keys[path]!(ask);
      return `<div class="bench-panel-group" data-group="${escapeMarkup(path)}"><span>${escapeMarkup(title)}</span>${keys.map((legend) =>
        `<i${lit.includes(legend) ? ' class="lit"' : ''}>${escapeMarkup(legend)}</i>`).join('')}</div>`;
    }
    const dials = (knobs ?? []).filter((knob) => panel.knobs[`${path}/${knob}`]);
    if (!dials.length) return '';
    return `<div class="bench-panel-group" data-group="${escapeMarkup(path)}"><span>${escapeMarkup(title)}</span>${dials.map((knob) => {
      const [question, unit, whole] = panel.knobs[`${path}/${knob}`]!;
      const pattern = typeof question === 'function' ? question(ask) : question;
      const answer = pattern ? ask(pattern, whole) : undefined;
      // the load's SET knob takes its unit from the mode
      const measure = unit || (typeof question === 'function' ? LOAD_LEVEL[loadMode(ask) ?? '']?.[1] ?? '' : '');
      const words = answer === undefined ? '—' : PLAIN_UNITS.includes(measure) ? `${shown(answer, '')} ${measure}` : shown(answer, measure);
      return `<b data-knob="${escapeMarkup(knob)}">${escapeMarkup(knob)} <output>${escapeMarkup(words)}</output></b>`;
    }).join('')}</div>`;
  }).join('');
}
