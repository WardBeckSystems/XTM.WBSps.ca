/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The CSV text of the telemetry log and of the transient log.
 *
 * Why it is a separate file: it makes text only, with no DOM (Document Object Model). Thus a test can call it alone. Used by: csv-export.ts.
 */

/**
 * Gives the CSV (Comma-Separated Values) text of the per-second telemetry records (one header row, one row for each record).
 *
 * Why: the EXPORT CSV key of the settings drawer saves this text. The column order is the order of the header.
 */
export function formatTelemetryCsv(records: any[]): string {
  let csv = 'Timestamp,Ch_A_Peak_dBFS,Ch_B_Peak_dBFS,L_Plus_R_Sum_dBFS,L_Minus_R_Diff_dBFS,LUFS_Momentary,LUFS_ShortTerm,LUFS_Integrated,LRA_LU,Phase_Correlation\n';
  for (const record of records) {
    csv += `${record.time},${record.chA},${record.chB},${record.sum},${record.diff},${record.lufsM},${record.lufsS},${record.lufsI},${record.lra},${record.phase}\n`;
  }
  return csv;
}

/**
 * Gives the CSV text of the transient records (one header row, one row for each event).
 *
 * Why: the transient-log export key saves this text. The delta columns show the level jump in decibels.
 */
export function formatTransientCsv(records: any[]): string {
  let csv = 'Timestamp,Ch_A_Peak_dBFS,Ch_B_Peak_dBFS,L_Plus_R_Sum_dBFS,L_Minus_R_Diff_dBFS,Delta_ChA_dB,Delta_ChB_dB,LUFS_Momentary\n';
  for (const record of records) {
    csv += `${record.time},${record.chA},${record.chB},${record.sum},${record.diff},${record.deltaA},${record.deltaB},${record.lufsM}\n`;
  }
  return csv;
}
