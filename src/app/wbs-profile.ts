/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The saved configuration: the restore at start-up, the .WBS file export and import, and the automatic save.
 *
 * Why it is a separate file: all the configuration files of the drawer are one job. The configuration manager
 * (src/config/config-manager.ts) does the work. Used by: src/app.ts.
 */

import { configurationManager } from '../config/config-manager';
import { type AppContext, saveApplicationConfiguration } from './app-context';
import type { DrawerControls } from './dom-refs';
import type { AudioSync } from './audio-sync';
import { keepPageMessage, showKeptPageMessage, showPageMessage } from './page-message';

/** Loads the saved configuration, if there is one. Why: src/app.ts restores the user's settings at start-up. */
export function restoreSavedConfiguration(context: AppContext): void {
  const { model, audio, podView, dbfsView } = context;
  if (dbfsView) {
    configurationManager.loadSavedConfiguration(model, audio, podView, dbfsView);
  }
  switchOffExtendedRangeOnce(podView);
}

/**
 * Switches the extended range of the POD-22 off one time in each browser; a later choice of the user stays.
 *
 * Why: the user asked for it (user, 2026-12-29: "shut off the extended trange at the bottom"), and a saved console
 * holds it on.
 */
function switchOffExtendedRangeOnce(podView: AppContext['podView']): void {
  try {
    if (localStorage.getItem('xtm.pod22.standard-range')) return;
    localStorage.setItem('xtm.pod22.standard-range', '1');
    localStorage.setItem('xtm_extended_led22', 'false');
  } catch { return; }
  podView.setExtendedRange(false);
  const checkbox = document.getElementById('chkExtendedLed22') as HTMLInputElement | null;
  if (checkbox) { checkbox.checked = false; checkbox.dispatchEvent(new Event('change')); }
}

/**
 * Connects the .WBS export and import keys.
 *
 * Why: the user saves the whole console in a .WBS file and loads it again (on this or another machine). An import
 * applies the meter, then the whole console, then loads the page again.
 */
export function initialiseWbsProfileFiles(context: AppContext, sync: AudioSync): void {
  const { model, audio, podView, dbfsView } = context;

  // An import that loaded the page again left its message.
  showKeptPageMessage();

  // Export a .WBS file (JSON (JavaScript Object Notation)).
  const exportWbsButton = document.getElementById('btnExportWbs');
  if (exportWbsButton && dbfsView) {
    exportWbsButton.addEventListener('click', async () => {
      await configurationManager.downloadWbsFile(model, audio, podView, dbfsView);
      model.flash('SAVED.WBS', 1400);
    });
  }

  // Import a .WBS file (JSON, or the older YAML (YAML Ain't Markup Language)).
  const importWbsButton = document.getElementById('btnImportWbs');
  const inputImportWbs = document.getElementById('inputImportWbs') as HTMLInputElement | null;
  if (importWbsButton && inputImportWbs && dbfsView) {
    importWbsButton.addEventListener('click', () => {
      inputImportWbs.click();
    });

    inputImportWbs.addEventListener('change', async (changeEvent: any) => {
      const file = changeEvent.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const configuration = await configurationManager.parseWbs(text);
        configurationManager.applyConfiguration(configuration, model, audio, podView, dbfsView);
        await sync.syncAudioWithHardwareMode(model);
        // Apply the whole console: racks, routes, selectors, tape … Then load the page again when the TAP is up again.
        const { error, reload } = await configurationManager.applyWhole(configuration);
        if (error) {
          const words = '.WBS import: ' + error;
          showPageMessage(words, 'alert');
          if (reload) keepPageMessage(words);
        }
        if (reload) setTimeout(() => location.reload(), configuration.tap ? 4000 : 300);
      } catch (failure: any) {
        console.error('WBS configuration import failed:', failure);
        showPageMessage('Error importing .WBS configuration: ' + (failure?.message || 'Invalid format'), 'alert');
        model.flash('CFG ERR ', 1600);
      } finally {
        inputImportWbs.value = '';
      }
    });
  }
}

/** Saves the configuration at each change of the drawer controls. Why: the user does not have to save by hand. */
export function initialiseAutoSave(context: AppContext, controls: DrawerControls): void {
  const autoSave = () => saveApplicationConfiguration(context);
  const selectPeakSens = document.getElementById('selectPeakSens');
  const extendedLed22Checkbox = document.getElementById('chkExtendedLed22');
  const selectVuBallistics = document.getElementById('selectVuBallistics');
  const selectScopeLogWarp = document.getElementById('selectScopeLogWarp');
  const { inputGainSlider, monitorVolumeSlider, monitorCheckbox, podHoldCheckbox, selectPodDecay, selectPpmBallistics } = controls;

  [inputGainSlider, monitorVolumeSlider, selectPeakSens].forEach(control => {
    control?.addEventListener('change', autoSave);
  });
  [monitorCheckbox, extendedLed22Checkbox, podHoldCheckbox, selectPodDecay, selectPpmBallistics, selectVuBallistics, selectScopeLogWarp].forEach(control => {
    control?.addEventListener('change', autoSave);
  });
}
