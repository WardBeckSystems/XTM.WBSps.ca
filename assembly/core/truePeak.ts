/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
// True peak (dBTP), ITU-R BS.1770-4 Annex 2: 4x oversampling with the 48-tap polyphase interpolator of the
// standard (4 phases x 12 taps), the maximum of |x| over the four phases and the sample itself, per channel.
//
// Why: issue #116 (DSP audit 1.1). Delivery rules limit true peak, not sample peak; the sample peak under-reads
// inter-sample overs by up to about 3 dB. The same table is in src/audio/engine/true-peak.ts (the JS path) and
// MXL-Explorer.WBSps.ca/rust/src/truepeak.rs (the Tap), so the three paths read alike.

/** The 48 coefficients of BS.1770-4 Annex 2, phase after phase (phase p, tap k at TP_COEF[p * 12 + k]). */
const TP_COEF: StaticArray<f64> = [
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
const histL: StaticArray<f64> = new StaticArray<f64>(24);
const histR: StaticArray<f64> = new StaticArray<f64>(24);
let posL: i32 = 0;
let posR: i32 = 0;

/** Pushes `x` into `h` at `pos` and gives the largest |y| of the four interpolated phases and |x|. Why: one step of one channel. */
// @ts-ignore: decorator
@inline
function step(h: StaticArray<f64>, pos: i32, x: f64): f64 {
  unchecked(h[pos] = x);
  unchecked(h[pos + 12] = x);
  // newest sample at h[pos + 12], oldest at h[pos + 1]: tap k multiplies the sample k steps back
  let m: f64 = Math.abs(x);
  for (let p: i32 = 0; p < 4; p++) {
    let y: f64 = 0.0;
    const c: i32 = p * 12;
    for (let k: i32 = 0; k < 12; k++) {
      y += unchecked(TP_COEF[c + k]) * unchecked(h[pos + 12 - k]);
    }
    const a: f64 = Math.abs(y);
    if (a > m) m = a;
  }
  return m;
}

/** One left sample: gives its true peak magnitude (linear). Why: processBlock calls it per sample. */
export function truePeakL(x: f64): f64 {
  const m = step(histL, posL, x);
  posL = posL == 11 ? 0 : posL + 1;
  return m;
}

/** One right sample: gives its true peak magnitude (linear). Why: processBlock calls it per sample. */
export function truePeakR(x: f64): f64 {
  const m = step(histR, posR, x);
  posR = posR == 11 ? 0 : posR + 1;
  return m;
}

/** Clears the interpolator history. Why: a new sample rate or source must not ring with the old samples. */
export function resetTruePeak(): void {
  for (let i: i32 = 0; i < 24; i++) {
    unchecked(histL[i] = 0.0);
    unchecked(histR[i] = 0.0);
  }
  posL = 0;
  posR = 0;
}
