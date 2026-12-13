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
 * Why: the user sets the input trim (shown in dB) and listens to the input at a set volume (shown in %).
 */
export function initInputMonitor(ctx: AppContext, refs: DrawerControls): void {
  const { audio } = ctx;
  const { inputGainSlider, inputGainVal, chkMonitor, monitorVolSlider, monitorVolVal } = refs;

  if (inputGainSlider) {
    inputGainSlider.addEventListener('input', (e: any) => {
      const val = parseFloat(e.target.value);
      audio.setInputTrim(val);
      if (inputGainVal) inputGainVal.textContent = (val > 0 ? '+' : '') + val.toFixed(1) + ' dB';
    });
  }

  if (chkMonitor) {
    chkMonitor.addEventListener('change', (e: any) => {
      audio.setMonitor(e.target.checked);
    });
  }

  if (monitorVolSlider) {
    monitorVolSlider.addEventListener('input', (e: any) => {
      const val = parseFloat(e.target.value);
      audio.setMonitorVolume(val);
      if (monitorVolVal) monitorVolVal.textContent = Math.round(val * 100) + '%';
    });
  }
}
