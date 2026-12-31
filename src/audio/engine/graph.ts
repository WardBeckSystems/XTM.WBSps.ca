/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Web Audio graph of the meter: source → trim → (inserts) → HPF (High-Pass Filter) → monitor / cue / meter processor, and the stop
 * of the active source.
 *
 * Why: each source connects into one graph that stays. More than one source can sum on the bus at once (for
 * example, the POD-33 tone and the M452S Bit Spitter flows). A separate file, because the graph is one job of the
 * engine.
 *
 * Used by: src/audio/audio-engine.ts (and through it, the Generators repository), the source files in sources/.
 */

import type { XtmAudioEngine } from '../audio-engine';
import { METER_BLOCK_FRAMES, WORKLET_PROCESSOR_NAME } from './worklet-source';
import { syncMeterPause, wireMeterPort } from './meter-port';
import { initialiseWorklet, tuneMeterRate } from './context';
import { HIGH_PASS_ON_HERTZ, updateHpfState, updateInputGain, updateMonitorState } from './signal-chain';
import { clearLufsAccumulators } from '../../../SUB MODULE - Loudness.WBSps.ca/web/dsp/loudness';
import { createCurrentLevels } from './types';
import { tapChannels } from './surround';
import { inserts } from './inserts';

/**
 * Connects the meters' processor after the HPF: the AudioWorklet, else a ScriptProcessor.
 *
 * Why: the meters need each block. The worklet's module loads also while the context waits for a click (addModule
 * does not need a running context). So, the deprecated ScriptProcessor is made only when the worklet cannot load.
 */
function attachMeterProcessor(engine: XtmAudioEngine, audioContext: AudioContext, sink: AudioNode): void {
  const attach = () => {
    if (engine.audioContext !== audioContext || engine.processorNode || !engine.hpfNode) return;
    if (engine.workletLoaded && typeof AudioWorkletNode !== 'undefined') {
      try {
        // Blocks of 1024 frames (about 47 messages each second at 48 kHz), not each render quantum (XTM (Ward-Beck XTM console)#80).
        const node = new AudioWorkletNode(audioContext, WORKLET_PROCESSOR_NAME, { processorOptions: { bufSize: METER_BLOCK_FRAMES } });
        engine.processorNode = node;
        wireMeterPort(engine, node);
      } catch (_) {
        engine.processorNode = null;
      }
    }
    if (!engine.processorNode) {
      // The old fallback: this browser has no AudioWorklet.
      const scriptProcessor = audioContext.createScriptProcessor(1024, 2, 2);
      scriptProcessor.onaudioprocess = (processingEvent) => { if (!engine.mxlFeed) engine.processAudioBlock(processingEvent); };
      engine.processorNode = scriptProcessor;
    }
    engine.hpfNode.connect(engine.processorNode);
    engine.processorNode.connect(sink);
  };
  if (engine.workletLoaded || !audioContext.audioWorklet) attach();
  else initialiseWorklet(engine).then(attach, attach);
}

/**
 * Makes the graph once (input bus, HPF, monitor, cue, meters, 5.1 meters, inserts) and gives the stereo entry of the
 * sources. Gives null without a context.
 *
 * Why: the graph stays connected, so that more than one source can sum on the bus.
 */
export function ensureAudioGraph(engine: XtmAudioEngine): GainNode | null {
  const audioContext = engine.audioContext;
  if (!audioContext) return null;

  if (!engine.inputGainNode) {
    // The input trim and the summing bus.
    engine.inputGainNode = audioContext.createGain();
    // 5.1 (user, 2026-12-03: every routing, metering and monitoring point thinks 5.1). 'speakers' puts a stereo
    // source on L / R, and a 5.1 source on all six. The system output and the stereo meters fold it down (ITU (International Telecommunication Union)) at the end.
    engine.inputGainNode.channelCount = 6;
    engine.inputGainNode.channelCountMode = 'explicit';
    engine.inputGainNode.channelInterpretation = 'speakers';
    updateInputGain(engine);

    // The high-pass filter (sub-audible rumble cut: 80 hertz when in, 5 hertz when out).
    engine.hpfNode = audioContext.createBiquadFilter();
    engine.hpfNode.type = 'highpass';
    engine.hpfNode.frequency.setValueAtTime(HIGH_PASS_ON_HERTZ, audioContext.currentTime);
    engine.hpfNode.Q.setValueAtTime(0.707, audioContext.currentTime);
    updateHpfState(engine);

    // The monitor (listen-through) output.
    engine.monitorGainNode = audioContext.createGain();
    updateMonitorState(engine);
    engine.monitorGainNode.connect(audioContext.destination);

    // The channel splitter (left = channel A, right = channel B).
    engine.splitterNode = audioContext.createChannelSplitter(2);

    engine.inputGainNode.connect(engine.hpfNode);
    engine.hpfNode.connect(engine.monitorGainNode);
    // Cue / HP: silent until the router puts the input on Cue (setCue).
    engine.cueGainNode = audioContext.createGain();
    engine.cueGainNode.gain.value = 0;
    engine.hpfNode.connect(engine.cueGainNode);

    // The meters' processor goes into a silent sink. A processor runs only when it reaches the destination.
    const silentGain = audioContext.createGain();
    silentGain.gain.value = 0.0;
    silentGain.connect(audioContext.destination);
    attachMeterProcessor(engine, audioContext, silentGain);
    // One meter for each channel of the 5.1 strip (L R C LFE (Low-Frequency Effects) Ls Rs), after the HPF: what is heard.
    tapChannels(audioContext, engine.hpfNode, () => !engine.mxlFeed);
    // The modules of the FILTERS and COMPRESSOR racks go between the trim and the HPF (heard, metered, on Cue).
    void inserts.attach(audioContext, engine.inputGainNode, engine.hpfNode, () => !!engine.mxlFeed);
    // The entry of the sources is stereo. So, a mono source (a tone, a microphone) goes on L + R as before, not on the
    // centre that the 5.1 rules give it, and 0 VU (Volume Unit) stays 0 VU on the stereo needles. Stereo goes on the bus's L / R.
    engine.stereoInNode = audioContext.createGain();
    engine.stereoInNode.channelCount = 2;
    engine.stereoInNode.channelCountMode = 'explicit';
    engine.stereoInNode.channelInterpretation = 'speakers';
    engine.stereoInNode.connect(engine.inputGainNode);
  }

  return engine.stereoInNode;
}

/**
 * Connects a source into the graph, in place of the old source node. `sourceObj` is a MediaStream, or a node when
 * `isDirectNode` is true.
 *
 * Why: each source connector calls it.
 */
export function setupAudioGraph(engine: XtmAudioEngine, sourceObject: any, isDirectNode: boolean = false): void {
  const audioContext = engine.audioContext;
  if (!audioContext) return;

  const bus = ensureAudioGraph(engine);
  if (!bus) return;

  if (engine.sourceNode) {
    try { engine.sourceNode.disconnect(); } catch (_) {}
  }

  if (isDirectNode) {
    engine.sourceNode = sourceObject;
  } else {
    engine.sourceNode = audioContext.createMediaStreamSource(sourceObject);
  }

  try {
    engine.sourceNode?.connect(bus);
  } catch (graphError) {
    console.warn('Error connecting source node to audio graph:', graphError);
  }
}

/**
 * Stops the source now: the MXL (Media eXchange Layer) feed, the generators and the stream. A live tab share or microphone stays open (parked).
 *
 * Why: a new source replaces the old one. The integrated loudness and the LRA (Loudness Range) start again.
 */
export function stopCurrentSource(engine: XtmAudioEngine): void {
  // The shared tab stays a live source while its share lasts (parked below). It is marked as gone only when its
  // track ends or the user stops it.
  if (engine.mxlFeed) {
    engine.mxlFeed.stop();
    engine.mxlFeed = null;
    syncMeterPause(engine); // the graph's own input goes to the meters again
    if (engine.audioContext && engine.audioContext.sampleRate !== engine.mxlRate) tuneMeterRate(engine); // back to the context's rate (#77)
  }
  if (engine.sweepTimer) {
    clearInterval(engine.sweepTimer);
    engine.sweepTimer = null;
  }
  if (engine.testOsc) {
    try { engine.testOsc.stop(); } catch (_) {}
    try { engine.testOsc.disconnect(); } catch (_) {}
    engine.testOsc = null;
  }
  if ((engine as any).pod33Node) {
    try { (engine as any).pod33Node.osc?.stop(); } catch (_) {}
    try { (engine as any).pod33Node.outGain?.disconnect(); } catch (_) {}
    (engine as any).pod33Node = null;
  }
  if ((engine as any).bitBuddyNode) {
    try { (engine as any).bitBuddyNode.source?.stop(); } catch (_) {}
    try { (engine as any).bitBuddyNode.masterGain?.disconnect(); } catch (_) {}
    (engine as any).bitBuddyNode = null;
  }
  if (engine.stream) {
    // A tab share or a microphone stays open (parked), so that a switch back does not ask again.
    // It ends only when the user stops the share, or when a new capture of the same kind replaces it.
    const key = engine.sourceType === 'system' ? 'system'
      : engine.sourceType === 'mic' ? ((engine.stream as any).__wbsMicKey || `mic:${engine.activeDeviceId || 'default'}`) : null;
    const live = engine.stream.getAudioTracks().some(track => track.readyState === 'live');
    if (key && live) {
      const old = engine.parkedStreams.get(key);
      if (old && old !== engine.stream) old.getTracks().forEach(track => track.stop());
      engine.parkedStreams.set(key, engine.stream);
    } else {
      if (engine.sourceType === 'system' && engine.tabInformation) engine.tabInformation.live = false;
      engine.stream.getTracks().forEach(track => track.stop());
    }
    engine.stream = null;
  }
  if (engine.sourceNode) {
    try { engine.sourceNode.disconnect(); } catch (_) {}
    engine.sourceNode = null;
  }
  // The meter processor is part of the graph that stays (ensureAudioGraph makes it once, with the input bus).
  // Keep it connected. When this function removed it, no later source was metered, and the XTM-4, the POD-22
  // and the loudness stayed on the old source.
  engine.sourceType = 'none';
  engine.isSystemAudio = false;
  // A new source is a new programme: the integrated loudness and the LRA start again.
  engine.resetLoudness();
}

/** Takes a parked capture stream when it is still live, else gives null (and stops a dead one). Why: a switch back uses the open stream. */
export function takeParked(engine: XtmAudioEngine, key: string): MediaStream | null {
  const parkedStream = engine.parkedStreams.get(key);
  if (!parkedStream) return null;
  engine.parkedStreams.delete(key);
  if (parkedStream.getAudioTracks().some(track => track.readyState === 'live')) return parkedStream;
  parkedStream.getTracks().forEach(track => track.stop());
  return null;
}
