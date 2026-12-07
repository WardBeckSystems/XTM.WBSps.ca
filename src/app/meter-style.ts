/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/** Meter style (VU face) and VU ballistics selectors. */

import { type AppContext, saveAppConfig } from './app-context';
import type { DrawerControls } from './dom-refs';

const lsGet = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };

export function getMeterKey(): string {
  if (document.body.classList.contains('theme-mccurdy-dark')) return 'xtm.meter.v2.mccurdyDark';
  if (document.body.classList.contains('theme-mccurdy')) return 'xtm.meter.v2.mccurdyLight';
  if (document.body.classList.contains('theme-wbs-ca')) return 'xtm.meter.v2.wbsca';
  if (document.body.classList.contains('theme-mxl')) return 'xtm.meter.v2.mxl';
  if (document.body.classList.contains('theme-apk')) return 'xtm.meter.v2.apk';
  return 'xtm.meter.v2.wbsdark';
}

export function getDefaultMeterForMode(): string {
  if (document.body.classList.contains('theme-mccurdy-dark')) return 'mccurdy_vu'; // mccurdy.ca: authentic McCurdy broadcast console VU meter
  if (document.body.classList.contains('theme-mccurdy')) return 'fisam';       // Mccurdy.com: the sifam with minimal lighting
  if (document.body.classList.contains('theme-wbs-ca')) return 'wbs_m405';     // wardbeck.ca: authentic Ward-Beck M405 extended range VU
  if (document.body.classList.contains('theme-mxl')) return 'mxl_square';      // MediaExchangeLayer.com: square MXL blue panel meters, corner pivot
  return 'fisam';                                                              // Wardbeck.com: the sifam
}

export function applyModeMeter(ctx: AppContext, selectMeterStyle?: HTMLSelectElement | null): void {
  const { model, audio, view } = ctx;
  const key = getMeterKey();
  const defaultMeter = getDefaultMeterForMode();
  const stored = lsGet(key);
  // MXL: always its square meters, whatever was picked before (user, 2026-12-04: "all the MXL meters should be square")
  const mxl = document.body.classList.contains('theme-mxl');
  const meter = mxl ? 'mxl_square' : (stored === 'sifam') ? 'fisam' : (stored === 'simpson' || stored === 'pimsom') ? 'pimson' : (stored || defaultMeter);
  if (meter !== model.meterStyle) {
    model.meterStyle = meter as any;
    audio.setVuStyle(meter);
    view.isBuilt = false;
    model.notify();
  }
  if (selectMeterStyle) {
    selectMeterStyle.value = model.meterStyle;
    selectMeterStyle.disabled = mxl;
    selectMeterStyle.title = mxl ? 'MXL: the square MXL meters' : '';
  }
}

export function initMeterStyle(ctx: AppContext, refs: DrawerControls): void {
  const { model, audio, view } = ctx;
  const { selectMeterStyle } = refs;

  const onModeChange = () => applyModeMeter(ctx, selectMeterStyle);
  onModeChange();
  (window as any).applyModeMeter = onModeChange;
  // a logo push: the theme as it starts, in full (user, 2026-12-06: "pushing MXL once does not make them square VU …
  // each logo push shall yield a full reset … starting theme"): its stored meter forgotten (MXL: its housing, sweep
  // and COS φ range too), the meters drawn again
  (window as any).resetModeMeter = () => {
    try {
      localStorage.removeItem(getMeterKey());
      if (document.body.classList.contains('theme-mxl')) ['xtm.mxl.meter.v2', 'xtm.mxl.sweep.v1', 'xtm.mxl.cos.v1'].forEach((k) => localStorage.removeItem(k));
    } catch { /* storage blocked */ }
    model.meterStyle = '' as any; // so the theme's meter is drawn again even if it is the same style
    onModeChange();
  };
  new MutationObserver(onModeChange).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  if (selectMeterStyle) {
    selectMeterStyle.value = model.meterStyle;
    selectMeterStyle.addEventListener('change', (e: any) => {
      model.meterStyle = e.target.value;
      audio.setVuStyle(e.target.value);
      lsSet(getMeterKey(), model.meterStyle);
      model.saveEEPROM();
      view.isBuilt = false;
      model.notify();
    });
  }

  const selectVuBallistics = document.getElementById('selectVuBallistics') as HTMLSelectElement | null;
  if (selectVuBallistics) {
    selectVuBallistics.value = audio.vuBallisticPreset || 'standard_vu';
    selectVuBallistics.addEventListener('change', (e: any) => {
      audio.setVuBallisticPreset(e.target.value);
      saveAppConfig(ctx);
    });
  }
}
