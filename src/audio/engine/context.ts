/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Makes the AudioContext, loads the AudioWorklet module and starts the WASM DSP.
 *
 * Why: each source needs a running context, a meter processor and the DSP. A separate file, because the start of
 * the audio is one job of the engine.
 *
 * Used by: src/audio/audio-engine.ts, graph.ts, the source files in sources/.
 */

import type { XtmAudioEngine } from '../audio-engine';
import { INLINE_WORKLET_CODE, WORKLET_MODULE_URLS } from './worklet-source';
import { calculateCoefficients } from './coefficients';

/**
 * Makes the AudioContext when there is none. When it runs, computes the coefficients, loads the worklet and the WASM.
 *
 * Why: a suspended context returns at once, so that the caller can wait for a user gesture.
 */
export async function ensureContext(engine: XtmAudioEngine): Promise<AudioContext> {
  if (!engine.ctx) {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    engine.ctx = new AudioCtx({ latencyHint: 'interactive' });
  }
  // A suspended context returns now. The caller waits for a user gesture.
  if (engine.ctx.state === 'suspended') {
    return engine.ctx;
  }

  calculateCoefficients(engine);
  await initWorklet(engine);
  await engine.wasmDsp.load();
  if (engine.ctx && engine.wasmDsp.ready) {
    engine.wasmDsp.init(engine.ctx.sampleRate, engine.refLevelDb, engine.peakSensTrim);
    // Set the reference again WITH its digital/analog flag. Without the flag, a digital -18 dBFS reference was
    // read as analog dBu after each source change. This added approx. 22 dB of gain, and the needles stayed at
    // full scale until the user touched SENS.
    engine.wasmDsp.setRefLevel(engine.refLevelDb, engine.isRefDigital);
    engine.wasmDsp.setPeakTrim(engine.peakSensTrim);
  }
  return engine.ctx;
}

/**
 * Loads the AudioWorklet module (the URLs in order, then the inline blob). It does nothing when it is loaded.
 *
 * Why: the meters run on the audio thread with low latency. When nothing loads, the graph uses a ScriptProcessor.
 */
export async function initWorklet(engine: XtmAudioEngine): Promise<void> {
  if (engine.workletLoaded || !engine.ctx || !engine.ctx.audioWorklet) return;
  const [urlA, urlB, urlC] = WORKLET_MODULE_URLS;
  try {
    try {
      await engine.ctx.audioWorklet.addModule(urlA);
    } catch {
      try {
        await engine.ctx.audioWorklet.addModule(urlB);
      } catch {
        await engine.ctx.audioWorklet.addModule(urlC);
      }
    }
    engine.workletLoaded = true;
  } catch (_) {
    try {
      const blob = new Blob([INLINE_WORKLET_CODE], { type: 'application/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      await engine.ctx.audioWorklet.addModule(blobUrl);
      URL.revokeObjectURL(blobUrl);
      engine.workletLoaded = true;
    } catch (err) {
      engine.workletLoaded = false;
    }
  }
}
