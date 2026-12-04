/*! Copyright (c) 2026 Ward-Beck Systems (Ward-Beck.com - Ward-Beck.ca). All rights reserved. */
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
 * The six channels now: the TAP's while it sends them (a second), else the console's own 5.1 bus, else (an MXL
 * feed owns the meters) the stereo levels on L / R.
 */
export function channels51(dbfsL: number, dbfsR: number): number[] {
  if (ext && performance.now() - ext.at < 1000) return NAMES_51.map((_, c) => ext!.db[c] ?? -120);
  const own = localDb();
  if (own && own.some((v) => v > -120)) return own;
  return [dbfsL, dbfsR, -120, -120, -120, -120];
}
