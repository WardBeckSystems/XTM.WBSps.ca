/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The connections between the XTM (Ward-Beck XTM console) model and the audio engine, the drawer and the front panel: the first sync,
 * model.onChange, the front-panel keys, the INPUT picker and the audio unlock.
 *
 * Why it is a separate file: all of these connect the model to the rest of the page, and src/app.ts starts them in
 * one place. Used by: src/app.ts.
 */

import { nextRack } from './lower-unit-switcher';
import { type AppContext, saveAppConfig } from './app-context';
import { onConsentBanner } from './consent-banner';
import { captureAllowed, captureByInputKey, onAudioNotice } from './audio-notice';
import { onTapDownload } from './no-tap';
import type { DrawerControls } from './dom-refs';
import type { AudioSync } from './audio-sync';
import { getMeterKey } from '../../VU.WBSps.ca/web/settings/meter-style';
import { nextMxlVariant, nextMxlSweep, nextMxlCosineScale } from '../views/xtm/meter/mxl-variants';
import { assignInput, inputAssignment, openInputPicker, selectAssignedInput } from './input-assign';

/** Sends the model's reference level, HPF (High-Pass Filter) and VU (Volume Unit) style to the audio engine. Why: the engine starts with the saved settings. */
export function applyInitialAudioState(ctx: AppContext): void {
  const { model, audio } = ctx;
  audio.setReferenceLevel(model.getActiveReferenceLevel(), model.mode === 'D');
  audio.setHighPass(model.hp === 1);
  audio.setVuStyle(model.meterStyle);
}

/**
 * Sets model.onChange: at each model change, it updates the audio engine and the drawer controls, syncs the
 * audio and saves the configuration.
 *
 * Why: the model is the single source of the meter settings. The engine and the drawer follow it.
 */
export function bindModelChange(ctx: AppContext, refs: DrawerControls, sync: AudioSync): void {
  const { model, audio } = ctx;
  const { highPassFilterCheckbox, terminationCheckbox, selectLampColor, selectDialBackground, selectPpmLampColor, selectPpmDialBackground, selectMeterStyle } = refs;

  model.onChange = (m: any) => {
    const isDigital = (m.mode === 'D');
    audio.setReferenceLevel(m.getActiveReferenceLevel(), isDigital);
    audio.setHighPass(m.hp === 1);
    audio.setVuStyle(m.meterStyle);
    if (highPassFilterCheckbox) highPassFilterCheckbox.checked = m.hp === 1;
    if (terminationCheckbox) terminationCheckbox.checked = m.term === 1;
    if (selectLampColor) selectLampColor.value = m.dialLamp;
    if (selectDialBackground) selectDialBackground.value = m.dialBg;
    if (selectPpmLampColor) selectPpmLampColor.value = m.ppmLamp;
    if (selectPpmDialBackground) selectPpmDialBackground.value = m.ppmDialBg;
    if (selectMeterStyle) selectMeterStyle.value = m.meterStyle;

    sync.syncAudioWithHardwareMode(m);
    saveAppConfig(ctx, m);
  };
}

/**
 * Sets view.onButtonPressed: the action of each front-panel key (MODE, SOURCE, UP, DOWN, INPUT 1-4, the style
 * logo, the MXL (Media eXchange Layer) captions and the McCurdy range keys). It also connects the INPUT picker.
 *
 * Why: the views send key names only. This function gives each name its action.
 */
export function bindFrontPanel(ctx: AppContext, sync: AudioSync): void {
  const { model, view, audio } = ctx;
  bindInputPicker(ctx, sync);
  view.onButtonPressed = async (btnName) => {
    if (btnName === 'MODE' || btnName === 'RACKS') {
      // MODE (on the vintage face: its AC lamp) steps the racks below the meters (user, 2026-12-06: "mode should change
      // the racks"). The meter's own mode follows the selected INPUT (input-assign.ts).
      nextRack(1);
    } else if (btnName === 'SOURCE') {
      // SOURCE steps through the routed inputs: INPUT 1 → 2 → 3 → 4 (the router's `MTR 1-4`). It skips the empty
      // inputs, and does the same as a press of that INPUT key.
      captureByInputKey(); // a source chosen: the page may ask for it
      const cur = model.power ? model.getSelectedInput() : 0;
      for (let k = 1; k <= 4; k++) {
        const n = ((cur + k - 1) % 4) + 1;
        if (inputAssignment(n) === 'none') continue;
        selectAssignedInput(ctx, sync, n);
        break;
      }
    } else if (btnName === 'DOWN') {
      model.pressDown();
    } else if (btnName === 'UP') {
      model.pressUp();
    } else if (btnName === 'SENS_ZERO') {
      model.sensitivityToZero();
    } else if (btnName.startsWith('NEW_INPUT_')) {
      captureByInputKey(); // a source chosen: the page may ask for it
      // Ctrl-click on the key that has the tab: share another tab (directly from the click).
      const n = parseInt(btnName.replace('NEW_INPUT_', ''), 10);
      if (inputAssignment(n) === 'tab') audio.connectSystemAudio('browser', true);
      selectAssignedInput(ctx, sync, n);
    } else if (btnName.startsWith('INPUT_')) {
      const inputNum = parseInt(btnName.replace('INPUT_', ''), 10);
      if (inputNum >= 1 && inputNum <= 4) {
        if (Date.now() < pickerOpenedAt + 600) return; // This is the hold that opened the picker.
        captureByInputKey(); // a source chosen: the page may ask for it (the audio notice goes)
        window.audioReady = true;
        if (window.audioContext && window.audioContext.state === 'suspended') {
          window.audioContext.resume().catch(() => {});
        }
        // Each key plays its assigned input (hold or right-click to select it).
        selectAssignedInput(ctx, sync, inputNum);
      }
    } else if (btnName === 'MXL_SWEEP' || btnName === 'MXL_COS' || btnName === 'MXL_PPM') {
      // The MXL scale options: a click on a meter's caption (meter/mxl-variants.ts).
      if (btnName === 'MXL_PPM') {
        const sel = document.getElementById('selectPpmBallistics') as HTMLSelectElement | null;
        if (sel && sel.options.length) {
          sel.selectedIndex = (sel.selectedIndex + 1) % sel.options.length;
          sel.dispatchEvent(new Event('change'));
        }
      } else if (btnName === 'MXL_SWEEP') nextMxlSweep();
      else nextMxlCosineScale();
      ctx.view.isBuilt = false;
      model.notify();
      return;
    } else if (btnName === 'CYCLE_STYLE') {
      // A change of the meter set ends the locked expanded meters.
      if (model.isLockedExpanded) {
        model.isLockedExpanded = false;
      }
      // MXL: the logo steps each MXL meter through its housings (meter/mxl-variants.ts).
      if (document.body.classList.contains('theme-mxl')) {
        nextMxlVariant();
        ctx.view.isBuilt = false;
        model.notify();
        sync.syncAudioWithHardwareMode(model);
        return;
      }
      const styles = ['fisam', 'pimson', 'wbs_m405', 'mccurdy_vu', 'standard_vu', 'mxl_square'];
      const curIdx = styles.indexOf(model.meterStyle);
      model.meterStyle = styles[(curIdx + 1) % styles.length] as any;
      try { localStorage.setItem(getMeterKey(), model.meterStyle); } catch {}
      model.saveEEPROM();
      model.notify();
    } else if (btnName === 'TOGGLE_LOCKED_EXPANDED') {
      model.toggleLockedExpanded();
    } else if (btnName === 'TOGGLE_AUTORANGE') {
      model.toggleAutoRange();
    } else if (btnName === 'MC_TOGGLE') {
      model.toggleMccurdyRange();
    } else if (btnName === 'MC_RANGE_OUTER') {
      model.setMccurdyRange('outer');
    } else if (btnName === 'MC_RANGE_INNER') {
      model.setMccurdyRange('inner');
    } else if (btnName === 'MC_RANGE_CAL') {
      model.setMccurdyRange('cal');
    }
    sync.syncAudioWithHardwareMode(model);
  };

  view.onButtonReleased = () => {};
}

/**
 * Starts the audio on the first click outside the drawer, if it is not on.
 *
 * Why: the browser starts an AudioContext only after a user gesture.
 * A press on the memory question does not count: the next press starts the audio (#152, consent-banner.ts).
 * A press on a NO TAP screen does not count too (#151, no-tap.ts).
 */
export function bindAudioUnlock(ctx: AppContext, sync: AudioSync): void {
  const { model } = ctx;
  const unlock = async (e: any) => {
    if (onConsentBanner(e) || onTapDownload(e) || onAudioNotice(e)) return;
    // the audio notice not answered CONNECT AUDIO: no microphone question from a press anywhere (an INPUT key still asks)
    if (!captureAllowed()) return;
    document.removeEventListener('pointerdown', unlock);
    if (!sync.isAudioStarted && !e.target.closest('.aux-drawer, #settingsStage')) {
      window.audioReady = true;
      if (window.audioContext && window.audioContext.state === "suspended") {
        await window.audioContext.resume();
      }
      const isInput = (e.target as Element | null)?.closest('[data-btn^="INPUT_"]');
      if (!isInput) {
        await sync.syncAudioWithHardwareMode(model);
      }
    }
  };
  document.addEventListener('pointerdown', unlock, { passive: true });
}

/** The time (milliseconds) when the INPUT picker opened. Why: the release of that hold must not also select the input. */
let pickerOpenedAt = 0;

/** Opens the INPUT picker on a hold (450 milliseconds) or a right-click of an INPUT 1-4 key. Why: the user selects what the key plays. */
function bindInputPicker(ctx: AppContext, sync: AudioSync): void {
  const { model, view } = ctx;
  const btnOf = (t: EventTarget | null) => (t as Element | null)?.closest?.('[data-btn^="INPUT_"]') as Element | null;
  const open = (btn: Element, x: number, y: number) => {
    const n = parseInt((btn.getAttribute('data-btn') || '').replace('INPUT_', ''), 10);
    if (!(n >= 1 && n <= 4)) return;
    pickerOpenedAt = Date.now();
    openInputPicker(n, x, y, (id) => {
      assignInput(n, id);
      captureByInputKey(); // a source picked: the page may ask for it
      view.isBuilt = false; // The captions are drawn into the panel art.
      selectAssignedInput(ctx, sync, n);
    });
  };
  document.addEventListener('contextmenu', (e) => {
    const btn = btnOf(e.target);
    if (!btn) return;
    e.preventDefault();
    open(btn, e.clientX, e.clientY);
  });
  let hold: number | undefined;
  document.addEventListener('pointerdown', (e) => {
    const btn = btnOf(e.target);
    if (!btn || e.button !== 0) return;
    const { clientX: x, clientY: y } = e;
    clearTimeout(hold);
    hold = window.setTimeout(() => open(btn, x, y), 450);
  });
  const cancel = () => clearTimeout(hold);
  document.addEventListener('pointerup', cancel);
  document.addEventListener('pointercancel', cancel);
  document.addEventListener('pointermove', (e) => { if (e.buttons === 0) cancel(); });
  void model;
}
