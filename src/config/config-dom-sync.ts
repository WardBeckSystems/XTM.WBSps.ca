/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Sets the inputs of the settings drawer from a configuration profile.
 *
 * Why: after a profile loads, the drawer's checkboxes and sliders must show the loaded values. A separate file,
 * because this file knows the drawer's element ids and the other configuration files do not.
 *
 * Used by: src/config/config-manager.ts.
 */

import type { WbsConsoleConfig } from './config-types';

/**
 * Sets each drawer input that has a value in `cfg`. An input without a value in `cfg` keeps its value.
 *
 * Why: the drawer must agree with the model after an import or a restore.
 */
export function syncDrawerDomFromConfig(cfg: WbsConsoleConfig): void {
  const setChecked = (id: string, val: boolean | undefined) => {
    if (val === undefined) return;
    const el = document.getElementById(id) as HTMLInputElement | null;
    if (el) el.checked = val;
  };

  const setValue = (id: string, val: any) => {
    if (val === undefined || val === null) return;
    const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
    if (el) el.value = String(val);
  };

  // The traces of the scope.
  if (cfg.scope?.traces) {
    setChecked('chkShowChA', cfg.scope.traces.channelA);
    setChecked('chkShowChB', cfg.scope.traces.channelB);
    setChecked('chkShowSum', cfg.scope.traces.sum);
    setChecked('chkShowDiff', cfg.scope.traces.diff);
    setChecked('chkShowLufs', cfg.scope.traces.momentaryLufs);
    setChecked('chkShowLufsS', cfg.scope.traces.shortTermLufs);
    setChecked('chkShowLufsI', cfg.scope.traces.integratedLufs);
  }

  // The display options of the scope.
  if (cfg.scope?.display) {
    setChecked('chk0DbfsLine', cfg.scope.display.show0DbfsCeilingLine);
    setChecked('chkFadeEnabled', cfg.scope.display.enableWaveformFade);
    setChecked('chkHoverTelemetry', cfg.scope.display.showHoverTelemetryHud);
    setChecked('chkCursorTrace', cfg.scope.display.showCursorTraceLine);
    setChecked('chkPhasePlot', cfg.scope.display.plotPhaseCorrelation);
    setChecked('chkDockHud', cfg.scope.display.hudDocked);
  }

  // The trims of the ballistics.
  if (cfg.ballistics) {
    setValue('inputGainTrimSlider', cfg.ballistics.inputGainTrimDb);
    const inputGainVal = document.getElementById('inputGainTrimVal');
    if (inputGainVal) {
      const v = cfg.ballistics.inputGainTrimDb;
      inputGainVal.textContent = (v > 0 ? '+' : '') + v.toFixed(1) + ' dB';
    }

    setValue('peakSensTrimSlider', cfg.ballistics.ppmPeakSensitivityTrimDb);
    const peakSensVal = document.getElementById('peakSensTrimVal');
    if (peakSensVal) {
      const v = cfg.ballistics.ppmPeakSensitivityTrimDb;
      peakSensVal.textContent = (v > 0 ? '+' : '') + v.toFixed(1) + ' dB';
    }

    if (cfg.ballistics.monitorAudio) {
      setChecked('chkMonitorAudio', cfg.ballistics.monitorAudio.enabled);
      setValue('monitorVolumeSlider', cfg.ballistics.monitorAudio.volume);
    }
  }

  // The POD-22.
  if (cfg.pod22) {
    setChecked('chkExtendedLed22', cfg.pod22.extendedLed22Range);
  }
}
