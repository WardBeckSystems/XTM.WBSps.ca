/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The browser download of CSV text.
 *
 * Why it is a separate file: it is the only part of the CSV export that touches the DOM. csv-format.ts makes the
 * text, and this file saves it. Used by: csv-export.ts.
 */

/**
 * Starts a browser download of `csv` as `<filenamePrefix>-<ISO time>.csv`.
 *
 * Why: the user exports the telemetry log and the transient log as files. The time in the name keeps each export
 * separate from the one before.
 */
export function downloadCsv(csv: string, filenamePrefix: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const dateStr = new Date().toISOString().replace(/[:.]/g, '-');
  a.download = `${filenamePrefix}-${dateStr}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
