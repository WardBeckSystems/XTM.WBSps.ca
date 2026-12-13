/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The JavaScript meter path: VU, PPM, dBFS peak, true peak (dBTP), RMS, K-weighted loudness and phase correlation for each block.
 *
 * Why: the engine uses it when the WASM DSP is not ready. A separate file, because wasm-levels.ts is the other path.
 *
 * Used by: src/audio/audio-engine.ts (processAudioBlockBuffers).
 */

import type { XtmAudioEngine } from '../audio-engine';
import { VU_K_AVG, vuDbOf, vuStep } from '../../../VU.WBSps.ca/web/ballistics/vu';
import { ppmDbToFrac, ppmEnvToDb, ppmStep } from '../../../PPM.WBSps.ca/web/ballistics/ppm';
import { phaseAccumulate, phaseCorrelationOf, phaseLedOf, phaseSideBlock, lissajousBlock } from '../../../Phase.WBSps.ca/web/dsp/phase-correlation';
import { kHighPassStep, kShelfStep } from '../../../Loudness.WBSps.ca/web/dsp/k-weighting';
import { integrateMomentaryShort, integratedLufs, pushShortTerm, toLufs } from '../../../Loudness.WBSps.ca/web/dsp/loudness';
import { referenceCalGain } from './reference';
import { rmsDbOf } from './block-rms';
import { truePeakStep } from './true-peak';

/** Gives a peak magnitude in dBFS (-120 at silence). */
const peakDbfs = (m: number): number => m > 1e-6 ? 20 * Math.log10(m) : -120;

/** Meters one block and replaces engine.currentLevels with the result. Why: the fallback when the WASM DSP is not ready. */
export function processJsBlock(engine: XtmAudioEngine, inputL: Float32Array, inputR: Float32Array): void {
  const len = inputL.length;
  const calGain = referenceCalGain(engine);
  const kAvg = VU_K_AVG;

  const vuA = engine.vuState[0], vuB = engine.vuState[1];
  const ppmA = engine.ppmState[0], ppmB = engine.ppmState[1];
  const s1L = engine.lufsState.stage1[0], s1R = engine.lufsState.stage1[1];
  const s2L = engine.lufsState.stage2[0], s2R = engine.lufsState.stage2[1];

  let hasSignal = false;
  let peakA = false, peakB = false;
  let maxA = 0, maxB = 0, maxSum = 0, maxDiff = 0;
  let maxTpA = 0, maxTpB = 0;
  const tpA = engine.tpState[0], tpB = engine.tpState[1];
  let sumSqK_L = 0, sumSqK_R = 0;
  let sumSqRaw_L = 0, sumSqRaw_R = 0;

  // One loop over the samples. The VU comes first in each step, for the fastest response.
  for (let i = 0; i < len; i++) {
    const sA = inputL[i] * calGain;
    const sB = inputR[i] * calGain;

    const rA = Math.abs(sA);
    const rB = Math.abs(sB);

    // 1. The VU ballistics, before all other math.
    vuStep(engine, vuA, rA * kAvg);
    vuStep(engine, vuB, rB * kAvg);

    // The peaks and the signal presence. The true L+R sum can peak at +6.02 dBFS.
    const rawA = Math.abs(inputL[i]);
    const rawB = Math.abs(inputR[i]);
    const rawSum = Math.abs(inputL[i] + inputR[i]); // the true L + R sum (+6.02 dBFS for 0 dBFS in-phase mono)
    const rawDiff = Math.abs(inputL[i] - inputR[i]); // the true L + (-R) difference (side)
    if (rawA > maxA) maxA = rawA;
    if (rawB > maxB) maxB = rawB;
    if (rawSum > maxSum) maxSum = rawSum;
    if (rawDiff > maxDiff) maxDiff = rawDiff;
    // The true peak, 4x oversampled (BS.1770-4 Annex 2, issue #116).
    const tA = truePeakStep(tpA, inputL[i]);
    const tB = truePeakStep(tpB, inputR[i]);
    if (tA > maxTpA) maxTpA = tA;
    if (tB > maxTpB) maxTpB = tB;

    sumSqRaw_L += inputL[i] * inputL[i];
    sumSqRaw_R += inputR[i] * inputR[i];

    if (rA > 0.0001 || rB > 0.0001) hasSignal = true;

    // The K-weighting: the shelf, then the RLB high-pass.
    const y2L = kHighPassStep(engine, s2L, kShelfStep(engine, s1L, inputL[i]));
    const y2R = kHighPassStep(engine, s2R, kShelfStep(engine, s1R, inputR[i]));
    sumSqK_L += y2L * y2L;
    sumSqK_R += y2R * y2R;

    // 2. The PPM ballistics (IEC 60268-10 quasi-peak).
    ppmStep(engine, ppmA, rA);
    ppmStep(engine, ppmB, rB);

    // The peak overload (a calibrated sample at 1.0 or more).
    if (rA >= 1.0) peakA = true;
    if (rB >= 1.0) peakB = true;

    // 3. The stereo phase correlation (Pearson product-moment).
    phaseAccumulate(engine.phaseState, engine.phaseAlpha, sA, sB);
  }

  // Change the PPM envelopes to dB and to the fraction of the -12 to +12 scale.
  const trim = engine.peakSensTrim || 0;
  const ppmDbA = ppmEnvToDb(ppmA.env, trim);
  const ppmDbB = ppmEnvToDb(ppmB.env, trim);

  const corr = phaseCorrelationOf(engine.phaseState, hasSignal);
  engine.phaseState.correlation = corr;
  const pLed = phaseLedOf(corr, hasSignal);
  engine.phaseState.led = pLed;

  // The loudness integration (ITU-R BS.1770 / EBU R128).
  const st = engine.lufsState;
  integrateMomentaryShort(engine, sumSqK_L / len, sumSqK_R / len, hasSignal, len);

  const lufsM = toLufs(st.meanSquareM_L + st.meanSquareM_R);
  const lufsS = toLufs(st.meanSquareS_L + st.meanSquareS_R);
  const lufsI = integratedLufs(st);
  const lufsML = toLufs(st.meanSquareM_L);
  const lufsMR = toLufs(st.meanSquareM_R);

  // A value goes in each 100 ms of audio, and the LRA is calculated only then (XTM#80).
  pushShortTerm(st, lufsS, len / (engine.mxlFeed ? engine.mxlRate : (engine.ctx?.sampleRate ?? 48000)));
  const lra = st.lra;

  // Write the meter values.
  engine.currentLevels = {
    vu: [vuA.p, vuB.p],
    ppm: [ppmDbToFrac(ppmDbA), ppmDbToFrac(ppmDbB)],
    vuDb: [vuDbOf(vuA.p), vuDbOf(vuB.p)],
    ppmDb: [ppmDbA, ppmDbB],
    dbfs: [peakDbfs(maxA), peakDbfs(maxB), peakDbfs(maxSum), peakDbfs(maxDiff)],
    tp: [peakDbfs(maxTpA), peakDbfs(maxTpB)],
    lufs: {
      m: lufsM,
      s: lufsS,
      i: lufsI,
      lra: lra,
      mL: lufsML,
      mR: lufsMR
    },
    rmsDb: [rmsDbOf(sumSqRaw_L, len), rmsDbOf(sumSqRaw_R, len)],
    phaseCorrelation: corr,
    phaseLed: pLed,
    phaseSide: phaseSideBlock(engine.phaseState, inputL, inputR, engine.mxlFeed ? engine.mxlRate : (engine.ctx?.sampleRate ?? 48000)),
    lissajous: lissajousBlock(engine.phaseState, inputL, inputR),
    peak: [peakA, peakB],
    hasAudio: hasSignal
  };
}
