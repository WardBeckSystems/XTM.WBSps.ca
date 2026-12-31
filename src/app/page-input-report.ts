/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Sends the page's input to the Tap, each 3 seconds while a view that meters it shows (POST /api/inputs; the Tap holds
 * a report for 10 seconds).
 *
 * Why it is a separate file: page-input.ts says what is reported and runs no import, so that Node can test it; this
 * file reads the page and sends. Used by: src/app.ts.
 */

import { tapAt } from '../core/tap-base';
import type { AppContext } from './app-context';
import { inputCaption } from './input-assign';
import { pageInput } from './page-input';

/** Starts the reports. A Tap without the route answers 404; that is left alone. */
export function startPageInputReports(context: AppContext): void {
  const { model, audio, webRouter } = context;
  setInterval(() => {
    if (document.hidden || !(webRouter as unknown as { daemonOnline?: boolean } | null)?.daemonOnline) return;
    const view = document.querySelector<HTMLElement>('.footer-view-btn.active')?.dataset.view ?? '';
    const levels = audio.getLevels();
    const connected = model.power && (audio.sourceType !== 'none' || levels.hasAudio);
    const report = pageInput(view, inputCaption(model.getSelectedInput()), connected, levels.hasAudio, levels.dbfs.slice(0, 2));
    if (report) void fetch(`${tapAt()}/api/inputs`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report) }).catch(() => {});
  }, 3000);
}
