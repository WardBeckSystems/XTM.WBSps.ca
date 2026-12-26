/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The export section of the settings drawer: the telemetry CSV (Comma-Separated Values), the transient-log CSV and the hourly export.
 *
 * Why it is a separate file: it connects the export keys to the logs. The text is made in csv-format.ts and saved
 * by download-csv.ts. Used by: src/app.ts.
 */

import { createTelemetryRecorder, type TelemetryRecorder } from './telemetry-log';
import { downloadCsv } from './download-csv';
import { formatTelemetryCsv, formatTransientCsv } from './csv-format';
import { showPageMessage } from './page-message';

/** Saves the telemetry log as CSV, or tells the user that it is empty. Why: the EXPORT CSV key and the hourly export call it. */
export function exportTelemetryCsv(telemetryLog: any[]): void {
  if (telemetryLog.length === 0) {
    showPageMessage('Recording telemetry... Please ensure audio is playing and try again.');
    return;
  }
  downloadCsv(formatTelemetryCsv(telemetryLog), 'WBS-Mastering-Telemetry');
}

/** Saves the transient log as CSV, or tells the user that it is empty. Why: the transient-log export key calls it. */
export function exportTransientCsv(transientLog: any[]): void {
  if (transientLog.length === 0) {
    showPageMessage('Recording transients... Please play dynamic audio with sharp transients and try again.');
    return;
  }
  downloadCsv(formatTransientCsv(transientLog), 'WBS-Super-Transient-Log');
}

/**
 * Makes the telemetry recorder, connects the export keys and starts the hourly export timer.
 *
 * Why: src/app.ts calls it once. It gives the recorder to the frame loop, which records each frame.
 */
export function initialiseCsvExport(): TelemetryRecorder {
  const exportCsvTestButton = document.getElementById('btnExportCsvTest');
  const autoExportHourlyCheckbox = document.getElementById('chkAutoExportHourly') as HTMLInputElement | null;
  const recorder = createTelemetryRecorder();
  const { telemetryLog, transientLog } = recorder;

  if (exportCsvTestButton) {
    exportCsvTestButton.addEventListener('click', () => exportTelemetryCsv(telemetryLog));
  }

  const exportTransientLogButton = document.getElementById('btnExportTransientLog');
  if (exportTransientLogButton) {
    exportTransientLogButton.addEventListener('click', () => exportTransientCsv(transientLog));
  }

  if (autoExportHourlyCheckbox) {
    setInterval(() => {
      if (autoExportHourlyCheckbox.checked && telemetryLog.length > 0) {
        exportTelemetryCsv(telemetryLog);
      }
    }, 3600000); // 1 h
  }

  return recorder;
}
