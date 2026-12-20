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
let ext: { db: number[]; at: number } | null = null;

/** Keeps the six channel levels (dBFS) from the TAP's meter stream. Why: the TAP's levels win while they come. */
export function setTapChannels(db: unknown): void {
  if (Array.isArray(db) && db.length) ext = { db: db.map((v) => (typeof v === 'number' ? v : -120)), at: performance.now() };
}

/** The MXL feed's levels and the time they came. */
let feed: { db: number[]; at: number } | null = null;

/** Keeps the MXL feed's channel levels (dBFS peak of each block), while the console plays a flow directly. */
export function setFeedChannels(db: number[]): void {
  feed = { db, at: performance.now() };
}

/** Gives the peak of a block in dBFS (-120 at silence). Why: the MXL feed measures each channel with it. */
export function peakDb(x: Float32Array): number {
  let p = 0;
  for (const v of x) p = Math.max(p, Math.abs(v));
  return p > 0 ? 20 * Math.log10(p) : -120;
}

/** Folds 5.1 down to stereo (ITU-R BS.775, without the LFE): L + 0.707 C + 0.707 Ls, and the same for R. Why: the stereo meters of a 5.1 source. */
export function fold51(l: Float32Array, r: Float32Array, c: Float32Array, ls: Float32Array, rs: Float32Array): [Float32Array, Float32Array] {
  const k = Math.SQRT1_2, n = l.length;
  const ol = new Float32Array(n), or = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    ol[i] = Math.max(-1, Math.min(1, l[i] + k * c[i] + k * ls[i]));
    or[i] = Math.max(-1, Math.min(1, r[i] + k * c[i] + k * rs[i]));
  }
  return [ol, or];
}

/** The analysers of the console's own 5.1 bus, their buffer, and the test if the bus carries the source. */
let local: { an: AnalyserNode[]; buf: Float32Array<ArrayBuffer>; live: () => boolean } | null = null;

/** Puts one analyser on each channel of the console's own 5.1 bus (Web Audio). `live()` is true when the bus carries the source (no MXL feed). Why: the third source of the 5.1 levels. */
export function tapChannels(ctx: BaseAudioContext, from: AudioNode, live: () => boolean): void {
  const split = ctx.createChannelSplitter(6);
  from.connect(split);
  const an = NAMES_51.map((_, c) => {
    const a = ctx.createAnalyser();
    a.fftSize = 1024;
    split.connect(a, c);
    return a;
  });
  local = { an, buf: new Float32Array(1024), live };
}

/** Gives the peak dBFS of each channel of the bus now, or null when the bus does not carry the source. */
function localDb(): number[] | null {
  if (!local || !local.live()) return null;
  return local.an.map((a) => {
    a.getFloatTimeDomainData(local!.buf);
    let p = 0;
    for (const v of local!.buf) p = Math.max(p, Math.abs(v));
    return p > 0 ? 20 * Math.log10(p) : -120;
  });
}

/**
 * Gives the six channel levels now (dBFS).
 *
 * Why: the 5.1 strip shows them. The order: the TAP's levels (if less than 1 s old), else the MXL flow's, else the
 * console's own 5.1 bus, else the stereo levels on L / R.
 */
export function channels51(dbfsL: number, dbfsR: number): number[] {
  if (ext && performance.now() - ext.at < 1000) return NAMES_51.map((_, c) => ext!.db[c] ?? -120);
  if (feed && performance.now() - feed.at < 1000) return NAMES_51.map((_, c) => feed!.db[c] ?? -120);
  const own = localDb();
  if (own && own.some((v) => v > -120)) return own;
  return [dbfsL, dbfsR, -120, -120, -120, -120];
}
