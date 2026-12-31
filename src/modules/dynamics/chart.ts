/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The dynamics chart of a circuit board, one for every compressor, limiter, expander, gate and leveler:
 *
 *   the curve      input level against output level, from the module's own settings (laws.ts)
 *   the point      what the detector hears now, and the output after what the module takes off now
 *   the meter      gain reduction: a compressor or limiter lights upward from 0, an expander or gate downward
 *   the sidechain  the filters before the detector (sidechain.ts), and the keys of the Audio Tap's two bands
 *
 * With no Tap, no source or no signal it draws the curve and says which: it never makes up a level.
 *
 * It draws nothing by itself: the board calls `paintDynamics` only while it is on screen (module-board.ts
 * shownFrames), and a part is written only when its number changed.
 *
 * Why a separate file: it is one component for all dynamics modules; it loads with the board, on the first hold.
 * Used by: deep-panel.ts.
 */
import '../../../css/components/dynamics-chart.css';
import { curvePath, dynamicsLaw, dynamicsReading, plotAcross, plotUp, PLOT_SIZE as SIZE, type Bar, type DynamicsLaw, type LiveModule, type Reading, type Settings } from './laws';
import { BAND_SHAPES, bandFilter, filterDecibels, ownFilter, type Sidechain } from './sidechain';
import { escapeMarkup } from '../../core/escape-markup';

/** The height of the gain reduction meter and of the sidechain plot. */
const SIDE_WIDTH = 480, SIDE_HEIGHT = 96;
/** The most decibels up and down on the sidechain plot. */
const SIDE_DECIBELS = 24;
const FREQUENCIES = Array.from({ length: 121 }, (_, point) => 20 * 1000 ** (point / 120));

const clamp = (value: number, lowest: number, highest: number) => Math.min(highest, Math.max(lowest, value));
const path = (points: [number, number][]) => points.map(([across, up], index) => `${index ? 'L' : 'M'}${across.toFixed(1)} ${up.toFixed(1)}`).join('');

/** Gives the transfer plot: grid, unity line, thresholds, curves and the operating point (hidden until there is a reading). */
function transferSvg(law: DynamicsLaw): string {
  const step = 12, levels = Array.from({ length: Math.floor((law.top - law.floor) / step) + 1 }, (_, index) => law.top - index * step);
  const grid = levels.map((level) => {
    const across = plotAcross(law, level), up = plotUp(law, level);
    return `<line x1="${across}" y1="0" x2="${across}" y2="${SIZE}"/><line x1="0" y1="${up}" x2="${SIZE}" y2="${up}"/>`
      + `${level > law.floor ? `<text x="${across - 2}" y="${SIZE - 3}" text-anchor="end">${level}</text><text x="3" y="${up + 11}">${level}</text>` : ''}`;
  }).join('');
  const marks = law.marks.map((mark) => `<line class="dyn-mark" x1="${plotAcross(law, mark.level)}" y1="0" x2="${plotAcross(law, mark.level)}" y2="${SIZE}"/><text class="dyn-mark-name" x="${plotAcross(law, mark.level) + 2}" y="10">${escapeMarkup(mark.label)}</text>`).join('');
  return `<svg class="dyn-transfer" viewBox="0 0 ${SIZE} ${SIZE}" role="img" aria-label="transfer curve, ${law.axis} in against out">
    <g class="dyn-grid">${grid}<line class="dyn-unity" x1="0" y1="${SIZE}" x2="${SIZE}" y2="0"/></g>${marks}
    ${law.curves.map((curve, index) => `<path class="dyn-line dyn-line-${index}" d="${curvePath(law, curve.output)}"><title>${escapeMarkup(curve.label)}</title></path>`).join('')}
    <g class="dyn-point" data-dyn-point visibility="hidden"><line class="dyn-cross" data-dyn-cross="x" y1="0" y2="${SIZE}"/><line class="dyn-cross" data-dyn-cross="y" x1="0" x2="${SIZE}"/><circle r="5"/></g></svg>`;
}

/** The top and the middle of the gain reduction meter, and the length of each half. */
const METER_MIDDLE = 120, METER_LENGTH = 106;

/** Gives the meter's scale; its bars come with the first reading. */
function meterSvg(law: DynamicsLaw): string {
  const ticks = [0, 1, 2, 3, 4].map((part) => (part * law.meterRange) / 4);
  const marks = ticks.flatMap((decibels) => (decibels ? [-1, 1] : [1]).map((side) => {
    const up = METER_MIDDLE + side * (decibels / law.meterRange) * METER_LENGTH;
    return `<line x1="17" y1="${up}" x2="96" y2="${up}"/><text x="14" y="${up + 3}" text-anchor="end">${decibels}</text>`;
  })).join('');
  return `<svg class="dyn-meter" viewBox="0 0 96 ${2 * METER_MIDDLE}" role="img" aria-label="gain reduction, decibels"><g class="dyn-grid">${marks}</g><g data-dyn-bars></g></svg>`;
}

const sideAcross = (frequency: number) => (Math.log10(frequency / 20) / 3) * SIDE_WIDTH;
const sideUp = (decibels: number) => SIDE_HEIGHT / 2 - (clamp(decibels, -SIDE_DECIBELS, SIDE_DECIBELS) / SIDE_DECIBELS) * (SIDE_HEIGHT / 2 - 4);

/** Gives the sidechain plot: the module's own filter and the Tap's bands together, as the detector gets them. */
function sidechainSvg(filters: ((frequency: number) => number)[], isIn: boolean): string {
  const grid = [100, 1000, 10000].map((mark) => `<line x1="${sideAcross(mark)}" y1="0" x2="${sideAcross(mark)}" y2="${SIDE_HEIGHT}"/><text x="${sideAcross(mark) + 3}" y="${SIDE_HEIGHT - 3}">${mark >= 1000 ? `${mark / 1000}k` : mark}</text>`).join('')
    + [-12, 0, 12].map((mark) => `<line${mark ? '' : ' class="dyn-unity"'} x1="0" y1="${sideUp(mark)}" x2="${SIDE_WIDTH}" y2="${sideUp(mark)}"/><text x="3" y="${sideUp(mark) - 2}">${mark > 0 ? '+' : ''}${mark}</text>`).join('');
  const line = path(FREQUENCIES.map((frequency) => [sideAcross(frequency), sideUp(filters.reduce((sum, filter) => sum + filter(frequency), 0))]));
  return `<svg class="dyn-side${isIn ? '' : ' dyn-side-out'}" viewBox="0 0 ${SIDE_WIDTH} ${SIDE_HEIGHT}" preserveAspectRatio="none" role="img" aria-label="sidechain filter, decibels against hertz"><g class="dyn-grid">${grid}</g><path class="dyn-line" d="${line}"/></svg>`;
}

/** The legends of the band shapes. */
const SHAPE_NAMES: Record<string, string> = { off: 'OFF', low_cut: 'LOW CUT', low_shelf: 'LOW SHELF', bell: 'BELL', high_shelf: 'HIGH SHELF', high_cut: 'HIGH CUT' };

/** Gives the keys of the Tap's sidechain: IN, and a row for each band. */
function sidechainControls(sidechain: Sidechain): string {
  const field = (band: number, key: string, value: number, label: string, lowest: number, highest: number, step: number) =>
    `<label><input type="number" data-dyn-band="${band}" data-dyn-field="${key}" value="${+value.toFixed(2)}" min="${lowest}" max="${highest}" step="${step}" aria-label="band ${band + 1} ${label}">${label}</label>`;
  const rows = sidechain.bands.map((band, index) => `<div class="dyn-band"><b>${index + 1}</b><button type="button" class="wbs-key dyn-shape" data-dyn-band="${index}" data-dyn-field="shape" aria-label="band ${index + 1} shape: ${SHAPE_NAMES[band.shape]}, push for the next">${SHAPE_NAMES[band.shape]}</button>${
    field(index, 'frequency_hz', band['frequency_hz'], 'Hz', 20, 20000, 1)}${field(index, 'gain_db', band['gain_db'], 'dB', -18, 18, 0.5)}${field(index, 'q', band['q'], 'Q', 0.1, 10, 0.1)}</div>`).join('');
  return `<div class="dyn-bands"><button type="button" class="wbs-key${sidechain.on ? ' active' : ''}" data-dyn-side aria-pressed="${sidechain.on === true}">SIDECHAIN IN</button><div>${rows}</div></div>`;
}

/** Gives the sidechain part: the plot and the Tap's keys. `keyed`: the module has a KEY input, so the Tap can filter it. */
function sidechainHtml(model: string, settings: Settings, live: (LiveModule & { sidechain?: Sidechain | null }) | null, keyed: boolean): string {
  const own = ownFilter(model, settings), sidechain = live?.sidechain ?? null;
  const unheard = model === 'M466L' && settings.tp === true;
  const bands = sidechain && !unheard ? sidechain.bands.map((band) => bandFilter(band)).filter((filter) => filter !== null) : [];
  const filters = [...(own ? [own.decibels] : []), ...(sidechain?.on ? bands.map((filter) => (frequency: number) => filterDecibels(filter!, frequency)) : [])];
  const says = unheard ? 'TRUE PEAK HEARS ITS OWN SIGNAL: NO SIDECHAIN' : !keyed ? '' : sidechain ? '' : live ? 'THIS TAP HAS NO SIDECHAIN EQ' : 'SIDECHAIN EQ: NO READING';
  if (!filters.length && !sidechain && !says) return '';
  const title = `SIDECHAIN (DETECTOR ONLY)${own ? ` · ${own.label}` : ''}`;
  return `<div class="dyn-sidechain"><div class="dyn-title">${escapeMarkup(title)}${says ? ` · ${escapeMarkup(says)}` : ''}</div>${sidechainSvg(filters, filters.length > 0)}${sidechain && !unheard ? sidechainControls(sidechain) : ''}</div>`;
}

/** Gives the chart of module `model` at `settings`; '' for a module with no level law. */
export function dynamicsHtml(model: string, settings: Settings, live: (LiveModule & { sidechain?: Sidechain | null }) | null, keyed: boolean): string {
  const law = dynamicsLaw(model, settings);
  if (!law) return '';
  return `<div class="dyn-chart" data-dyn="${model}">
    <div class="dyn-row">${transferSvg(law)}${meterSvg(law)}
      <div class="dyn-info"><b>${law.axis} IN → OUT</b><output data-dyn-state>NO READING</output><output data-dyn-values></output>${law.notes.map((note) => `<small>${escapeMarkup(note)}</small>`).join('')}</div></div>
    ${sidechainHtml(model, settings, live, keyed)}</div>`;
}

/** Gives the bars of the meter: one column each, up from 0 for a compressor, down for an expander or a gate. */
function barsSvg(law: DynamicsLaw, bars: Bar[]): string {
  const width = 76 / Math.max(1, bars.length);
  return bars.map((bar, index) => {
    const length = (clamp(bar.value, 0, law.meterRange) / law.meterRange) * METER_LENGTH, across = 19 + index * width;
    return `<rect class="${bar.down ? 'dyn-down' : 'dyn-up'}" x="${across.toFixed(1)}" y="${(bar.down ? METER_MIDDLE : METER_MIDDLE - length).toFixed(1)}" width="${(width - 3).toFixed(1)}" height="${length.toFixed(1)}"/>`
      + `<text x="${(across + width / 2 - 1.5).toFixed(1)}" y="${bar.down ? METER_MIDDLE - 3 : METER_MIDDLE + 9}" text-anchor="middle">${escapeMarkup(bar.label)}</text>`;
  }).join('');
}

/** Gives the words of a reading. */
function valuesText(reading: Reading): string {
  const parts = reading.detector === null ? [] : [`${reading.keyed ? 'KEY' : 'DETECTOR'} ${reading.detector.toFixed(1)}`];
  for (const bar of reading.bars) if (bar.value >= 0.05 || reading.bars.length < 3) parts.push(`${bar.label} ${bar.down ? '↓' : '↑'} ${bar.value.toFixed(1)} dB`);
  return parts.join(' · ');
}

/** What each chart last drew, so a frame with no change does no work. */
const drawn = new WeakMap<Element, string>();

/** Draws the live part of the chart under `root`: the operating point, the meter and the words. */
export function paintDynamics(root: HTMLElement, settings: Settings, online: boolean, live: LiveModule | null): void {
  const chart = root.querySelector<HTMLElement>('[data-dyn]');
  const law = chart && dynamicsLaw(chart.dataset.dyn!, settings);
  if (!chart || !law) return;
  const reading = dynamicsReading(chart.dataset.dyn!, law, online, live);
  const state = JSON.stringify(reading);
  if (drawn.get(chart) === state) return;
  drawn.set(chart, state);
  chart.querySelector('[data-dyn-state]')!.textContent = reading.state ? (reading.state === 'NO SIGNAL' ? reading.state : `NO READING: ${reading.state}`) : 'LIVE';
  chart.querySelector('[data-dyn-values]')!.textContent = valuesText(reading);
  chart.querySelector('[data-dyn-bars]')!.innerHTML = barsSvg(law, reading.bars);
  const point = chart.querySelector('[data-dyn-point]')!;
  point.setAttribute('visibility', reading.point ? 'visible' : 'hidden');
  if (!reading.point) return;
  const across = plotAcross(law, clamp(reading.point.input, law.floor, law.top)).toFixed(1), up = plotUp(law, reading.point.output).toFixed(1);
  const [upright, level] = ['x', 'y'].map((axis) => point.querySelector(`[data-dyn-cross="${axis}"]`)!);
  upright!.setAttribute('x1', across); upright!.setAttribute('x2', across);
  level!.setAttribute('y1', up); level!.setAttribute('y2', up);
  point.querySelector('circle')!.setAttribute('cx', across);
  point.querySelector('circle')!.setAttribute('cy', up);
}

/** Gives the sidechain as it is after the user changed `field` (a band's number or shape, or the IN key). */
export function changedSidechain(sidechain: Sidechain, field: HTMLElement): Sidechain | null {
  if (field.matches('[data-dyn-side]')) return { ...sidechain, on: !sidechain.on };
  const input = field as HTMLInputElement, band = Number(input.dataset.dynBand), key = input.dataset.dynField;
  if (!key || !sidechain.bands[band]) return null;
  // the shape key goes to the next shape
  const value = key === 'shape' ? BAND_SHAPES[(BAND_SHAPES.indexOf(sidechain.bands[band].shape) + 1) % BAND_SHAPES.length]! : parseFloat(input.value);
  if (typeof value === 'number' && !Number.isFinite(value)) return null;
  // a band that was chosen is heard at once: the IN key goes in with it
  return { on: key === 'shape' && value !== 'off' ? true : sidechain.on, bands: sidechain.bands.map((old, index) => (index === band ? { ...old, [key]: value } : old)) };
}
