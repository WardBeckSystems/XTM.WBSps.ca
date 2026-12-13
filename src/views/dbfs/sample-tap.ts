/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The raw-sample tap for the SAMPLES time scale. It is two AnalyserNodes on the engine's high-pass node.
 *
 * Why a separate file: the scope reads raw samples, and the meters do not. This file keeps that audio graph in
 * one place. The tap reads after the trim and the HPF, at the same point as the meters. The tap is made the first
 * time SAMPLES shows. It connects again when the audio context changes.
 * Users: meter-ring.ts and Loudness.WBSps.ca/web/dbfs/sample-scope.ts.
 */

/** The number of samples that each read gives, for each channel. Why: the scope sizes its trace to this number. */
export const TAP_SIZE = 2048;

/** The analyser nodes and buffers of the tap. Why: the tap keeps them to connect again only when the graph changes. */
interface Tap {
  ctx: AudioContext;
  src: AudioNode;
  aL: AnalyserNode;
  aR: AnalyserNode;
  bufL: Float32Array;
  bufR: Float32Array;
}

/** The current tap, or null before the first read. */
let tap: Tap | null = null;

/**
 * Gives the latest TAP_SIZE samples of each channel, or null when no audio graph runs.
 *
 * Why: the SAMPLES time scale draws the waveform. The function makes the tap on the first call and makes it again
 * when the audio context or the source node changes.
 */
export function readSampleTap(engine: any): { l: Float32Array; r: Float32Array; rate: number } | null {
  const ctx: AudioContext | null = engine?.ctx || null;
  const src: AudioNode | null = engine?.hpfNode || null;
  if (!ctx || !src) return null;

  if (!tap || tap.ctx !== ctx || tap.src !== src) {
    try {
      const split = ctx.createChannelSplitter(2);
      const aL = ctx.createAnalyser();
      const aR = ctx.createAnalyser();
      aL.fftSize = TAP_SIZE;
      aR.fftSize = TAP_SIZE;
      src.connect(split);
      split.connect(aL, 0);
      split.connect(aR, 1);
      tap = { ctx, src, aL, aR, bufL: new Float32Array(TAP_SIZE), bufR: new Float32Array(TAP_SIZE) };
    } catch {
      return null;
    }
  }
  tap.aL.getFloatTimeDomainData(tap.bufL as any);
  tap.aR.getFloatTimeDomainData(tap.bufR as any);
  return { l: tap.bufL, r: tap.bufR, rate: ctx.sampleRate };
}
