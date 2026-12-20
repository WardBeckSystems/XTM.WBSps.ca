/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The WebAssembly meter path: it runs a block through the WASM (WebAssembly) DSP (Digital Signal Processing) and writes the result into the meter values.
 *
 * Why: the WASM DSP is the fast path of the meters. It does not hold the integrated loudness (BS.1770-4, gated) and
 * the LRA over time, so this file adds them. A separate file, because js-levels.ts is the other path.
 *
 * Used by: src/audio/audio-engine.ts (processAudioBlockBuffers).
 */

import type { XtmAudioEngine } from '../audio-engine';
import { vuDbOf } from '../../../VU.WBSps.ca/web/ballistics/vu';
import { blockRmsDecibels } from './block-rms';
import { phaseLedOf, phaseSideBlock, lissajousBlock } from '../../../Phase.WBSps.ca/web/dsp/phase-correlation';
import {
  LUFS_ABSOLUTE_GATE_Z,
  accumulateIntegrated,
  integratedLufs,
  pushShortTerm
} from '../../../Loudness.WBSps.ca/web/dsp/loudness';

/** Meters one block with the WASM DSP. Gives true when it did, false when the WASM is not ready. Why: the engine then uses the JavaScript path. */
export function processWasmBlock(engine: XtmAudioEngine, inputLeft: Float32Array, inputRight: Float32Array): boolean {
  if (!engine.wasmDsp.ready) return false;
  const ok = engine.wasmDsp.process(inputLeft, inputRight, engine.wasmResult);
  if (!ok) return false;

  const result = engine.wasmResult;
  const levels = engine.currentLevels;
  levels.vu[0] = result.vuL;
  levels.vu[1] = result.vuR;
  levels.vuDb[0] = vuDbOf(result.vuL);
  levels.vuDb[1] = vuDbOf(result.vuR);
  levels.ppm[0] = result.ppmFracL;
  levels.ppm[1] = result.ppmFracR;
  levels.ppmDb[0] = result.ppmDbL;
  levels.ppmDb[1] = result.ppmDbR;
  levels.dbfs[0] = result.dbfsA;
  levels.dbfs[1] = result.dbfsB;
  levels.dbfs[2] = result.dbfsSum;
  levels.dbfs[3] = result.dbfsDiff;
  levels.tp[0] = result.tpA;
  levels.tp[1] = result.tpB;
  // The WASM DSP gives no RMS (Root Mean Square): the raw RMS of the block, the same as the JS path (issue #77).
  levels.rmsDb[0] = blockRmsDecibels(inputLeft);
  levels.rmsDb[1] = blockRmsDecibels(inputRight);
  levels.lufs.m = result.lufsM;
  levels.lufs.s = result.lufsS;
  levels.lufs.mL = result.lufsML;
  levels.lufs.mR = result.lufsMR;
  levels.phaseCorrelation = result.phaseCorr;
  levels.hasAudio = result.hasAudio;
  levels.peak[0] = result.peakA;
  levels.peak[1] = result.peakB;

  levels.phaseLed = phaseLedOf(result.phaseCorr, result.hasAudio);
  levels.phaseSide = phaseSideBlock(engine.phaseState, inputLeft, inputRight, engine.mxlFeed ? engine.mxlRate : (engine.ctx?.sampleRate ?? 48000));
  levels.lissajous = lissajousBlock(engine.phaseState, inputLeft, inputRight);

  // The gated integrated loudness and the LRA over time (BS.1770-4).
  const blockEnergy = result.blockEnergy > 0 ? result.blockEnergy : (result.lufsM > -70 ? Math.pow(10, (result.lufsM + 0.691) / 10) : 0);

  if ((result.hasAudio || blockEnergy > LUFS_ABSOLUTE_GATE_Z) && blockEnergy > LUFS_ABSOLUTE_GATE_Z) { // above the absolute gate of -70 LUFS (Loudness Units relative to Full Scale)
    accumulateIntegrated(engine.lufsState, blockEnergy);
  }

  levels.lufs.i = integratedLufs(engine.lufsState);

  // Keep the short-term history for the LRA (loudness range).
  // A value goes in each 100 milliseconds of audio, and the LRA is calculated only then (XTM (Ward-Beck XTM console)#80).
  const rate = engine.mxlFeed ? engine.mxlRate : (engine.ctx?.sampleRate ?? 48000);
  pushShortTerm(engine.lufsState, result.lufsS, inputLeft.length / rate);
  levels.lufs.lra = engine.lufsState.lra;

  return true;
}
