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

/** The six channels now: the TAP's while it sends them (a second), else the stereo source on L / R. */
export function channels51(dbfsL: number, dbfsR: number): number[] {
  if (ext && performance.now() - ext.at < 1000) return NAMES_51.map((_, c) => ext!.db[c] ?? -120);
  return [dbfsL, dbfsR, -120, -120, -120, -120];
}
