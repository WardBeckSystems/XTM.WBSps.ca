/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The records of the telemetry log and of the transient log.
 *
 * Why it is a separate file: it makes plain records from the levels, with no state. telemetry-log.ts keeps the
 * logs. Used by: telemetry-log.ts.
 */
import { measuredPhase } from '../../SUB MODULE - Phase.WBSps.ca/web/dsp/phase-reading';

/**
 * Gives one telemetry record (the time, the levels in dBFS, LUFS (Loudness Units relative to Full Scale), LRA (Loudness Range) and phase) as text with fixed decimals.
 *
 * Why: the CSV (Comma-Separated Values) export writes these records. Missing values become -60.00 dBFS / LUFS and 0.00 LU; without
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
    lufsM: isFinite(lufs.momentary) ? lufs.momentary.toFixed(2) : '-60.00',
    lufsS: isFinite(lufs.shortTerm) ? lufs.shortTerm.toFixed(2) : '-60.00',
    lufsI: isFinite(lufs.integrated) ? lufs.integrated.toFixed(2) : '-60.00',
    lra: isFinite(lufs.lra) ? lufs.lra.toFixed(2) : '0.00',
    phase: measuredPhase(levels)?.toFixed(3) ?? ''
  };
}

/**
 * Gives one transient record: the time, the levels in dBFS, the jumps in decibels and the momentary LUFS.
 *
 * Why: the transient log records each sharp jump or high peak for the transient CSV.
 */
export function buildTransientEntry(
  levels: any,
  levelFirstChannel: number,
  levelSecondChannel: number,
  levelSum: number,
  levelDifference: number,
  jumpFirstChannel: number,
  jumpSecondChannel: number
): any {
  return {
    time: new Date().toISOString(),
    chA: levelFirstChannel.toFixed(2),
    chB: levelSecondChannel.toFixed(2),
    sum: levelSum.toFixed(2),
    diff: levelDifference.toFixed(2),
    deltaA: jumpFirstChannel.toFixed(2),
    deltaB: jumpSecondChannel.toFixed(2),
    lufsM: (levels.lufs && isFinite(levels.lufs.momentary)) ? levels.lufs.momentary.toFixed(2) : '-60.00'
  };
}
