/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import { sampleRate, peakSensTrim } from "./state";
import { setRefLevel } from "./setRefLevel";
import { setVuBallistics } from "../../SUB MODULE - VU.WBSps.ca/assembly/setVuBallistics";
import { VU_DEFAULT_F0, VU_DEFAULT_ZETA } from "../../SUB MODULE - VU.WBSps.ca/assembly/constants";
import { updatePpmDecay } from "../../SUB MODULE - PPM.WBSps.ca/assembly/updatePpmDecay";
import { setPhaseSmoothing } from "../../SUB MODULE - Phase.WBSps.ca/assembly/setPhaseSmoothing";
import { initialiseBs1770Filters } from "../../SUB MODULE - Loudness.WBSps.ca/assembly/kweighting/initialiseBs1770Filters";
import { resetTruePeak } from "./truePeak";

/**
 * Initialize DSP (Digital Signal Processing) filters and ballistics for a specific sample rate and reference alignment
 */
export function initialiseDsp(requestedSampleRate: f64, referenceLevelDecibels: f64, peakTrim: f64): void {
  sampleRate = requestedSampleRate > 8000.0 ? requestedSampleRate : 48000.0;
  const samplePeriod: f64 = 1.0 / sampleRate;
  peakSensTrim = peakTrim;
  setRefLevel(referenceLevelDecibels, 0);

  // Standard VU (Volume Unit) meter (ANSI (American National Standards Institute) C16.5-1942): 300 milliseconds attack / 300 milliseconds release, 1.0-1.5% overshoot
  setVuBallistics(VU_DEFAULT_F0, VU_DEFAULT_ZETA);

  // PPM (Peak Programme Meter) attack and release for the selected PPM type
  updatePpmDecay();

  // Phase smoothing (about 300 milliseconds)
  setPhaseSmoothing(samplePeriod);

  // Initialize BS.1770-4 filters for sample rate
  initialiseBs1770Filters(sampleRate);

  // Clear the true peak interpolator (issue #116)
  resetTruePeak();
}
