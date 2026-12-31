/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Computes again each set of coefficients that depends on the sample rate: VU (Volume Unit), PPM (Peak Programme Meter), phase, K-weighting, loudness.
 *
 * Why: a new AudioContext can have a new sample rate. A separate file, because it calls the DSP (Digital Signal Processing) of four meter repositories.
 *
 * Used by: context.ts, src/audio/audio-engine.ts.
 */

import type { XtmAudioEngine } from '../audio-engine';
import { computeVuCoefficients } from '../../../SUB MODULE - VU.WBSps.ca/web/ballistics/vu';
import { computeDefaultPpmCoefficients } from '../../../SUB MODULE - PPM.WBSps.ca/web/ballistics/ppm';
import { computePhaseAlpha } from '../../../SUB MODULE - Phase.WBSps.ca/web/dsp/phase-correlation';
import { computeLoudnessWeightingCoefficients } from '../../../SUB MODULE - Loudness.WBSps.ca/web/dsp/k-weighting';
import { computeLufsTimeConstants } from '../../../SUB MODULE - Loudness.WBSps.ca/web/dsp/loudness';

/**
 * Gives the rate of the samples the meters get: the MXL (Media eXchange Layer) feed's rate while a feed meters, else the context's rate
 * (null without a context).
 *
 * Why: an MXL feed does not go through the context, so its rate can be another (issue #77).
 */
export function meterRate(engine: XtmAudioEngine): number | null {
  if (engine.mxlFeed) return engine.mxlRate;
  return engine.audioContext ? engine.audioContext.sampleRate : null;
}

/** Computes the coefficients for the rate of the metered samples (meterRate). It does nothing when there is no rate. */
export function calculateCoefficients(engine: XtmAudioEngine): void {
  const sampleRate = meterRate(engine);
  if (!sampleRate) return;
  computeVuCoefficients(engine, sampleRate);
  computeDefaultPpmCoefficients(engine, sampleRate);
  computePhaseAlpha(engine, sampleRate);
  computeLoudnessWeightingCoefficients(engine, sampleRate);
  computeLufsTimeConstants(engine, sampleRate);
}
