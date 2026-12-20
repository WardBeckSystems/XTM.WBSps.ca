/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The input-device selector of the settings drawer: the source badge, the scan of the device list and the
 * connection of the selected device (sound card, Linux host, XMXL (cross-machine Media eXchange Layer) flow, NMOS (Networked Media Open Specifications) node).
 *
 * Why it is a separate file: the device list and its selection share one state (the Linux host, the stream). The
 * microphone watchdog is in mic-watchdog.ts. Used by: src/app.ts.
 */

import type { AppContext } from './app-context';
import type { DrawerControls } from './dom-refs';
import type { AudioSync } from './audio-sync';
import { applyStreamLevels } from './stream-levels';
import { setTapChannels } from '../audio/engine/surround';
import {
  scanXmxlInstances,
  getActiveXmxlInstances,
  connectXmxlStream,
  type XmxlInstance,
} from '../audio/engine/sources/xmxl-discovery';
import { microphoneWatchdog } from './mic-watchdog';
import { tapAt } from '../core/tap-base';
import { dotName } from '../views/xtm/lib/dot-name';
import { startTone } from './input-assign';
import { isPopOut } from '../audio/engine/sources/system-audio';

/** True when the last probe found the Linux host (the TAP on port 8467). */
let linuxHostAvailable = false;
/** The SSE (Server-Sent Events) stream of the Linux host, or null. */
let linuxHostSse: EventSource | null = null;
/** The function that stops the XMXL level stream, or null. */
let xmxlDisconnect: (() => void) | null = null;

/** Looks for the local Linux host (the WARD BECK TAP) on port 8467. Why: the device list shows it only when it is there. */
export async function probeLinuxHost(): Promise<boolean> {
  try {
    const instances = await scanXmxlInstances();
    const hasHost = instances.some((instance) => instance.port === 8467);
    linuxHostAvailable = hasHost;
    return hasHost;
  } catch (_) {
    linuxHostAvailable = false;
    return false;
  }
}

/** Tells if a device label is an OS loopback or a monitor sink. Why: these devices meter the system audio with no banner. */
export function isLoopbackDevice(label: string): boolean {
  if (!label) return false;
  return /monitor|loopback|stereo mix|what u hear|blackhole|soundflower|cable output|virtual audio|stream monitor|pipewire.*sink/i.test(label);
}

/**
 * Adds the XMXL and NMOS instances (and their flows) to the device select. Why: the user can meter a flow or a node.
 *
 * `all` false: only the option of the current value. Why: a network can have thousands of NMOS flows (7,114 options
 * on 2026-12-13), and the select is in the hidden settings drawer: the whole list is drawn only when it is asked for
 * (fullDeviceList, XTM.WBSps.ca#39 and #38).
 */
function appendXmxlOptions(selectDevice: HTMLSelectElement, currentValue: string | null, all: boolean): void {
  const instances = getActiveXmxlInstances();
  if (!instances.length) return;

  for (const instance of instances) {
    const isNmos = instance.type === 'nmos-node' || instance.domainId === 'nmos-is04';
    if (instance.flows && instance.flows.length > 0) {
      for (const flow of instance.flows) {
        const value = isNmos ? `__NMOS_${instance.id}_${flow.flowId}__` : `__XMXL_${instance.port}_${flow.flowId}__`;
        if (!all && value !== currentValue) continue;
        const option = document.createElement('option');
        option.value = value;
        if (isNmos) {
          option.textContent = `📡 [NMOS IS-04] ${flow.label} (${instance.name})`;
          option.style.color = '#38bdf8';
          option.style.fontWeight = 'bold';
        } else {
          option.textContent = `🎛️ [XMXL ${instance.port}] ${flow.label} (${instance.domainId || 'shm'})`;
          option.style.color = '#22c55e';
          option.style.fontWeight = 'bold';
        }
        if (currentValue === option.value) option.selected = true;
        selectDevice.appendChild(option);
      }
    } else {
      const value = isNmos ? `__NMOS_${instance.id}__` : `__XMXL_${instance.port}__`;
      if (!all && value !== currentValue) continue;
      const option = document.createElement('option');
      option.value = value;
      option.textContent = isNmos ? `📡 [NMOS IS-04] ${instance.name}` : `📡 [XMXL ${instance.port}] ${instance.name}`;
      option.style.color = '#38bdf8';
      option.style.fontWeight = 'bold';
      if (currentValue === option.value) option.selected = true;
      selectDevice.appendChild(option);
    }
  }
}

/** The last device list (the sound cards), kept for fullDeviceList. */
let lastDevices: MediaDeviceInfo[] = [];

/**
 * Draws the device select: the default input, the Linux host, the XMXL / NMOS flows and the sound cards. The flows
 * are all drawn only while the select has the focus or when `all` is true; else only the selected one.
 *
 * Why: one place for the list, which onDevicesChange, the device scan and fullDeviceList draw.
 */
function paintDevices(selectDevice: HTMLSelectElement, devices: MediaDeviceInfo[], currentValue: string | null, all = false): void {
  lastDevices = devices;
  if (!lazyHooked.has(selectDevice)) {
    lazyHooked.add(selectDevice);
    // Opened by the mouse, the finger or the keyboard: the whole list first.
    for (const eventName of ['pointerdown', 'focus', 'keydown'] as const) selectDevice.addEventListener(eventName, () => fullDeviceList(), { passive: true });
  }
  selectDevice.innerHTML = '<option value="">Default Soundcard Input</option>';

  if (linuxHostAvailable) {
    const hostOption = document.createElement('option');
    hostOption.value = '__WBS_LINUX_HOST__';
    hostOption.textContent = '🐧 [Linux Host Active] PipeWire & MXL Shm Bridge (Banner-Free)';
    hostOption.style.color = '#38bdf8';
    hostOption.style.fontWeight = 'bold';
    if (currentValue === '__WBS_LINUX_HOST__') hostOption.selected = true;
    selectDevice.appendChild(hostOption);
  }

  appendXmxlOptions(selectDevice, currentValue, all || document.activeElement === selectDevice);
  drawnAll = all || document.activeElement === selectDevice;

  devices.forEach((device, deviceIndex) => {
    const option = document.createElement('option');
    option.value = device.deviceId;
    const isWbs = /wbs_meter_tap|wbs_input_bus|wbs_test_point|wbs/i.test(device.label || '');
    const isLoop = isLoopbackDevice(device.label);
    if (isWbs) {
      option.textContent = `🎛️ [WBS Router Active] ${device.label || `WBS Bus ${deviceIndex + 1}`}`;
      option.style.color = '#86efac';
      option.style.fontWeight = 'bold';
    } else if (isLoop) {
      option.textContent = `🎧 [OS Loopback · Banner-Free] ${device.label || `Device ${deviceIndex + 1}`}`;
      option.style.color = '#38bdf8';
    } else {
      option.textContent = device.label || `Audio Interface ${deviceIndex + 1}`;
    }
    if (device.deviceId === currentValue) option.selected = true;
    selectDevice.appendChild(option);
  });
}

/** The selects that open the whole list on focus. */
const lazyHooked = new WeakSet<HTMLSelectElement>();
/** True when the last paint drew every flow. */
let drawnAll = false;

/**
 * Draws every flow into the device select now, if it has only the selected one. The next scan draws it short again,
 * unless the select has the focus.
 *
 * Why: the select is also the list of the INPUT picker (input-assign.ts inputChoices) and of the INPUT keys. They
 * call this before they read its options, so they see every flow.
 */
export function fullDeviceList(): void {
  const selector = document.getElementById('selectDevice') as HTMLSelectElement | null;
  if (!selector || drawnAll) return;
  paintDevices(selector, lastDevices, selector.value, true);
}

/**
 * Sets the audio engine's callbacks: the source badge (onStatusChange) and the device list (onDevicesChange).
 *
 * Why: the engine tells the page when the source or the device list changes.
 */
export function bindAudioCallbacks(context: AppContext, controls: DrawerControls, sync: AudioSync): void {
  const { audio, model } = context;
  const { drawerSourceBadge, selectDevice } = controls;

  audio.onStatusChange = (status) => {
    // The name of what the meters read: the loudness chart's PROGRAMME label follows it (user, 2026-12-17).
    if (status.type === 'disconnected') audio.meterLabel = '';
    else if (status.type !== 'error' && status.label) audio.meterLabel = status.label;
    // No source: the meters stay at rest, and the screen says why, with a key that starts the tone (#162). A pop-out
    // shows one module and follows the main window, so it says nothing. The share window that opens at the same press
    // as a refused microphone does not change `MIC BLOCKED`.
    if (status.type === 'error' && audio.sourceType === 'none' && !audio.mxlFeed && !isPopOut()) {
      if (status.denied || model.mode !== 'A' || !model.noInput) model.noInput = status.denied ? 'MIC BLOCKED' : 'NO INPUT';
      void import('../views/no-input').then((noInputModule) => noInputModule.showNoInput(context, { dotName, startTone: () => startTone(context, sync) }));
    }
    if (!drawerSourceBadge) return;
    if (status.type === 'soundcard') {
      const isLoop = isLoopbackDevice(status.label || '');
      drawerSourceBadge.textContent = 'Source: ' + (status.label || 'Soundcard Input') + (isLoop ? ' (OS Loopback · Banner-Free)' : '');
      drawerSourceBadge.style.color = isLoop ? '#38bdf8' : '#7df9ff';
    } else if (status.type === 'system') {
      drawerSourceBadge.textContent = 'Source: ' + (status.label || 'Computer System Audio');
      drawerSourceBadge.style.color = '#7df9ff';
    } else if (status.type === 'mxl') {
      drawerSourceBadge.textContent = 'Source: 🎛️ MXL · ' + (status.label || status.flowId);
      drawerSourceBadge.style.color = '#22c55e';
    } else if (status.type === 'test') {
      drawerSourceBadge.textContent = 'Source: ' + status.label;
      drawerSourceBadge.style.color = '#ffd152';
    } else if (status.type === 'error') {
      drawerSourceBadge.textContent = 'Source Error: ' + (status.error || 'Connection Failed');
      drawerSourceBadge.style.color = '#ff4d4f';
    } else if (status.type === 'disconnected') {
      drawerSourceBadge.textContent = 'Source: Audio Stopped';
      drawerSourceBadge.style.color = '#888';
    }
  };

  audio.onDevicesChange = (devices, activeId) => {
    if (!selectDevice) return;
    paintDevices(selectDevice, devices, activeId || selectDevice.value);
  };
}

/** Fills the device list now and at each hardware change, with the Linux host probe. Why: the list must show all inputs. */
export async function initialiseDeviceScan(context: AppContext, controls: DrawerControls): Promise<void> {
  const { audio } = context;
  const { selectDevice } = controls;

  async function refreshDevices() {
    if (!selectDevice) return;
    const currentValue = selectDevice.value || audio.activeDeviceId;
    await probeLinuxHost();
    const devices = await audio.getAudioInputDevices();

    paintDevices(selectDevice, devices, currentValue);
  }

  try {
    await refreshDevices();
  } catch (_) {}

  if (navigator.mediaDevices && navigator.mediaDevices.ondevicechange !== undefined) {
    navigator.mediaDevices.ondevicechange = refreshDevices;
  }
}

/**
 * Connects the device select, the system-audio mode select and the OS-audio bridge key. A selected device sets
 * Analog mode and connects the sound card, the Linux host bridge, an XMXL flow or an NMOS node.
 *
 * Why: this is how the meter gets its input from a device.
 */
export function initialiseDeviceSelector(context: AppContext, controls: DrawerControls, sync: AudioSync): void {
  const { model, audio } = context;
  const { selectDevice, drawerSourceBadge, bridgeOsAudioButton, selectSystemAudioMode } = controls;

  if (selectSystemAudioMode) {
    // Default: Auto / OS audio (user, 2026-12-06: "default"). It has no banner and no tab to share.
    const saved = localStorage.getItem('xtm.sysaudio.surface') || 'loopback';
    selectSystemAudioMode.value = saved;
    selectSystemAudioMode.addEventListener('change', (changeEvent: any) => {
      localStorage.setItem('xtm.sysaudio.surface', changeEvent.target.value);
    });
  }

  if (bridgeOsAudioButton) {
    bridgeOsAudioButton.addEventListener('click', async () => {
      const hasHost = await probeLinuxHost();
      if (hasHost && selectDevice) {
        selectDevice.value = '__WBS_LINUX_HOST__';
        selectDevice.dispatchEvent(new Event('change'));
        return;
      }

      const devices = await audio.getAudioInputDevices();
      const loopback = devices.find(device => isLoopbackDevice(device.label));
      if (loopback && selectDevice) {
        selectDevice.value = loopback.deviceId;
        selectDevice.dispatchEvent(new Event('change'));
      } else {
        // Open the OS audio bridge guide in the page.
        const modal = document.getElementById('guideModal');
        const iframe = document.getElementById('guideModalIframe') as HTMLIFrameElement;
        const title = document.getElementById('guideModalTitleText');
        if (modal && iframe) {
          iframe.src = 'os-audio-bridge.html';
          if (title) title.textContent = 'OS Audio Loopback & System Bridge Guide';
          modal.style.display = 'flex';
        }
      }
    });
  }

  if (!selectDevice) return;

  // A click on an MXL (Media eXchange Layer) flow (the Data Stream view) puts that flow on the meters.
  window.addEventListener('xtm:meter-flow', (flowEvent: Event) => {
    const { port, flowId } = (flowEvent as CustomEvent).detail || {};
    if (!port || !flowId) return;
    const value = `__XMXL_${port}_${flowId}__`;
    if (!Array.from(selectDevice.options).some((option) => option.value === value)) {
      const flow = getActiveXmxlInstances().filter((instance) => instance.port === port).flatMap((instance) => instance.flows || []).find((candidateFlow) => candidateFlow.flowId === flowId);
      const option = document.createElement('option');
      option.value = value;
      option.textContent = `🎛️ [XMXL ${port}] ${flow?.label || flowId}`;
      option.style.color = '#22c55e';
      option.style.fontWeight = 'bold';
      selectDevice.appendChild(option);
    }
    selectDevice.value = value;
    selectDevice.dispatchEvent(new Event('change'));
  });

  selectDevice.addEventListener('change', async (changeEvent: Event) => {
    const selectedId = selectDevice.value || null;
    sync.isAudioStarted = true;
    // A manual selection from the device list (not by INPUT 1-4, which sets it in code): no INPUT key is selected.
    if (changeEvent.isTrusted) model.clearInput();

    // Stop the Linux host SSE stream and the XMXL stream.
    if (linuxHostSse) {
      linuxHostSse.close();
      linuxHostSse = null;
    }
    if (xmxlDisconnect) {
      xmxlDisconnect();
      xmxlDisconnect = null;
    }

    if (selectedId && selectedId.startsWith('__NMOS_')) {
      audio.stopCurrentSource();
      const allInsts = getActiveXmxlInstances();
      const pickedInstance = allInsts.find((instance) => selectedId.includes(instance.id)) || allInsts.find((instance) => instance.type === 'nmos-node');
      const flow = pickedInstance?.flows?.find((candidateFlow) => selectedId.includes(candidateFlow.flowId)) || pickedInstance?.flows?.[0];
      const flowName = flow ? flow.label : 'AES67 / ST 2110-30';
      const nodeName = pickedInstance ? pickedInstance.name : 'WBS-32me';

      if (drawerSourceBadge) {
        drawerSourceBadge.textContent = `Source: 📡 NMOS IS-04 · ${flowName} (${nodeName})`;
        drawerSourceBadge.style.color = '#38bdf8';
      }
      if (model.mode !== 'A') {
        model.mode = 'A';
        model.a.src = 0;
        model.saveEEPROM();
      }
      sync.lastModeKey = 'A:' + selectedId;
      model.flash('NMOS IS-04');

      // Connect to the level stream of the host daemon, if it is online.
      const routerInstance = allInsts.find((instance) => instance.port === 8467);
      if (routerInstance) {
        xmxlDisconnect = connectXmxlStream(routerInstance, (reply: any) => {
          setTapChannels(reply.channels_db);
          // One writer at a time: while an MXL feed meters, the engine writes the levels, not this stream (#77).
          if (audio.currentLevels && !audio.mxlFeed) applyStreamLevels(audio.currentLevels, reply);
        });
      }
      return;
    }

    if (selectedId === '__WBS_LINUX_HOST__' || (selectedId && selectedId.startsWith('__XMXL_'))) {
      audio.stopCurrentSource();
      const isCustomXmxl = selectedId.startsWith('__XMXL_');
      let port = 8467;
      let flowTag = '';
      if (isCustomXmxl) {
        const body = selectedId.replace(/^__XMXL_/, '').replace(/__$/, '');
        const cut = body.indexOf('_');
        port = parseInt(cut >= 0 ? body.slice(0, cut) : body, 10) || 8467;
        flowTag = cut >= 0 ? body.slice(cut + 1) : '';
      }

      const flowInformation = flowTag
        ? getActiveXmxlInstances().filter((xmxlInstance) => xmxlInstance.port === port).flatMap((xmxlInstance) => xmxlInstance.flows || []).find((candidateFlow) => candidateFlow.flowId === flowTag)
        : undefined;
      if (drawerSourceBadge) {
        drawerSourceBadge.textContent = `Source: 🎛️ XMXL Node :${port} ${flowTag ? `(${flowInformation?.label || flowTag})` : ''} · Shared Memory Ring Buffer`;
        drawerSourceBadge.style.color = '#22c55e';
      }
      if (model.mode !== 'A') {
        model.mode = 'A';
        model.a.src = 0;
        model.saveEEPROM();
      }
      sync.lastModeKey = 'A:' + selectedId;
      model.flash('XMXL ' + port);

      const instance = getActiveXmxlInstances().find((xmxlInstance) => xmxlInstance.port === port) || {
        id: `xmxl-${port}`,
        name: `XMXL Port ${port}`,
        type: 'wbs-router',
        port,
        baseUrl: tapAt(port),
        flows: [],
        status: 'online',
        latencyMs: 1,
        lastSeen: Date.now(),
      };

      const applyLevels = (reply: any) => {
        setTapChannels(reply.channels_db);
        // One writer at a time: while an MXL feed meters, the engine writes the levels, not this stream (#77).
        if (audio.currentLevels && !audio.mxlFeed) applyStreamLevels(audio.currentLevels, reply);
      };
      // The host has the real audio. Send the flow's samples into the engine, so that the XTM-4, POD-22, loudness,
      // phase and scope all use it as their source.
      if (port === 8467) {
        audio.connectMxlFlow(instance.baseUrl, flowTag || 'wbs-flow-master-stereo', flowInformation?.label || flowTag || 'Master Bus');
        return;
      }
      xmxlDisconnect = connectXmxlStream(instance as any, applyLevels);
      return;
    }

    const optionText = selectDevice.options[selectDevice.selectedIndex]?.text || 'Soundcard Input';
    if (drawerSourceBadge) {
      drawerSourceBadge.textContent = 'Connecting: ' + optionText + '...';
      drawerSourceBadge.style.color = '#ffd152';
    }

    if (model.mode !== 'A') {
      model.mode = 'A';
      model.a.src = 0;
      model.saveEEPROM();
    }

    sync.lastModeKey = 'A:' + selectedId;

    try {
      await audio.connectSoundCard(selectedId);
      if (drawerSourceBadge) {
        drawerSourceBadge.textContent = 'Source: ' + optionText;
        drawerSourceBadge.style.color = '#7df9ff';
      }
      model.flash('CARD IN');
      audio.setReferenceLevel(model.getActiveReferenceLevel(), (model.mode as string) === 'D');
    } catch (failure: any) {
      const isNotFound = failure?.name === 'NotFoundError' || failure?.message?.includes('not found') || failure?.message?.includes('detected');
      // Refused: the input must not go dead. The Linux host sends the audio in the meantime (it needs no browser
      // permission). The watchdog selects the device again when the browser allows it (user, 2026-12-06: "dont fail",
      // "watchdog this", "if there.... watch it").
      if (failure?.name === 'NotAllowedError' || failure?.name === 'SecurityError') {
        microphoneWatchdog(selectedId ?? '', selectDevice);
        if (linuxHostAvailable || await probeLinuxHost()) {
          selectDevice.value = '__WBS_LINUX_HOST__';
          selectDevice.dispatchEvent(new Event('change'));
          if (drawerSourceBadge) {
            drawerSourceBadge.textContent = `Source: 🐧 Linux Host · ${optionText} waits for the microphone to be allowed (padlock), then takes over`;
            drawerSourceBadge.style.color = '#38bdf8';
          }
          return;
        }
      }
      if (!isNotFound) {
        console.error('Failed to connect selected device:', failure);
      }
      if (drawerSourceBadge) {
        drawerSourceBadge.textContent = isNotFound
          ? 'Source: none (no audio input device)'
          : 'Device Error: ' + (failure?.message || 'Cannot access device');
        drawerSourceBadge.style.color = isNotFound ? '#38bdf8' : '#ff4d4f';
      }
    }
  });
}
