/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The configuration manager: one object for the storage consent, the stored settings and the .WBS profile.
 *
 * Why: the rest of the page needs one entry point for these jobs. This file only connects the files in this folder
 * (types, consent, storage, build, file, apply, DOM (Document Object Model) sync, whole). It keeps the public API (Application Programming Interface) of the older single file.
 *
 * It does these jobs:
 * - It keeps the storage consent (permission to keep settings after the session).
 * - It saves the meter's state and restores it in the next session.
 * - It exports and imports the .WBS profile (JSON (JavaScript Object Notation); older YAML (YAML Ain't Markup Language) files still import).
 *
 * Used by: src/app/app-context.ts, src/app/wbs-profile.ts, src/app/consent-banner.ts.
 */

import type { XtmModel } from '../models/xtm-model';
import type { XtmAudioEngine } from '../audio/audio-engine';
import type { Pod22View } from '../../POD22.WBSps.ca/web/pod22-view';
import type { DbfsView } from '../../Loudness.WBSps.ca/web/dbfs-view';
import { CONFIG_STORAGE_KEY, type StorageConsentState, type WbsConsoleConfig } from './config-types';
import { readConsent, writeConsent, clearConsent } from './consent';
import { storageGetWith, storageSetWith, storageRemoveBoth } from './config-storage';
import { buildFullConfig } from './config-build';
import { configToWbsJson, downloadWbsText, parseWbsText } from './config-wbs-file';
import {
  applyConsoleSection,
  applyBallisticsSection,
  applyPod22Section,
  applyScopeSection
} from './config-apply';
import { syncDrawerDomFromConfig } from './config-dom-sync';
import { browserSettings, tapSettings, restoreBrowser, restoreTap } from './config-whole';

export type { StorageConsentState, WbsConsoleConfig } from './config-types';
export { CONSENT_KEY, CONFIG_STORAGE_KEY } from './config-types';

/** The configuration manager. Why: one object holds the consent rule for each read and write of a setting. */
export class ConfigManager {
  private static instance: ConfigManager;

  /** Gives the one instance. Why: all callers must share the same consent state. */
  public static getInstance(): ConfigManager {
    if (!ConfigManager.instance) {
      ConfigManager.instance = new ConfigManager();
    }
    return ConfigManager.instance;
  }

  /** Gives the stored consent. Why: the banner and the storage calls need it. */
  public getConsent(): StorageConsentState {
    return readConsent();
  }

  /** Stores the user's consent answer. Why: the banner calls it when the user answers. */
  public setConsent(consent: 'allowed' | 'session_only'): void {
    writeConsent(consent);
  }

  /** Removes the consent answer, so that the banner asks again. Why: the user can change the answer. */
  public resetConsent(): void {
    clearConsent();
  }

  /** True when the user allowed storage after the session. Why: it selects localStorage or sessionStorage. */
  public hasPersistentConsent(): boolean {
    return this.getConsent() === 'allowed';
  }

  /** Reads a setting from the store that the consent allows. Why: callers do not need to know the consent. */
  public storageGet(key: string): string | null {
    return storageGetWith(() => this.hasPersistentConsent(), key);
  }

  /** Writes a setting into the store that the consent allows. Why: without consent, nothing stays after the session. */
  public storageSet(key: string, value: string): void {
    storageSetWith(() => this.hasPersistentConsent(), key, value);
  }

  /** Removes a setting from both stores. Why: a reset must remove each copy. */
  public storageRemove(key: string): void {
    storageRemoveBoth(key);
  }

  /** Builds the meter's profile from the live state. Why: the save and the export start from it. */
  public buildConfig(
    model: XtmModel,
    audio: XtmAudioEngine,
    podView: Pod22View,
    dbfsView: DbfsView
  ): WbsConsoleConfig {
    return buildFullConfig(model, audio, podView, dbfsView);
  }

  /** Gives the meter's profile as .WBS text. Why: a caller can show or copy the text without a download. */
  public exportToJson(
    model: XtmModel,
    audio: XtmAudioEngine,
    podView: Pod22View,
    dbfsView: DbfsView
  ): string {
    return configToWbsJson(this.buildConfig(model, audio, podView, dbfsView));
  }

  /**
   * Saves the profile, then downloads the whole console as a .WBS file: the meter's sections, each page setting and
   * the TAP's saved state.
   *
   * Why: the user asked for the whole console in one file (see config-whole.ts).
   */
  public async downloadWbsFile(
    model: XtmModel,
    audio: XtmAudioEngine,
    podView: Pod22View,
    dbfsView: DbfsView,
    customFilename?: string
  ): Promise<void> {
    this.saveConfig(model, audio, podView, dbfsView);
    const cfg = this.buildConfig(model, audio, podView, dbfsView);
    cfg.tap = await tapSettings();
    cfg.browser = browserSettings(cfg.tap);
    downloadWbsText(configToWbsJson(cfg), customFilename);
  }

  /**
   * Restores the rest of a whole-console file: the page's settings, then the TAP's files (the TAP restarts to load them).
   *
   * Why: the import of a whole-console file must restore more than the meter. It gives the error text ('' when it
   * worked), and `reload` = true when the file held more than the meter's sections. The caller then reloads the page.
   */
  public async applyWhole(cfg: WbsConsoleConfig): Promise<{ error: string; reload: boolean }> {
    // The TAP first: the page drops its copy of a TAP-owned key only when the TAP took the file.
    const error = cfg.tap ? await restoreTap(cfg.tap) : '';
    const n = restoreBrowser(cfg.browser, (k, v) => this.storageSet(k, v), error ? null : cfg.tap, (k) => this.storageRemove(k));
    return { error, reload: n > 0 || !!cfg.tap };
  }

  /** Reads .WBS text (JSON, or older YAML) into a profile. Throws when the text is not a profile. Why: the import starts from it. */
  public parseWbs(text: string): Promise<WbsConsoleConfig> {
    return parseWbsText(text);
  }

  /**
   * Applies a profile to the live state, sets the drawer, saves the profile and shows CONFIGOK on the VFD (Vacuum Fluorescent Display) for 1600 milliseconds.
   *
   * Why: the import and the restore at start use it. The VFD message tells the user that the profile loaded.
   */
  public applyConfig(
    cfg: WbsConsoleConfig,
    model: XtmModel,
    audio: XtmAudioEngine,
    podView: Pod22View,
    dbfsView: DbfsView
  ): void {
    // Apply the console, ballistics, POD-22 and scope sections.
    applyConsoleSection(cfg, model);
    applyBallisticsSection(cfg, audio);
    applyPod22Section(cfg, podView);
    applyScopeSection(cfg, dbfsView);

    // Set the drawer's inputs.
    this.syncDrawerDom(cfg);

    // Set the trace keys of the scope and draw the graph again.
    if (typeof (dbfsView as any)._updateTraceToggles === 'function') {
      (dbfsView as any)._updateTraceToggles();
    }
    dbfsView.graphDirty = true;

    // Save the profile in the store that the consent allows.
    this.saveConfig(model, audio, podView, dbfsView);

    // Show 'CONFIGOK' on the XTM (Ward-Beck XTM console) VFD.
    model.flash('CONFIGOK', 1600);
    model.notify();
  }

  /** Sets the drawer's inputs from a profile. Why: the drawer must show the loaded values. */
  public syncDrawerDom(cfg: WbsConsoleConfig): void {
    syncDrawerDomFromConfig(cfg);
  }

  /** Saves the meter's profile in the store that the consent allows. Errors are ignored. Why: the next session restores it. */
  public saveConfig(
    model: XtmModel,
    audio: XtmAudioEngine,
    podView: Pod22View,
    dbfsView: DbfsView
  ): void {
    try {
      const cfg = this.buildConfig(model, audio, podView, dbfsView);
      const serialized = JSON.stringify(cfg);
      this.storageSet(CONFIG_STORAGE_KEY, serialized);
    } catch (_) {}
  }

  /** Restores the saved profile, if there is one. Gives true when it applied one. Why: the page starts as the user left it. */
  public loadSavedConfig(
    model: XtmModel,
    audio: XtmAudioEngine,
    podView: Pod22View,
    dbfsView: DbfsView
  ): boolean {
    try {
      const raw = this.storageGet(CONFIG_STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as WbsConsoleConfig;
      this.applyConfig(parsed, model, audio, podView, dbfsView);
      return true;
    } catch (_) {
      return false;
    }
  }
}

/** The shared configuration manager. Why: the importers use this one object. */
export const configManager = ConfigManager.getInstance();
