/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Computes again each set of coefficients that depends on the sample rate: VU, PPM, phase, K-weighting, loudness.
 *
 * Why: a new AudioContext can have a new sample rate. A separate file, because it calls the DSP of four meter repos.
 *
 * Used by: context.ts, src/audio/audio-engine.ts.
 */

import type { XtmAudioEngine } from '../audio-engine';
import { computeVuCoefficients } from '../../../VU.WBSps.ca/web/ballistics/vu';
import { computeDefaultPpmCoefficients } from '../../../PPM.WBSps.ca/web/ballistics/ppm';
import { computePhaseAlpha } from '../../../Phase.WBSps.ca/web/dsp/phase-correlation';
import { computeKWeightingCoefficients } from '../../../Loudness.WBSps.ca/web/dsp/k-weighting';
import { computeLufsTimeConstants } from '../../../Loudness.WBSps.ca/web/dsp/loudness';

/** Computes the coefficients for the sample rate of the engine's context. It does nothing without a context. */
export function calculateCoefficients(engine: XtmAudioEngine): void {
  if (!engine.ctx) return;
  const fs = engine.ctx.sampleRate;
  computeVuCoefficients(engine, fs);
  computeDefaultPpmCoefficients(engine, fs);
  computePhaseAlpha(engine, fs);
  computeKWeightingCoefficients(engine, fs);
  computeLufsTimeConstants(engine, fs);
}
