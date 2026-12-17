/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The records of the telemetry log and of the transient log.
 *
 * Why it is a separate file: it makes plain records from the levels, with no state. telemetry-log.ts keeps the
 * logs. Used by: telemetry-log.ts.
 */
import { measuredPhase } from '../../Phase.WBSps.ca/web/dsp/phase-reading';

/**
 * Gives one telemetry record (the time, the levels in dBFS, LUFS, LRA and phase) as text with fixed decimals.
 *
 * Why: the CSV export writes these records. Missing values become -60.00 dBFS / LUFS and 0.00 LU; without
 * a measured phase its field is empty.
 */
export function buildTelemetryEntry(levels: any): any {
  const dbfs = levels.dbfs || [-60, -60, -60, -60];
  const lufs = levels.lufs || {};
  return {
    time: new Date().toISOString(),
    chA: levels.hasAudio ? dbfs[0].toFixed(2) : '-60.00',
    chB: levels.hasAudio ? dbfs[1].toFixed(2) : '-60.00',
    sum: levels.hasAudio && typeof dbfs[2] === 'number' ? dbfs[2].toFixed(2) : '-60.00',
    diff: levels.hasAudio && typeof dbfs[3] === 'number' ? dbfs[3].toFixed(2) : '-60.00',
    lufsM: isFinite(lufs.m) ? lufs.m.toFixed(2) : '-60.00',
    lufsS: isFinite(lufs.s) ? lufs.s.toFixed(2) : '-60.00',
    lufsI: isFinite(lufs.i) ? lufs.i.toFixed(2) : '-60.00',
    lra: isFinite(lufs.lra) ? lufs.lra.toFixed(2) : '0.00',
    phase: measuredPhase(levels)?.toFixed(3) ?? ''
  };
}

/**
 * Gives one transient record: the time, the levels in dBFS, the jumps in dB and the momentary LUFS.
 *
 * Why: the transient log records each sharp jump or high peak for the transient CSV.
 */
export function buildTransientEntry(
  levels: any,
  curA: number,
  curB: number,
  curSum: number,
  curDiff: number,
  deltaA: number,
  deltaB: number
): any {
  return {
    time: new Date().toISOString(),
    chA: curA.toFixed(2),
    chB: curB.toFixed(2),
    sum: curSum.toFixed(2),
    diff: curDiff.toFixed(2),
    deltaA: deltaA.toFixed(2),
    deltaB: deltaB.toFixed(2),
    lufsM: (levels.lufs && isFinite(levels.lufs.m)) ? levels.lufs.m.toFixed(2) : '-60.00'
  };
}
