/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The per-second telemetry log and the fast-transient log. The frame loop records them.
 *
 * Why it is a separate file: it holds the state of the two logs (the lists, their limits, the last levels).
 * telemetry-entry.ts makes the records. Used by: csv-export.ts, frame-loop.ts.
 */

import { buildTelemetryEntry, buildTransientEntry } from './telemetry-entry';

/** The two logs and their record functions. Why: the frame loop writes them and the CSV (Comma-Separated Values) export reads them. */
export interface TelemetryRecorder {
  telemetryLog: any[];
  transientLog: any[];
  recordTelemetry(levels: any, now: number): void;
  recordTransientEvent(levels: any): void;
}

export { buildTelemetryEntry, buildTransientEntry } from './telemetry-entry';

/**
 * Makes the two empty logs and their record functions.
 *
 * Why: csv-export.ts makes one recorder at start-up.
 * - recordTelemetry adds at most one record each second and keeps at most 7200 records (2 hours).
 * - recordTransientEvent adds a record for a jump of 3.5 decibels or more, or a peak of −9 dBFS or more. It keeps at most 5000.
 */
export function createTelemetryRecorder(): TelemetryRecorder {
  const telemetryLog: any[] = [];
  const mostTelemetryEntries = 7200; // 2 hours of records, one each second
  let lastLogSecond = 0;

  function recordTelemetry(levels: any, now: number) {
    if (now - lastLogSecond < 1000) return;
    lastLogSecond = now;
    telemetryLog.push(buildTelemetryEntry(levels));
    if (telemetryLog.length > mostTelemetryEntries) telemetryLog.shift();
  }

  // The transient log.
  const transientLog: any[] = [];
  const mostTransientEntries = 5000;
  let previousDbfsFirst = -60, previousDbfsSecond = -60;

  function recordTransientEvent(levels: any) {
    if (!levels || !levels.hasAudio) return;
    const dbfs = levels.dbfs || [-60, -60, -60, -60];
    const currentFirst = dbfs[0];
    const currentSecond = dbfs[1];
    const currentSum = typeof dbfs[2] === 'number' ? dbfs[2] : Math.max(currentFirst, currentSecond);
    const currentDifference = typeof dbfs[3] === 'number' ? dbfs[3] : -60;
    const jumpFirst = currentFirst - previousDbfsFirst;
    const jumpSecond = currentSecond - previousDbfsSecond;
    previousDbfsFirst = currentFirst;
    previousDbfsSecond = currentSecond;

    // Record a sharp jump (3.5 decibels or more) or a high peak (−9 dBFS or more, clipping included).
    if (jumpFirst >= 3.5 || jumpSecond >= 3.5 || currentFirst >= -9.0 || currentSecond >= -9.0) {
      transientLog.push(buildTransientEntry(levels, currentFirst, currentSecond, currentSum, currentDifference, jumpFirst, jumpSecond));
      if (transientLog.length > mostTransientEntries) transientLog.shift();
    }
  }

  return { telemetryLog, transientLog, recordTelemetry, recordTransientEvent };
}
