/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Two settings-drawer controls: the metric of the LED (VFD (Vacuum Fluorescent Display)) display and the peak-sensitivity trim.
 *
 * Why it is a separate file: each group of drawer controls has its own file, which src/app.ts calls at start-up.
 * Used by: src/app.ts.
 */

import type { AppContext } from './app-context';

/**
 * Connects #selectVfdMetric to model.vfdMetric (saved in the EEPROM (Electrically Erasable Programmable Read-Only Memory) copy) and #selectPeakSens to the audio engine.
 *
 * Why: the user selects what the LED display shows, and how sensitive the peak detection is.
 */
export function initialiseVfdMetric(context: AppContext): void {
  const { model, audio } = context;
  const selectVfdMetric = document.getElementById('selectVfdMetric') as HTMLSelectElement | null;
  const selectPeakSens = document.getElementById('selectPeakSens') as HTMLSelectElement | null;

  if (selectVfdMetric) {
    selectVfdMetric.value = model.vfdMetric || 'lufs';
    selectVfdMetric.addEventListener('change', (changeEvent: any) => {
      model.vfdMetric = changeEvent.target.value;
      model.saveEEPROM();
    });
  }

  if (selectPeakSens) {
    selectPeakSens.addEventListener('change', (changeEvent: any) => {
      const value = parseFloat(changeEvent.target.value);
      audio.setPeakSensTrim(value);
    });
  }
}
