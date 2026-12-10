/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The console's 5.1 meter point (user, 2026-12-03: "each and all routing, metering and monitoring points need to
 * think 5.1"; the main meters get an extra 5.1 strip beside the VU pair). The Audio Tap's meter tap is 5.1 and
 * sends its six channels with the meter stream (channels_db); a stereo source lays on L / R, C … Rs silent.
 */

export const NAMES_51 = ['L', 'R', 'C', 'LFE', 'Ls', 'Rs'] as const;

let ext: { db: number[]; at: number } | null = null;

/** Six channel levels (dBFS) from the TAP's meter stream. */
export function setTapChannels(db: unknown): void {
  if (Array.isArray(db) && db.length) ext = { db: db.map((v) => (typeof v === 'number' ? v : -120)), at: performance.now() };
}

let feed: { db: number[]; at: number } | null = null;

/** An MXL feed's channels (dBFS peak per block), while the console plays a flow directly. */
export function setFeedChannels(db: number[]): void {
  feed = { db, at: performance.now() };
}

export function peakDb(x: Float32Array): number {
  let p = 0;
  for (const v of x) p = Math.max(p, Math.abs(v));
  return p > 0 ? 20 * Math.log10(p) : -120;
}

/** ITU-R BS.775 fold-down of 5.1 to stereo (LFE dropped): L + 0.707 C + 0.707 Ls, likewise R. */
export function fold51(l: Float32Array, r: Float32Array, c: Float32Array, ls: Float32Array, rs: Float32Array): [Float32Array, Float32Array] {
  const k = Math.SQRT1_2, n = l.length;
  const ol = new Float32Array(n), or = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    ol[i] = Math.max(-1, Math.min(1, l[i] + k * c[i] + k * ls[i]));
    or[i] = Math.max(-1, Math.min(1, r[i] + k * c[i] + k * rs[i]));
  }
  return [ol, or];
}

let local: { an: AnalyserNode[]; buf: Float32Array<ArrayBuffer>; live: () => boolean } | null = null;

/** The console's own bus (Web Audio, 5.1): a meter per channel. `live()`: the bus carries the source (no MXL feed). */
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

/** Peak dBFS of each channel of the bus now. */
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
 * The six channels now: the TAP's while it sends them (a second), else the MXL flow the console plays, else the
 * console's own 5.1 bus, else the stereo levels on L / R.
 */
export function channels51(dbfsL: number, dbfsR: number): number[] {
  if (ext && performance.now() - ext.at < 1000) return NAMES_51.map((_, c) => ext!.db[c] ?? -120);
  if (feed && performance.now() - feed.at < 1000) return NAMES_51.map((_, c) => feed!.db[c] ?? -120);
  const own = localDb();
  if (own && own.some((v) => v > -120)) return own;
  return [dbfsL, dbfsR, -120, -120, -120, -120];
}
