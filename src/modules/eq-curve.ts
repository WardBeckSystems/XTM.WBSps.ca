/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The response curve of an equaliser: the bands' analogue prototypes summed in decibels (the same formulas as
 * Variable-Filter.WBSps.ca rust/src/rbj.rs `analogue_db`; the DSP (Digital Signal Processing) is held to them within 0.3 decibels), drawn as an SVG (Scalable Vector Graphics).
 *
 * Why: a 32-band setting is read from its curve, not from 32 sets of numbers (less is more: the art over readouts).
 * Why in the shell: two modules draw it (M462P, M402G), and a module repository may not import another
 * (tools/modular-check.mjs); moved here from Parametric-EQ.WBSps.ca web/curve.ts on 2026-12-13.
 * Used by: Parametric-EQ.WBSps.ca web/M462P.ts, Graphic-EQ.WBSps.ca web/M402G.ts.
 */

/** One band as the curve needs it: shape (`bell`, `ls`, `hs`, `notch`, `flat`), frequency, Q, gain. */
export interface CurveBand { on?: boolean; shape?: string; hz?: number; q?: number; gain_db?: number }

/** Gives |c2 (jw)² + c1 jw + c0|². Why: every prototype is a ratio of two of them. */
const magnitudeSquared = (frequencyRatio: number, squareTerm: number, linearTerm: number, constantTerm: number) => (constantTerm - squareTerm * frequencyRatio * frequencyRatio) ** 2 + (linearTerm * frequencyRatio) ** 2;

/** Gives one section's analogue magnitude in decibels at w = f / f0. Why: the prototypes of rbj.rs. */
export function sectionDecibels(shape: string, frequencyRatio: number, quality: number, gainDecibels: number): number {
  const amplitude = 10 ** (gainDecibels / 40);
  let powerRatio: number;
  switch (shape) {
    case 'ls': powerRatio = (amplitude * amplitude * magnitudeSquared(frequencyRatio, 1, Math.sqrt(amplitude) / quality, amplitude)) / magnitudeSquared(frequencyRatio, amplitude, Math.sqrt(amplitude) / quality, 1); break;
    case 'hs': powerRatio = (amplitude * amplitude * magnitudeSquared(frequencyRatio, amplitude, Math.sqrt(amplitude) / quality, 1)) / magnitudeSquared(frequencyRatio, 1, Math.sqrt(amplitude) / quality, amplitude); break;
    case 'notch': powerRatio = magnitudeSquared(frequencyRatio, 1, 0, 1) / magnitudeSquared(frequencyRatio, 1, 1 / quality, 1); break;
    default: powerRatio = magnitudeSquared(frequencyRatio, 1, amplitude / quality, 1) / magnitudeSquared(frequencyRatio, 1, 1 / (amplitude * quality), 1);
  }
  return 10 * Math.log10(Math.max(powerRatio, 1e-30));
}

/** Gives a band's analogue magnitude in decibels at `f` Hertz (a flat-top: two high shelves at its edges). Why: the curve. */
export function bandDecibels(band: CurveBand, frequency: number): number {
  if (band.on === false) return 0;
  const centre = band.hz ?? 1000, quality = band.q ?? 1.41, gainDecibels = band.gain_db ?? 0, shape = band.shape ?? 'bell';
  if (shape !== 'notch' && Math.abs(gainDecibels) < 1e-6) return 0;
  if (shape === 'flat') {
    const edgeRatio = 2 ** (Math.asinh(1 / (2 * quality)) / Math.LN2);
    return sectionDecibels('hs', (frequency * edgeRatio) / centre, Math.SQRT1_2, gainDecibels) + sectionDecibels('hs', frequency / (centre * edgeRatio), Math.SQRT1_2, -gainDecibels);
  }
  return sectionDecibels(shape, frequency / centre, quality, gainDecibels);
}

/**
 * Draws the summed response of `bands` from 20 Hertz to 20 kHz, ±`range` decibels, with the 0 decibels line, the decade lines and a
 * marker on band `sel` (1-based; 0: none). Why: the M462P's and the M402G's screen.
 */
export function curveSvg(bands: CurveBand[], range: number, selected = 0, className = ''): string {
  const WIDTH = 200, HEIGHT = 64, POINTS = 160;
  const across = (frequency: number) => (Math.log10(frequency / 20) / 3) * WIDTH;
  const up = (decibels: number) => HEIGHT / 2 - (Math.max(-range, Math.min(range, decibels)) / range) * (HEIGHT / 2 - 2);
  let path = '';
  for (let point = 0; point <= POINTS; point++) {
    const frequency = 20 * 1000 ** (point / POINTS);
    const decibels = bands.reduce((sum, band) => sum + bandDecibels(band, frequency), 0);
    path += `${point ? 'L' : 'M'}${across(frequency).toFixed(1)},${up(decibels).toFixed(1)}`;
  }
  const grid = [100, 1000, 10000].map((frequency) => `<line class="eqc-grid" x1="${across(frequency).toFixed(1)}" y1="0" x2="${across(frequency).toFixed(1)}" y2="${HEIGHT}"/>`).join('');
  const band = selected > 0 ? bands[selected - 1] : undefined;
  const mark = band && band.on !== false ? `<circle class="eqc-sel" cx="${across(Math.min(20000, Math.max(20, band.hz ?? 1000))).toFixed(1)}" cy="${up(band.shape === 'notch' ? -range : band.gain_db ?? 0).toFixed(1)}" r="2.6"/>` : '';
  return `<svg class="eqc${className ? ` ${className}` : ''}" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none" aria-hidden="true">${grid}<line class="eqc-zero" x1="0" y1="${HEIGHT / 2}" x2="${WIDTH}" y2="${HEIGHT / 2}"/><path class="eqc-line" d="${path}"/>${mark}</svg>`;
}
