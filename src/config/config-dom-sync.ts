/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Sets the inputs of the settings drawer from a configuration profile.
 *
 * Why: after a profile loads, the drawer's checkboxes and sliders must show the loaded values. A separate file,
 * because this file knows the drawer's element ids and the other configuration files do not.
 *
 * Used by: src/config/config-manager.ts.
 */

import type { WbsConsoleConfiguration } from './config-types';

/**
 * Sets each drawer input that has a value in `cfg`. An input without a value in `cfg` keeps its value.
 *
 * Why: the drawer must agree with the model after an import or a restore.
 */
export function syncDrawerDomFromConfiguration(configuration: WbsConsoleConfiguration): void {
  const setChecked = (id: string, checked: boolean | undefined) => {
    if (checked === undefined) return;
    const input = document.getElementById(id) as HTMLInputElement | null;
    if (input) input.checked = checked;
  };

  const setValue = (id: string, checked: any) => {
    if (checked === undefined || checked === null) return;
    const input = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
    if (input) input.value = String(checked);
  };

  setValue('selectLoudnessStandard', configuration.scope?.loudnessStandard);

  // The traces of the scope.
  if (configuration.scope?.traces) {
    setChecked('chkShowChA', configuration.scope.traces.channelA);
    setChecked('chkShowChB', configuration.scope.traces.channelB);
    setChecked('chkShowSum', configuration.scope.traces.sum);
    setChecked('chkShowDiff', configuration.scope.traces.diff);
    setChecked('chkShowLufs', configuration.scope.traces.momentaryLufs);
    setChecked('chkShowLufsS', configuration.scope.traces.shortTermLufs);
    setChecked('chkShowLufsI', configuration.scope.traces.integratedLufs);
  }

  // The display options of the scope.
  if (configuration.scope?.display) {
    setChecked('chk0DbfsLine', configuration.scope.display.show0DbfsCeilingLine);
    setChecked('chkFadeEnabled', configuration.scope.display.enableWaveformFade);
    setChecked('chkHoverTelemetry', configuration.scope.display.showHoverTelemetryHud);
    setChecked('chkCursorTrace', configuration.scope.display.showCursorTraceLine);
    setChecked('chkPhasePlot', configuration.scope.display.plotPhaseCorrelation);
    setChecked('chkDockHud', configuration.scope.display.hudDocked);
  }

  // The trims of the ballistics.
  if (configuration.ballistics) {
    setValue('inputGainTrimSlider', configuration.ballistics.inputGainTrimDb);
    const inputGainValue = document.getElementById('inputGainTrimVal');
    if (inputGainValue) {
      const trimDecibels = configuration.ballistics.inputGainTrimDb;
      inputGainValue.textContent = (trimDecibels > 0 ? '+' : '') + trimDecibels.toFixed(1) + ' dB';
    }

    setValue('peakSensTrimSlider', configuration.ballistics.ppmPeakSensitivityTrimDb);
    const peakSensitivityValue = document.getElementById('peakSensTrimVal');
    if (peakSensitivityValue) {
      const trimDecibels = configuration.ballistics.ppmPeakSensitivityTrimDb;
      peakSensitivityValue.textContent = (trimDecibels > 0 ? '+' : '') + trimDecibels.toFixed(1) + ' dB';
    }

    if (configuration.ballistics.monitorAudio) {
      setChecked('chkMonitorAudio', configuration.ballistics.monitorAudio.enabled);
      setValue('monitorVolumeSlider', configuration.ballistics.monitorAudio.volume);
    }
  }

  // The POD-22.
  if (configuration.pod22) {
    setChecked('chkExtendedLed22', configuration.pod22.extendedLed22Range);
  }
}
