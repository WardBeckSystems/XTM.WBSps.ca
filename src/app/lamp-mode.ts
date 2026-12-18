/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The lamp settings of each theme: the storage keys, the default lamps and their application to the model.
 *
 * Why it is a separate file: it holds the rules for each theme. lamp-memory.ts connects them to the controls.
 * Used by: lamp-memory.ts.
 */

import type { AppContext } from './app-context';

/** Reads localStorage, or gives null. Why: the browser can block storage; the lamps then use their defaults. */
export const lsGet = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
/** Writes localStorage and ignores a blocked storage. Why: the same reason as lsGet. */
export const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };

/** Gives the storage key of the VU dial lamp for the current theme. Why: each theme keeps its own lamp. */
export function getLampKey(): string {
  if (document.body.classList.contains('theme-mxl')) return 'xtm.lamp.v2.mxl';
  if (document.body.classList.contains('theme-mccurdy-dark')) return 'xtm.lamp.v2.mccurdyDark';
  if (document.body.classList.contains('theme-mccurdy')) return 'xtm.lamp.v2.mccurdyLight';
  if (document.body.classList.contains('theme-wbs-ca')) return 'xtm.lamp.v2.wbsca';
  if (document.body.classList.contains('theme-wbs-uk')) return 'xtm.lamp.v2.wbsuk';
  if (document.body.classList.contains('theme-leitch')) return 'xtm.lamp.v2.leitch';
  return 'xtm.lamp.v2.wbsdark';
}

/** Gives the default VU dial lamp of the current theme. Why: a theme with no saved lamp uses this one. */
export function getDefaultLampForMode(): string {
  // MXL: the MXL blue face, a lamp like any other (user, 2026-12-13: "the MXL blue should be a vu and PPM and Bar graph setting").
  if (document.body.classList.contains('theme-mxl')) return 'mxl_blue';
  if (document.body.classList.contains('theme-wbs-ca') || document.body.classList.contains('theme-wbs-uk')) return 'amber_bottom';
  if (document.body.classList.contains('theme-mccurdy')) return 'unlit';
  return 'amber';
}

/**
 * Sets model.dialLamp from storage (or the default) and the lamp select. It marks the view for a new build when the lamp changes.
 *
 * Why: lamp-memory.ts calls it when the theme changes.
 */
export function applyModeLamp(ctx: AppContext, selectLampColor?: HTMLSelectElement | null): void {
  const { model, view } = ctx;
  const defaultLamp = getDefaultLampForMode();
  const lamp = lsGet(getLampKey()) || defaultLamp;
  if (lamp !== model.dialLamp) {
    model.dialLamp = lamp;
    view.isBuilt = false;
  }
  if (selectLampColor) selectLampColor.value = model.dialLamp;
}

/** Gives the storage key of the PPM dial lamp for the current theme. Why: each theme keeps its own lamp. */
export function getPpmLampKey(): string {
  if (document.body.classList.contains('theme-mxl')) return 'xtm.ppmLamp.v2.mxl';
  if (document.body.classList.contains('theme-mccurdy-dark')) return 'xtm.ppmLamp.v2.mccurdyDark';
  if (document.body.classList.contains('theme-mccurdy')) return 'xtm.ppmLamp.v2.mccurdyLight';
  if (document.body.classList.contains('theme-wbs-ca')) return 'xtm.ppmLamp.v2.wbsca';
  if (document.body.classList.contains('theme-wbs-uk')) return 'xtm.ppmLamp.v2.wbsuk';
  if (document.body.classList.contains('theme-leitch')) return 'xtm.ppmLamp.v2.leitch';
  return 'xtm.ppmLamp.v2.wbsdark';
}

/** Sets model.ppmLamp from storage (default 'unlit') and the PPM lamp select. Why: the same as applyModeLamp, for the PPM. */
export function applyModePpmLamp(ctx: AppContext, selectPpmLampColor?: HTMLSelectElement | null): void {
  const { model, view } = ctx;
  const lamp = lsGet(getPpmLampKey()) || (document.body.classList.contains('theme-mxl') ? 'mxl_blue' : 'unlit');
  if (lamp !== model.ppmLamp) {
    model.ppmLamp = lamp;
    view.isBuilt = false;
  }
  if (selectPpmLampColor) selectPpmLampColor.value = model.ppmLamp;
}

/** Sets the console-background select to the current theme. Why: the select shows the theme that is on. */
export function updateConsoleBg(selectConsoleBg?: HTMLSelectElement | null): void {
  if (!selectConsoleBg) return;
  if (document.body.classList.contains('theme-mxl')) selectConsoleBg.value = 'mxl';
  else if (document.body.classList.contains('theme-apk')) selectConsoleBg.value = 'apk';
  else if (document.body.classList.contains('theme-wbs-uk')) selectConsoleBg.value = 'wbs-uk';
  else if (document.body.classList.contains('theme-leitch')) selectConsoleBg.value = 'leitch';
  else if (document.body.classList.contains('theme-wbs-ca')) selectConsoleBg.value = 'wbs-ca';
  else if (document.body.classList.contains('theme-mccurdy-dark')) selectConsoleBg.value = 'mccurdy-dark';
  else if (document.body.classList.contains('theme-mccurdy')) selectConsoleBg.value = 'mccurdy-light';
  else selectConsoleBg.value = 'wbs-dark';
}
