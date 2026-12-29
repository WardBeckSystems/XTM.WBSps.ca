/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * True peak (decibels true peak), ITU-R BS.1770-4 Annex 2: 4x oversampling with the standard's 48-tap polyphase interpolator
 * (4 phases x 12 taps), the largest |x| of the four phases and the sample itself, per channel.
 *
 * Why: issue #116 (DSP (Digital Signal Processing) audit 1.1). Delivery rules limit true peak; the sample peak under-reads inter-sample overs by
 * up to about 3 decibels. The JS twin of assembly/core/truePeak.ts and SUB MODULE - MXL-Explorer.WBSps.ca/rust/src/truepeak.rs.
 * No imports, so Node runs it in tools/check-true-peak.mjs.
 *
 * Used by: src/audio/engine/js-levels.ts.
 */

/** The 48 coefficients of BS.1770-4 Annex 2, phase after phase (phase p, tap k at TP_COEF[p * 12 + k]). */
export const TRUE_PEAK_COEFFICIENTS: readonly number[] = [
  0.0017089843750, 0.0109863281250, -0.0196533203125, 0.0332031250000, -0.0594482421875, 0.1373291015625,
  0.9721679687500, -0.1022949218750, 0.0476074218750, -0.0266113281250, 0.0148925781250, -0.0083007812500,
  -0.0291748046875, 0.0292968750000, -0.0517578125000, 0.0891113281250, -0.1665039062500, 0.4650878906250,
  0.7797851562500, -0.2003173828125, 0.1015625000000, -0.0582275390625, 0.0330810546875, -0.0189208984375,
  -0.0189208984375, 0.0330810546875, -0.0582275390625, 0.1015625000000, -0.2003173828125, 0.7797851562500,
  0.4650878906250, -0.1665039062500, 0.0891113281250, -0.0517578125000, 0.0292968750000, -0.0291748046875,
  -0.0083007812500, 0.0148925781250, -0.0266113281250, 0.0476074218750, -0.1022949218750, 0.9721679687500,
  0.1373291015625, -0.0594482421875, 0.0332031250000, -0.0196533203125, 0.0109863281250, 0.0017089843750
];

/** The interpolator history of one channel: the last 12 samples written twice (ring of 24). */
export interface TruePeakState {
  history: Float64Array;
  position: number;
}

/** Gives a cleared state. Why: each channel keeps its own history from block to block. */
export function createTruePeakState(): TruePeakState {
  return { history: new Float64Array(24), position: 0 };
}

/** Pushes one sample and gives its true peak magnitude (linear). Why: the per-sample step of the meters. */
export function truePeakStep(state: TruePeakState, sample: number): number {
  const history = state.history, position = state.position;
  history[position] = sample;
  history[position + 12] = sample;
  let largest = Math.abs(sample);
  for (let phase = 0; phase < 4; phase++) {
    let interpolated = 0;
    const coefficientOffset = phase * 12;
    for (let tap = 0; tap < 12; tap++) interpolated += TRUE_PEAK_COEFFICIENTS[coefficientOffset + tap] * history[position + 12 - tap];
    const magnitude = Math.abs(interpolated);
    if (magnitude > largest) largest = magnitude;
  }
  state.position = position === 11 ? 0 : position + 1;
  return largest;
}

/** Gives the block's true peak in decibels true peak (-120 at silence). Why: the meters show one value per block. */
export function truePeakBlockDecibels(state: TruePeakState, block: Float32Array): number {
  let largest = 0;
  for (let sampleIndex = 0; sampleIndex < block.length; sampleIndex++) {
    const truePeak = truePeakStep(state, block[sampleIndex]);
    if (truePeak > largest) largest = truePeak;
  }
  return largest > 1e-6 ? 20 * Math.log10(largest) : -120;
}
