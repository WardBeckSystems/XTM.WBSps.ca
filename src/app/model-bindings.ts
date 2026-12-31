/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The connections between the XTM (Ward-Beck XTM console) model and the audio engine, the drawer and the front panel: the first sync,
 * model.onChange, the front-panel keys, the INPUT picker and the audio unlock.
 *
 * Why it is a separate file: all of these connect the model to the rest of the page, and src/app.ts starts them in
 * one place. Used by: src/app.ts.
 */

import { nextRack } from './lower-unit-switcher';
import { type AppContext, saveApplicationConfiguration } from './app-context';
import { onConsentBanner } from './consent-banner';
import { captureAllowed, captureByInputKey, onAudioNotice } from './audio-notice';
import { onTapDownload } from './no-tap';
import type { DrawerControls } from './dom-refs';
import type { AudioSync } from './audio-sync';
import { chooseMeter, meterChoiceValue } from '../../SUB MODULE - VU.WBSps.ca/web/settings/meter-style';
import { nextMxlVariant, nextMxlSweep, nextMxlCosineScale } from '../views/xtm/meter/mxl-variants';
import { assignInput, inputAssignment, inputChoices, openInputPicker, selectAssignedInput } from './input-assign';
import { openDotMenu } from '../views/xtm/lib/dot-select';

/** Sends the model's reference level, HPF (High-Pass Filter) and VU (Volume Unit) style to the audio engine. Why: the engine starts with the saved settings. */
export function applyInitialAudioState(context: AppContext): void {
  const { model, audio } = context;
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
export function bindModelChange(context: AppContext, controls: DrawerControls, sync: AudioSync): void {
  const { model, audio } = context;
  const { highPassFilterCheckbox, terminationCheckbox, selectLampColor, selectDialBackground, selectPpmLampColor, selectPpmDialBackground, selectMeterStyle } = controls;

  model.onChange = (changedModel: any) => {
    const isDigital = (changedModel.mode === 'D');
    audio.setReferenceLevel(changedModel.getActiveReferenceLevel(), isDigital);
    audio.setHighPass(changedModel.hp === 1);
    audio.setVuStyle(changedModel.meterStyle);
    if (highPassFilterCheckbox) highPassFilterCheckbox.checked = changedModel.hp === 1;
    if (terminationCheckbox) terminationCheckbox.checked = changedModel.term === 1;
    if (selectLampColor) selectLampColor.value = changedModel.dialLamp;
    if (selectDialBackground) selectDialBackground.value = changedModel.dialBackground;
    if (selectPpmLampColor) selectPpmLampColor.value = changedModel.ppmLamp;
    if (selectPpmDialBackground) selectPpmDialBackground.value = changedModel.ppmDialBackground;
    if (selectMeterStyle) selectMeterStyle.value = meterChoiceValue();

    sync.syncAudioWithHardwareMode(changedModel);
    saveApplicationConfiguration(context, changedModel);
  };
}

/**
 * Sets view.onButtonPressed: the action of each front-panel key (MODE, SOURCE, UP, DOWN, INPUT 1-4, the style
 * logo, the MXL (Media eXchange Layer) captions and the McCurdy range keys). It also connects the INPUT picker.
 *
 * Why: the views send key names only. This function gives each name its action.
 */
export function bindFrontPanel(context: AppContext, sync: AudioSync): void {
  const { model, view, audio } = context;
  bindInputPicker(context, sync);
  // Control (or Command) held as MODE is pressed steps the racks back (user, 2026-12-24: "holding control and pressing mode
  // should go back one mode"). The views send key names only, so the held key is read from the last press on the page.
  let backwards = false;
  const readHeld = (heldEvent: MouseEvent | KeyboardEvent): void => { backwards = heldEvent.ctrlKey || heldEvent.metaKey; };
  window.addEventListener('pointerdown', readHeld, true);
  window.addEventListener('keydown', readHeld, true);
  view.onButtonPressed = async (buttonName) => {
    if (buttonName.startsWith('LIST_INPUT_')) {
      // The small arrow on an INPUT key (#335): its list, with no change to what plays.
      openListByArrow(context, sync, parseInt(buttonName.replace('LIST_INPUT_', ''), 10));
      return;
    }
    if (buttonName === 'MODE' || buttonName === 'RACKS') {
      // MODE (on the vintage face: its AC lamp) steps the racks below the meters (user, 2026-12-06: "mode should change
      // the racks"). The meter's own mode follows the selected INPUT (input-assign.ts).
      nextRack(backwards ? -1 : 1);
    } else if (buttonName === 'HOLD_MODE') {
      model.holdMode(); // MODE held: SETUP, as the H key (#335)
    } else if (buttonName === 'SOURCE') {
      // SOURCE steps through the routed inputs: INPUT 1 → 2 → 3 → 4 (the router's `MTR 1-4`). It skips the empty
      // inputs, and does the same as a press of that INPUT key.
      captureByInputKey(); // a source chosen: the page may ask for it
      const current = model.power ? model.getSelectedInput() : 0;
      for (let step = 1; step <= 4; step++) {
        const inputNumber = ((current + step - 1) % 4) + 1;
        if (inputAssignment(inputNumber) === 'none') continue;
        selectAssignedInput(context, sync, inputNumber);
        break;
      }
    } else if (buttonName === 'DOWN') {
      model.pressDown();
    } else if (buttonName === 'UP') {
      model.pressUp();
    } else if (buttonName === 'SENS_ZERO') {
      model.sensitivityToZero();
    } else if (buttonName === 'NEW_SOURCE' || buttonName.startsWith('NEW_INPUT_')) {
      // Control-click (Command-click) on an INPUT key or SOURCE: the sources and the POOL MANAGER (user, 2026-12-24).
      const pressed = buttonName === 'NEW_SOURCE' ? (model.power ? model.getSelectedInput() : 0) || 1 : parseInt(buttonName.replace('NEW_INPUT_', ''), 10);
      openSourcePool(context, sync, pressed);
    } else if (buttonName.startsWith('INPUT_')) {
      const inputNumber = parseInt(buttonName.replace('INPUT_', ''), 10);
      if (inputNumber >= 1 && inputNumber <= 4) {
        if (Date.now() < pickerOpenedAt + 600) return; // This is the hold that opened the picker.
        captureByInputKey(); // a source chosen: the page may ask for it (the audio notice goes)
        window.audioReady = true;
        if (window.audioContext && window.audioContext.state === 'suspended') {
          window.audioContext.resume().catch(() => {});
        }
        // Each key plays its assigned input (hold or right-click to select it).
        selectAssignedInput(context, sync, inputNumber);
      }
    } else if (buttonName === 'MXL_SWEEP' || buttonName === 'MXL_COS' || buttonName === 'MXL_PPM') {
      // The MXL scale options: a click on a meter's caption (meter/mxl-variants.ts).
      if (buttonName === 'MXL_PPM') {
        const selector = document.getElementById('selectPpmBallistics') as HTMLSelectElement | null;
        if (selector && selector.options.length) {
          selector.selectedIndex = (selector.selectedIndex + 1) % selector.options.length;
          selector.dispatchEvent(new Event('change'));
        }
      } else if (buttonName === 'MXL_SWEEP') nextMxlSweep();
      else nextMxlCosineScale();
      context.view.isBuilt = false;
      model.notify();
      return;
    } else if (buttonName === 'CYCLE_STYLE') {
      // A change of the meter set ends the locked expanded meters.
      if (model.isLockedExpanded) {
        model.isLockedExpanded = false;
      }
      // MXL: the logo steps each MXL meter through its housings (meter/mxl-variants.ts).
      if (document.body.classList.contains('theme-mxl')) {
        nextMxlVariant();
        context.view.isBuilt = false;
        model.notify();
        sync.syncAudioWithHardwareMode(model);
        return;
      }
      const styles = ['fisam', 'pimson', 'wbs_m405', 'mccurdy_vu', 'standard_vu', 'mxl_square'];
      const currentIndex = styles.indexOf(model.meterStyle);
      model.meterStyle = styles[(currentIndex + 1) % styles.length] as any;
      chooseMeter(model.meterStyle); // the operator's choice, for every theme (XTM#334)
      model.saveEEPROM();
      model.notify();
    } else if (buttonName === 'TOGGLE_LOCKED_EXPANDED') {
      model.toggleLockedExpanded();
    } else if (buttonName === 'TOGGLE_AUTORANGE') {
      model.toggleAutoRange();
    } else if (buttonName === 'MC_TOGGLE') {
      model.toggleMccurdyRange();
    } else if (buttonName === 'MC_RANGE_OUTER') {
      model.setMccurdyRange('outer');
    } else if (buttonName === 'MC_RANGE_INNER') {
      model.setMccurdyRange('inner');
    } else if (buttonName === 'MC_RANGE_CAL') {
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
export function bindAudioUnlock(context: AppContext, sync: AudioSync): void {
  const { model } = context;
  const unlock = async (unlockEvent: any) => {
    if (onConsentBanner(unlockEvent) || onTapDownload(unlockEvent) || onAudioNotice(unlockEvent)) return;
    // the audio notice not answered CONNECT AUDIO: no microphone question from a press anywhere (an INPUT key still asks)
    if (!captureAllowed()) return;
    document.removeEventListener('pointerdown', unlock);
    if (!sync.isAudioStarted && !unlockEvent.target.closest('.aux-drawer, #settingsStage')) {
      window.audioReady = true;
      if (window.audioContext && window.audioContext.state === "suspended") {
        await window.audioContext.resume();
      }
      const isInput = (unlockEvent.target as Element | null)?.closest('[data-btn*="INPUT_"]');
      if (!isInput) {
        await sync.syncAudioWithHardwareMode(model);
      }
    }
  };
  document.addEventListener('pointerdown', unlock, { passive: true });
}

/** Opens the POOL MANAGER with every source an INPUT key can play; a pick assigns it to key `inputNumber`. */
function openSourcePool(context: AppContext, sync: AudioSync, inputNumber: number): void {
  // The POOL MANAGER knows a flow by its own identifier: the device prefix of the key's choice is left off and put back.
  const assignments = new Map(inputChoices().map((choice) => [choice.id.replace(/^dev:/, '') || 'default', choice]));
  const choices = [...assignments].map(([value, choice]) => ({ value: value, label: choice.name, group: choice.group }));
  const anchor = document.querySelector<HTMLElement>(`[data-btn="INPUT_${inputNumber}"]`) ?? document.body;
  const current = inputAssignment(inputNumber).replace(/^dev:/, '') || 'default';
  openDotMenu(anchor, choices, current, (value) => {
    assignInput(inputNumber, assignments.get(value)?.id ?? value);
    captureByInputKey(); // a source picked: the page may ask for it
    context.view.isBuilt = false; // The captions are drawn into the panel art.
    selectAssignedInput(context, sync, inputNumber);
  }, undefined, `INPUT ${inputNumber} source`, true);
}

/** The time (milliseconds) when the INPUT picker opened. Why: the release of that hold must not also select the input. */
let pickerOpenedAt = 0;

/** Opens the INPUT picker on a hold (450 milliseconds) or a right-click of an INPUT 1-4 key. Why: the user selects what the key plays. */
function bindInputPicker(context: AppContext, sync: AudioSync): void {
  const buttonOf = (target: EventTarget | null) => (target as Element | null)?.closest?.('[data-btn^="INPUT_"]') as Element | null;
  const open = (button: Element, left: number, top: number) => {
    const inputNumber = parseInt((button.getAttribute('data-btn') || '').replace('INPUT_', ''), 10);
    if (!(inputNumber >= 1 && inputNumber <= 4)) return;
    pickerOpenedAt = Date.now();
    openKeyList(context, sync, inputNumber, left, top);
  };
  document.addEventListener('contextmenu', (menuEvent) => {
    const button = buttonOf(menuEvent.target);
    if (!button) return;
    menuEvent.preventDefault();
    if (menuEvent.ctrlKey) return; // Control-click on a Mac: the POOL MANAGER, not this list
    open(button, menuEvent.clientX, menuEvent.clientY);
  });
  let hold: number | undefined;
  document.addEventListener('pointerdown', (pointerEvent) => {
    const button = buttonOf(pointerEvent.target);
    if (!button || pointerEvent.button !== 0) return;
    const { clientX: left, clientY: top } = pointerEvent;
    clearTimeout(hold);
    hold = window.setTimeout(() => open(button, left, top), 450);
  });
  const cancel = () => clearTimeout(hold);
  document.addEventListener('pointerup', cancel);
  document.addEventListener('pointercancel', cancel);
  document.addEventListener('pointermove', (pointerEvent) => { if (pointerEvent.buttons === 0) cancel(); });
}

/** Opens the list of key `inputNumber` at (`left`, `top`); a pick assigns it to the key and plays it. */
function openKeyList(context: AppContext, sync: AudioSync, inputNumber: number, left: number, top: number): void {
  openInputPicker(inputNumber, left, top, (id) => {
    assignInput(inputNumber, id);
    captureByInputKey(); // a source picked: the page may ask for it
    context.view.isBuilt = false; // The captions are drawn into the panel art.
    selectAssignedInput(context, sync, inputNumber);
  });
}

/** Opens the list at the arrow of key `inputNumber` that is on screen (each look draws its own), with the focus in it for the keyboard. */
function openListByArrow(context: AppContext, sync: AudioSync, inputNumber: number): void {
  const arrow = Array.from(document.querySelectorAll(`[data-btn="LIST_INPUT_${inputNumber}"]`)).map((element) => element.getBoundingClientRect()).find((box) => box.width > 0);
  openKeyList(context, sync, inputNumber, arrow?.left ?? 0, arrow?.bottom ?? 0);
  document.querySelector<HTMLElement>('#xtmInputPicker button.active, #xtmInputPicker button')?.focus();
}
