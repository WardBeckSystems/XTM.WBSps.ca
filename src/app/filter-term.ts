/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/** High-pass filter and input termination checkboxes. */

import type { AppContext } from './app-context';
import type { DrawerControls } from './dom-refs';

export function initFilterTerm(ctx: AppContext, refs: DrawerControls): void {
  const { model, audio } = ctx;
  const { chkHpf, chkTerm } = refs;

  if (chkHpf) {
    chkHpf.addEventListener('change', (e: any) => {
      model.hp = e.target.checked ? 1 : 0;
      audio.setHighPass(e.target.checked);
      model.saveEEPROM();
      model.notify();
    });
  }

  if (chkTerm) {
    chkTerm.addEventListener('change', (e: any) => {
      model.term = e.target.checked ? 1 : 0;
      model.saveEEPROM();
      model.notify();
    });
  }
}
