/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The RMS of one meter block in decibels (raw samples, no calibration; at least -60 decibels).
 *
 * Why: the JavaScript path and the WASM (WebAssembly) path must give the same RMS. The WASM DSP (Digital Signal Processing) gives no RMS, so the WASM path
 * calculates it here (issue #77). A separate file with no imports, so that Node can test it.
 *
 * Used by: js-levels.ts, wasm-levels.ts, tools/check-meter-rms.mjs.
 */

/** The lowest RMS (Root Mean Square) the meters show (decibels). */
export const RMS_FLOOR_DECIBELS = -60;

/** Gives the RMS in decibels of a sum of squares over `sampleCount` samples (at least -60 decibels). Why: js-levels.ts adds the squares in its own loop. */
export function rmsDecibelsOf(sumOfSquares: number, sampleCount: number): number {
  return sumOfSquares > 0 && sampleCount > 0 ? Math.max(RMS_FLOOR_DECIBELS, 10 * Math.log10(sumOfSquares / sampleCount)) : RMS_FLOOR_DECIBELS;
}

/** Gives the RMS in decibels of one block of samples (at least -60 decibels). Why: the WASM path has no loop of its own over the samples. */
export function blockRmsDecibels(block: Float32Array): number {
  let sumOfSquares = 0;
  for (let sampleIndex = 0; sampleIndex < block.length; sampleIndex++) sumOfSquares += block[sampleIndex] * block[sampleIndex];
  return rmsDecibelsOf(sumOfSquares, block.length);
}
