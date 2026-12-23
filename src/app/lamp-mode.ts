/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The lamp settings of each theme: the storage keys, the default lamps and their application to the model.
 *
 * Why it is a separate file: it holds the rules for each theme. lamp-memory.ts connects them to the controls.
 * Used by: lamp-memory.ts.
 */

import type { AppContext } from './app-context';

/** Reads localStorage, or gives null. Why: the browser can block storage; the lamps then use their defaults. */
export const lsGet = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
/** Writes localStorage and ignores a blocked storage. Why: the same reason as lsGet. */
export const lsSet = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } };

/** Gives the storage key of the VU (Volume Unit) dial lamp for the current theme. Why: each theme keeps its own lamp. */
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
  // MXL (Media eXchange Layer): the MXL blue face, a lamp like any other (user, 2026-12-13: "the MXL blue should be a vu and PPM (Peak Programme Meter) and Bar graph setting").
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
export function applyModeLamp(context: Pick<AppContext, 'model' | 'view'>, selectLampColor?: HTMLSelectElement | null): void {
  const { model, view } = context;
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
export function applyModePpmLamp(context: Pick<AppContext, 'model' | 'view'>, selectPpmLampColor?: HTMLSelectElement | null): void {
  const { model, view } = context;
  const lamp = lsGet(getPpmLampKey()) || (document.body.classList.contains('theme-mxl') ? 'mxl_blue' : 'unlit');
  if (lamp !== model.ppmLamp) {
    model.ppmLamp = lamp;
    view.isBuilt = false;
  }
  if (selectPpmLampColor) selectPpmLampColor.value = model.ppmLamp;
}

/** Sets the console-background select to the current theme. Why: the select shows the theme that is on. */
export function updateConsoleBackground(selectConsoleBackground?: HTMLSelectElement | null): void {
  if (!selectConsoleBackground) return;
  if (document.body.classList.contains('theme-wireframe')) selectConsoleBackground.value = 'wireframe';
  else if (document.body.classList.contains('theme-blueprint')) selectConsoleBackground.value = 'blueprint';
  else if (document.body.classList.contains('theme-realistic')) selectConsoleBackground.value = 'realistic';
  else if (document.body.classList.contains('theme-autocad')) selectConsoleBackground.value = 'autocad';
  else if (document.body.classList.contains('theme-winamp')) selectConsoleBackground.value = document.documentElement.hasAttribute('data-winamp-skin') ? `winamp-${document.documentElement.getAttribute('data-winamp-skin')}` : 'winamp';
  else if (document.body.classList.contains('theme-mxl')) selectConsoleBackground.value = 'mxl';
  else if (document.body.classList.contains('theme-apk')) selectConsoleBackground.value = 'apk';
  else if (document.body.classList.contains('theme-wbs-uk')) selectConsoleBackground.value = 'wbs-uk';
  else if (document.body.classList.contains('theme-leitch')) selectConsoleBackground.value = ['cream', 'baby', 'grey'].includes(document.documentElement.getAttribute('data-leitch-plate') ?? '') ? `leitch-${document.documentElement.getAttribute('data-leitch-plate')}` : 'leitch';
  else if (document.body.classList.contains('theme-norcy')) selectConsoleBackground.value = 'norcy';
  else if (document.body.classList.contains('theme-wbs-ca')) selectConsoleBackground.value = 'wbs-ca';
  else if (document.body.classList.contains('theme-mccurdy-dark')) selectConsoleBackground.value = 'mccurdy-dark';
  else if (document.body.classList.contains('theme-mccurdy')) selectConsoleBackground.value = 'mccurdy-light';
  else selectConsoleBackground.value = 'wbs-dark';
}
