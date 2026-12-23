/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The POD-22 controls of the settings drawer: the extended LED range, the scale mode, the peak hold, the decay and
 * the relative needle.
 *
 * Why it is a separate file: each group of drawer controls has its own file, which src/app.ts calls at start-up.
 * Used by: src/app.ts.
 */

import { type AppContext, saveApplicationConfiguration } from './app-context';
import type { DrawerControls } from './dom-refs';

/**
 * Restores the extended 22-LED range check box from localStorage (default on) and connects it to the POD-22 view.
 *
 * Why: the user selects the range of the POD-22 bars, and the page keeps it.
 */
export function initialisePodExtendedRange(context: AppContext): void {
  const { podView } = context;
  const extendedLed22Checkbox = document.getElementById('chkExtendedLed22') as HTMLInputElement | null;
  if (extendedLed22Checkbox && podView) {
    const savedExtended = localStorage.getItem('xtm_extended_led22');
    const isExtended = savedExtended !== null ? savedExtended === 'true' : true;
    extendedLed22Checkbox.checked = isExtended;
    podView.setExtendedRange(isExtended);

    extendedLed22Checkbox.addEventListener('change', (changeEvent: any) => {
      podView.setExtendedRange(changeEvent.target.checked);
      try { localStorage.setItem('xtm_extended_led22', changeEvent.target.checked); } catch (_) {}
    });
  }
}

/** Connects the scale-mode select and the peak-hold DIP switch (BS1) to the POD-22 view. Why: these are POD-22 settings. */
export function initialisePodScaleAndHold(context: AppContext, controls: DrawerControls): void {
  const { podView } = context;
  const { podHoldCheckbox } = controls;

  const selectPodScale = document.getElementById('selectPodScale') as HTMLSelectElement | null;
  if (selectPodScale && podView) {
    selectPodScale.value = podView.scaleMode;
    selectPodScale.addEventListener('change', (changeEvent: any) => {
      podView.scaleMode = changeEvent.target.value;
    });
  }

  if (podHoldCheckbox) {
    podHoldCheckbox.addEventListener('change', (changeEvent: any) => {
      podView.dip.BS1 = changeEvent.target.checked ? 1 : 0;
    });
  }
}

/** Connects the decay select to the POD-22 view and saves the configuration. Why: the user selects the decay ballistics. */
export function initialisePodDecay(context: AppContext, controls: DrawerControls): void {
  const { podView } = context;
  const { selectPodDecay } = controls;
  if (selectPodDecay) {
    selectPodDecay.value = podView.decayType || 'type2';
    selectPodDecay.addEventListener('change', (changeEvent: any) => {
      podView.setDecay(changeEvent.target.value);
      saveApplicationConfiguration(context);
    });
  }
}

/**
 * Connects the check box of the green needle on the VU (Volume Unit) meters, and keeps it in localStorage. It is off by default.
 *
 * Why: the green needle shows each channel as a % of the stronger one. Only some users want it.
 */
export function initialiseRelativeNeedle(): void {
  const checkbox = document.getElementById('chkRelNeedle') as HTMLInputElement | null;
  let on = false;
  try { on = localStorage.getItem('xtm_rel_needle') === 'true'; } catch (_) {}
  document.body.classList.toggle('rel-needle-on', on);
  if (!checkbox) return;
  checkbox.checked = on;
  checkbox.addEventListener('change', () => {
    document.body.classList.toggle('rel-needle-on', checkbox.checked);
    try { localStorage.setItem('xtm_rel_needle', String(checkbox.checked)); } catch (_) {}
  });
}

/**
 * Connects the BAR setting COLOURS (auto · classic · mxl_blue) and keeps it in localStorage: body data-bar-colors, which
 * POD22.WBSps.ca web/pod22/colors.ts and css/themes/mxl.css read. The POD-22 views build again on their next frame.
 *
 * Why: the MXL (Media eXchange Layer) blue is a setting of the VU, the PPM (Peak Programme Meter) and the bargraph (user, 2026-12-13).
 */
export function initialisePodColors(): void {
  const selector = document.getElementById('selectPodColors') as HTMLSelectElement | null;
  let value = 'auto';
  try { value = localStorage.getItem('xtm.pod.colors') || 'auto'; } catch (_) {}
  document.body.dataset.barColors = value;
  if (!selector) return;
  selector.value = value;
  selector.addEventListener('change', () => {
    document.body.dataset.barColors = selector.value;
    try { localStorage.setItem('xtm.pod.colors', selector.value); } catch (_) {}
  });
}
