/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/** Saved configuration restore, .WBS profile export/import and auto-save on drawer controls. */

import { configManager } from '../config/config-manager';
import { type AppContext, saveAppConfig } from './app-context';
import type { DrawerControls } from './dom-refs';
import type { AudioSync } from './audio-sync';

/** Load the saved configuration profile, if present. */
export function restoreSavedConfig(ctx: AppContext): void {
  const { model, audio, podView, dbfsView } = ctx;
  if (dbfsView) {
    configManager.loadSavedConfig(model, audio, podView, dbfsView);
  }
}

export function initWbsProfileFiles(ctx: AppContext, sync: AudioSync): void {
  const { model, audio, podView, dbfsView } = ctx;

  // Export .WBS Profile (JSON)
  const btnExportWbs = document.getElementById('btnExportWbs');
  if (btnExportWbs && dbfsView) {
    btnExportWbs.addEventListener('click', async () => {
      await configManager.downloadWbsFile(model, audio, podView, dbfsView);
      model.flash('SAVED.WBS', 1400);
    });
  }

  // Import .WBS Profile (JSON, or older YAML)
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
        const cfg = configManager.parseWbs(text);
        configManager.applyConfig(cfg, model, audio, podView, dbfsView);
        await sync.syncAudioWithHardwareMode(model);
        // the whole console: racks, routes, selectors, tape … then the page again, once the TAP is back up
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

/** Auto-save on all setting controls. */
export function initAutoSave(ctx: AppContext, refs: DrawerControls): void {
  const autoSave = () => saveAppConfig(ctx);
  const selectPeakSens = document.getElementById('selectPeakSens');
  const chkExtendedLed22 = document.getElementById('chkExtendedLed22');
  const selectVuBallistics = document.getElementById('selectVuBallistics');
  const selectScopeLogWarp = document.getElementById('selectScopeLogWarp');
  const { inputGainSlider, monitorVolSlider, chkMonitor, chkPodHold, selectPodDecay, selectPpmBallistics } = refs;

  [inputGainSlider, monitorVolSlider, selectPeakSens].forEach(ctrl => {
    ctrl?.addEventListener('change', autoSave);
  });
  [chkMonitor, chkExtendedLed22, chkPodHold, selectPodDecay, selectPpmBallistics, selectVuBallistics, selectScopeLogWarp].forEach(ctrl => {
    ctrl?.addEventListener('change', autoSave);
  });
}
