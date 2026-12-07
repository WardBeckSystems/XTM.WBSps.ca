/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * Stereo phase correlation (Pearson product-moment, 300 ms integration)
 * and its mapping onto the 8-LED correlation display.
 */

import type { XtmAudioEngine } from '../audio-engine';
import type { PhaseCorrelationState } from './types';

/** Phase integration alpha (300 ms time constant) */
export function computePhaseAlpha(engine: XtmAudioEngine, fs: number): void {
  engine.phaseAlpha = 1.0 - Math.exp(-1.0 / (0.300 * fs));
}

/** Accumulate one calibrated stereo sample pair. */
export function phaseAccumulate(st: PhaseCorrelationState, alpha: number, sA: number, sB: number): void {
  st.sL2 += alpha * (sA * sA - st.sL2);
  st.sR2 += alpha * (sB * sB - st.sR2);
  st.sLR += alpha * (sA * sB - st.sLR);
}

/** Correlation index (-1.0 to +1.0); 1.0 when there is no signal. */
export function phaseCorrelationOf(st: PhaseCorrelationState, hasSignal: boolean): number {
  const denom = Math.sqrt(st.sL2 * st.sR2) + 1e-9;
  return hasSignal ? Math.max(-1.0, Math.min(1.0, st.sLR / denom)) : 1.0;
}

/**
 * Map correlation to 8 discrete LEDs (0 = -1.0 anti-phase, 7 = +1.0 mono in-phase)
 * using the JS-path thresholds; -1 when there is no signal.
 */
export function phaseLedOf(corr: number, hasSignal: boolean): number {
  let pLed = -1;
  if (hasSignal) {
    if (corr <= -0.75) pLed = 0;
    else if (corr <= -0.50) pLed = 1;
    else if (corr <= -0.20) pLed = 2;
    else if (corr <= 0.10)  pLed = 3;
    else if (corr <= 0.40)  pLed = 4;
    else if (corr <= 0.70)  pLed = 5;
    else if (corr <= 0.90)  pLed = 6;
    else pLed = 7;
  }
  return pLed;
}

/** Linear LED index used for the WASM path; -1 when there is no audio. */
export function phaseLedLinear(corr: number, hasAudio: boolean): number {
  let pIdx = Math.round((corr + 1.0) * 3.5);
  if (pIdx < 0) pIdx = 0;
  if (pIdx > 7) pIdx = 7;
  return hasAudio ? pIdx : -1;
}

/**
 * LEAD or LAG: which side of in-phase the right channel sits. For a sine with R behind L by φ, the mean of
 * L·dR/dt is ½·ω·sin φ, so its sign is the side (the correlation is cos φ and cannot tell). One pass over the
 * block, smoothed over 300 ms like the correlation; the side is held while sin φ is too small to tell.
 * Returns +1 LAG, -1 LEAD.
 */
export function phaseSideBlock(st: PhaseCorrelationState, inputL: Float32Array, inputR: Float32Array, fs: number): number {
  const len = inputL.length;
  if (!len) return st.side;
  let ldr = 0, ll = 0, dr2 = 0, prev = st.prevR;
  for (let i = 0; i < len; i++) {
    const l = inputL[i]!, r = inputR[i]!, d = r - prev;
    prev = r;
    ldr += l * d; ll += l * l; dr2 += d * d;
  }
  st.prevR = prev;
  const a = 1 - Math.exp(-len / (0.3 * fs));
  st.sLdR += a * (ldr / len - st.sLdR);
  st.sLL += a * (ll / len - st.sLL);
  st.sdR2 += a * (dr2 / len - st.sdR2);
  const sin = st.sLdR / (Math.sqrt(st.sLL * st.sdR2) + 1e-12);
  if (Math.abs(sin) > 0.03) st.side = sin > 0 ? 1 : -1;
  return st.side;
}

/**
 * The Lissajous trace: the block's L, R pairs at an even stride into st.xy (LISSAJOUS_POINTS of them,
 * interleaved), for the MXL phase unit's X-Y meter (meter/mxl-lissajous.ts). Returns the buffer.
 */
export function lissajousBlock(st: PhaseCorrelationState, inputL: Float32Array, inputR: Float32Array): Float32Array {
  const xy = st.xy, n = xy.length >> 1, len = Math.min(inputL.length, inputR.length);
  if (!len) return xy;
  for (let i = 0; i < n; i++) {
    const k = Math.min(len - 1, Math.floor(((i + 0.5) * len) / n));
    xy[2 * i] = inputL[k]!;
    xy[2 * i + 1] = inputR[k]!;
  }
  return xy;
}
