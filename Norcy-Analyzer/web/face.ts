/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The face of the M439 audio analyzer: NORCY's "1120 AUDIO ANALYZER", after the user's photos (plan section 6). One
 * wide module, drawn as one SVG (Scalable Vector Graphics) so it keeps its proportions at any zoom:
 *
 *   the window   dark smoked glass across the top: the NORCY wordmark and the model; the ANALYZER and SOURCE readouts,
 *                red seven-segment digits with their decimal points, the unit lamps beside them (`dB`, `k`, `m`, `V`, `Hz`, `%`:
 *                the one in use lit), KYBD lit while a value is keyed in, and the sweep's STEP
 *   the front    brushed aluminium (fine horizontal grain), black silk-screen, cream keys each with a red lamp lit for
 *                the function in use (SPCL in red): the analyzer keys and the FILTERS (HP/BP, LP), DATA ENTRY, the
 *                source and SWEEP keys with their X AXIS / Y AXIS brackets, ↑ ↓, FLOAT, the INPUT and OUTPUT jacks
 *                (LOW / HIGH), the X-Y recorder (the sweep log) and the LINE switch
 *
 * Every key carries data-norcy-key (its name for Instrument.press); `paint` lights what the instrument holds without
 * drawing the face again.
 *
 * Why a separate file: each module face has its own file. Used by: index.ts.
 */

import { NORCY_EMBLEM, NORCY_LETTERS } from './norcy-logo';
import { UNITS_OF, type Instrument, type Unit } from './instrument';
import { lowPassActs, lowPassInBand } from './measure';

/** The drawing box of the face. */
const WIDTH = 1600, HEIGHT = 455;
/** A key's size. */
const KEY_WIDTH = 44, KEY_HEIGHT = 42;
/** The silk-screen's letters. */
const FONT = `font-family="'Helvetica Neue', Helvetica, Arial, sans-serif"`;

/** The segments of a seven-segment digit lit for each character (a top, b top right, c bottom right, d bottom, e bottom left, f top left, g middle). */
const SEGMENTS: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
  '-': 'g', ' ': '', S: 'afgcd', P: 'abefg', E: 'adefg', r: 'eg', o: 'cdeg', L: 'def', H: 'bcefg', n: 'ceg', u: 'cde', F: 'aefg', C: 'adef',
};

/** Gives one seven-segment digit at `left`, `top`, 34 wide and 56 tall, with its decimal point. */
function digitSvg(left: number, top: number, readout: string, position: number): string {
  const width = 30, height = 54, thickness = 6.4, gap = 1.2, half = height / 2;
  // each segment a long hexagon, its ends pointed
  const horizontal = (horizontalTop: number) => {
    const startHorizontal = left + thickness / 2 + gap, endHorizontal = left + width - thickness / 2 - gap, middle = horizontalTop + thickness / 2;
    return `M${startHorizontal} ${middle}L${startHorizontal + thickness / 2} ${horizontalTop}H${endHorizontal - thickness / 2}L${endHorizontal} ${middle}L${endHorizontal - thickness / 2} ${horizontalTop + thickness}H${startHorizontal + thickness / 2}Z`;
  };
  const vertical = (verticalLeft: number, verticalTop: number) => {
    const startVertical = verticalTop + thickness / 2 + gap, endVertical = verticalTop + half - gap, middle = verticalLeft + thickness / 2;
    return `M${middle} ${startVertical}L${verticalLeft + thickness} ${startVertical + thickness / 2}V${endVertical - thickness / 2}L${middle} ${endVertical}L${verticalLeft} ${endVertical - thickness / 2}V${startVertical + thickness / 2}Z`;
  };
  const paths: Record<string, string> = {
    a: horizontal(top), g: horizontal(top + half - thickness / 2), d: horizontal(top + height - thickness),
    f: vertical(left, top), b: vertical(left + width - thickness, top),
    e: vertical(left, top + half - thickness / 2), c: vertical(left + width - thickness, top + half - thickness / 2),
  };
  return `<g class="norcy-digit" data-readout="${readout}" data-position="${position}" transform="skewX(-5)">${Object.entries(paths).map(([segment, path]) => `<path data-segment="${segment}" d="${path}"/>`).join('')}<circle data-segment="point" cx="${left + width + 4.5}" cy="${top + height - 3}" r="3.4"/></g>`;
}

/** The unit lamps beside a readout, top to bottom, and what lights each. */
const ANNUNCIATORS: [string, string][] = [['dB', 'decibels'], ['k', 'kilo'], ['m', 'milli'], ['V', 'volts'], ['Hz', 'hertz'], ['%', 'percent']];

/** Gives a readout: `count` digits from `left`, its unit lamps right of them and its name under. */
function readoutSvg(name: string, label: string, left: number, count: number, lamps: boolean): string {
  const digits = Array.from({ length: count }, (_, position) => digitSvg(left + position * 42, 46, name, position)).join('');
  const lampColumn = lamps ? ANNUNCIATORS.map(([text, lamp], row) => `<text class="norcy-lamp-text" data-readout-lamp="${name}-${lamp}" x="${left + count * 42 + 14}" y="${53 + row * 10}" font-size="9" ${FONT} font-weight="700">${text}</text>`).join('') : '';
  return `${digits}${lampColumn}<text x="${left + (count * 42) / 2}" y="122" text-anchor="middle" font-size="11" letter-spacing="3" fill="#d6d8db" ${FONT} font-weight="600">${label}</text>`;
}

/** Gives a cream key at `left`, `top` with its legend (two lines split by |), a red lamp when `lamp`. */
function keySvg(key: string, left: number, top: number, legend: string, title: string, lamp = true, red = false): string {
  const lines = legend.split('|');
  const lineHeight = 10;
  const textTop = top + (lamp ? 29 : 25) - ((lines.length - 1) * lineHeight) / 2;
  const legendSvg = lines.map((line, lineIndex) => `<text x="${left + KEY_WIDTH / 2}" y="${textTop + lineIndex * lineHeight}" text-anchor="middle" font-size="${/^[↑↓]$/.test(line) ? 18 : lines.length > 1 || line.length > 4 ? 8.6 : 10}" ${FONT} font-weight="600" fill="${red ? '#b3141c' : '#1a1a1a'}">${line}</text>`).join('');
  return `<g class="norcy-key" data-norcy-key="${key}" role="button" tabindex="0" aria-label="${title}"><title>${title}</title>
    <rect class="norcy-key-well" x="${left - 1.5}" y="${top - 1.5}" width="${KEY_WIDTH + 3}" height="${KEY_HEIGHT + 3}" rx="2.5"/>
    <rect class="norcy-key-cap" x="${left}" y="${top}" width="${KEY_WIDTH}" height="${KEY_HEIGHT}" rx="2" fill="url(#norcyKeyCream)"/>
    <rect x="${left + 1}" y="${top + 1}" width="${KEY_WIDTH - 2}" height="5" rx="1.5" fill="#fffdf6" opacity="0.7"/>
    ${lamp ? `<circle class="norcy-led" data-led="${key}" cx="${left + KEY_WIDTH / 2}" cy="${top + 10}" r="3.3"/>` : ''}${legendSvg}</g>`;
}

/** Gives a bracket under keys from `startHorizontal` to `endHorizontal` with `label` in its middle (the photo's ⌊ HP/BP ⌋ lines). */
function bracketSvg(startHorizontal: number, endHorizontal: number, vertical: number, label: string): string {
  const middle = (startHorizontal + endHorizontal) / 2, half = label.length * 3.6 + 6;
  return `<path d="M${startHorizontal} ${vertical - 4}V${vertical}H${middle - half}M${middle + half} ${vertical}H${endHorizontal}V${vertical - 4}" fill="none" stroke="#161616" stroke-width="1.2"/><text x="${middle}" y="${vertical + 3.5}" text-anchor="middle" font-size="9.5" letter-spacing="1.5" ${FONT} font-weight="600" fill="#161616">${label}</text>`;
}

/** Gives a title over a row of keys with a line either side (FILTERS, SWEEP, DATA ENTRY). */
function headingSvg(startHorizontal: number, endHorizontal: number, vertical: number, label: string): string {
  const middle = (startHorizontal + endHorizontal) / 2, half = label.length * 3.8 + 8;
  return `<path d="M${startHorizontal} ${vertical + 4}V${vertical}H${middle - half}M${middle + half} ${vertical}H${endHorizontal}V${vertical + 4}" fill="none" stroke="#161616" stroke-width="1.2"/><text x="${middle}" y="${vertical + 3.5}" text-anchor="middle" font-size="9.5" letter-spacing="1.8" ${FONT} font-weight="600" fill="#161616">${label}</text>`;
}

/** Gives a BNC (bayonet) jack at `centreHorizontal`, `centreVertical`: a click on it picks what it carries (data-norcy-key). */
function jackSvg(key: string, centreHorizontal: number, centreVertical: number, title: string): string {
  return `<g class="norcy-jack" data-norcy-key="${key}" role="button" tabindex="0" aria-label="${title}"><title>${title}</title>
    <circle cx="${centreHorizontal}" cy="${centreVertical}" r="19" fill="url(#norcyNickel)" stroke="#55585c" stroke-width="1"/>
    <circle cx="${centreHorizontal}" cy="${centreVertical}" r="13" fill="#2b2d30" stroke="#8d9196" stroke-width="2"/>
    <circle cx="${centreHorizontal}" cy="${centreVertical}" r="7" fill="#e8dcae"/><circle cx="${centreHorizontal}" cy="${centreVertical}" r="2.6" fill="#2b2d30"/>
    <rect x="${centreHorizontal - 21}" y="${centreVertical - 3}" width="4" height="6" fill="#7a7e83"/><rect x="${centreHorizontal + 17}" y="${centreVertical - 3}" width="4" height="6" fill="#7a7e83"/>
    <text class="norcy-jack-pick" data-jack="${key}" x="${centreHorizontal}" y="${centreVertical + 34}" text-anchor="middle" font-size="8.5" letter-spacing="0.6" ${FONT} font-weight="700" fill="#161616"></text></g>`;
}

/** The ground sign and the binding post beside a pair of jacks. */
function groundSvg(left: number, centreVertical: number): string {
  return `<path d="M${left} ${centreVertical - 9}V${centreVertical}M${left - 9} ${centreVertical}H${left + 9}M${left - 6} ${centreVertical}l-4 6M${left} ${centreVertical}l-4 6M${left + 6} ${centreVertical}l-4 6" fill="none" stroke="#161616" stroke-width="1.3"/>
    <circle cx="${left + 36}" cy="${centreVertical}" r="12" fill="url(#norcyNickel)" stroke="#606368"/><circle cx="${left + 36}" cy="${centreVertical}" r="7" fill="none" stroke="#6d7176" stroke-dasharray="2 1.4" stroke-width="3"/>`;
}

/** The warning triangle beside the jacks. */
const warningSvg = (left: number, centreVertical: number) => `<path d="M${left} ${centreVertical + 8}L${left + 9} ${centreVertical - 8}L${left + 18} ${centreVertical + 8}Z" fill="none" stroke="#161616" stroke-width="1.4"/><text x="${left + 9}" y="${centreVertical + 6}" text-anchor="middle" font-size="10" font-weight="800" ${FONT} fill="#161616">!</text>`;

/** A pseudo-random number from `seed` (the grain of the aluminium is the same at every draw). */
function grainOf(seed: number): () => number {
  let state = seed;
  return () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
}

/** The brushed aluminium: a satin silver with fine horizontal grain, as a pattern. */
function aluminiumDefinitions(): string {
  const random = grainOf(4483);
  const lines = Array.from({ length: 90 }, () => {
    const vertical = (random() * 60).toFixed(1), start = (random() * 700 - 100).toFixed(0), length = (200 + random() * 700).toFixed(0);
    const light = random() > 0.5;
    return `<rect x="${start}" y="${vertical}" width="${length}" height="${(0.4 + random() * 0.8).toFixed(2)}" fill="${light ? '#ffffff' : '#3a3f44'}" opacity="${(0.05 + random() * 0.12).toFixed(3)}"/>`;
  }).join('');
  return `<linearGradient id="norcySatin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3e6e9"/><stop offset="0.35" stop-color="#cfd3d7"/><stop offset="0.7" stop-color="#c4c8cd"/><stop offset="1" stop-color="#b6bbc0"/></linearGradient>
    <linearGradient id="norcySheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.3" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.55" stop-color="#fff" stop-opacity="0"/><stop offset="0.8" stop-color="#fff" stop-opacity="0.1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <pattern id="norcyGrain" width="600" height="60" patternUnits="userSpaceOnUse">${lines}</pattern>
    <linearGradient id="norcySmoke" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1718"/><stop offset="0.5" stop-color="#0d0909"/><stop offset="1" stop-color="#151011"/></linearGradient>
    <linearGradient id="norcyKeyCream" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f2e6"/><stop offset="0.6" stop-color="#ebe5d4"/><stop offset="1" stop-color="#d6cfbb"/></linearGradient>
    <radialGradient id="norcyNickel"><stop offset="0" stop-color="#f1f2f3"/><stop offset="0.7" stop-color="#b9bdc2"/><stop offset="1" stop-color="#8a8f95"/></radialGradient>
    <radialGradient id="norcyGlow"><stop offset="0" stop-color="#ff5a3c" stop-opacity="0.85"/><stop offset="1" stop-color="#ff2a1f" stop-opacity="0"/></radialGradient>`;
}

/** The NORCY wordmark in the window: the emblem and the letters (norcy-logo.ts), at `left`, `top`, `scale`. */
function wordmarkSvg(left: number, top: number, scale: number): string {
  return `<g transform="translate(${left} ${top}) scale(${scale})" aria-label="NORCY"><g>${NORCY_EMBLEM('norcyFaceEmblemCut', '#d0232d')}</g><g transform="translate(76 0)" fill="#e9ebee" fill-rule="evenodd">${NORCY_LETTERS}</g></g>`;
}

/** Gives the face's SVG: every key, lamp and readout; `paint` lights them. */
export function faceSvg(): string {
  const analyzerLeft = 125, keyStep = 46;
  const analyzerKeys: [string, string, string][] = [
    ['analyzer-frequency', 'FREQ', 'FREQ: the frequency of the input'], ['analyzer-level', 'LEVEL', 'LEVEL: the input in volts or dBu'],
    ['distortion', 'DIST', 'DIST: THD+N (total harmonic distortion plus noise), % or dB'], ['sinad', 'SINAD', 'SINAD (signal to noise and distortion), dB'],
    ['signal-to-noise', 'S/N', 'S/N (signal to noise): the fundamental over what is left without it and its harmonics, dB'], ['ratio', 'RATIO', 'RATIO: holds the level now as 0 dB, then reads against it (dB or %)'],
  ];
  const filterKeys: [string, string, string][] = [
    ['high-pass-400', '400', 'HP: the 400 hertz high pass (hum out of a distortion reading)'], ['band-pass', '22–22k', 'BP: the 22 hertz to 22 kilohertz band pass'],
    ['low-pass-30', '30', 'LP 30 kilohertz (greyed while it is above the band of the flow measured)'], ['low-pass-80', '80', 'LP 80 kilohertz (greyed while it is above the band of the flow measured)'],
    ['low-pass-220', '220', 'LP 220 kilohertz (greyed while it is above the band of the flow measured)'], ['direct-coupled', 'DC', 'DC: lit, direct coupled (the constant part kept); out, AC coupled'],
  ];
  const keypad: [string, string, string][][] = [
    [['digit-7', '7', '7'], ['digit-8', '8', '8'], ['digit-9', '9', '9'], ['volts', 'V', 'V: volts (ends a level; picks volts for LEVEL)'], ['kilohertz', 'kHz', 'kHz: ends a frequency in kilohertz']],
    [['digit-4', '4', '4'], ['digit-5', '5', '5'], ['digit-6', '6', '6'], ['millivolts', 'mV', 'mV: ends a level in millivolts'], ['hertz', 'Hz', 'Hz: ends a frequency in hertz']],
    [['digit-1', '1', '1'], ['digit-2', '2', '2'], ['digit-3', '3', '3'], ['percent', '%', '%: ends a FREQ STEP in percent; picks % for DIST and RATIO'], ['clear', 'CLR', 'CLR: drops what is keyed']],
    [['digit-0', '0', '0'], ['point', '•', 'decimal point'], ['minus', '—', 'minus'], ['decibels', 'dB', 'dB: ends a level in dBu or a step in dB; picks dB for the analyzer'], ['enter', 'ENTER', 'ENTER: ends what is keyed in the field’s own unit']],
  ];
  const sourceKeys: [string, string, string, boolean?][] = [
    ['source-frequency', 'FREQ', 'FREQ: the source frequency (key it in, or ↑ ↓ by FREQ STEP)'], ['frequency-step', 'FREQ|STEP', 'FREQ STEP: the ↑ ↓ step of FREQ, in hertz or %'],
    ['source-level', 'LEVEL', 'LEVEL: the source level, in V, mV or dBu'], ['level-step', 'LEVEL|STEP', 'LEVEL STEP: the ↑ ↓ step of LEVEL, in dB'],
    ['special', 'SPCL', 'SPCL (special): 0 ENTER source off · 1 ENTER source on · 2 ENTER clears the sweep log', true],
  ];
  const sweepKeys: [string, string, string][] = [
    ['sweep', 'SWEEP', 'SWEEP: steps the source from START to STOP and logs the analyzer (push again to stop)'], ['start', 'START', 'START: the sweep’s first frequency (X AXIS)'],
    ['stop', 'STOP', 'STOP: the sweep’s last frequency (X AXIS)'], ['low', 'LOW', 'LOW: the bottom of the plot, dB (Y AXIS)'], ['high', 'HIGH', 'HIGH: the top of the plot, dB (Y AXIS)'],
  ];
  const keypadLeft = 493, sourceLeft = 812;
  const screws = [[26, 152], [1574, 152], [26, 440], [1574, 440]].map(([centreHorizontal, centreVertical]) => `<circle cx="${centreHorizontal}" cy="${centreVertical}" r="5.5" fill="url(#norcyNickel)" stroke="#6b7076"/><path d="M${centreHorizontal - 3.5} ${centreVertical}H${centreHorizontal + 3.5}" stroke="#4a4e53" stroke-width="1.3"/>`).join('');
  return `<svg class="norcy-svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="group" aria-label="NORCY 1120 audio analyzer">
    <defs>${aluminiumDefinitions()}</defs>
    <rect x="0" y="0" width="${WIDTH}" height="${HEIGHT}" rx="6" fill="url(#norcySatin)"/>
    <rect x="0" y="0" width="${WIDTH}" height="${HEIGHT}" rx="6" fill="url(#norcyGrain)"/>
    <rect x="0" y="0" width="${WIDTH}" height="${HEIGHT}" rx="6" fill="url(#norcySheen)"/>
    <rect x="1" y="1" width="${WIDTH - 2}" height="${HEIGHT - 2}" rx="6" fill="none" stroke="#8c9196" stroke-width="2"/>
    <rect x="6" y="138" width="${WIDTH - 12}" height="2" fill="#f7f8f9" opacity="0.7"/>
    ${screws}
    <g class="norcy-window">
      <rect x="10" y="8" width="${WIDTH - 20}" height="124" rx="3" fill="url(#norcySmoke)" stroke="#060404" stroke-width="2"/>
      <rect x="12" y="10" width="${WIDTH - 24}" height="10" fill="#fff" opacity="0.035"/>
      ${wordmarkSvg(26, 16, 0.27)}
      <text x="184" y="31" font-size="14.5" letter-spacing="1.6" fill="#d9dbde" ${FONT} font-weight="500">1120 AUDIO ANALYZER</text>
      <g class="norcy-readouts">
        ${readoutSvg('analyzer', 'ANALYZER', 190, 5, true)}
        ${readoutSvg('source', 'SOURCE', 838, 5, true)}
        <text class="norcy-lamp-text" data-readout-lamp="source-keyboard" x="1100" y="104" font-size="10" letter-spacing="1" ${FONT} font-weight="700">KYBD</text>
        ${readoutSvg('step', 'STEP', 1404, 2, false)}
      </g>
    </g>
    <g class="norcy-panel">
      ${analyzerKeys.map(([key, legend, title], index) => keySvg(key, analyzerLeft + index * keyStep, 168, legend, title)).join('')}
      ${headingSvg(analyzerLeft, analyzerLeft + 5 * keyStep + KEY_WIDTH, 225, 'FILTERS')}
      ${filterKeys.map(([key, legend, title], index) => keySvg(key, analyzerLeft + index * keyStep, 236, legend, title)).join('')}
      ${bracketSvg(analyzerLeft, analyzerLeft + keyStep + KEY_WIDTH, 292, 'HP/BP')}
      ${bracketSvg(analyzerLeft + 2 * keyStep, analyzerLeft + 5 * keyStep + KEY_WIDTH, 292, 'LP')}
      ${keySvg('float', 150, 362, 'FLOAT', 'FLOAT: lit, the input floats off ground and reads LEFT minus RIGHT (balanced)')}
      ${groundSvg(222, 394)}
      <text x="366" y="344" text-anchor="middle" font-size="12" letter-spacing="1" ${FONT} font-weight="600" fill="#161616">INPUT</text>
      <text x="333" y="362" text-anchor="middle" font-size="9.5" ${FONT} font-weight="600" fill="#161616">LOW</text>
      <text x="400" y="362" text-anchor="middle" font-size="9.5" ${FONT} font-weight="600" fill="#161616">HIGH</text>
      ${jackSvg('input-low', 333, 394, 'INPUT LOW: the channel measured, LEFT or RIGHT (with FLOAT: LEFT minus RIGHT)')}
      ${jackSvg('input-high', 400, 394, 'INPUT HIGH: what is measured, the SOURCE looped back or the flow the XTM METERS read')}
      ${warningSvg(438, 394)}
      ${headingSvg(keypadLeft, keypadLeft + 4 * keyStep + KEY_WIDTH, 172, 'DATA ENTRY')}
      ${keypad.map((row, rowIndex) => row.map(([key, legend, title], columnIndex) => keySvg(key, keypadLeft + columnIndex * keyStep, 186 + rowIndex * 46, legend, title, false)).join('')).join('')}
      ${sourceKeys.map(([key, legend, title, red], index) => keySvg(key, sourceLeft + index * keyStep, 168, legend, title, true, !!red)).join('')}
      ${headingSvg(sourceLeft, sourceLeft + 4 * keyStep + KEY_WIDTH, 225, 'SWEEP')}
      ${sweepKeys.map(([key, legend, title], index) => keySvg(key, sourceLeft + index * keyStep, 236, legend, title)).join('')}
      ${bracketSvg(sourceLeft + keyStep, sourceLeft + 2 * keyStep + KEY_WIDTH, 292, 'X AXIS')}
      ${bracketSvg(sourceLeft + 3 * keyStep, sourceLeft + 4 * keyStep + KEY_WIDTH, 292, 'Y AXIS')}
      <g class="norcy-output-lamp"><rect x="812" y="380" width="28" height="28" rx="2" fill="#1b1c1e" stroke="#555a60"/><rect class="norcy-output-lens" x="818" y="386" width="16" height="16" rx="1.5"/></g>
      ${groundSvg(878, 394)}
      <text x="1018" y="344" text-anchor="middle" font-size="12" letter-spacing="1" ${FONT} font-weight="600" fill="#161616">OUTPUT</text>
      <text x="985" y="362" text-anchor="middle" font-size="9.5" ${FONT} font-weight="600" fill="#161616">LOW</text>
      <text x="1052" y="362" text-anchor="middle" font-size="9.5" ${FONT} font-weight="600" fill="#161616">HIGH</text>
      ${jackSvg('output-low', 985, 394, 'OUTPUT LOW: the source’s channels, BOTH, LEFT or RIGHT')}
      ${jackSvg('output-high', 1052, 394, 'OUTPUT HIGH: the source to this browser’s speakers, OFF or SPEAKERS (the red lamp lit)')}
      ${warningSvg(1090, 394)}
      ${keySvg('up', 1192, 168, '↑', '↑: steps the field the SOURCE shows up by its step', false)}
      ${keySvg('down', 1238, 168, '↓', '↓: steps the field the SOURCE shows down by its step', false)}
      <g class="norcy-plate">
        <rect x="1168" y="250" width="138" height="104" rx="3" fill="#8d9298" stroke="#5f6469"/>
        <rect x="1173" y="255" width="128" height="94" rx="2" fill="none" stroke="#c9cdd1" stroke-width="0.8"/>
        <text x="1237" y="276" text-anchor="middle" font-size="13" letter-spacing="1.5" ${FONT} font-weight="800" fill="#f2f3f4">NORCY</text>
        <text x="1237" y="292" text-anchor="middle" font-size="8.5" letter-spacing="1" ${FONT} fill="#eef0f2">MODEL 1120</text>
        <text x="1237" y="304" text-anchor="middle" font-size="8.5" letter-spacing="1" ${FONT} fill="#eef0f2">AUDIO ANALYZER</text>
        <text x="1237" y="324" text-anchor="middle" font-size="7" letter-spacing="0.8" ${FONT} fill="#e3e6e9">WARD-BECK M439</text>
        <text x="1237" y="338" text-anchor="middle" font-size="7" letter-spacing="0.8" ${FONT} fill="#e3e6e9">MADE IN CANADA</text>
      </g>
      <g class="norcy-recorder" role="img" aria-label="X-Y recorder: the sweep log">
        <title>X-Y RECORDER: the sweep log, the analyzer reading (in dB) against the source frequency, START to STOP across, LOW to HIGH up</title>
        <text x="1462" y="162" text-anchor="middle" font-size="9.5" letter-spacing="1.8" ${FONT} font-weight="600" fill="#161616">X-Y RECORDER</text>
        <rect x="1342" y="168" width="240" height="176" rx="2" fill="#f4f1e6" stroke="#4c5054"/>
        <g class="norcy-plot"></g>
      </g>
      <text x="1462" y="370" text-anchor="middle" font-size="12" letter-spacing="1" ${FONT} font-weight="600" fill="#161616">LINE</text>
      <text x="1398" y="400" text-anchor="end" font-size="10" ${FONT} font-weight="600" fill="#161616">OFF</text>
      <text x="1526" y="400" font-size="10" ${FONT} font-weight="600" fill="#161616">ON</text>
      <g class="norcy-line" data-norcy-key="line" role="button" tabindex="0" aria-label="LINE: power on or off"><title>LINE: power on or off</title>
        <rect x="1406" y="379" width="112" height="30" rx="3" fill="#2a2c2f" stroke="#111"/>
        <rect class="norcy-line-rocker" x="1410" y="382" width="54" height="24" rx="2" fill="url(#norcyKeyCream)" stroke="#8f8a7c"/>
      </g>
    </g>
  </svg>`;
}

/** Gives the text a readout shows for `value` in `unit` and the lamps to light: four significant digits, at most five places. */
export function readoutText(value: number, unit: Unit): { text: string; lamps: string[] } {
  const fixed = (number: number, places: number) => number.toFixed(places);
  const significant = (number: number) => {
    const magnitude = Math.abs(number);
    return magnitude >= 1000 ? fixed(number, 0) : magnitude >= 100 ? fixed(number, 1) : magnitude >= 10 ? fixed(number, 2) : fixed(number, 3);
  };
  switch (unit) {
    case 'volts': return value >= 1 ? { text: significant(value), lamps: ['volts'] } : { text: significant(value * 1000), lamps: ['milli', 'volts'] };
    case 'decibels': return { text: Math.abs(value) >= 100 ? fixed(value, 1) : fixed(value, 2), lamps: ['decibels'] };
    case 'percent': return { text: value >= 1000 ? fixed(value, 0) : significant(value), lamps: ['percent'] };
    case 'hertz': return value >= 1000 ? { text: significant(value / 1000), lamps: ['kilo', 'hertz'] } : { text: fixed(value, 1), lamps: ['hertz'] };
    default: return { text: String(Math.round(value)), lamps: [] };
  }
}

/** Lights a readout's digits with `text` (right-aligned; a '.' lights the point of the digit before it). */
function paintDigits(svg: SVGSVGElement, readout: string, text: string): void {
  const digits = [...svg.querySelectorAll<SVGGElement>(`.norcy-digit[data-readout="${readout}"]`)];
  const cells: { character: string; point: boolean }[] = [];
  for (const character of text) {
    if (character === '.' && cells.length && !cells[cells.length - 1].point) cells[cells.length - 1].point = true;
    else cells.push({ character, point: false });
  }
  const shown = cells.slice(-digits.length);
  const offset = digits.length - shown.length;
  digits.forEach((digit, position) => {
    const cell = position >= offset ? shown[position - offset] : { character: ' ', point: false };
    const lit = SEGMENTS[cell.character] ?? '';
    digit.querySelectorAll<SVGElement>('[data-segment]').forEach((segment) => {
      const name = segment.dataset.segment!;
      segment.classList.toggle('on', name === 'point' ? cell.point : lit.includes(name));
    });
  });
}

/** Lights the unit lamps of a readout. */
function paintLamps(svg: SVGSVGElement, readout: string, lamps: string[]): void {
  for (const [, lamp] of ANNUNCIATORS) svg.querySelector(`[data-readout-lamp="${readout}-${lamp}"]`)?.classList.toggle('on', lamps.includes(lamp));
}

/** Gives the keyed text as a readout shows it (5 places). */
const keyedText = (text: string) => (text || '0');

/** The keys lit for each state (the LED in each key). */
function litKeys(instrument: Instrument): Set<string> {
  const lit = new Set<string>();
  const analyzerKeyOf: Record<string, string> = { frequency: 'analyzer-frequency', level: 'analyzer-level', distortion: 'distortion', sinad: 'sinad', signalToNoise: 'signal-to-noise', ratio: 'ratio' };
  lit.add(analyzerKeyOf[instrument.analyzerFunction]);
  if (instrument.filters.highOrBand === 'high400') lit.add('high-pass-400');
  if (instrument.filters.highOrBand === 'band') lit.add('band-pass');
  if (lowPassActs(instrument.filters, instrument.readingRate)) lit.add(`low-pass-${instrument.filters.lowPassKilohertz}`);
  if (instrument.filters.directCoupled) lit.add('direct-coupled');
  const sourceKeyOf: Record<string, string> = { frequency: 'source-frequency', frequencyStep: 'frequency-step', level: 'source-level', levelStep: 'level-step', special: 'special', sweepStart: 'start', sweepStop: 'stop', plotLow: 'low', plotHigh: 'high' };
  lit.add(sourceKeyOf[instrument.sourceField]);
  if (instrument.sweeping) lit.add('sweep');
  if (instrument.float) lit.add('float');
  return lit;
}

/** Draws the sweep log on the X-Y recorder: log frequency across (START … STOP), decibels up (LOW … HIGH). */
function plotSvg(instrument: Instrument): string {
  const left = 1342, top = 168, width = 240, height = 176;
  const low = Math.min(instrument.sweepStartHertz, instrument.sweepStopHertz), high = Math.max(instrument.sweepStartHertz, instrument.sweepStopHertz);
  const bottomDecibels = Math.min(instrument.plotLowDecibels, instrument.plotHighDecibels), topDecibels = Math.max(instrument.plotLowDecibels, instrument.plotHighDecibels);
  const horizontalOf = (hertz: number) => left + 8 + ((Math.log10(hertz / low) / Math.max(1e-6, Math.log10(high / low))) * (width - 16));
  const verticalOf = (decibels: number) => top + 8 + (1 - Math.min(1, Math.max(0, (decibels - bottomDecibels) / Math.max(1e-6, topDecibels - bottomDecibels)))) * (height - 22);
  let grid = '';
  for (let decade = 10 ** Math.ceil(Math.log10(low)); decade <= high; decade *= 10) {
    const horizontal = horizontalOf(decade).toFixed(1);
    grid += `<line x1="${horizontal}" x2="${horizontal}" y1="${top + 6}" y2="${top + height - 14}" stroke="#c9b9a0" stroke-width="0.7"/><text x="${horizontal}" y="${top + height - 4}" text-anchor="middle" font-size="7" ${FONT} fill="#55493a">${decade >= 1000 ? `${decade / 1000}k` : decade}</text>`;
  }
  for (let row = 0; row <= 4; row++) {
    const decibels = bottomDecibels + (row / 4) * (topDecibels - bottomDecibels), vertical = verticalOf(decibels).toFixed(1);
    grid += `<line x1="${left + 6}" x2="${left + width - 6}" y1="${vertical}" y2="${vertical}" stroke="#d9cbb3" stroke-width="0.6"/>`;
  }
  grid += `<text x="${left + 4}" y="${top + 14}" font-size="7" ${FONT} fill="#55493a">${topDecibels.toFixed(0)} dB</text><text x="${left + 4}" y="${top + height - 16}" font-size="7" ${FONT} fill="#55493a">${bottomDecibels.toFixed(0)}</text>`;
  const points = instrument.sweepLog.filter((point) => point.plotDecibels !== null);
  const trace = points.length > 1 ? `<polyline points="${points.map((point) => `${horizontalOf(point.frequencyHertz).toFixed(1)},${verticalOf(point.plotDecibels!).toFixed(1)}`).join(' ')}" fill="none" stroke="#b3141c" stroke-width="1.6"/>` : '';
  const dots = points.map((point) => `<circle cx="${horizontalOf(point.frequencyHertz).toFixed(1)}" cy="${verticalOf(point.plotDecibels!).toFixed(1)}" r="1.6" fill="#b3141c"><title>${point.frequencyHertz.toFixed(1)} Hz: ${point.value.toFixed(3)} ${UNIT_SYMBOL[point.unit]}</title></circle>`).join('');
  const empty = instrument.sweepLog.length ? '' : `<text x="${left + width / 2}" y="${top + height / 2}" text-anchor="middle" font-size="8.5" ${FONT} fill="#8a7d6a">PUSH SWEEP</text>`;
  return grid + trace + dots + empty;
}

/** The symbol of each unit, as the silk-screen writes it. */
const UNIT_SYMBOL: Record<Unit, string> = { volts: 'V', decibels: 'dB', percent: '%', hertz: 'Hz', none: '' };

/** What the plot was drawn from (it is drawn again only when that changes). */
const plottedFrom = new WeakMap<SVGSVGElement, string>();

/** Lights the face from the instrument: digits, unit lamps, KYBD, the key lamps, the jacks' picks, the plot, LINE. */
export function paint(svg: SVGSVGElement, instrument: Instrument): void {
  const on = instrument.lineOn;
  svg.classList.toggle('norcy-off', !on);
  // ANALYZER
  const shown = on ? instrument.analyzerValue() : null;
  if (shown) {
    const { text, lamps } = readoutText(shown.value, shown.unit);
    paintDigits(svg, 'analyzer', text);
    paintLamps(svg, 'analyzer', lamps);
  } else {
    paintDigits(svg, 'analyzer', on ? '----' : '');
    paintLamps(svg, 'analyzer', on ? [UNITS_OF[instrument.analyzerFunction].includes(instrument.unitOf[instrument.analyzerFunction]) ? lampOf(instrument.unitOf[instrument.analyzerFunction]) : ''] : []);
  }
  // SOURCE: what is keyed, else the field picked
  if (!on) { paintDigits(svg, 'source', ''); paintLamps(svg, 'source', []); } else if (instrument.keying !== null) {
    paintDigits(svg, 'source', keyedText(instrument.keying));
    paintLamps(svg, 'source', []);
  } else if (instrument.sourceField === 'special') {
    paintDigits(svg, 'source', `SP ${instrument.sourceOn ? 1 : 0}`);
    paintLamps(svg, 'source', []);
  } else {
    const { value, unit } = instrument.sourceValue();
    const { text, lamps } = readoutText(value, unit);
    paintDigits(svg, 'source', text);
    paintLamps(svg, 'source', lamps);
  }
  svg.querySelector('[data-readout-lamp="source-keyboard"]')?.classList.toggle('on', on && instrument.keying !== null);
  paintDigits(svg, 'step', on && (instrument.sweeping || instrument.sweepLog.length) ? String(instrument.sweeping ? instrument.sweepStep : instrument.sweepLog.length).slice(-2) : '');
  // the lamps in the keys
  const lit = on ? litKeys(instrument) : new Set<string>();
  svg.querySelectorAll<SVGCircleElement>('.norcy-led').forEach((lamp) => lamp.classList.toggle('on', lit.has(lamp.dataset.led!)));
  // a low pass above the band of the flow measured cannot act: its key is greyed
  for (const kilohertz of [30, 80, 220]) {
    const key = svg.querySelector(`[data-norcy-key="low-pass-${kilohertz}"]`);
    const dead = !lowPassInBand(kilohertz, instrument.readingRate);
    key?.classList.toggle('norcy-dead', dead);
    key?.setAttribute('aria-disabled', String(dead));
  }
  // the jacks say what they carry
  const picks: Record<string, string> = {
    'input-high': instrument.input === 'source' ? 'SOURCE' : 'METERS',
    'input-low': instrument.float ? 'L − R' : instrument.inputChannel === 'left' ? 'LEFT' : 'RIGHT',
    'output-high': instrument.output === 'speakers' ? 'SPEAKERS' : 'OFF',
    'output-low': instrument.outputChannels.toUpperCase(),
  };
  svg.querySelectorAll<SVGTextElement>('.norcy-jack-pick').forEach((label) => { const text = picks[label.dataset.jack!] ?? ''; if (label.textContent !== text) label.textContent = text; });
  svg.querySelector('.norcy-output-lens')?.classList.toggle('on', on && instrument.output === 'speakers' && instrument.sourceOn);
  svg.querySelector('.norcy-line-rocker')?.setAttribute('x', on ? '1460' : '1410');
  // the X-Y recorder
  const plotKey = JSON.stringify([instrument.sweepLog.length, instrument.sweepStartHertz, instrument.sweepStopHertz, instrument.plotLowDecibels, instrument.plotHighDecibels, instrument.sweepLog.at(-1)?.value]);
  if (plottedFrom.get(svg) !== plotKey) {
    plottedFrom.set(svg, plotKey);
    const plot = svg.querySelector('.norcy-plot');
    if (plot) plot.innerHTML = plotSvg(instrument);
  }
  // the readout's title says why it is blank
  svg.querySelector('.norcy-window')?.setAttribute('data-idle', on ? instrument.idleReason : 'LINE OFF');
}

/** The unit lamp named for a unit. */
const lampOf = (unit: Unit) => ({ volts: 'volts', decibels: 'decibels', percent: 'percent', hertz: 'hertz', none: '' }[unit]);
