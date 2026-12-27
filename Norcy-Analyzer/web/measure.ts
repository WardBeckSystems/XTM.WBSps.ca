/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The measurements of the NORCY audio analyzer (the M439), on a block of samples in the browser:
 *
 *   level      the root mean square of the block, after the filters
 *   frequency  from the rising zero crossings, then refined by the fit below
 *   THD+N      (total harmonic distortion plus noise) what is left when the fundamental is taken out, over the whole
 *   SINAD      (signal to noise and distortion) the whole over what is left without the fundamental, in decibels
 *   S/N        (signal to noise) the fundamental over what is left when the fundamental and its harmonics (2 … 10, below
 *              half the sample rate) are all taken out, in decibels: the noise alone, with the source still on
 *
 * The fundamental and the harmonics are taken out by a least-squares fit of sines and cosines (and a constant) at the
 * measured frequency, the way a notch filter of an analog analyzer takes out the tone: what the fit cannot follow is
 * the distortion and the noise.
 *
 * The filters (FILTERS keys): HP/BP 400 hertz high pass or the 22 hertz … 22 kilohertz band pass, the LP keys 30, 80
 * and 220 kilohertz low pass (each only where it lies below half the sample rate: at 48 kilohertz the flow ends at
 * 24 kilohertz, so the three pass the whole band), and DC: off, the analyzer is AC (alternating current) coupled
 * (the mean of the block is taken out), lit, the constant part of the signal is in the level too.
 *
 * Why a separate file: the arithmetic is apart from the face and the audio, so it can be checked alone. Used by:
 * instrument.ts.
 */

/** The filters picked on the FILTERS keys. */
export interface FilterPick {
  /** '' none, 'high400' the 400 hertz high pass, 'band' the 22 hertz … 22 kilohertz band pass. */
  highOrBand: '' | 'high400' | 'band';
  /** The low pass in kilohertz (30, 80 or 220), or 0 for none. */
  lowPassKilohertz: 0 | 30 | 80 | 220;
  /** Lit: direct coupling, the constant part kept. Out: AC coupling. */
  directCoupled: boolean;
}

/** What one block measures. Each ratio is of root mean square values (not decibels). */
export interface Reading {
  /** The root mean square of the filtered block, full scale 1. */
  rootMeanSquare: number;
  /** The frequency of the fundamental in hertz, or 0 when no tone is found. */
  frequencyHertz: number;
  /** The THD+N ratio: what is left without the fundamental, over the whole. */
  distortionAndNoiseRatio: number;
  /** The noise ratio: what is left without the fundamental and its harmonics, over the fundamental. */
  noiseRatio: number;
  /** The root mean square of the fundamental alone. */
  fundamentalRootMeanSquare: number;
}

/** The coefficients of one second-order section (a biquad): b0 b1 b2 over 1 a1 a2. */
interface Section { feedForward: [number, number, number]; feedBack: [number, number] }

/** Gives a Butterworth second-order low pass or high pass at `cornerHertz` (the bilinear transform with prewarping). */
function butterworth(kind: 'low' | 'high', cornerHertz: number, sampleRate: number): Section {
  const warped = Math.tan(Math.PI * cornerHertz / sampleRate);
  const quality = Math.SQRT1_2;
  const scale = 1 / (1 + warped / quality + warped * warped);
  const feedBack: [number, number] = [2 * (warped * warped - 1) * scale, (1 - warped / quality + warped * warped) * scale];
  if (kind === 'low') {
    const gain = warped * warped * scale;
    return { feedForward: [gain, 2 * gain, gain], feedBack };
  }
  return { feedForward: [scale, -2 * scale, scale], feedBack };
}

/** Runs `samples` through one section (direct form II transposed), in place. */
function runSection(samples: Float64Array, section: Section): void {
  const [forward0, forward1, forward2] = section.feedForward, [back1, back2] = section.feedBack;
  let state1 = 0, state2 = 0;
  for (let sampleIndex = 0; sampleIndex < samples.length; sampleIndex++) {
    const input = samples[sampleIndex];
    const output = forward0 * input + state1;
    state1 = forward1 * input - back1 * output + state2;
    state2 = forward2 * input - back2 * output;
    samples[sampleIndex] = output;
  }
}

/** The samples the filters need to settle at the start of a block; they are not measured. */
export const SETTLE_SAMPLES = 2048;

/**
 * Gives the sections of the picked filters at `sampleRate`. A low pass at or above 45 % of the sample rate is left
 * out: the flow holds nothing above half its rate, so it would pass all.
 */
export function sectionsOf(pick: FilterPick, sampleRate: number): Section[] {
  const sections: Section[] = [];
  const below = (hertz: number) => hertz < sampleRate * 0.45;
  // two sections each: fourth order, 24 decibels an octave
  if (pick.highOrBand === 'high400') sections.push(butterworth('high', 400, sampleRate), butterworth('high', 400, sampleRate));
  if (pick.highOrBand === 'band') {
    sections.push(butterworth('high', 22, sampleRate), butterworth('high', 22, sampleRate));
    if (below(22000)) sections.push(butterworth('low', 22000, sampleRate), butterworth('low', 22000, sampleRate));
  }
  if (pick.lowPassKilohertz && below(pick.lowPassKilohertz * 1000)) {
    sections.push(butterworth('low', pick.lowPassKilohertz * 1000, sampleRate), butterworth('low', pick.lowPassKilohertz * 1000, sampleRate));
  }
  return sections;
}

/** Tells whether a low pass at `kilohertz` lies in the band of a flow at `sampleRate`: above it the filter passes all. */
export const lowPassInBand = (kilohertz: number, sampleRate: number): boolean => kilohertz * 1000 < sampleRate * 0.45;

/** Tells whether the low pass of `pick` acts at `sampleRate` (false: none is picked, or it lies above the flow's band). */
export const lowPassActs = (pick: FilterPick, sampleRate: number): boolean => !!pick.lowPassKilohertz && lowPassInBand(pick.lowPassKilohertz, sampleRate);

/** Gives the filtered block, without its first SETTLE_SAMPLES (when the block is long enough to spare them). */
export function filtered(samples: Float32Array, sampleRate: number, pick: FilterPick): Float64Array {
  const work = Float64Array.from(samples);
  const sections = sectionsOf(pick, sampleRate);
  for (const section of sections) runSection(work, section);
  const block = sections.length && work.length > SETTLE_SAMPLES * 3 ? work.subarray(SETTLE_SAMPLES) : work;
  if (!pick.directCoupled) {
    let mean = 0;
    for (let sampleIndex = 0; sampleIndex < block.length; sampleIndex++) mean += block[sampleIndex];
    mean /= Math.max(1, block.length);
    for (let sampleIndex = 0; sampleIndex < block.length; sampleIndex++) block[sampleIndex] -= mean;
  }
  return block;
}

/** Gives the root mean square of `samples`. */
export function rootMeanSquareOf(samples: Float64Array): number {
  let sum = 0;
  for (let sampleIndex = 0; sampleIndex < samples.length; sampleIndex++) sum += samples[sampleIndex] * samples[sampleIndex];
  return Math.sqrt(sum / Math.max(1, samples.length));
}

/**
 * Gives the frequency from the rising zero crossings (with a little hysteresis against noise), each placed between
 * its two samples; 0 when fewer than three crossings are found.
 */
export function zeroCrossingFrequency(samples: Float64Array, sampleRate: number): number {
  let mean = 0;
  for (let sampleIndex = 0; sampleIndex < samples.length; sampleIndex++) mean += samples[sampleIndex];
  mean /= Math.max(1, samples.length);
  const hysteresis = rootMeanSquareOf(samples) * 0.1;
  let armed = false, first = -1, last = -1, count = 0;
  for (let sampleIndex = 1; sampleIndex < samples.length; sampleIndex++) {
    const before = samples[sampleIndex - 1] - mean, now = samples[sampleIndex] - mean;
    if (now < -hysteresis) armed = true;
    if (armed && before < 0 && now >= 0) {
      const crossing = sampleIndex - 1 + before / (before - now);
      if (first < 0) first = crossing;
      last = crossing;
      count++;
      armed = false;
    }
  }
  return count >= 3 ? (count - 1) * sampleRate / (last - first) : 0;
}

/**
 * Fits a constant and the sines and cosines of harmonics 1 … `harmonicCount` of `frequencyHertz` to `samples` (least
 * squares) and gives what is left (the residual) and the root mean square of the fundamental.
 */
export function fitHarmonics(samples: Float64Array, sampleRate: number, frequencyHertz: number, harmonicCount: number): { residual: Float64Array; fundamentalRootMeanSquare: number } {
  // only the harmonics below half the sample rate
  const harmonics = Math.max(1, Math.min(harmonicCount, Math.floor((sampleRate / 2 - 1) / frequencyHertz)));
  const columnCount = 1 + 2 * harmonics;
  const normal = Array.from({ length: columnCount }, () => new Float64Array(columnCount + 1));
  const column = new Float64Array(columnCount);
  const step = 2 * Math.PI * frequencyHertz / sampleRate;
  const fill = (sampleIndex: number) => {
    column[0] = 1;
    for (let harmonic = 1; harmonic <= harmonics; harmonic++) {
      const angle = step * harmonic * sampleIndex;
      column[2 * harmonic - 1] = Math.cos(angle);
      column[2 * harmonic] = Math.sin(angle);
    }
  };
  for (let sampleIndex = 0; sampleIndex < samples.length; sampleIndex++) {
    fill(sampleIndex);
    const value = samples[sampleIndex];
    for (let row = 0; row < columnCount; row++) {
      const rowValue = column[row];
      const normalRow = normal[row];
      for (let other = row; other < columnCount; other++) normalRow[other] += rowValue * column[other];
      normalRow[columnCount] += rowValue * value;
    }
  }
  for (let row = 0; row < columnCount; row++) for (let other = 0; other < row; other++) normal[row][other] = normal[other][row];
  const weights = solve(normal, columnCount);
  const residual = new Float64Array(samples.length);
  for (let sampleIndex = 0; sampleIndex < samples.length; sampleIndex++) {
    fill(sampleIndex);
    let model = 0;
    for (let columnIndex = 0; columnIndex < columnCount; columnIndex++) model += weights[columnIndex] * column[columnIndex];
    residual[sampleIndex] = samples[sampleIndex] - model;
  }
  return { residual, fundamentalRootMeanSquare: Math.hypot(weights[1], weights[2]) / Math.SQRT2 };
}

/** Solves the augmented system `matrix` (size × size+1) by Gaussian elimination with partial pivoting. */
function solve(matrix: Float64Array[], size: number): Float64Array {
  for (let pivot = 0; pivot < size; pivot++) {
    let best = pivot;
    for (let row = pivot + 1; row < size; row++) if (Math.abs(matrix[row][pivot]) > Math.abs(matrix[best][pivot])) best = row;
    [matrix[pivot], matrix[best]] = [matrix[best], matrix[pivot]];
    const divisor = matrix[pivot][pivot] || 1e-30;
    for (let row = pivot + 1; row < size; row++) {
      const factor = matrix[row][pivot] / divisor;
      if (!factor) continue;
      for (let columnIndex = pivot; columnIndex <= size; columnIndex++) matrix[row][columnIndex] -= factor * matrix[pivot][columnIndex];
    }
  }
  const answer = new Float64Array(size);
  for (let row = size - 1; row >= 0; row--) {
    let sum = matrix[row][size];
    for (let columnIndex = row + 1; columnIndex < size; columnIndex++) sum -= matrix[row][columnIndex] * answer[columnIndex];
    answer[row] = sum / (matrix[row][row] || 1e-30);
  }
  return answer;
}

/** Gives the residual energy (the mean square) of a fit of the fundamental alone at `frequencyHertz`. */
const residualEnergy = (samples: Float64Array, sampleRate: number, frequencyHertz: number) => rootMeanSquareOf(fitHarmonics(samples, sampleRate, frequencyHertz, 1).residual) ** 2;

/**
 * Refines `frequencyHertz` to the one where the fit of the fundamental leaves least: three fits a little either side,
 * the low point of the parabola through them, six rounds, each a fifth as wide. Why: a frequency a little off leaves
 * some of the fundamental in the residual and reads as distortion.
 */
export function refineFrequency(samples: Float64Array, sampleRate: number, frequencyHertz: number): number {
  let estimate = frequencyHertz;
  let width = estimate * 2e-3;
  for (let round = 0; round < 6; round++) {
    const below = residualEnergy(samples, sampleRate, estimate - width), centre = residualEnergy(samples, sampleRate, estimate), above = residualEnergy(samples, sampleRate, estimate + width);
    const curvature = below - 2 * centre + above;
    if (curvature > 0) estimate += Math.max(-width, Math.min(width, 0.5 * width * (below - above) / curvature));
    width /= 5;
  }
  return estimate;
}

/** Measures one block (filters first). Gives zeros for a silent block. */
export function measure(samples: Float32Array, sampleRate: number, pick: FilterPick): Reading {
  const block = filtered(samples, sampleRate, pick);
  const rootMeanSquare = rootMeanSquareOf(block);
  const silent = { rootMeanSquare, frequencyHertz: 0, distortionAndNoiseRatio: 0, noiseRatio: 0, fundamentalRootMeanSquare: 0 };
  if (rootMeanSquare < 1e-7) return silent;
  const roughHertz = zeroCrossingFrequency(block, sampleRate);
  if (!roughHertz || roughHertz >= sampleRate / 2) return silent;
  const frequencyHertz = refineFrequency(block, sampleRate, roughHertz);
  const fundamentalFit = fitHarmonics(block, sampleRate, frequencyHertz, 1);
  const harmonicFit = fitHarmonics(block, sampleRate, frequencyHertz, 10);
  const fundamental = fundamentalFit.fundamentalRootMeanSquare;
  return {
    rootMeanSquare,
    frequencyHertz,
    distortionAndNoiseRatio: rootMeanSquareOf(fundamentalFit.residual) / rootMeanSquare,
    noiseRatio: fundamental > 0 ? rootMeanSquareOf(harmonicFit.residual) / fundamental : 0,
    fundamentalRootMeanSquare: fundamental,
  };
}
