/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Shows a tick or a cross on a copy key for a short time, then puts back the label the key was drawn with.
 *
 * Why: before #93 the transmitter ID key came back as 'MXL (Media eXchange Layer) ID', not 'ID', and grew wider after the first copy.
 */

/**
 * Sets the key text to ✓ (ok) or ✕ (not ok), and after `ms` sets the drawn label again.
 * Why: the key keeps its label and width. The label is kept once on the key, so a second quick click does not keep
 * the tick as the label; the timer of the first click is cleared.
 */
export function flashCopyResult(key: HTMLElement, ok: boolean, milliseconds = 1500): void {
  const label = key.dataset.copyLabel ?? (key.dataset.copyLabel = key.textContent ?? '');
  key.textContent = ok ? '✓' : '✕';
  clearTimeout(Number(key.dataset.copyTimer));
  key.dataset.copyTimer = String(setTimeout(() => { key.textContent = label; delete key.dataset.copyTimer; }, milliseconds));
}
