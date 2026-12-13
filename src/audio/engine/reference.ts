/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The reference level of the calibration (analog dBu, +4 dBu = 0 VU; or digital dBFS, -18 dBFS = 0 VU) and the PPM
 * SENS trim.
 *
 * Why: the meters scale their readings by the reference. This file also sends the values to the WASM DSP when it is
 * ready. A separate file, because the reference is one job of the engine.
 *
 * Used by: src/audio/audio-engine.ts, js-levels.ts, wasm-levels.ts.
 */

import type { XtmAudioEngine } from '../audio-engine';

/** Sets the reference level in dBu (default +4 dBu, -60 to +30), or in dBFS when `isDigital` is true. Why: 0 VU follows the reference. */
export function setReferenceLevel(engine: XtmAudioEngine, levelDb: number, isDigital: boolean = false): void {
  engine.refLevelDb = levelDb;
  engine.isRefDigital = isDigital;
  if (engine.wasmDsp && engine.wasmDsp.ready) {
    engine.wasmDsp.setRefLevel(levelDb, isDigital);
  }
}

/** Sets the PPM's peak sensitivity trim (dB). Why: the SENS trim in the drawer. */
export function setPeakSensTrim(engine: XtmAudioEngine, db: number): void {
  engine.peakSensTrim = db;
  if (engine.wasmDsp && engine.wasmDsp.ready) {
    engine.wasmDsp.setPeakTrim(db);
  }
}

/**
 * Gives the linear gain that moves the reference level to 0 VU.
 *
 * Why: the standard broadcast alignment is 0 VU = +4 dBu (-18 dBFS). The calibration scales with refLevelDb.
 */
export function referenceCalGain(engine: XtmAudioEngine): number {
  return engine.isRefDigital
    ? Math.pow(10, (-18 - engine.refLevelDb) / 20)
    : Math.pow(10, (4 - engine.refLevelDb) / 20);
}
