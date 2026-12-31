/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The JavaScript meter path: VU (Volume Unit), PPM (Peak Programme Meter), dBFS peak, true peak (decibels true peak), RMS (Root Mean Square), K-weighted loudness and phase correlation for each block.
 *
 * Why: the engine uses it when the WASM (WebAssembly) DSP (Digital Signal Processing) is not ready. A separate file, because wasm-levels.ts is the other path.
 *
 * Used by: src/audio/audio-engine.ts (processAudioBlockBuffers).
 */

import type { XtmAudioEngine } from '../audio-engine';
import { VU_AVERAGE_SCALE, vuDecibelsOf, vuStep } from '../../../SUB MODULE - VU.WBSps.ca/web/ballistics/vu';
import { ppmDecibelsToFraction, ppmEnvelopeToDecibels, ppmStep } from '../../../SUB MODULE - PPM.WBSps.ca/web/ballistics/ppm';
import { phaseAccumulate, phaseCorrelationOf, phaseLedOf, phaseSideBlock, lissajousBlock } from '../../../SUB MODULE - Phase.WBSps.ca/web/dsp/phase-correlation';
import { highPassFilterStep, shelfFilterStep } from '../../../SUB MODULE - Loudness.WBSps.ca/web/dsp/k-weighting';
import { integrateMomentaryShort, integratedLufs, pushShortTerm, toLufs } from '../../../SUB MODULE - Loudness.WBSps.ca/web/dsp/loudness';
import { referenceCalibrationGain } from './reference';
import { rmsDecibelsOf } from './block-rms';
import { truePeakStep } from './true-peak';

/** Gives a peak magnitude in dBFS (-120 at silence). */
const peakDbfs = (magnitude: number): number => magnitude > 1e-6 ? 20 * Math.log10(magnitude) : -120;

/** Meters one block and replaces engine.currentLevels with the result. Why: the fallback when the WASM DSP is not ready. */
export function processJavaScriptBlock(engine: XtmAudioEngine, inputLeft: Float32Array, inputRight: Float32Array): void {
  const sampleCount = inputLeft.length;
  const calibrationGain = referenceCalibrationGain(engine);
  const vuAverageFactor = VU_AVERAGE_SCALE;

  const vuLeft = engine.vuState[0], vuRight = engine.vuState[1];
  const ppmLeft = engine.ppmState[0], ppmRight = engine.ppmState[1];
  const shelfStageLeft = engine.lufsState.stage1[0], shelfStageRight = engine.lufsState.stage1[1];
  const highPassStageLeft = engine.lufsState.stage2[0], highPassStageRight = engine.lufsState.stage2[1];

  let hasSignal = false;
  let peakLeft = false, peakRight = false;
  let largestLeft = 0, largestRight = 0, largestSum = 0, largestDifference = 0;
  let largestTruePeakLeft = 0, largestTruePeakRight = 0;
  const truePeakLeft = engine.truePeakState[0], truePeakRight = engine.truePeakState[1];
  let weightedSumOfSquaresLeft = 0, weightedSumOfSquaresRight = 0;
  let rawSumOfSquaresLeft = 0, rawSumOfSquaresRight = 0;

  // One loop over the samples. The VU comes first in each step, for the fastest response.
  for (let sampleIndex = 0; sampleIndex < sampleCount; sampleIndex++) {
    const calibratedLeft = inputLeft[sampleIndex] * calibrationGain;
    const calibratedRight = inputRight[sampleIndex] * calibrationGain;

    const rectifiedLeft = Math.abs(calibratedLeft);
    const rectifiedRight = Math.abs(calibratedRight);

    // 1. The VU ballistics, before all other math.
    vuStep(engine, vuLeft, rectifiedLeft * vuAverageFactor);
    vuStep(engine, vuRight, rectifiedRight * vuAverageFactor);

    // The peaks and the signal presence. The true L+R sum can peak at +6.02 dBFS.
    const rawLeft = Math.abs(inputLeft[sampleIndex]);
    const rawRight = Math.abs(inputRight[sampleIndex]);
    const rawSum = Math.abs(inputLeft[sampleIndex] + inputRight[sampleIndex]); // the true L + R sum (+6.02 dBFS for 0 dBFS in-phase mono)
    const rawDifference = Math.abs(inputLeft[sampleIndex] - inputRight[sampleIndex]); // the true L + (-R) difference (side)
    if (rawLeft > largestLeft) largestLeft = rawLeft;
    if (rawRight > largestRight) largestRight = rawRight;
    if (rawSum > largestSum) largestSum = rawSum;
    if (rawDifference > largestDifference) largestDifference = rawDifference;
    // The true peak, 4x oversampled (BS.1770-4 Annex 2, issue #116).
    const truePeakSampleLeft = truePeakStep(truePeakLeft, inputLeft[sampleIndex]);
    const truePeakSampleRight = truePeakStep(truePeakRight, inputRight[sampleIndex]);
    if (truePeakSampleLeft > largestTruePeakLeft) largestTruePeakLeft = truePeakSampleLeft;
    if (truePeakSampleRight > largestTruePeakRight) largestTruePeakRight = truePeakSampleRight;

    rawSumOfSquaresLeft += inputLeft[sampleIndex] * inputLeft[sampleIndex];
    rawSumOfSquaresRight += inputRight[sampleIndex] * inputRight[sampleIndex];

    if (rectifiedLeft > 0.0001 || rectifiedRight > 0.0001) hasSignal = true;

    // The K-weighting: the shelf, then the RLB (Revised Low-frequency B-weighting) high-pass.
    const weightedLeft = highPassFilterStep(engine, highPassStageLeft, shelfFilterStep(engine, shelfStageLeft, inputLeft[sampleIndex]));
    const weightedRight = highPassFilterStep(engine, highPassStageRight, shelfFilterStep(engine, shelfStageRight, inputRight[sampleIndex]));
    weightedSumOfSquaresLeft += weightedLeft * weightedLeft;
    weightedSumOfSquaresRight += weightedRight * weightedRight;

    // 2. The PPM ballistics (IEC (International Electrotechnical Commission) 60268-10 quasi-peak).
    ppmStep(engine, ppmLeft, rectifiedLeft);
    ppmStep(engine, ppmRight, rectifiedRight);

    // The peak overload (a calibrated sample at 1.0 or more).
    if (rectifiedLeft >= 1.0) peakLeft = true;
    if (rectifiedRight >= 1.0) peakRight = true;

    // 3. The stereo phase correlation (Pearson product-moment).
    phaseAccumulate(engine.phaseState, engine.phaseAlpha, calibratedLeft, calibratedRight);
  }

  // Change the PPM envelopes to decibels and to the fraction of the -12 to +12 scale.
  const trim = engine.peakSensTrim || 0;
  const ppmDecibelsLeft = ppmEnvelopeToDecibels(ppmLeft.envelope, trim);
  const ppmDecibelsRight = ppmEnvelopeToDecibels(ppmRight.envelope, trim);

  const correlation = phaseCorrelationOf(engine.phaseState, hasSignal);
  engine.phaseState.correlation = correlation;
  const phaseLed = phaseLedOf(correlation, hasSignal);
  engine.phaseState.led = phaseLed;

  // The loudness integration (ITU-R BS.1770 / EBU (European Broadcasting Union) R128).
  const loudnessState = engine.lufsState;
  integrateMomentaryShort(engine, weightedSumOfSquaresLeft / sampleCount, weightedSumOfSquaresRight / sampleCount, hasSignal, sampleCount);

  const lufsMomentary = toLufs(loudnessState.meanSquareMomentaryLeft + loudnessState.meanSquareMomentaryRight);
  const lufsShortTerm = toLufs(loudnessState.meanSquareShortTermLeft + loudnessState.meanSquareShortTermRight);
  const lufsIntegrated = integratedLufs(loudnessState);
  const lufsMomentaryLeft = toLufs(loudnessState.meanSquareMomentaryLeft);
  const lufsMomentaryRight = toLufs(loudnessState.meanSquareMomentaryRight);

  // A value goes in each 100 milliseconds of audio, and the LRA (Loudness Range) is calculated only then (XTM (Ward-Beck XTM console)#80).
  pushShortTerm(loudnessState, lufsShortTerm, sampleCount / (engine.mxlFeed ? engine.mxlRate : (engine.audioContext?.sampleRate ?? 48000)));
  const lra = loudnessState.lra;

  // Write the meter values.
  engine.currentLevels = {
    vu: [vuLeft.needlePosition, vuRight.needlePosition],
    ppm: [ppmDecibelsToFraction(ppmDecibelsLeft), ppmDecibelsToFraction(ppmDecibelsRight)],
    vuDecibels: [vuDecibelsOf(vuLeft.needlePosition), vuDecibelsOf(vuRight.needlePosition)],
    ppmDecibels: [ppmDecibelsLeft, ppmDecibelsRight],
    dbfs: [peakDbfs(largestLeft), peakDbfs(largestRight), peakDbfs(largestSum), peakDbfs(largestDifference)],
    truePeak: [peakDbfs(largestTruePeakLeft), peakDbfs(largestTruePeakRight)],
    lufs: {
      momentary: lufsMomentary,
      shortTerm: lufsShortTerm,
      integrated: lufsIntegrated,
      lra: lra,
      momentaryLeft: lufsMomentaryLeft,
      momentaryRight: lufsMomentaryRight
    },
    rmsDecibels: [rmsDecibelsOf(rawSumOfSquaresLeft, sampleCount), rmsDecibelsOf(rawSumOfSquaresRight, sampleCount)],
    phaseCorrelation: correlation,
    phaseLed: phaseLed,
    phaseSide: phaseSideBlock(engine.phaseState, inputLeft, inputRight, engine.mxlFeed ? engine.mxlRate : (engine.audioContext?.sampleRate ?? 48000)),
    lissajous: lissajousBlock(engine.phaseState, inputLeft, inputRight),
    peak: [peakLeft, peakRight],
    hasAudio: hasSignal
  };
}
