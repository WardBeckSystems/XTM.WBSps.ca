/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The lamp and dial-background controls of the VU and PPM meters, and the console-background select.
 *
 * Why it is a separate file: it connects the drawer controls to the rules of lamp-mode.ts and keeps them the same
 * when the theme changes. It re-exports lamp-mode.ts for its callers. Used by: src/app.ts.
 */

import type { AppContext } from './app-context';
import type { DrawerControls } from './dom-refs';
import {
  lsGet,
  lsSet,
  getLampKey,
  getPpmLampKey,
  applyModeLamp,
  applyModePpmLamp,
  updateConsoleBg
} from './lamp-mode';

export {
  getLampKey,
  getPpmLampKey,
  getDefaultLampForMode,
  applyModeLamp,
  applyModePpmLamp,
  updateConsoleBg
} from './lamp-mode';

/**
 * Connects the lamp, dial-background and console-background selects, and applies the theme's lamps at each theme change.
 *
 * Why: each theme keeps its own lamps. A change of the body class (the theme) applies the saved lamps of that theme.
 */
export function initLampMemory(ctx: AppContext, refs: DrawerControls): void {
  const { model, view } = ctx;
  const { selectLampColor, selectDialBg, selectPpmLampColor, selectPpmDialBg, selectConsoleBg } = refs;

  const onModeLampChange = () => applyModeLamp(ctx, selectLampColor);
  onModeLampChange();
  new MutationObserver(onModeLampChange).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  if (selectLampColor) {
    selectLampColor.value = model.dialLamp || 'amber';
    selectLampColor.addEventListener('change', (e: any) => {
      model.dialLamp = e.target.value;
      lsSet(getLampKey(), model.dialLamp);
      model.saveEEPROM();
      view.isBuilt = false;
    });
  }

  // The background of the VU dial.
  const dialBgKey = 'xtm.dial.bg';
  const savedDialBg = lsGet(dialBgKey) || model.dialBg || 'auto';
  if (savedDialBg !== model.dialBg) {
    model.dialBg = savedDialBg;
  }
  if (selectDialBg) {
    selectDialBg.value = model.dialBg || 'auto';
    selectDialBg.addEventListener('change', (e: any) => {
      model.dialBg = e.target.value;
      lsSet(dialBgKey, model.dialBg);
      model.saveEEPROM();
      view.isBuilt = false;
    });
  }

  // The PPM lamp.
  const onModePpmLampChange = () => applyModePpmLamp(ctx, selectPpmLampColor);
  if (!lsGet('xtm.ppmLamp.dark')) lsSet('xtm.ppmLamp.dark', model.ppmLamp || 'unlit');
  onModePpmLampChange();
  new MutationObserver(onModePpmLampChange).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  if (selectPpmLampColor) {
    selectPpmLampColor.value = model.ppmLamp || 'unlit';
    selectPpmLampColor.addEventListener('change', (e: any) => {
      model.ppmLamp = e.target.value;
      lsSet(getPpmLampKey(), model.ppmLamp);
      model.saveEEPROM();
      view.isBuilt = false;
    });
  }

  // The background of the PPM dial.
  const ppmDialBgKey = 'xtm.ppmDial.bg';
  const savedPpmDialBg = lsGet(ppmDialBgKey) || model.ppmDialBg || 'auto';
  if (savedPpmDialBg !== model.ppmDialBg) {
    model.ppmDialBg = savedPpmDialBg;
  }
  if (selectPpmDialBg) {
    selectPpmDialBg.value = model.ppmDialBg || 'auto';
    selectPpmDialBg.addEventListener('change', (e: any) => {
      model.ppmDialBg = e.target.value;
      lsSet(ppmDialBgKey, model.ppmDialBg);
      model.saveEEPROM();
      view.isBuilt = false;
    });
  }

  // The background of the console (the chassis): the theme.
  const onConsoleBgChange = () => updateConsoleBg(selectConsoleBg);
  onConsoleBgChange();
  new MutationObserver(onConsoleBgChange).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  if (selectConsoleBg) {
    selectConsoleBg.addEventListener('change', (e: any) => {
      const mode = e.target.value;
      // Do the same as the theme's footer logo: start the theme (APK.audio also opens its two racks).
      const w = window as any;
      if (typeof w.switchOrCycleTab === 'function') w.switchOrCycleTab(mode);
      else if (typeof w.setMode === 'function') w.setMode(mode);
    });
  }
}
