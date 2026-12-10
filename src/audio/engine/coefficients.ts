/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Recomputes every sample-rate dependent coefficient set (VU, PPM, phase,
 * K-weighting, loudness time constants).
 */

import type { XtmAudioEngine } from '../audio-engine';
import { computeVuCoefficients } from '../../../VU.WBSps.ca/web/ballistics/vu';
import { computeDefaultPpmCoefficients } from '../../../PPM.WBSps.ca/web/ballistics/ppm';
import { computePhaseAlpha } from '../../../Phase.WBSps.ca/web/dsp/phase-correlation';
import { computeKWeightingCoefficients } from '../../../Loudness.WBSps.ca/web/dsp/k-weighting';
import { computeLufsTimeConstants } from '../../../Loudness.WBSps.ca/web/dsp/loudness';

export function calculateCoefficients(engine: XtmAudioEngine): void {
  if (!engine.ctx) return;
  const fs = engine.ctx.sampleRate;
  computeVuCoefficients(engine, fs);
  computeDefaultPpmCoefficients(engine, fs);
  computePhaseAlpha(engine, fs);
  computeKWeightingCoefficients(engine, fs);
  computeLufsTimeConstants(engine, fs);
}
