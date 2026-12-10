/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/** Pro options: VFD metric selector and peak-sensitivity trim. */

import type { AppContext } from './app-context';

export function initVfdMetric(ctx: AppContext): void {
  const { model, audio } = ctx;
  const selectVfdMetric = document.getElementById('selectVfdMetric') as HTMLSelectElement | null;
  const selectPeakSens = document.getElementById('selectPeakSens') as HTMLSelectElement | null;

  if (selectVfdMetric) {
    selectVfdMetric.value = model.vfdMetric || 'lufs';
    selectVfdMetric.addEventListener('change', (e: any) => {
      model.vfdMetric = e.target.value;
      model.saveEEPROM();
    });
  }

  if (selectPeakSens) {
    selectPeakSens.addEventListener('change', (e: any) => {
      const val = parseFloat(e.target.value);
      audio.setPeakSensTrim(val);
    });
  }
}
