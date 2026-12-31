/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The WebAssembly meter path: it runs a block through the WASM (WebAssembly) DSP (Digital Signal Processing) and writes the result into the meter values.
 *
 * Why: the WASM DSP is the fast path of the meters. Its loudness values are not used: loudness.ts meters ITU-R BS.1770
 * for both paths. A separate file, because js-levels.ts is the other path.
 *
 * Used by: src/audio/audio-engine.ts (processAudioBlockBuffers).
 */

import type { XtmAudioEngine } from '../audio-engine';
import { vuDecibelsOf } from '../../../SUB MODULE - VU.WBSps.ca/web/ballistics/vu';
import { blockRmsDecibels } from './block-rms';
import { phaseLedOf, phaseSideBlock, lissajousBlock } from '../../../SUB MODULE - Phase.WBSps.ca/web/dsp/phase-correlation';
import { meterLoudness } from '../../../SUB MODULE - Loudness.WBSps.ca/web/dsp/loudness';
import { meterRate } from './coefficients';

/** Meters one block with the WASM DSP. Gives true when it did, false when the WASM is not ready. Why: the engine then uses the JavaScript path. */
export function processWasmBlock(engine: XtmAudioEngine, inputLeft: Float32Array, inputRight: Float32Array): boolean {
  if (!engine.wasmDsp.ready) return false;
  const ok = engine.wasmDsp.process(inputLeft, inputRight, engine.wasmResult);
  if (!ok) return false;

  const result = engine.wasmResult;
  const levels = engine.currentLevels;
  levels.vu[0] = result.vuLeft;
  levels.vu[1] = result.vuRight;
  levels.vuDecibels[0] = vuDecibelsOf(result.vuLeft);
  levels.vuDecibels[1] = vuDecibelsOf(result.vuRight);
  levels.ppm[0] = result.ppmFractionLeft;
  levels.ppm[1] = result.ppmFractionRight;
  levels.ppmDecibels[0] = result.ppmDecibelsLeft;
  levels.ppmDecibels[1] = result.ppmDecibelsRight;
  levels.dbfs[0] = result.dbfsLeft;
  levels.dbfs[1] = result.dbfsRight;
  levels.dbfs[2] = result.dbfsSum;
  levels.dbfs[3] = result.dbfsDifference;
  levels.truePeak[0] = result.truePeakLeft;
  levels.truePeak[1] = result.truePeakRight;
  // The WASM DSP gives no RMS (Root Mean Square): the raw RMS of the block, the same as the JS path (issue #77).
  levels.rmsDecibels[0] = blockRmsDecibels(inputLeft);
  levels.rmsDecibels[1] = blockRmsDecibels(inputRight);
  levels.phaseCorrelation = result.phaseCorrelation;
  levels.hasAudio = result.hasAudio;
  levels.peak[0] = result.peakLeft;
  levels.peak[1] = result.peakRight;

  levels.phaseLed = phaseLedOf(result.phaseCorrelation, result.hasAudio);
  levels.phaseSide = phaseSideBlock(engine.phaseState, inputLeft, inputRight, engine.mxlFeed ? engine.mxlRate : (engine.audioContext?.sampleRate ?? 48000));
  levels.lissajous = lissajousBlock(engine.phaseState, inputLeft, inputRight);

  // The loudness is not the WASM DSP's: the gates and the rectangular windows of BS.1770 are in loudness.ts.
  levels.lufs = meterLoudness(engine, inputLeft, inputRight, meterRate(engine) ?? 48000);

  return true;
}
