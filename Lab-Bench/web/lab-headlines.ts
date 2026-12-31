/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The large values of an instrument's data screen (lab-readings.ts): for each kind of instrument, which questions of a
 * snapshot fill which box. The questions are those of the lab host's command files, in SCPI (Standard Commands for
 * Programmable Instruments), matched in their short or long spelling.
 *
 * Which were seen answered by an instrument: none. The spellings of each kind are those of the model its fixture
 * names (Lab-Bench/fixtures), from that model's command file or manual.
 */

/** One value of a snapshot. `changes`: asking it changes what the instrument does, so only a press asks it; `held`: it
 *  is kept from the last press, and was not asked by the snapshot that carries it. */
export interface Reading { group: string; name: string; question: string; value: string; changes?: boolean; held?: boolean }
/** One headline: its legend, the questions whose answer it shows (the first that was answered), its unit, and how the
 *  answer is worded when it is no plain number or word. An answer to a question after the first of a list is a reading
 *  that the instrument took before this snapshot. */
export type Headline = [legend: string, questions: RegExp | RegExp[], unit: string, words?: (found: Reading) => string];

/** An answer with no quotes around it. */
const bare = (value: string): string => value.trim().replace(/^["']|["']$/g, '');

/**
 * RUN or STOP from the answer to a question about the acquisition: the operation condition register of a Keysight
 * oscilloscope (its bit of value 8 is set while it runs), a state word (`RUN`, `STOP`, `SING`, `WAIT`, `AUTO`, `TD`), or
 * a 1 or 0.
 */
export function runWord(question: string, answer: string): string {
  const said = bare(answer).toUpperCase();
  if (/OPER[A-Z]*:COND/.test(question.toUpperCase())) return Number(said) & 8 ? 'RUN' : 'STOP';
  return said === '0' || said.startsWith('STOP') ? 'STOP' : 'RUN';
}
/** The questions that say whether an oscilloscope runs. */
const RUNS = /^:?(OPER[A-Z]*:COND[A-Z]*|RST[A-Z]*|TRIG[A-Z]*:STAT[A-Z]*|ACQ[A-Z]*:STATE)\?/;
const running = (found: Reading): string => runWord(found.question || found.name, found.value);

/** The two parts of an impedance function: `CPD` is capacitance, parallel, with dissipation; `ZTD` is impedance with its angle. */
const impedanceParts = (value: string): [string, string] => {
  const parts = /^(CP|CS|LP|LS|R|Z|G|Y|VD)(.*)$/.exec(bare(value).toUpperCase());
  return parts ? [parts[1]!, parts[2]!] : [bare(value), ''];
};
/** One of the values of an answer that holds several, as a meter shows a number. */
const listed = (place: number, unit: string) => (found: Reading): string => shown(found.value.split(',')[place] ?? '', unit);

/** The measurement functions of the Rohde & Schwarz UPV, as the front panel names them. */
const AUDIO_FUNCTIONS: Record<string, string> = { RMS: 'LEVEL', THDN: 'THD+N', THD: 'THD', SN: 'SNR', MDIS: 'IMD', DFD: 'DFD' };
const AUDIO_WEIGHTINGS: Record<string, string> = { OFF: 'FLAT', AWE: 'A', CWE: 'C', CCIR: 'CCIR', AES17: 'AES17' };
const named = (names: Record<string, string>) => (found: Reading): string => names[bare(found.value).toUpperCase()] ?? bare(found.value);
/** The S-parameter (scattering parameter) an answer names, as `S21` in `"CH1_S21_1"`. */
const parameter = (found: Reading): string => /S[1-4][1-4]/i.exec(found.value)?.[0].toUpperCase() ?? bare(found.value);

/** The question each value answers is matched, in its short or long spelling. */
export const HEADLINES: Record<string, Headline[]> = {
  'DC POWER SUPPLY': [['VOLTS', /^:?MEAS[A-Z]*:VOLT/, 'V'], ['AMPS', /^:?MEAS[A-Z]*:CURR/, 'A'], ['SET VOLTS', /^:?(SOUR[A-Z]*:)?VOLT[A-Z]*\?/, 'V'], ['SET AMPS', /^:?(SOUR[A-Z]*:)?CURR[A-Z]*\?/, 'A'], ['OUTPUT', /^:?OUTP[A-Z]*(:STAT[A-Z]*)?\?/, '']],
  'RF SIGNAL GENERATOR': [['CARRIER', /^:?(SOUR[A-Z]*\d*:)?FREQ[A-Z]*(:CW|:FIX[A-Z]*)?\?/, 'Hz'], ['LEVEL', /^:?(SOUR[A-Z]*\d*:)?POW[A-Z]*(:LEV[A-Z]*)?(:IMM[A-Z]*)?(:AMPL[A-Z]*)?\?/, 'dBm'], ['MODULATION', /^:?OUTP[A-Z]*\d*:MOD[A-Z]*(:STAT[A-Z]*)?\?/, ''], ['OUTPUT', /^:?OUTP[A-Z]*\d*(:STAT[A-Z]*)?\?/, '']],
  'ELECTRONIC LOAD': [['VOLTS', /^:?MEAS[A-Z]*:VOLT/, 'V'], ['AMPS', /^:?MEAS[A-Z]*:CURR/, 'A'], ['WATTS', /^:?MEAS[A-Z]*:POW/, 'W'], ['MODE', /^:?(MODE|SOUR[A-Z]*:FUNC[A-Z]*|FUNC[A-Z]*)\?/, ''], ['INPUT', /^:?(SOUR[A-Z]*:)?INP[A-Z]*(:STAT[A-Z]*)?\?/, '']],
  'FUNCTION GENERATOR': [['SHAPE', /^:?FUNC[A-Z]*\?/, ''], ['FREQUENCY', /^:?FREQ[A-Z]*\?/, 'Hz'], ['AMPLITUDE', /^:?VOLT[A-Z]*\?/, 'V'], ['OFFSET', /^:?VOLT[A-Z]*:OFFS/, 'V'], ['OUTPUT', /^:?OUTP[A-Z]*\?/, '']],
  'OSCILLOSCOPE': [['TIME / DIV', /^:?TIM[A-Z]*:SCAL/, 's'], ['CH 1 / DIV', /^:?CHAN[A-Z]*1:SCAL/, 'V'], ['CH 2 / DIV', /^:?CHAN[A-Z]*2:SCAL/, 'V'], ['V PP', /^:?MEAS[A-Z]*:VPP/, 'V'], ['FREQUENCY', /^:?MEAS[A-Z]*:FREQ/, 'Hz'], ['TRIGGER', /^:?TRIG[A-Z]*:MODE/, ''],
    ['TRIGGER LEVEL', /^:?TRIG[A-Z]*(:EDGE)?:LEV[A-Z]*\?/, 'V'], ['ACQUISITION', RUNS, '', running]],
  'LCR METER': [['PRIMARY', /^:?(CALC[A-Z]*1:FORM|FUNC[A-Z]*:IMP[A-Z]*(:TYPE)?\?)/, '', (found) => (/IMP/i.test(found.question) ? impedanceParts(found.value)[0] : bare(found.value))],
    ['SECONDARY', /^:?(CALC[A-Z]*2:FORM|FUNC[A-Z]*:IMP[A-Z]*(:TYPE)?\?)/, '', (found) => (/IMP/i.test(found.question) ? impedanceParts(found.value)[1] || '—' : bare(found.value))],
    // the last measurement the meter made: asking for it starts none
    ['PRIMARY VALUE', /^:?FETC[A-Z]*:IMP[A-Z]*(:FORM[A-Z]*)?\?/, '', listed(0, '')], ['SECONDARY VALUE', /^:?FETC[A-Z]*:IMP[A-Z]*(:FORM[A-Z]*)?\?/, '', listed(1, '')],
    ['TEST FREQUENCY', /^:?(SOUR[A-Z]*:)?FREQ[A-Z]*(:CW)?\?/, 'Hz'], ['TEST LEVEL', /^:?(SOUR[A-Z]*:)?VOLT[A-Z]*(:LEV[A-Z]*)?\?/, 'V']],
  // READ? comes first: the host asks the FETCh? group before the ones that read, so that answer is an earlier reading
  'MULTIMETER': [['FUNCTION', /^:?(SENS[A-Z]*:)?FUNC[A-Z]*\?/, ''], ['CONFIGURATION', /^:?CONF[A-Z]*\?/, ''], ['READING', [/^:?READ\?/, /^:?(FETC[A-Z]*|DATA)\?/], ''], ['TERMINALS', /^:?ROUT[A-Z]*:TERM/, '']],
  // a counter's MEASure questions set it up anew, so the host's snapshot leaves them out
  'FREQUENCY COUNTER': [['READING', [/^:?READ\?/, /^:?FETC[A-Z]*\?/], '']],
  'SPECTRUM ANALYZER': [['CENTER', /^:?(SENS[A-Z]*:)?FREQ[A-Z]*:CENT[A-Z]*\?/, 'Hz'], ['SPAN', /^:?(SENS[A-Z]*:)?FREQ[A-Z]*:SPAN\?/, 'Hz'],
    ['RESOLUTION BANDWIDTH', /^:?(SENS[A-Z]*:)?(BAND|BWID)[A-Z]*(:RES[A-Z]*)?\?/, 'Hz'], ['REFERENCE LEVEL', /^:?DISP[A-Z]*:.*RLEV[A-Z]*\?/, ''],
    ['MARKER 1 AT', /^:?CALC[A-Z]*:MARK[A-Z]*1:X\?/, 'Hz'], ['MARKER 1 LEVEL', /^:?CALC[A-Z]*:MARK[A-Z]*1:Y\?/, '']],
  'NETWORK ANALYZER': [['START', /^:?SENS[A-Z]*\d*:FREQ[A-Z]*:STAR[A-Z]*\?/, 'Hz'], ['STOP', /^:?SENS[A-Z]*\d*:FREQ[A-Z]*:STOP\?/, 'Hz'],
    ['PARAMETER', /^:?CALC[A-Z]*\d*:PAR[A-Z]*\d*:(SEL[A-Z]*|DEF[A-Z]*)\?/, '', parameter], ['SWEEP TIME', /^:?SENS[A-Z]*\d*:SWE[A-Z]*:TIME\?/, 's']],
  // the digital channels of a mixed signal oscilloscope (the Keysight MSO-X 3000 X-Series), from its manual
  'LOGIC ANALYZER': [['D0-7 THRESHOLD', /^:?POD1:THR[A-Z]*\?/, 'V'], ['D8-15 THRESHOLD', /^:?POD2:THR[A-Z]*\?/, 'V'], ['SAMPLE RATE', /^:?ACQ[A-Z]*:SRAT[A-Z]*\?/, 'Sa/s'], ['TIME / DIV', /^:?TIM[A-Z]*:SCAL/, 's'],
    ['TRIGGER', /^:?TRIG[A-Z]*:MODE/, ''], ['BUS', /^:?SBUS1:MODE\?/, ''], ['ACQUISITION', RUNS, '', running]],
  // the Rohde & Schwarz UPV, from its manual; the unit of a result follows the function, so none is written
  'AUDIO ANALYZER': [['FUNCTION', /^:?SENS[A-Z]*1:FUNC[A-Z]*\?/, '', named(AUDIO_FUNCTIONS)], ['RESULT 1', /^:?SENS[A-Z]*1:DATA1\?/, ''], ['RESULT 2', /^:?SENS[A-Z]*1:DATA2\?/, ''],
    ['INPUT LEVEL', /^:?SENS[A-Z]*2:DATA1\?/, 'V'], ['FREQUENCY', /^:?SENS[A-Z]*3:DATA1\?/, 'Hz'], ['WEIGHTING', /^:?SENS[A-Z]*1:FILT[A-Z]*1\?/, '', named(AUDIO_WEIGHTINGS)],
    ['GENERATOR', /^:?SOUR[A-Z]*:FREQ[A-Z]*\?/, 'Hz'], ['GENERATOR LEVEL', /^:?SOUR[A-Z]*:VOLT[A-Z]*\?/, 'V']],
};

/** A number as a meter shows it: six figures, its thousands taken into the unit's prefix. */
export function shown(value: string, unit: string): string {
  const number = Number(value);
  if (value.trim() === '' || !Number.isFinite(number)) return bare(value) || '—';
  if (Math.abs(number) >= 9.9e37) return 'OVER';
  if (!unit) return String(number);
  // dBm (decibels over one milliwatt) is a ratio: it takes no thousands prefix
  if (unit === 'dBm') return `${Number(number.toPrecision(4))} dBm`;
  const [scale, prefix] = ([[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n']] as const).find(([size]) => Math.abs(number) >= size) ?? [1, ''];
  return `${Number((number / scale).toPrecision(4))} ${prefix}${unit}`;
}

/** The value a headline shows, or nothing when no question of its own was answered. */
export function headlineValue(readings: Reading[], questions: RegExp | RegExp[]): Reading | undefined {
  for (const question of [questions].flat()) {
    const found = readings.find((reading) => question.test((reading.question || reading.name).toUpperCase()));
    if (found) return found;
  }
  return undefined;
}

/** Tells if a headline shows a reading from before the snapshot, as the question that takes a new one had no answer. */
const isEarlier = (readings: Reading[], questions: RegExp | RegExp[]): boolean =>
  Array.isArray(questions) && !headlineValue(readings, questions[0]!) && !!headlineValue(readings, questions);

/** What one headline box shows of a snapshot: its words, and the mark under them (nothing when the value is fresh). */
export function headlineShown(readings: Reading[], [, questions, unit, words]: Headline): { words: string; mark: string } {
  const found = headlineValue(readings, questions);
  if (!found) return { words: '—', mark: '' };
  const mark = isEarlier(readings, questions) ? 'EARLIER READING' : found.held ? 'HELD FROM THE LAST PRESS' : found.changes ? 'READ ON A PRESS' : '';
  return { words: words ? words(found) : shown(found.value, unit), mark };
}
