/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The saved configuration: the restore at start-up, the .WBS file export and import, and the automatic save.
 *
 * Why it is a separate file: all the configuration files of the drawer are one job. The configuration manager
 * (src/config/config-manager.ts) does the work. Used by: src/app.ts.
 */

import { configManager } from '../config/config-manager';
import { type AppContext, saveAppConfig } from './app-context';
import type { DrawerControls } from './dom-refs';
import type { AudioSync } from './audio-sync';

/** Loads the saved configuration, if there is one. Why: src/app.ts restores the user's settings at start-up. */
export function restoreSavedConfig(ctx: AppContext): void {
  const { model, audio, podView, dbfsView } = ctx;
  if (dbfsView) {
    configManager.loadSavedConfig(model, audio, podView, dbfsView);
  }
}

/**
 * Connects the .WBS export and import keys.
 *
 * Why: the user saves the whole console in a .WBS file and loads it again (on this or another machine). An import
 * applies the meter, then the whole console, then loads the page again.
 */
export function initWbsProfileFiles(ctx: AppContext, sync: AudioSync): void {
  const { model, audio, podView, dbfsView } = ctx;

  // Export a .WBS file (JSON (JavaScript Object Notation)).
  const btnExportWbs = document.getElementById('btnExportWbs');
  if (btnExportWbs && dbfsView) {
    btnExportWbs.addEventListener('click', async () => {
      await configManager.downloadWbsFile(model, audio, podView, dbfsView);
      model.flash('SAVED.WBS', 1400);
    });
  }

  // Import a .WBS file (JSON, or the older YAML (YAML Ain't Markup Language)).
  const btnImportWbs = document.getElementById('btnImportWbs');
  const inputImportWbs = document.getElementById('inputImportWbs') as HTMLInputElement | null;
  if (btnImportWbs && inputImportWbs && dbfsView) {
    btnImportWbs.addEventListener('click', () => {
      inputImportWbs.click();
    });

    inputImportWbs.addEventListener('change', async (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const cfg = await configManager.parseWbs(text);
        configManager.applyConfig(cfg, model, audio, podView, dbfsView);
        await sync.syncAudioWithHardwareMode(model);
        // Apply the whole console: racks, routes, selectors, tape … Then load the page again when the TAP is up again.
        const { error, reload } = await configManager.applyWhole(cfg);
        if (error) alert('.WBS import: ' + error);
        if (reload) setTimeout(() => location.reload(), cfg.tap ? 4000 : 300);
      } catch (err: any) {
        console.error('WBS configuration import failed:', err);
        alert('Error importing .WBS configuration: ' + (err?.message || 'Invalid format'));
        model.flash('CFG ERR ', 1600);
      } finally {
        inputImportWbs.value = '';
      }
    });
  }
}

/** Saves the configuration at each change of the drawer controls. Why: the user does not have to save by hand. */
export function initAutoSave(ctx: AppContext, refs: DrawerControls): void {
  const autoSave = () => saveAppConfig(ctx);
  const selectPeakSens = document.getElementById('selectPeakSens');
  const chkExtendedLed22 = document.getElementById('chkExtendedLed22');
  const selectVuBallistics = document.getElementById('selectVuBallistics');
  const selectScopeLogWarp = document.getElementById('selectScopeLogWarp');
  const { inputGainSlider, monitorVolumeSlider, monitorCheckbox, podHoldCheckbox, selectPodDecay, selectPpmBallistics } = refs;

  [inputGainSlider, monitorVolumeSlider, selectPeakSens].forEach(ctrl => {
    ctrl?.addEventListener('change', autoSave);
  });
  [monitorCheckbox, chkExtendedLed22, podHoldCheckbox, selectPodDecay, selectPpmBallistics, selectVuBallistics, selectScopeLogWarp].forEach(ctrl => {
    ctrl?.addEventListener('change', autoSave);
  });
}
