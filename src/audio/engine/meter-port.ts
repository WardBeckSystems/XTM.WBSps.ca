/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The port of the meter's AudioWorklet: it gives each block to the engine, and pauses the processor when no block
 * is necessary.
 *
 * Why: the processor posted each block also while an MXL (Media eXchange Layer) flow fed the meters, and the main thread dropped it
 * (XTM (Ward-Beck XTM console) issue 80). A paused processor posts nothing. The processor pauses while an MXL feed meters, or while the page is
 * hidden (lazy off screen). A separate file, because the port is one job; graph.ts makes the node.
 *
 * Used by: graph.ts (wireMeterPort, syncMeterPause), sources/mxl-flow.ts (syncMeterPause).
 */

import type { XtmAudioEngine } from '../audio-engine';

/** The pause state last sent to each processor. Why: a message goes only when the state changes. */
const sentPause = new WeakMap<AudioWorkletNode, boolean>();
/** True when the visibilitychange listener is added. Why: one listener for the page, not one for each node. */
let listening = false;

/** Gives true when the graph's own input does not go to the meters. Why: then the processor posts nothing. */
export function meterPauseWanted(engine: XtmAudioEngine): boolean {
  return !!engine.mxlFeed || (typeof document !== 'undefined' && document.hidden);
}

/**
 * Sends `{pause}` to the meter processor when the wanted state is not the last sent state.
 *
 * Why: call it after engine.mxlFeed changes. The visibilitychange listener calls it when the page hides or shows.
 */
export function syncMeterPause(engine: XtmAudioEngine): void {
  const node = engine.processorNode;
  if (typeof AudioWorkletNode === 'undefined' || !(node instanceof AudioWorkletNode)) return;
  const pause = meterPauseWanted(engine);
  if (sentPause.get(node) === pause) return;
  sentPause.set(node, pause);
  node.port.postMessage({ pause });
}

/**
 * Gives the processor's blocks to engine.processAudioBlockBuffers, and sends the first pause state.
 *
 * Why: the processor transfers each block (no copy), so the engine gets the arrays as they come.
 */
export function wireMeterPort(engine: XtmAudioEngine, node: AudioWorkletNode): void {
  node.port.onmessage = (messageEvent) => {
    // A block that was on its way when an MXL feed started: the graph's own (silent) input. Ignore it.
    if (messageEvent.data && messageEvent.data.ch0 && messageEvent.data.ch1 && !engine.mxlFeed) {
      engine.processAudioBlockBuffers(messageEvent.data.ch0, messageEvent.data.ch1);
    }
  };
  if (!listening && typeof document !== 'undefined') {
    listening = true;
    document.addEventListener('visibilitychange', () => syncMeterPause(engine));
  }
  syncMeterPause(engine);
}
