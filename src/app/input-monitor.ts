/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The settings-drawer controls of the input trim and of the headphone monitor.
 *
 * Why it is a separate file: each group of drawer controls has its own file, which src/app.ts calls at start-up.
 * Used by: src/app.ts.
 */

import type { AppContext } from './app-context';
import type { DrawerControls } from './dom-refs';

/**
 * Connects the input-gain slider, the monitor check box and the monitor-volume slider to the audio engine.
 *
 * Why: the user sets the input trim (shown in decibels) and listens to the input at a set volume (shown in %).
 */
export function initialiseInputMonitor(context: AppContext, controls: DrawerControls): void {
  const { audio } = context;
  const { inputGainSlider, inputGainValue, monitorCheckbox, monitorVolumeSlider, monitorVolumeValue } = controls;

  if (inputGainSlider) {
    inputGainSlider.addEventListener('input', (inputEvent: any) => {
      const value = parseFloat(inputEvent.target.value);
      audio.setInputTrim(value);
      if (inputGainValue) inputGainValue.textContent = (value > 0 ? '+' : '') + value.toFixed(1) + ' dB';
    });
  }

  if (monitorCheckbox) {
    monitorCheckbox.addEventListener('change', (changeEvent: any) => {
      audio.setMonitor(changeEvent.target.checked);
    });
  }

  if (monitorVolumeSlider) {
    monitorVolumeSlider.addEventListener('input', (inputEvent: any) => {
      const value = parseFloat(inputEvent.target.value);
      audio.setMonitorVolume(value);
      if (monitorVolumeValue) monitorVolumeValue.textContent = Math.round(value * 100) + '%';
    });
  }
}
