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
  const savedDialBackground = lsGet(dialBackgroundKey) || model.dialBackground || 'auto';
  if (savedDialBackground !== model.dialBackground) {
    model.dialBackground = savedDialBackground;
  }
  if (selectDialBackground) {
    selectDialBackground.value = model.dialBackground || 'auto';
    selectDialBackground.addEventListener('change', (changeEvent: any) => {
      model.dialBackground = changeEvent.target.value;
      lsSet(dialBackgroundKey, model.dialBackground);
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
  const savedPpmDialBackground = lsGet(ppmDialBackgroundKey) || model.ppmDialBackground || 'auto';
  if (savedPpmDialBackground !== model.ppmDialBackground) {
    model.ppmDialBackground = savedPpmDialBackground;
  }
  if (selectPpmDialBackground) {
    selectPpmDialBackground.value = model.ppmDialBackground || 'auto';
    selectPpmDialBackground.addEventListener('change', (changeEvent: any) => {
      model.ppmDialBackground = changeEvent.target.value;
      lsSet(ppmDialBackgroundKey, model.ppmDialBackground);
      model.saveEEPROM();
      view.isBuilt = false;
    });
  }

  // A theme change draws the face again. Why: the face depends on the theme (British Ward Beck moves the meters) also
  // when the two themes have the same meter and lamps, and a footer logo or the Theme row does not force it (issue 334).
  const themeShown = () => Array.from(document.body.classList).filter((name) => name.startsWith('theme-')).join(' ');
  let drawnTheme = themeShown();
  new MutationObserver(() => {
    if (themeShown() === drawnTheme) return;
    drawnTheme = themeShown();
    view.isBuilt = false;
    model.notify();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  // The background of the console (the chassis): the theme.
  const onConsoleBackgroundChange = () => updateConsoleBackground(selectConsoleBackground);
  onConsoleBackgroundChange();
  new MutationObserver(onConsoleBackgroundChange).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  if (selectConsoleBackground) {
    selectConsoleBackground.addEventListener('change', (changeEvent: any) => {
      let mode = changeEvent.target.value;
      // a LEITCH (Leitch Technology) plate is a choice of the same look: the plate first, then the look (index.html setLeitchPlate)
      // The plain 'leitch' entry names the cerulean plate ('blue').
      if (typeof mode === 'string' && (mode === 'leitch' || mode.startsWith('leitch-'))) {
        const plate = mode === 'leitch' ? 'blue' : mode.slice('leitch-'.length);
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
