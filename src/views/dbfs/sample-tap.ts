/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The raw-sample tap for the SAMPLES time scale. It is two AnalyserNodes on the engine's high-pass node.
 *
 * Why a separate file: the scope reads raw samples, and the meters do not. This file keeps that audio graph in
 * one place. The tap reads after the trim and the HPF (High-Pass Filter), at the same point as the meters. The tap is made the first
 * time SAMPLES shows. It connects again when the audio context changes.
 * Users: meter-ring.ts and SUB MODULE - Loudness.WBSps.ca/web/dbfs/sample-scope.ts.
 */

/** The number of samples that each read gives, for each channel. Why: the scope sizes its trace to this number. */
export const TAP_SIZE = 2048;

/** The analyser nodes and buffers of the tap. Why: the tap keeps them to connect again only when the graph changes. */
interface Tap {
  context: AudioContext;
  source: AudioNode;
  leftAnalyser: AnalyserNode;
  rightAnalyser: AnalyserNode;
  leftSamples: Float32Array;
  rightSamples: Float32Array;
}

/** The current tap, or null before the first read. */
let tap: Tap | null = null;

/**
 * Gives the latest TAP_SIZE samples of each channel, or null when no audio graph runs.
 *
 * Why: the SAMPLES time scale draws the waveform. The function makes the tap on the first call and makes it again
 * when the audio context or the source node changes.
 */
export function readSampleTap(engine: any): { left: Float32Array; right: Float32Array; rate: number } | null {
  const context: AudioContext | null = engine?.audioContext || null;
  const source: AudioNode | null = engine?.hpfNode || null;
  if (!context || !source) return null;

  if (!tap || tap.context !== context || tap.source !== source) {
    try {
      const split = context.createChannelSplitter(2);
      const leftAnalyser = context.createAnalyser();
      const rightAnalyser = context.createAnalyser();
      leftAnalyser.fftSize = TAP_SIZE;
      rightAnalyser.fftSize = TAP_SIZE;
      source.connect(split);
      split.connect(leftAnalyser, 0);
      split.connect(rightAnalyser, 1);
      tap = { context: context, source: source, leftAnalyser: leftAnalyser, rightAnalyser: rightAnalyser, leftSamples: new Float32Array(TAP_SIZE), rightSamples: new Float32Array(TAP_SIZE) };
    } catch {
      return null;
    }
  }
  tap.leftAnalyser.getFloatTimeDomainData(tap.leftSamples as any);
  tap.rightAnalyser.getFloatTimeDomainData(tap.rightSamples as any);
  return { left: tap.leftSamples, right: tap.rightSamples, rate: context.sampleRate };
}
