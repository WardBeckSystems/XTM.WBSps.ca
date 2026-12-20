/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Two settings-drawer check boxes: the high-pass filter and the input termination.
 *
 * Why it is a separate file: each group of drawer controls has its own file, which src/app.ts calls at start-up.
 * Used by: src/app.ts.
 */

import type { AppContext } from './app-context';
import type { DrawerControls } from './dom-refs';

/**
 * Connects #chkHpf to model.hp and the audio engine's high-pass filter, and #chkTerm to model.term.
 *
 * Why: these are the HPF (High-Pass Filter) and TERM switches of the hardware XTM-4. Each change is saved and shown on the face.
 */
export function initialiseFilterTerm(context: AppContext, controls: DrawerControls): void {
  const { model, audio } = context;
  const { highPassFilterCheckbox, terminationCheckbox } = controls;

  if (highPassFilterCheckbox) {
    highPassFilterCheckbox.addEventListener('change', (changeEvent: any) => {
      model.hp = changeEvent.target.checked ? 1 : 0;
      audio.setHighPass(changeEvent.target.checked);
      model.saveEEPROM();
      model.notify();
    });
  }

  if (terminationCheckbox) {
    terminationCheckbox.addEventListener('change', (changeEvent: any) => {
      model.term = changeEvent.target.checked ? 1 : 0;
      model.saveEEPROM();
      model.notify();
    });
  }
}
