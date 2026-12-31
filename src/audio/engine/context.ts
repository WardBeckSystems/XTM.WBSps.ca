/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Makes the AudioContext, loads the AudioWorklet module and starts the WASM (WebAssembly) DSP (Digital Signal Processing).
 *
 * Why: each source needs a running context, a meter processor and the DSP. A separate file, because the start of
 * the audio is one job of the engine.
 *
 * Used by: src/audio/audio-engine.ts, graph.ts, the source files in sources/.
 */

import type { XtmAudioEngine } from '../audio-engine';
import { INLINE_WORKLET_CODE, WORKLET_MODULE_URLS } from './worklet-source';
import { calculateCoefficients, meterRate } from './coefficients';

/**
 * Makes the AudioContext when there is none. When it runs, computes the coefficients, loads the worklet and the WASM.
 *
 * Why: a suspended context returns at once, so that the caller can wait for a user gesture.
 */
export async function ensureContext(engine: XtmAudioEngine): Promise<AudioContext> {
  if (!engine.audioContext) {
    const AudioContextConstructor = window.AudioContext || (window as any).webkitAudioContext;
    engine.audioContext = new AudioContextConstructor({ latencyHint: 'interactive' });
  }
  // A suspended context returns now. The caller waits for a user gesture.
  if (engine.audioContext.state === 'suspended') {
    return engine.audioContext;
  }

  await initialiseWorklet(engine);
  await engine.wasmDsp.load();
  tuneMeterRate(engine);
  return engine.audioContext;
}

/**
 * Computes the coefficients and starts the WASM DSP for the rate of the metered samples (the MXL (Media eXchange Layer) feed's rate while a
 * feed meters, else the context's rate).
 *
 * Why: an MXL feed can have a rate that is not the context's rate, and it meters also while the context is
 * suspended. The VU (Volume Unit), PPM (Peak Programme Meter) and loudness time constants must follow the samples they get (issue #77).
 */
export function tuneMeterRate(engine: XtmAudioEngine): void {
  calculateCoefficients(engine);
  const rate = meterRate(engine);
  if (rate && engine.wasmDsp.ready) {
    engine.wasmDsp.initialise(rate, engine.referenceLevelDecibels, engine.peakSensTrim);
    // Set the reference again WITH its digital/analog flag. Without the flag, a digital -18 decibels-full-scale reference was
    // read as analog decibels-unloaded after each source change. This added about 22 decibels of gain, and the needles stayed at
    // full scale until the user touched SENS.
    engine.wasmDsp.setReferenceLevel(engine.referenceLevelDecibels, engine.isReferenceDigital);
    engine.wasmDsp.setPeakTrim(engine.peakSensTrim);
  }
}

/**
 * Loads the AudioWorklet module (the URLs in order, then the inline blob). It does nothing when it is loaded.
 *
 * Why: the meters run on the audio thread with low latency. When nothing loads, the graph uses a ScriptProcessor.
 */
export async function initialiseWorklet(engine: XtmAudioEngine): Promise<void> {
  if (engine.workletLoaded || !engine.audioContext || !engine.audioContext.audioWorklet) return;
  const [firstUrl, secondUrl, thirdUrl] = WORKLET_MODULE_URLS;
  try {
    try {
      await engine.audioContext.audioWorklet.addModule(firstUrl);
    } catch {
      try {
        await engine.audioContext.audioWorklet.addModule(secondUrl);
      } catch {
        await engine.audioContext.audioWorklet.addModule(thirdUrl);
      }
    }
    engine.workletLoaded = true;
  } catch (_) {
    try {
      const blob = new Blob([INLINE_WORKLET_CODE], { type: 'application/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      await engine.audioContext.audioWorklet.addModule(blobUrl);
      URL.revokeObjectURL(blobUrl);
      engine.workletLoaded = true;
    } catch (workletError) {
      engine.workletLoaded = false;
    }
  }
}
