/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The reference level of the calibration (analog decibels-unloaded, +4 = 0 VU (Volume Unit); or digital decibels full scale, -18 = 0 VU) and the PPM (Peak Programme Meter)
 * SENS trim.
 *
 * Why: the meters scale their readings by the reference. This file also sends the values to the WASM (WebAssembly) DSP (Digital Signal Processing) when it is
 * ready. A separate file, because the reference is one job of the engine.
 *
 * Used by: src/audio/audio-engine.ts, js-levels.ts, wasm-levels.ts.
 */

import type { XtmAudioEngine } from '../audio-engine';

/** Sets the reference level in decibels-unloaded (default +4, -60 to +30), or in decibels full scale when `isDigital` is true. Why: 0 VU follows the reference. */
export function setReferenceLevel(engine: XtmAudioEngine, levelDecibels: number, isDigital: boolean = false): void {
  engine.referenceLevelDecibels = levelDecibels;
  engine.isReferenceDigital = isDigital;
  if (engine.wasmDsp && engine.wasmDsp.ready) {
    engine.wasmDsp.setReferenceLevel(levelDecibels, isDigital);
  }
}

/** Sets the PPM's peak sensitivity trim (decibels). Why: the SENS trim in the drawer. */
export function setPeakSensTrim(engine: XtmAudioEngine, decibels: number): void {
  engine.peakSensTrim = decibels;
  if (engine.wasmDsp && engine.wasmDsp.ready) {
    engine.wasmDsp.setPeakTrim(decibels);
  }
}

/**
 * Gives the linear gain that moves the reference level to 0 VU.
 *
 * Why: the standard broadcast alignment is 0 VU = +4 decibels-unloaded (-18 decibels full scale). The calibration scales with engine.referenceLevelDecibels.
 */
export function referenceCalibrationGain(engine: XtmAudioEngine): number {
  return engine.isReferenceDigital
    ? Math.pow(10, (-18 - engine.referenceLevelDecibels) / 20)
    : Math.pow(10, (4 - engine.referenceLevelDecibels) / 20);
}
