/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The settings-drawer controls that more than one feature file uses.
 *
 * Why it is a separate file: src/app.ts finds these elements once and gives them to each feature file. Used by:
 * src/app.ts, audio-sync*.ts, device-selector.ts, filter-term.ts, input-monitor.ts, lamp-memory.ts, model-bindings.ts,
 * pod22-options.ts, wbs-profile.ts and the settings files of the VU and PPM module repositories.
 */

/** The drawer controls, by name. Each one is null when index.html does not have it. Why: the feature files share one lookup. */
export interface DrawerControls {
  drawerSourceBadge: HTMLElement | null;
  selectDevice: HTMLSelectElement | null;
  selectSysAudioMode: HTMLSelectElement | null;
  btnBridgeOsAudio: HTMLElement | null;
  inputGainSlider: HTMLInputElement | null;
  inputGainVal: HTMLElement | null;
  chkMonitor: HTMLInputElement | null;
  monitorVolSlider: HTMLInputElement | null;
  monitorVolVal: HTMLElement | null;
  selectMeterStyle: HTMLSelectElement | null;
  selectToneCal: HTMLSelectElement | null;
  selectLampColor: HTMLSelectElement | null;
  selectDialBg: HTMLSelectElement | null;
  selectPpmLampColor: HTMLSelectElement | null;
  selectPpmDialBg: HTMLSelectElement | null;
  selectConsoleBg: HTMLSelectElement | null;
  chkHpf: HTMLInputElement | null;
  chkTerm: HTMLInputElement | null;
  chkPodHold: HTMLInputElement | null;
  selectPodDecay: HTMLSelectElement | null;
  selectPpmBallistics: HTMLSelectElement | null;
}

/** Finds the drawer controls by their ids in index.html. Why: src/app.ts calls it once at start-up. */
export function queryDrawerControls(): DrawerControls {
  return {
    drawerSourceBadge: document.getElementById('drawerSourceBadge'),
    selectDevice: document.getElementById('selectDevice') as HTMLSelectElement | null,
    selectSysAudioMode: document.getElementById('selectSysAudioMode') as HTMLSelectElement | null,
    btnBridgeOsAudio: document.getElementById('btnBridgeOsAudio'),
    inputGainSlider: document.getElementById('inputGainSlider') as HTMLInputElement | null,
    inputGainVal: document.getElementById('inputGainVal'),
    chkMonitor: document.getElementById('chkMonitor') as HTMLInputElement | null,
    monitorVolSlider: document.getElementById('monitorVolSlider') as HTMLInputElement | null,
    monitorVolVal: document.getElementById('monitorVolVal'),
    selectMeterStyle: document.getElementById('selectMeterStyle') as HTMLSelectElement | null,
    selectToneCal: document.getElementById('selectToneCal') as HTMLSelectElement | null,
    selectLampColor: document.getElementById('selectLampColor') as HTMLSelectElement | null,
    selectDialBg: document.getElementById('selectDialBackground') as HTMLSelectElement | null,
    selectPpmLampColor: document.getElementById('selectPpmLampColor') as HTMLSelectElement | null,
    selectPpmDialBg: document.getElementById('selectPpmDialBackground') as HTMLSelectElement | null,
    selectConsoleBg: document.getElementById('selectConsoleBackground') as HTMLSelectElement | null,
    chkHpf: document.getElementById('chkHpf') as HTMLInputElement | null,
    chkTerm: document.getElementById('chkTerm') as HTMLInputElement | null,
    chkPodHold: document.getElementById('chkPodHold') as HTMLInputElement | null,
    selectPodDecay: document.getElementById('selectPodDecay') as HTMLSelectElement | null,
    selectPpmBallistics: document.getElementById('selectPpmBallistics') as HTMLSelectElement | null
  };
}
