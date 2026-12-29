/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import { MAXIMUM_BUFFER_SIZE } from "./constants";
import { inputBufferL, inputBufferR, outputTelemetry } from "./buffers";
import { sampleRate, calGain } from "./state";
import { peakToDbfs } from "./peakToDbfs";
import { truePeakLeft, truePeakRight } from "./truePeak";
import { vuNeedleLeft, vuNeedleRight } from "../../SUB MODULE - VU.WBSps.ca/assembly/state";
import { processVuSample } from "../../SUB MODULE - VU.WBSps.ca/assembly/processVuSample";
import { weightingShelfLeft } from "../../SUB MODULE - Loudness.WBSps.ca/assembly/kweighting/weightingShelfLeft";
import { weightingShelfRight } from "../../SUB MODULE - Loudness.WBSps.ca/assembly/kweighting/weightingShelfRight";
import { weightingHighPassLeft } from "../../SUB MODULE - Loudness.WBSps.ca/assembly/kweighting/weightingHighPassLeft";
import { weightingHighPassRight } from "../../SUB MODULE - Loudness.WBSps.ca/assembly/kweighting/weightingHighPassRight";
import { integrateLoudness } from "../../SUB MODULE - Loudness.WBSps.ca/assembly/integrateLoudness";
import { powerToLufs } from "../../SUB MODULE - Loudness.WBSps.ca/assembly/powerToLufs";
import { momentaryMeanSquareLeft, momentaryMeanSquareRight, shortTermMeanSquareLeft, shortTermMeanSquareRight } from "../../SUB MODULE - Loudness.WBSps.ca/assembly/state";
import { ppmEnvelopeLeft, ppmEnvelopeRight } from "../../SUB MODULE - PPM.WBSps.ca/assembly/state";
import { processPpmSample } from "../../SUB MODULE - PPM.WBSps.ca/assembly/processPpmSample";
import { ppmEnvelopeToDecibels } from "../../SUB MODULE - PPM.WBSps.ca/assembly/ppmEnvelopeToDecibels";
import { ppmDecibelsToFraction } from "../../SUB MODULE - PPM.WBSps.ca/assembly/ppmDecibelsToFraction";
import { phaseCorrelation } from "../../SUB MODULE - Phase.WBSps.ca/assembly/state";
import { processPhaseSample } from "../../SUB MODULE - Phase.WBSps.ca/assembly/processPhaseSample";
import { updatePhaseCorrelation } from "../../SUB MODULE - Phase.WBSps.ca/assembly/updatePhaseCorrelation";

/**
 * High-speed DSP (Digital Signal Processing) block executed over linear WASM (WebAssembly) memory.
 * Computes calibrated VU (Volume Unit), PPM (Peak Programme Meter), sample peak, true peak (BS.1770-4 Annex 2, 4 times
 * oversampled: truePeak.ts), sum and difference, phase and BS.1770 LUFS (Loudness Units relative to Full Scale).
 * The name processBlock is the WASM export interface.
 */
export function processBlock(requestedSampleCount: i32): void {
  if (requestedSampleCount <= 0) return;
  const sampleCount: i32 = requestedSampleCount > MAXIMUM_BUFFER_SIZE ? MAXIMUM_BUFFER_SIZE : requestedSampleCount;

  let hasSignal: boolean = false;
  let peakLeft: f32 = 0.0;
  let peakRight: f32 = 0.0;
  let peakSum: f32 = 0.0;
  let peakDifference: f32 = 0.0;
  let truePeakLeftMaximum: f64 = 0.0;
  let truePeakRightMaximum: f64 = 0.0;

  let weightedSumOfSquaresLeft: f64 = 0.0;
  let weightedSumOfSquaresRight: f64 = 0.0;

  for (let sampleIndex: i32 = 0; sampleIndex < sampleCount; sampleIndex++) {
    const rawInputLeft: f32 = unchecked(inputBufferL[sampleIndex]);
    const rawInputRight: f32 = unchecked(inputBufferR[sampleIndex]);

    const calibratedLeft: f64 = (<f64>rawInputLeft) * calGain;
    const calibratedRight: f64 = (<f64>rawInputRight) * calGain;

    const rectifiedLeft: f64 = Math.abs(calibratedLeft);
    const rectifiedRight: f64 = Math.abs(calibratedRight);

    if (rectifiedLeft > 0.0001 || rectifiedRight > 0.0001) hasSignal = true;

    // 1. VU Ballistics
    processVuSample(rectifiedLeft, rectifiedRight);

    // Peak and sum / difference tracking
    const absoluteLeft: f32 = <f32>Math.abs(<f64>rawInputLeft);
    const absoluteRight: f32 = <f32>Math.abs(<f64>rawInputRight);
    const absoluteSum: f32 = <f32>Math.abs(<f64>(rawInputLeft + rawInputRight));
    const absoluteDifference: f32 = <f32>Math.abs(<f64>(rawInputLeft - rawInputRight));

    if (absoluteLeft > peakLeft) peakLeft = absoluteLeft;
    if (absoluteRight > peakRight) peakRight = absoluteRight;
    if (absoluteSum > peakSum) peakSum = absoluteSum;
    if (absoluteDifference > peakDifference) peakDifference = absoluteDifference;

    // True peak (in decibels true peak): the raw sample, 4 times oversampled (issue #116)
    const truePeakLeftSample: f64 = truePeakLeft(<f64>rawInputLeft);
    const truePeakRightSample: f64 = truePeakRight(<f64>rawInputRight);
    if (truePeakLeftSample > truePeakLeftMaximum) truePeakLeftMaximum = truePeakLeftSample;
    if (truePeakRightSample > truePeakRightMaximum) truePeakRightMaximum = truePeakRightSample;

    // 2. K-Weighting Stage 1: High Shelf
    const shelvedLeft: f64 = weightingShelfLeft(<f64>rawInputLeft);
    const shelvedRight: f64 = weightingShelfRight(<f64>rawInputRight);

    // 3. K-Weighting Stage 2: High Pass RLB (Revised Low-frequency B-weighting)
    const weightedLeft: f64 = weightingHighPassLeft(shelvedLeft);
    const weightedRight: f64 = weightingHighPassRight(shelvedRight);

    weightedSumOfSquaresLeft += weightedLeft * weightedLeft;
    weightedSumOfSquaresRight += weightedRight * weightedRight;

    // 4. PPM Peak Ballistics (IEC (International Electrotechnical Commission) 60268-10 Quasi-Peak)
    processPpmSample(rectifiedLeft, rectifiedRight);

    // 5. Stereo Phase Correlation
    processPhaseSample(calibratedLeft, calibratedRight);
  }

  // Calculate Output Metrics
  updatePhaseCorrelation(hasSignal);

  // PPM decibels and needle fractions (Broadcast alignment: 0 decibels PPM = -18 dBFS (decibels relative to full scale) reference level)
  const ppmDecibelsLeft: f64 = ppmEnvelopeToDecibels(ppmEnvelopeLeft);
  const ppmDecibelsRight: f64 = ppmEnvelopeToDecibels(ppmEnvelopeRight);
  const ppmFractionLeft: f64 = ppmDecibelsToFraction(ppmDecibelsLeft);
  const ppmFractionRight: f64 = ppmDecibelsToFraction(ppmDecibelsRight);

  // Digital Peak Full Scale (decibels relative to full scale)
  const dbfsLeft: f64 = peakToDbfs(peakLeft);
  const dbfsRight: f64 = peakToDbfs(peakRight);
  const dbfsSum: f64 = peakToDbfs(peakSum);
  const dbfsDifference: f64 = peakToDbfs(peakDifference);

  // LUFS Integration (ITU-R (International Telecommunication Union, Radiocommunication Sector) BS.1770-4)
  const blockMeanSquareLeft: f64 = weightedSumOfSquaresLeft / (<f64>sampleCount);
  const blockMeanSquareRight: f64 = weightedSumOfSquaresRight / (<f64>sampleCount);
  const blockMeanSquareTotal: f64 = blockMeanSquareLeft + blockMeanSquareRight;

  // Real block duration in seconds for accurate integration time constants
  const blockSeconds: f64 = (<f64>sampleCount) / sampleRate;
  integrateLoudness(blockMeanSquareLeft, blockMeanSquareRight, blockSeconds, hasSignal);

  const loudnessMomentary: f64 = powerToLufs(momentaryMeanSquareLeft + momentaryMeanSquareRight);
  const loudnessShortTerm: f64 = powerToLufs(shortTermMeanSquareLeft + shortTermMeanSquareRight);
  const loudnessMomentaryLeft: f64 = powerToLufs(momentaryMeanSquareLeft);
  const loudnessMomentaryRight: f64 = powerToLufs(momentaryMeanSquareRight);

  // Write out 22 telemetry floats directly into the WASM output array
  unchecked(outputTelemetry[0] = <f32>vuNeedleLeft);
  unchecked(outputTelemetry[1] = <f32>vuNeedleRight);
  unchecked(outputTelemetry[2] = <f32>ppmDecibelsLeft);
  unchecked(outputTelemetry[3] = <f32>ppmDecibelsRight);
  unchecked(outputTelemetry[4] = <f32>ppmFractionLeft);
  unchecked(outputTelemetry[5] = <f32>ppmFractionRight);
  unchecked(outputTelemetry[6] = <f32>dbfsLeft);
  unchecked(outputTelemetry[7] = <f32>dbfsRight);
  unchecked(outputTelemetry[8] = <f32>dbfsSum);
  unchecked(outputTelemetry[9] = <f32>dbfsDifference);
  unchecked(outputTelemetry[10] = <f32>loudnessMomentary);
  unchecked(outputTelemetry[11] = <f32>loudnessShortTerm);
  unchecked(outputTelemetry[12] = <f32>phaseCorrelation);
  unchecked(outputTelemetry[13] = hasSignal ? 1.0 : 0.0);
  unchecked(outputTelemetry[14] = peakLeft >= 1.0 ? 1.0 : 0.0);
  unchecked(outputTelemetry[15] = peakRight >= 1.0 ? 1.0 : 0.0);
  unchecked(outputTelemetry[16] = <f32>loudnessMomentaryLeft);
  unchecked(outputTelemetry[17] = <f32>loudnessMomentaryRight);
  unchecked(outputTelemetry[18] = <f32>blockMeanSquareTotal);
  unchecked(outputTelemetry[19] = 0.0);
  unchecked(outputTelemetry[20] = <f32>peakToDbfs(<f32>truePeakLeftMaximum));
  unchecked(outputTelemetry[21] = <f32>peakToDbfs(<f32>truePeakRightMaximum));
}
