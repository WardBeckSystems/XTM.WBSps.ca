/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The lamp and dial-background controls of the VU (Volume Unit) and PPM (Peak Programme Meter) meters, and the console-background select.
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
  updateConsoleBackground
} from './lamp-mode';

export {
  getLampKey,
  getPpmLampKey,
  getDefaultLampForMode,
  applyModeLamp,
  applyModePpmLamp,
  updateConsoleBackground as updateConsoleBg
} from './lamp-mode';

/**
 * Connects the lamp, dial-background and console-background selects, and applies the theme's lamps at each theme change.
 *
 * Why: each theme keeps its own lamps. A change of the body class (the theme) applies the saved lamps of that theme.
 */
export function initialiseLampMemory(context: AppContext, controls: DrawerControls): void {
  const { model, view } = context;
  const { selectLampColor, selectDialBackground, selectPpmLampColor, selectPpmDialBackground, selectConsoleBackground } = controls;

  const onModeLampChange = () => applyModeLamp(context, selectLampColor);
  onModeLampChange();
  new MutationObserver(onModeLampChange).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  if (selectLampColor) {
    selectLampColor.value = model.dialLamp || 'amber';
    selectLampColor.addEventListener('change', (changeEvent: any) => {
      model.dialLamp = changeEvent.target.value;
      lsSet(getLampKey(), model.dialLamp);
      model.saveEEPROM();
      view.isBuilt = false;
    });
  }

  // The background of the VU dial.
  const dialBackgroundKey = 'xtm.dial.bg';
  const savedDialBackground = lsGet(dialBackgroundKey) || model.dialBg || 'auto';
  if (savedDialBackground !== model.dialBg) {
    model.dialBg = savedDialBackground;
  }
  if (selectDialBackground) {
    selectDialBackground.value = model.dialBg || 'auto';
    selectDialBackground.addEventListener('change', (changeEvent: any) => {
      model.dialBg = changeEvent.target.value;
      lsSet(dialBackgroundKey, model.dialBg);
      model.saveEEPROM();
      view.isBuilt = false;
    });
  }

  // The PPM lamp.
  const onModePpmLampChange = () => applyModePpmLamp(context, selectPpmLampColor);
  if (!lsGet('xtm.ppmLamp.dark')) lsSet('xtm.ppmLamp.dark', model.ppmLamp || 'unlit');
  onModePpmLampChange();
  new MutationObserver(onModePpmLampChange).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  if (selectPpmLampColor) {
    selectPpmLampColor.value = model.ppmLamp || 'unlit';
    selectPpmLampColor.addEventListener('change', (changeEvent: any) => {
      model.ppmLamp = changeEvent.target.value;
      lsSet(getPpmLampKey(), model.ppmLamp);
      model.saveEEPROM();
      view.isBuilt = false;
    });
  }

  // The background of the PPM dial.
  const ppmDialBackgroundKey = 'xtm.ppmDial.bg';
  const savedPpmDialBackground = lsGet(ppmDialBackgroundKey) || model.ppmDialBg || 'auto';
  if (savedPpmDialBackground !== model.ppmDialBg) {
    model.ppmDialBg = savedPpmDialBackground;
  }
  if (selectPpmDialBackground) {
    selectPpmDialBackground.value = model.ppmDialBg || 'auto';
    selectPpmDialBackground.addEventListener('change', (changeEvent: any) => {
      model.ppmDialBg = changeEvent.target.value;
      lsSet(ppmDialBackgroundKey, model.ppmDialBg);
      model.saveEEPROM();
      view.isBuilt = false;
    });
  }

  // The background of the console (the chassis): the theme.
  const onConsoleBackgroundChange = () => updateConsoleBackground(selectConsoleBackground);
  onConsoleBackgroundChange();
  new MutationObserver(onConsoleBackgroundChange).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  if (selectConsoleBackground) {
    selectConsoleBackground.addEventListener('change', (changeEvent: any) => {
      let mode = changeEvent.target.value;
      if (typeof mode === 'string' && mode.startsWith('winamp')) {
        const skin = mode === 'winamp' ? 'classic' : mode.slice('winamp-'.length);
        mode = 'winamp';
        try { localStorage.setItem('xtm.winamp.skin', skin); } catch { /* kept only when allowed */ }
        (window as any).setWinampSkin?.(skin);
      }
      // a LEITCH (Leitch Technology) plate is a choice of the same look: the plate first, then the look (index.html setLeitchPlate)
      if (typeof mode === 'string' && mode.startsWith('leitch-')) {
        const plate = mode.slice('leitch-'.length);
        mode = 'leitch';
        try { localStorage.setItem('xtm.leitch.plate', plate); } catch { /* kept only when allowed */ }
        (window as any).setLeitchPlate?.(plate);
      }
      // Do the same as the theme's footer logo: start the theme (APK.audio also opens its two racks).
      const windowObject = window as any;
      if (typeof windowObject.switchOrCycleTab === 'function') windowObject.switchOrCycleTab(mode);
      else if (typeof windowObject.setMode === 'function') windowObject.setMode(mode);
    });
  }
}
