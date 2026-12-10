/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/** Model ↔ engine/drawer bindings: initial sync, model.onChange, front-panel buttons, audio unlock. */

import { nextRack } from './lower-unit-switcher';
import { type AppContext, saveAppConfig } from './app-context';
import type { DrawerControls } from './dom-refs';
import type { AudioSync } from './audio-sync';
import { getMeterKey } from '../../VU.WBSps.ca/web/settings/meter-style';
import { nextMxlVariant, nextMxlSweep, nextMxlCosScale } from '../views/xtm/meter/mxl-variants';
import { assignInput, inputAssignment, openInputPicker, selectAssignedInput } from './input-assign';

/** Push the model's current reference level, HPF and VU style to the audio engine. */
export function applyInitialAudioState(ctx: AppContext): void {
  const { model, audio } = ctx;
  audio.setReferenceLevel(model.getActiveReferenceLevel(), model.mode === 'D');
  audio.setHighPass(model.hp === 1);
  audio.setVuStyle(model.meterStyle);
}

export function bindModelChange(ctx: AppContext, refs: DrawerControls, sync: AudioSync): void {
  const { model, audio } = ctx;
  const { chkHpf, chkTerm, selectLampColor, selectDialBg, selectPpmLampColor, selectPpmDialBg, selectMeterStyle } = refs;

  model.onChange = (m: any) => {
    const isDigital = (m.mode === 'D');
    audio.setReferenceLevel(m.getActiveReferenceLevel(), isDigital);
    audio.setHighPass(m.hp === 1);
    audio.setVuStyle(m.meterStyle);
    if (chkHpf) chkHpf.checked = m.hp === 1;
    if (chkTerm) chkTerm.checked = m.term === 1;
    if (selectLampColor) selectLampColor.value = m.dialLamp;
    if (selectDialBg) selectDialBg.value = m.dialBg;
    if (selectPpmLampColor) selectPpmLampColor.value = m.ppmLamp;
    if (selectPpmDialBg) selectPpmDialBg.value = m.ppmDialBg;
    if (selectMeterStyle) selectMeterStyle.value = m.meterStyle;

    sync.syncAudioWithHardwareMode(m);
    saveAppConfig(ctx, m);
  };
}

/** Front panel interactive buttons. */
export function bindFrontPanel(ctx: AppContext, sync: AudioSync): void {
  const { model, view, audio } = ctx;
  bindInputPicker(ctx, sync);
  view.onButtonPressed = async (btnName) => {
    if (btnName === 'MODE' || btnName === 'RACKS') {
      // MODE (the vintage face: its AC lamp) steps the racks below the meters (user, 2026-12-06: "mode should change
      // the racks"); the meter's own mode follows the INPUT picked (input-assign.ts)
      nextRack(1);
    } else if (btnName === 'SOURCE') {
      // SOURCE steps through the routed inputs: INPUT 1 → 2 → 3 → 4 (the router's MTR 1-4),
      // skipping any the router left empty, exactly as pressing that INPUT button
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
      // Ctrl-click on the button that holds the tab: share another tab (straight from the click)
      const n = parseInt(btnName.replace('NEW_INPUT_', ''), 10);
      if (inputAssignment(n) === 'tab') audio.connectSystemAudio('browser', true);
      selectAssignedInput(ctx, sync, n);
    } else if (btnName.startsWith('INPUT_')) {
      const inputNum = parseInt(btnName.replace('INPUT_', ''), 10);
      if (inputNum >= 1 && inputNum <= 4) {
        if (Date.now() < pickerOpenedAt + 600) return; // the hold that opened the picker
        window.audioReady = true;
        if (window.audioContext && window.audioContext.state === 'suspended') {
          window.audioContext.resume().catch(() => {});
        }
        // Each button plays whatever input is assigned to it (hold / right-click to choose)
        selectAssignedInput(ctx, sync, inputNum);
      }
    } else if (btnName === 'MXL_SWEEP' || btnName === 'MXL_COS' || btnName === 'MXL_PPM') {
      // MXL scale options, a click on a meter's caption (meter/mxl-variants.ts)
      if (btnName === 'MXL_PPM') {
        const sel = document.getElementById('selectPpmBallistics') as HTMLSelectElement | null;
        if (sel && sel.options.length) {
          sel.selectedIndex = (sel.selectedIndex + 1) % sel.options.length;
          sel.dispatchEvent(new Event('change'));
        }
      } else if (btnName === 'MXL_SWEEP') nextMxlSweep();
      else nextMxlCosScale();
      ctx.view.isBuilt = false;
      model.notify();
      return;
    } else if (btnName === 'CYCLE_STYLE') {
      // Revert locked expanded meters when user changes meter sets
      if (model.isLockedExpanded) {
        model.isLockedExpanded = false;
      }
      // MXL: the logo steps every MXL meter through its seven housings (meter/mxl-variants.ts)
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

/** One-click anywhere (outside the drawer) to initialise audio if not yet running. */
export function bindAudioUnlock(ctx: AppContext, sync: AudioSync): void {
  const { model } = ctx;
  document.addEventListener('pointerdown', async (e: any) => {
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
  }, { once: true, passive: true });
}

let pickerOpenedAt = 0;

/** Hold (450 ms) or right-click an INPUT 1-4 button: choose which input it plays. */
function bindInputPicker(ctx: AppContext, sync: AudioSync): void {
  const { model, view } = ctx;
  const btnOf = (t: EventTarget | null) => (t as Element | null)?.closest?.('[data-btn^="INPUT_"]') as Element | null;
  const open = (btn: Element, x: number, y: number) => {
    const n = parseInt((btn.getAttribute('data-btn') || '').replace('INPUT_', ''), 10);
    if (!(n >= 1 && n <= 4)) return;
    pickerOpenedAt = Date.now();
    openInputPicker(n, x, y, (id) => {
      assignInput(n, id);
      view.isBuilt = false; // captions are drawn into the panel art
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
