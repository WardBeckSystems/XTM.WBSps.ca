/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
// True peak (in decibels true peak), ITU-R (International Telecommunication Union, Radiocommunication Sector) BS.1770-4
// Annex 2: 4 times oversampling with the 48-tap polyphase interpolator of the standard (4 phases by 12 taps), the
// maximum magnitude over the four phases and the sample itself, per channel.
//
// Why: issue #116 (DSP (Digital Signal Processing) audit 1.1). Delivery rules limit true peak, not sample peak; the sample
// peak under-reads inter-sample overs by up to about 3 decibels. The same table is in src/audio/engine/true-peak.ts (the JavaScript path) and
// SUB MODULE - MXL-Explorer.WBSps.ca/rust/src/truepeak.rs (the Tap), so the three paths read alike.

/** The 48 coefficients of BS.1770-4 Annex 2, phase after phase (phase, tap at TRUE_PEAK_COEFFICIENTS[phase * 12 + tap]). */
const TRUE_PEAK_COEFFICIENTS: StaticArray<f64> = [
  0.0017089843750, 0.0109863281250, -0.0196533203125, 0.0332031250000, -0.0594482421875, 0.1373291015625,
  0.9721679687500, -0.1022949218750, 0.0476074218750, -0.0266113281250, 0.0148925781250, -0.0083007812500,
  -0.0291748046875, 0.0292968750000, -0.0517578125000, 0.0891113281250, -0.1665039062500, 0.4650878906250,
  0.7797851562500, -0.2003173828125, 0.1015625000000, -0.0582275390625, 0.0330810546875, -0.0189208984375,
  -0.0189208984375, 0.0330810546875, -0.0582275390625, 0.1015625000000, -0.2003173828125, 0.7797851562500,
  0.4650878906250, -0.1665039062500, 0.0891113281250, -0.0517578125000, 0.0292968750000, -0.0291748046875,
  -0.0083007812500, 0.0148925781250, -0.0266113281250, 0.0476074218750, -0.1022949218750, 0.9721679687500,
  0.1373291015625, -0.0594482421875, 0.0332031250000, -0.0196533203125, 0.0109863281250, 0.0017089843750
];

/** The last 12 input samples of each channel, written twice (ring of 24) so a window is always contiguous. */
const historyLeft: StaticArray<f64> = new StaticArray<f64>(24);
const historyRight: StaticArray<f64> = new StaticArray<f64>(24);
let positionLeft: i32 = 0;
let positionRight: i32 = 0;

/** Pushes `sample` into `history` at `position` and gives the largest magnitude of the four interpolated phases and of the sample. Why: one step of one channel. */
// @ts-ignore: decorator
@inline
function step(history: StaticArray<f64>, position: i32, sample: f64): f64 {
  unchecked(history[position] = sample);
  unchecked(history[position + 12] = sample);
  // newest sample at history[position + 12], oldest at history[position + 1]: each tap multiplies the sample that many steps back
  let largest: f64 = Math.abs(sample);
  for (let phase: i32 = 0; phase < 4; phase++) {
    let interpolated: f64 = 0.0;
    const phaseStart: i32 = phase * 12;
    for (let tap: i32 = 0; tap < 12; tap++) {
      interpolated += unchecked(TRUE_PEAK_COEFFICIENTS[phaseStart + tap]) * unchecked(history[position + 12 - tap]);
    }
    const magnitude: f64 = Math.abs(interpolated);
    if (magnitude > largest) largest = magnitude;
  }
  return largest;
}

/** One left sample: gives its true peak magnitude (linear). Why: processBlock calls it per sample. */
export function truePeakLeft(sample: f64): f64 {
  const largest = step(historyLeft, positionLeft, sample);
  positionLeft = positionLeft == 11 ? 0 : positionLeft + 1;
  return largest;
}

/** One right sample: gives its true peak magnitude (linear). Why: processBlock calls it per sample. */
export function truePeakRight(sample: f64): f64 {
  const largest = step(historyRight, positionRight, sample);
  positionRight = positionRight == 11 ? 0 : positionRight + 1;
  return largest;
}

/** Clears the interpolator history. Why: a new sample rate or source must not ring with the old samples. */
export function resetTruePeak(): void {
  for (let historyIndex: i32 = 0; historyIndex < 24; historyIndex++) {
    unchecked(historyLeft[historyIndex] = 0.0);
    unchecked(historyRight[historyIndex] = 0.0);
  }
  positionLeft = 0;
  positionRight = 0;
}
