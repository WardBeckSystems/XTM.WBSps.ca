/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The frequency response of a dynamics module's sidechain: the filters in front of its detector. They never touch the
 * audio that passes through.
 *
 * Two kinds: the module's own filter (the M466's DS-NG, the M406B's DE-ESS, the M467's high pass at 80 hertz), with the
 * numbers of its DSP (Digital Signal Processing), and the two bands that the Audio Tap puts before the detector of a
 * module with a KEY input (apps/racks sidechain.rs, the same RBJ (Robert Bristow-Johnson) cookbook filters).
 *
 * Why a separate file: the numbers have no page in them, so the test reads them with Node alone.
 * Used by: chart.ts, tools/check-dynamics-laws.mjs.
 */
import type { Settings } from './laws.ts';

/** The sample rate of the curve. */
const RATE = 48000;

/** A second-order filter: feed-forward and feed-back coefficients, the first feed-back one divided out. */
export interface Biquad { forward: [number, number, number]; back: [number, number] }

/** The shapes of a sidechain band of the Audio Tap. */
export const BAND_SHAPES = ['off', 'low_cut', 'low_shelf', 'bell', 'high_shelf', 'high_cut'] as const;
export type BandShape = (typeof BAND_SHAPES)[number];
/** One band of the sidechain of the Audio Tap, as GET /api/racks gives it. */
export interface SidechainBand { shape: BandShape; 'frequency_hz': number; 'gain_db': number; 'q': number }
/** The sidechain of a module, as GET /api/racks gives it. */
export interface Sidechain { on: boolean; bands: SidechainBand[] }

const normalised = (forward: [number, number, number], back: [number, number, number]): Biquad => ({
  forward: [forward[0] / back[0], forward[1] / back[0], forward[2] / back[0]], back: [back[1] / back[0], back[2] / back[0]],
});

/** The RBJ cookbook filter of one band; null for a band that is off. */
export function bandFilter(band: SidechainBand, rate = RATE): Biquad | null {
  if (band.shape === 'off') return null;
  const angle = (2 * Math.PI * Math.min(band['frequency_hz'], rate * 0.45)) / rate, cosine = Math.cos(angle), alpha = Math.sin(angle) / (2 * band['q']);
  const amplitude = 10 ** (band['gain_db'] / 40), slope = 2 * Math.sqrt(amplitude) * alpha;
  switch (band.shape) {
    case 'low_cut': return normalised([(1 + cosine) / 2, -(1 + cosine), (1 + cosine) / 2], [1 + alpha, -2 * cosine, 1 - alpha]);
    case 'high_cut': return normalised([(1 - cosine) / 2, 1 - cosine, (1 - cosine) / 2], [1 + alpha, -2 * cosine, 1 - alpha]);
    case 'bell': return normalised([1 + alpha * amplitude, -2 * cosine, 1 - alpha * amplitude], [1 + alpha / amplitude, -2 * cosine, 1 - alpha / amplitude]);
    case 'low_shelf': return normalised(
      [amplitude * (amplitude + 1 - (amplitude - 1) * cosine + slope), 2 * amplitude * (amplitude - 1 - (amplitude + 1) * cosine), amplitude * (amplitude + 1 - (amplitude - 1) * cosine - slope)],
      [amplitude + 1 + (amplitude - 1) * cosine + slope, -2 * (amplitude - 1 + (amplitude + 1) * cosine), amplitude + 1 + (amplitude - 1) * cosine - slope]);
    default: return normalised(
      [amplitude * (amplitude + 1 + (amplitude - 1) * cosine + slope), -2 * amplitude * (amplitude - 1 + (amplitude + 1) * cosine), amplitude * (amplitude + 1 + (amplitude - 1) * cosine - slope)],
      [amplitude + 1 - (amplitude - 1) * cosine + slope, 2 * (amplitude - 1 - (amplitude + 1) * cosine), amplitude + 1 - (amplitude - 1) * cosine - slope]);
  }
}

/** Gives the decibels of a filter at `frequency` hertz. */
export function filterDecibels(filter: Biquad, frequency: number, rate = RATE): number {
  const angle = (2 * Math.PI * frequency) / rate;
  const magnitude = (terms: number[]) => Math.hypot(terms.reduce((sum, term, delay) => sum + term * Math.cos(angle * delay), 0), terms.reduce((sum, term, delay) => sum + term * Math.sin(angle * delay), 0));
  return 20 * Math.log10(Math.max(1e-6, magnitude(filter.forward) / magnitude([1, ...filter.back])));
}

/** A module's own sidechain filter: its name, and its decibels at each frequency. */
export interface OwnFilter { label: string; decibels(frequency: number): number }

/** DE-ESS of the M406B, extra detector gain by switch position. */
const SIBILANCE_LIFTS = [0, 2, 4, 6, 8];
/** The de-esser of the M466 lifts its band by this factor. */
const M466_DE_ESSER_LIFT = 20 * Math.log10(2.5);

/**
 * The M466's de-esser. Its band-pass works on the rectified level, whose strongest part is at twice the audio
 * frequency: so it hears the audio near half of DS-NG best (measured on the DSP, tools/check-dynamics-laws.mjs).
 */
function bandPassDeEsser(settings: Settings): OwnFilter {
  const centre = Math.min(8000, Math.max(800, typeof settings.ds_hz === 'number' ? settings.ds_hz : 4000));
  const angle = (2 * Math.PI * centre) / RATE, alpha = Math.sin(angle) / (2 * 1.8);
  const filter = normalised([alpha, 0, -alpha], [1 + alpha, -2 * Math.cos(angle), 1 - alpha]);
  return { label: 'DS-NG (BEST NEAR HALF OF IT)', decibels: (frequency) => filterDecibels(filter, 2 * frequency) + M466_DE_ESSER_LIFT };
}

/** The M467's high pass before its detector: a second-order section (Q 1) and a first-order one, at 80 hertz. */
function gateHighPass(): OwnFilter {
  const angle = (2 * Math.PI * 80) / RATE, alpha = Math.sin(angle) / 2, cosine = Math.cos(angle), tangent = Math.tan(angle / 2);
  const second = normalised([(1 + cosine) / 2, -(1 + cosine), (1 + cosine) / 2], [1 + alpha, -2 * cosine, 1 - alpha]);
  const pole = (tangent - 1) / (tangent + 1);
  const first: Biquad = { forward: [0.5 * (1 - pole), -0.5 * (1 - pole), 0], back: [pole, 0] };
  return { label: 'HIGH PASS 80 Hz', decibels: (frequency) => filterDecibels(second, frequency) + filterDecibels(first, frequency) };
}

/** The M406B's DE-ESS: extra detector gain round 6 kHz. */
function bellDeEsser(position: number): OwnFilter {
  const filter = bandFilter({ shape: 'bell', frequency_hz: 6000, gain_db: SIBILANCE_LIFTS[position] ?? 0, q: 0.9 })!;
  return { label: 'DE-ESS', decibels: (frequency) => filterDecibels(filter, frequency) };
}

/** Gives the filter that `model` itself has before its detector at `settings`, or null when it has none in. */
export function ownFilter(model: string, settings: Settings): OwnFilter | null {
  if (model === 'M467') return settings.gate === false ? null : gateHighPass();
  if (settings.insert === false) return null;
  if (model === 'M466D' || (model === 'M466' && settings.de_ess === true && settings.comp !== false)) return bandPassDeEsser(settings);
  if (model === 'M406B' && typeof settings.de_ess === 'number' && settings.de_ess > 0) return bellDeEsser(settings.de_ess);
  return null;
}
