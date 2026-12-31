/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The picture on an instrument's data screen (lab-readings.ts), drawn from the points of a snapshot: an oscilloscope's
 * waveforms, a spectrum analyzer's trace, a network analyzer's trace, and the levels of a logic analyzer's lines.
 * Nothing here asks the instrument: the points are those the lab host read.
 */
import { headlineValue, shown, type Reading } from './lab-headlines';
import { escapeMarkup } from '../../src/core/escape-markup';

/** Screen divisions of an oscilloscope, across and up; the analyzers have ten each way. */
const DIVISIONS_ACROSS = 10, DIVISIONS_UP = 8, ANALYZER_DIVISIONS = 10;
/** The digital lines of a mixed signal oscilloscope. */
const LOGIC_LINES = 16;

/** The oscilloscope's waveform groups, `waveform_1` and on: the channel of one, else nothing. */
export const waveformChannel = (reading: Reading): string | undefined =>
  /DATA\?$/i.test(reading.question) ? /^waveform_(\d)$/i.exec(reading.group)?.[1] : undefined;

/** The points of an answer in ASCII (American Standard Code for Information Interchange), its block header taken off. */
export function waveformPoints(value: string): number[] {
  const header = /^#(\d)/.exec(value);
  const body = header ? value.slice(2 + Number(header[1])) : value;
  return body.split(',').filter((point) => point.trim() !== '').map(Number).filter(Number.isFinite);
}

/** A number a question of the snapshot answered, or not a number. */
const answered = (readings: Reading[], question: RegExp): number => Number(headlineValue(readings, question)?.value ?? NaN);

/** The lines of a graticule of `rows` divisions up. */
const rules = (rows: number): string => [...Array.from({ length: DIVISIONS_ACROSS + 1 }, (_, column) => `M${column} 0V${rows}`),
  ...Array.from({ length: rows + 1 }, (_, row) => `M0 ${row}H${DIVISIONS_ACROSS}`)].join('');

/** One trace across the whole graticule: each point's place, with `down` giving how many divisions below the top it is. */
const polyline = (points: number[], rows: number, down: (point: number) => number, mark: string): string =>
  `<polyline ${mark} points="${points.map((point, index) => `${Number((index * DIVISIONS_ACROSS / (points.length - 1)).toFixed(3))},${
    Number(Math.min(rows, Math.max(0, down(point))).toFixed(3))}`).join(' ')}" />`;

const picture = (rows: number, label: string, traces: string[], says: string[]): string =>
  `<svg viewBox="0 0 ${DIVISIONS_ACROSS} ${rows}" preserveAspectRatio="none" role="img" aria-label="${label}"><path d="${rules(rows)}" />${traces.join('')}</svg>${
    says.length ? `<span>${escapeMarkup(says.join(' · '))}</span>` : ''}`;

const NOTHING = '<div class="bench-trace-none">NO WAVEFORM</div>';

/**
 * The graticule with a trace for each channel that sent its waveform. A channel is drawn at its own volts per division
 * and offset. `offsetSign` is 1 where the offset is the voltage at the centre of the screen, and -1 where it is how far
 * the trace is moved up (Rigol). One that did not say its volts per division is scaled to fit, and the screen says so.
 */
function scopeTrace(readings: Reading[], offsetSign: number): string {
  const fitted: string[] = [];
  const traces = readings.flatMap((reading) => {
    const channel = waveformChannel(reading);
    const points = channel ? waveformPoints(reading.value) : [];
    if (points.length < 2) return [];
    const setting = (word: string): number => answered(readings, new RegExp(`^:?CHAN[A-Z]*${channel}:${word}[A-Z]*\\?`));
    let perDivision = setting('SCAL'), middle = offsetSign * setting('OFFS');
    if (!(perDivision > 0)) {
      const lowest = Math.min(...points), highest = Math.max(...points);
      perDivision = (highest - lowest) / (DIVISIONS_UP - 2) || 1;
      middle = (highest + lowest) / 2;
      fitted.push(`CH ${channel} SCALED TO FIT`);
    } else if (!Number.isFinite(middle)) middle = 0;
    return [polyline(points, DIVISIONS_UP, (point) => DIVISIONS_UP / 2 - (point - middle) / perDivision, `data-channel="${channel}"`)];
  });
  return traces.length ? picture(DIVISIONS_UP, 'Waveform', traces, fitted) : NOTHING;
}

/** The lowest and highest of a trace, and the divisions that fit it with one division free above and below. */
function fitted(points: number[]): { top: number; perDivision: number } {
  const lowest = Math.min(...points), highest = Math.max(...points);
  const perDivision = (highest - lowest) / (ANALYZER_DIVISIONS - 2) || 1;
  return { top: highest + perDivision, perDivision };
}

/** The frequencies at the left and right edge, when the snapshot has them. */
function edges(readings: Reading[]): string[] {
  const start = headlineValue(readings, /^:?(SENS[A-Z]*\d*:)?FREQ[A-Z]*:STAR[A-Z]*\?/), stop = headlineValue(readings, /^:?(SENS[A-Z]*\d*:)?FREQ[A-Z]*:STOP\?/);
  return start && stop ? [`${shown(start.value, 'Hz')} TO ${shown(stop.value, 'Hz')}`] : [];
}

/**
 * A spectrum analyzer's first trace: the reference level at the top line and the scale the analyzer says for each
 * division (10 with none said, as analyzers start). With no reference level the trace is scaled to fit, and the screen
 * says so. The level unit is the analyzer's own, so none is written.
 */
function spectrumTrace(readings: Reading[]): string {
  const points = readings.filter((reading) => /^:?TRAC[A-Z]*1?:DATA\?/i.test(reading.question)).map((reading) => waveformPoints(reading.value)).find((found) => found.length > 1);
  if (!points) return NOTHING.replace('WAVEFORM', 'TRACE');
  let top = answered(readings, /^:?DISP[A-Z]*:.*RLEV[A-Z]*\?/), perDivision = answered(readings, /^:?DISP[A-Z]*:.*PDIV[A-Z]*\?/);
  const says = edges(readings);
  if (Number.isFinite(top)) {
    if (!(perDivision > 0)) perDivision = 10;
    says.push(`TOP ${shown(String(top), '')}`, `${shown(String(perDivision), '')} / DIV`);
  } else {
    ({ top, perDivision } = fitted(points));
    says.push('SCALED TO FIT', `TOP ${shown(String(Number(top.toPrecision(4))), '')}`, `${shown(String(Number(perDivision.toPrecision(4))), '')} / DIV`);
  }
  return picture(ANALYZER_DIVISIONS, 'Spectrum trace', [polyline(points, ANALYZER_DIVISIONS, (point) => (top - point) / perDivision, 'data-trace="1"')], says);
}

/**
 * A network analyzer's trace of formatted data. A formatted trace has two numbers for each point, the second zero in
 * every format but the polar ones: the first of each pair is drawn. The snapshot has no scale of the analyzer's screen,
 * so the trace is scaled to fit, and the screen says so with its top and its scale.
 */
function networkTrace(readings: Reading[]): string {
  const data = readings.find((reading) => /^:?CALC[A-Z]*\d*(:SEL[A-Z]*)?:DATA(:FDAT[A-Z]*)?\?/i.test(reading.question));
  const numbers = data ? waveformPoints(data.value) : [];
  const points = data && /FDAT/i.test(data.question) ? numbers.filter((_, index) => index % 2 === 0) : numbers;
  if (points.length < 2) return NOTHING.replace('WAVEFORM', 'TRACE');
  const { top, perDivision } = fitted(points);
  const parameter = /S[1-4][1-4]/i.exec(headlineValue(readings, /^:?CALC[A-Z]*\d*:PAR[A-Z]*\d*:(SEL[A-Z]*|DEF[A-Z]*)\?/)?.value ?? '')?.[0].toUpperCase();
  const says = [...(parameter ? [parameter] : []), ...edges(readings), 'SCALED TO FIT', `TOP ${Number(top.toPrecision(4))}`, `${Number(perDivision.toPrecision(4))} / DIV`];
  return picture(ANALYZER_DIVISIONS, 'Network trace', [polyline(points, ANALYZER_DIVISIONS, (point) => (top - point) / perDivision, 'data-trace="1"')], says);
}

/**
 * The digital lines D15 to D0 as lamps: lit for a line that is high now, and marked for a line that had edges. From the
 * answer to `:ACTivity?` of a Keysight mixed signal oscilloscope: two numbers, the edges seen and the levels now, one bit
 * for each line. The captured traces are not drawn: the oscilloscope sends them as bytes, which the lab host does not read.
 */
function logicLevels(readings: Reading[]): string {
  const activity = headlineValue(readings, /^:?ACT[A-Z]*\?/);
  const [edgeBits, levelBits] = (activity?.value ?? '').split(',').map(Number);
  if (!activity || !Number.isFinite(edgeBits) || !Number.isFinite(levelBits)) return '<div class="bench-trace-none">NO LEVELS</div>';
  const lines = Array.from({ length: LOGIC_LINES }, (_, index) => LOGIC_LINES - 1 - index).map((line) => {
    const high = (levelBits! >> line) & 1, moved = (edgeBits! >> line) & 1;
    return `<i data-line="${line}" class="${high ? 'high' : 'low'}${moved ? ' edges' : ''}" title="D${line}: ${high ? 'HIGH' : 'LOW'}${moved ? ', EDGES SEEN' : ''}">D${line}</i>`;
  });
  return `<div class="bench-lines">${lines.join('')}</div><span>LIT: HIGH NOW · UNDERLINED: EDGES SEEN</span>`;
}

/** The kinds whose screen has a picture. */
export const hasPicture = (kind: string): boolean => ['OSCILLOSCOPE', 'SPECTRUM ANALYZER', 'NETWORK ANALYZER', 'LOGIC ANALYZER'].includes(kind);

/** The picture of `kind` from `readings`; `maker` settles which way an oscilloscope's offset moves its trace. */
export function pictureHtml(kind: string, readings: Reading[], maker: string): string {
  if (kind === 'SPECTRUM ANALYZER') return spectrumTrace(readings);
  if (kind === 'NETWORK ANALYZER') return networkTrace(readings);
  if (kind === 'LOGIC ANALYZER') return logicLevels(readings);
  return scopeTrace(readings, /rigol/i.test(maker) ? -1 : 1);
}

/** What stands in the picture's place before anything was read. */
export const emptyPicture = (kind: string): string => pictureHtml(kind, [], '');
