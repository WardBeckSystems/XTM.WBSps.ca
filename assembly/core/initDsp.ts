/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import { sampleRate, peakSensTrim } from "./state";
import { setRefLevel } from "./setRefLevel";
import { setVuBallistics } from "../../VU.WBSps.ca/assembly/setVuBallistics";
import { VU_DEFAULT_F0, VU_DEFAULT_ZETA } from "../../VU.WBSps.ca/assembly/constants";
import { updatePpmDecay } from "../../PPM.WBSps.ca/assembly/updatePpmDecay";
import { setPhaseSmoothing } from "../../Phase.WBSps.ca/assembly/setPhaseSmoothing";
import { initBs1770Filters } from "../../Loudness.WBSps.ca/assembly/kweighting/initBs1770Filters";
import { resetTruePeak } from "./truePeak";

/**
 * Initialize DSP filters and ballistics for a specific sample rate and reference alignment
 */
export function initDsp(sr: f64, refLevelDb: f64, peakTrim: f64): void {
  sampleRate = sr > 8000.0 ? sr : 48000.0;
  const dt: f64 = 1.0 / sampleRate;
  peakSensTrim = peakTrim;
  setRefLevel(refLevelDb, 0);

  // Standard VU (ANSI C16.5-1942): 300ms attack / 300ms release, 1.0-1.5% overshoot
  setVuBallistics(VU_DEFAULT_F0, VU_DEFAULT_ZETA);

  // PPM Attack & Release for the selected PPM type
  updatePpmDecay();

  // Phase smoothing (~300ms)
  setPhaseSmoothing(dt);

  // Initialize BS.1770-4 filters for sample rate
  initBs1770Filters(sampleRate);

  // Clear the true peak interpolator (issue #116)
  resetTruePeak();
}
