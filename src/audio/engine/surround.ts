/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The console's 5.1 meter point: the levels of the six channels L, R, C, LFE (Low-Frequency Effects), Ls, Rs.
 *
 * Why: the user asked for 5.1 at each point (user, 2026-12-03: "each and all routing, metering and monitoring points
 * need to think 5.1"). The main meters have a 5.1 strip beside the VU (Volume Unit) pair. A separate file, because the 5.1 levels
 * come from three sources and none of them is the stereo engine.
 *
 * The sources, in this order:
 * - the Audio Tap's meter tap (5.1): it sends six channels with the meter stream (channels_db);
 * - the MXL (Media eXchange Layer) flow that the console plays;
 * - the console's own 5.1 bus (Web Audio).
 * A stereo source goes on L / R. C … Rs are silent.
 *
 * Used by: graph.ts, sources/mxl-flow.ts, and the views that draw the 5.1 strip.
 */

/** The names of the six channels, in order. */
export const NAMES_51 = ['L', 'R', 'C', 'LFE', 'Ls', 'Rs'] as const;

/** The TAP's six levels and the time they came. */
let tapLevels: { decibels: number[]; at: number } | null = null;

/** Keeps the six channel levels (dBFS) from the TAP's meter stream. Why: the TAP's levels win while they come. */
export function setTapChannels(levels: unknown): void {
  if (Array.isArray(levels) && levels.length) tapLevels = { decibels: levels.map((level) => (typeof level === 'number' ? level : -120)), at: performance.now() };
}

/** The MXL feed's levels and the time they came. */
let feed: { decibels: number[]; at: number } | null = null;

/** Keeps the MXL feed's channel levels (dBFS peak of each block), while the console plays a flow directly. */
export function setFeedChannels(levels: number[]): void {
  feed = { decibels: levels, at: performance.now() };
}

/** Gives the peak of a block in dBFS (-120 at silence). Why: the MXL feed measures each channel with it. */
export function peakDecibels(block: Float32Array): number {
  let peak = 0;
  for (const sample of block) peak = Math.max(peak, Math.abs(sample));
  return peak > 0 ? 20 * Math.log10(peak) : -120;
}

/** Folds 5.1 down to stereo (ITU-R BS.775, without the LFE): L + 0.707 C + 0.707 Ls, and the same for R. Why: the stereo meters of a 5.1 source. */
export function fold51(left: Float32Array, right: Float32Array, centre: Float32Array, leftSurround: Float32Array, rightSurround: Float32Array): [Float32Array, Float32Array] {
  const centreGain = Math.SQRT1_2, frameCount = left.length;
  const outputLeft = new Float32Array(frameCount), outputRight = new Float32Array(frameCount);
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
    outputLeft[frameIndex] = Math.max(-1, Math.min(1, left[frameIndex] + centreGain * centre[frameIndex] + centreGain * leftSurround[frameIndex]));
    outputRight[frameIndex] = Math.max(-1, Math.min(1, right[frameIndex] + centreGain * centre[frameIndex] + centreGain * rightSurround[frameIndex]));
  }
  return [outputLeft, outputRight];
}

/** The analysers of the console's own 5.1 bus, their buffer, and the test if the bus carries the source. */
let local: { analysers: AnalyserNode[]; buffer: Float32Array<ArrayBuffer>; live: () => boolean } | null = null;

/** Puts one analyser on each channel of the console's own 5.1 bus (Web Audio). `live()` is true when the bus carries the source (no MXL feed). Why: the third source of the 5.1 levels. */
export function tapChannels(audioContext: BaseAudioContext, from: AudioNode, live: () => boolean): void {
  const split = audioContext.createChannelSplitter(6);
  from.connect(split);
  const an = NAMES_51.map((_, channel) => {
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 1024;
    split.connect(analyser, channel);
    return analyser;
  });
  local = { analysers: an, buffer: new Float32Array(1024), live };
}

/** Gives the peak dBFS of each channel of the bus now, or null when the bus does not carry the source. */
function localDecibels(): number[] | null {
  if (!local || !local.live()) return null;
  return local.analysers.map((analyser) => {
    analyser.getFloatTimeDomainData(local!.buffer);
    let peak = 0;
    for (const sample of local!.buffer) peak = Math.max(peak, Math.abs(sample));
    return peak > 0 ? 20 * Math.log10(peak) : -120;
  });
}

/**
 * Gives the six channel levels now (dBFS).
 *
 * Why: the 5.1 strip shows them. The order: the TAP's levels (if less than 1 s old), else the MXL flow's, else the
 * console's own 5.1 bus, else the stereo levels on L / R.
 */
export function channels51(dbfsLeft: number, dbfsRight: number): number[] {
  if (tapLevels && performance.now() - tapLevels.at < 1000) return NAMES_51.map((_, channel) => tapLevels!.decibels[channel] ?? -120);
  if (feed && performance.now() - feed.at < 1000) return NAMES_51.map((_, channel) => feed!.decibels[channel] ?? -120);
  const own = localDecibels();
  if (own && own.some((level) => level > -120)) return own;
  return [dbfsLeft, dbfsRight, -120, -120, -120, -120];
}
