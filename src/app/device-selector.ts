/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The input-device selector of the settings drawer: the source badge, the scan of the device list and the
 * connection of the selected device (sound card, Linux host, XMXL flow, NMOS node).
 *
 * Why it is a separate file: the device list and its selection share one state (the Linux host, the stream). The
 * microphone watchdog is in mic-watchdog.ts. Used by: src/app.ts.
 */

import type { AppContext } from './app-context';
import type { DrawerControls } from './dom-refs';
import type { AudioSync } from './audio-sync';
import { setTapChannels } from '../audio/engine/surround';
import {
  scanXmxlInstances,
  getActiveXmxlInstances,
  connectXmxlStream,
  type XmxlInstance,
} from '../audio/engine/sources/xmxl-discovery';
import { micWatchdog } from './mic-watchdog';
import { tapAt } from '../core/tap-base';
import { dotName } from '../views/xtm/lib/dot-name';
import { startTone } from './input-assign';
import { isPopOut } from '../audio/engine/sources/system-audio';

/** True when the last probe found the Linux host (the TAP on port 8467). */
let linuxHostAvailable = false;
/** The SSE stream of the Linux host, or null. */
let linuxHostSse: EventSource | null = null;
/** The function that stops the XMXL level stream, or null. */
let xmxlDisconnect: (() => void) | null = null;

/** Looks for the local Linux host (the WARD BECK TAP) on port 8467. Why: the device list shows it only when it is there. */
export async function probeLinuxHost(): Promise<boolean> {
  try {
    const instances = await scanXmxlInstances();
    const hasHost = instances.some((i) => i.port === 8467);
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
function appendXmxlOptions(selectDevice: HTMLSelectElement, currentVal: string | null, all: boolean): void {
  const instances = getActiveXmxlInstances();
  if (!instances.length) return;

  for (const inst of instances) {
    const isNmos = inst.type === 'nmos-node' || inst.domainId === 'nmos-is04';
    if (inst.flows && inst.flows.length > 0) {
      for (const flow of inst.flows) {
        const value = isNmos ? `__NMOS_${inst.id}_${flow.flowId}__` : `__XMXL_${inst.port}_${flow.flowId}__`;
        if (!all && value !== currentVal) continue;
        const opt = document.createElement('option');
        opt.value = value;
        if (isNmos) {
          opt.textContent = `📡 [NMOS IS-04] ${flow.label} (${inst.name})`;
          opt.style.color = '#38bdf8';
          opt.style.fontWeight = 'bold';
        } else {
          opt.textContent = `🎛️ [XMXL ${inst.port}] ${flow.label} (${inst.domainId || 'shm'})`;
          opt.style.color = '#22c55e';
          opt.style.fontWeight = 'bold';
        }
        if (currentVal === opt.value) opt.selected = true;
        selectDevice.appendChild(opt);
      }
    } else {
      const value = isNmos ? `__NMOS_${inst.id}__` : `__XMXL_${inst.port}__`;
      if (!all && value !== currentVal) continue;
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = isNmos ? `📡 [NMOS IS-04] ${inst.name}` : `📡 [XMXL ${inst.port}] ${inst.name}`;
      opt.style.color = '#38bdf8';
      opt.style.fontWeight = 'bold';
      if (currentVal === opt.value) opt.selected = true;
      selectDevice.appendChild(opt);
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
function paintDevices(selectDevice: HTMLSelectElement, devices: MediaDeviceInfo[], currentVal: string | null, all = false): void {
  lastDevices = devices;
  if (!lazyHooked.has(selectDevice)) {
    lazyHooked.add(selectDevice);
    // Opened by the mouse, the finger or the keyboard: the whole list first.
    for (const ev of ['pointerdown', 'focus', 'keydown'] as const) selectDevice.addEventListener(ev, () => fullDeviceList(), { passive: true });
  }
  selectDevice.innerHTML = '<option value="">Default Soundcard Input</option>';

  if (linuxHostAvailable) {
    const hostOpt = document.createElement('option');
    hostOpt.value = '__WBS_LINUX_HOST__';
    hostOpt.textContent = '🐧 [Linux Host Active] PipeWire & MXL Shm Bridge (Banner-Free)';
    hostOpt.style.color = '#38bdf8';
    hostOpt.style.fontWeight = 'bold';
    if (currentVal === '__WBS_LINUX_HOST__') hostOpt.selected = true;
    selectDevice.appendChild(hostOpt);
  }

  appendXmxlOptions(selectDevice, currentVal, all || document.activeElement === selectDevice);
  drawnAll = all || document.activeElement === selectDevice;

  devices.forEach((d, i) => {
    const opt = document.createElement('option');
    opt.value = d.deviceId;
    const isWbs = /wbs_meter_tap|wbs_input_bus|wbs_test_point|wbs/i.test(d.label || '');
    const isLoop = isLoopbackDevice(d.label);
    if (isWbs) {
      opt.textContent = `🎛️ [WBS Router Active] ${d.label || `WBS Bus ${i + 1}`}`;
      opt.style.color = '#86efac';
      opt.style.fontWeight = 'bold';
    } else if (isLoop) {
      opt.textContent = `🎧 [OS Loopback · Banner-Free] ${d.label || `Device ${i + 1}`}`;
      opt.style.color = '#38bdf8';
    } else {
      opt.textContent = d.label || `Audio Interface ${i + 1}`;
    }
    if (d.deviceId === currentVal) opt.selected = true;
    selectDevice.appendChild(opt);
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
  const sel = document.getElementById('selectDevice') as HTMLSelectElement | null;
  if (!sel || drawnAll) return;
  paintDevices(sel, lastDevices, sel.value, true);
}

/**
 * Sets the audio engine's callbacks: the source badge (onStatusChange) and the device list (onDevicesChange).
 *
 * Why: the engine tells the page when the source or the device list changes.
 */
export function bindAudioCallbacks(ctx: AppContext, refs: DrawerControls, sync: AudioSync): void {
  const { audio, model } = ctx;
  const { drawerSourceBadge, selectDevice } = refs;

  audio.onStatusChange = (status) => {
    // No source: the meters stay at rest, and the screen says why, with a key that starts the tone (#162). A pop-out
    // shows one module and follows the main window, so it says nothing. The share window that opens at the same press
    // as a refused microphone does not change MIC BLOCKED.
    if (status.type === 'error' && audio.sourceType === 'none' && !audio.mxlFeed && !isPopOut()) {
      if (status.denied || model.mode !== 'A' || !model.noInput) model.noInput = status.denied ? 'MIC BLOCKED' : 'NO INPUT';
      void import('../views/no-input').then((m) => m.showNoInput(ctx, { dotName, startTone: () => startTone(ctx, sync) }));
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
export async function initDeviceScan(ctx: AppContext, refs: DrawerControls): Promise<void> {
  const { audio } = ctx;
  const { selectDevice } = refs;

  async function refreshDevices() {
    if (!selectDevice) return;
    const currentVal = selectDevice.value || audio.activeDeviceId;
    await probeLinuxHost();
    const devices = await audio.getAudioInputDevices();

    paintDevices(selectDevice, devices, currentVal);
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
export function initDeviceSelector(ctx: AppContext, refs: DrawerControls, sync: AudioSync): void {
  const { model, audio } = ctx;
  const { selectDevice, drawerSourceBadge, btnBridgeOsAudio, selectSysAudioMode } = refs;

  if (selectSysAudioMode) {
    // Default: Auto / OS audio (user, 2026-12-06: "default"). It has no banner and no tab to share.
    const saved = localStorage.getItem('xtm.sysaudio.surface') || 'loopback';
    selectSysAudioMode.value = saved;
    selectSysAudioMode.addEventListener('change', (e: any) => {
      localStorage.setItem('xtm.sysaudio.surface', e.target.value);
    });
  }

  if (btnBridgeOsAudio) {
    btnBridgeOsAudio.addEventListener('click', async () => {
      const hasHost = await probeLinuxHost();
      if (hasHost && selectDevice) {
        selectDevice.value = '__WBS_LINUX_HOST__';
        selectDevice.dispatchEvent(new Event('change'));
        return;
      }

      const devices = await audio.getAudioInputDevices();
      const loopback = devices.find(d => isLoopbackDevice(d.label));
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

  // A click on an MXL flow (the Data Stream view) puts that flow on the meters.
  window.addEventListener('xtm:meter-flow', (e: Event) => {
    const { port, flowId } = (e as CustomEvent).detail || {};
    if (!port || !flowId) return;
    const value = `__XMXL_${port}_${flowId}__`;
    if (!Array.from(selectDevice.options).some((o) => o.value === value)) {
      const flow = getActiveXmxlInstances().filter((i) => i.port === port).flatMap((i) => i.flows || []).find((f) => f.flowId === flowId);
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = `🎛️ [XMXL ${port}] ${flow?.label || flowId}`;
      opt.style.color = '#22c55e';
      opt.style.fontWeight = 'bold';
      selectDevice.appendChild(opt);
    }
    selectDevice.value = value;
    selectDevice.dispatchEvent(new Event('change'));
  });

  selectDevice.addEventListener('change', async (ev: Event) => {
    const selectedId = selectDevice.value || null;
    sync.isAudioStarted = true;
    // A manual selection from the device list (not by INPUT 1-4, which sets it in code): no INPUT key is selected.
    if (ev.isTrusted) model.clearInput();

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
      const inst = allInsts.find((i) => selectedId.includes(i.id)) || allInsts.find((i) => i.type === 'nmos-node');
      const flow = inst?.flows?.find((f) => selectedId.includes(f.flowId)) || inst?.flows?.[0];
      const flowName = flow ? flow.label : 'AES67 / ST 2110-30';
      const nodeName = inst ? inst.name : 'WBS-32me';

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
      const routerInst = allInsts.find((i) => i.port === 8467);
      if (routerInst) {
        xmxlDisconnect = connectXmxlStream(routerInst, (d: any) => {
          setTapChannels(d.channels_db);
          // One writer at a time: while an MXL feed meters, the engine writes the levels, not this stream (#77).
          if (audio.currentLevels && !audio.mxlFeed) {
            const vuL = typeof d.left_vu === 'number' ? d.left_vu : -2;
            const vuR = typeof d.right_vu === 'number' ? d.right_vu : -2;
            const dbL = typeof d.left_db === 'number' ? d.left_db : -20;
            const dbR = typeof d.right_db === 'number' ? d.right_db : -20;

            audio.currentLevels.vu[0] = Math.pow(10, vuL / 20);
            audio.currentLevels.vu[1] = Math.pow(10, vuR / 20);
            audio.currentLevels.vuDb[0] = vuL;
            audio.currentLevels.vuDb[1] = vuR;
            audio.currentLevels.ppm[0] = Math.pow(10, dbL / 20);
            audio.currentLevels.ppm[1] = Math.pow(10, dbR / 20);
            audio.currentLevels.ppmDb[0] = dbL;
            audio.currentLevels.ppmDb[1] = dbR;
            audio.currentLevels.rmsDb[0] = dbL;
            audio.currentLevels.rmsDb[1] = dbR;
            audio.currentLevels.dbfs[0] = dbL;
            audio.currentLevels.dbfs[1] = dbR;
            audio.currentLevels.phaseCorrelation = undefined; // this stream has levels only: no phase is measured
            audio.currentLevels.phaseLed = -1;
            audio.currentLevels.hasAudio = true;
          }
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

      const flowInfo = flowTag
        ? getActiveXmxlInstances().filter((i) => i.port === port).flatMap((i) => i.flows || []).find((f) => f.flowId === flowTag)
        : undefined;
      if (drawerSourceBadge) {
        drawerSourceBadge.textContent = `Source: 🎛️ XMXL Node :${port} ${flowTag ? `(${flowInfo?.label || flowTag})` : ''} · Shared Memory Ring Buffer`;
        drawerSourceBadge.style.color = '#22c55e';
      }
      if (model.mode !== 'A') {
        model.mode = 'A';
        model.a.src = 0;
        model.saveEEPROM();
      }
      sync.lastModeKey = 'A:' + selectedId;
      model.flash('XMXL ' + port);

      const instance = getActiveXmxlInstances().find((i) => i.port === port) || {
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

      const applyLevels = (d: any) => {
        setTapChannels(d.channels_db);
        // One writer at a time: while an MXL feed meters, the engine writes the levels, not this stream (#77).
        if (audio.currentLevels && !audio.mxlFeed) {
          const vuL = typeof d.left_vu === 'number' ? d.left_vu : -42;
          const vuR = typeof d.right_vu === 'number' ? d.right_vu : -42;
          const dbL = typeof d.left_db === 'number' ? d.left_db : -60;
          const dbR = typeof d.right_db === 'number' ? d.right_db : -60;

          audio.currentLevels.vu[0] = Math.pow(10, vuL / 20);
          audio.currentLevels.vu[1] = Math.pow(10, vuR / 20);
          audio.currentLevels.vuDb[0] = vuL;
          audio.currentLevels.vuDb[1] = vuR;
          const pkL = typeof d.left_peak_db === 'number' ? d.left_peak_db : dbL;
          const pkR = typeof d.right_peak_db === 'number' ? d.right_peak_db : dbR;
          audio.currentLevels.ppm[0] = Math.pow(10, pkL / 20);
          audio.currentLevels.ppm[1] = Math.pow(10, pkR / 20);
          audio.currentLevels.ppmDb[0] = pkL;
          audio.currentLevels.ppmDb[1] = pkR;
          audio.currentLevels.rmsDb[0] = dbL;
          audio.currentLevels.rmsDb[1] = dbR;
          audio.currentLevels.dbfs[0] = pkL;
          audio.currentLevels.dbfs[1] = pkR;
          audio.currentLevels.phaseCorrelation = undefined; // this stream has levels only: no phase is measured
          audio.currentLevels.phaseLed = -1;
          audio.currentLevels.hasAudio = true;
        }
      };
      // The host has the real audio. Send the flow's samples into the engine, so that the XTM-4, POD-22, loudness,
      // phase and scope all use it as their source.
      if (port === 8467) {
        audio.connectMxlFlow(instance.baseUrl, flowTag || 'wbs-flow-master-stereo', flowInfo?.label || flowTag || 'Master Bus');
        return;
      }
      xmxlDisconnect = connectXmxlStream(instance as any, applyLevels);
      return;
    }

    const optText = selectDevice.options[selectDevice.selectedIndex]?.text || 'Soundcard Input';
    if (drawerSourceBadge) {
      drawerSourceBadge.textContent = 'Connecting: ' + optText + '...';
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
        drawerSourceBadge.textContent = 'Source: ' + optText;
        drawerSourceBadge.style.color = '#7df9ff';
      }
      model.flash('CARD IN');
      audio.setReferenceLevel(model.getActiveReferenceLevel(), (model.mode as string) === 'D');
    } catch (err: any) {
      const isNotFound = err?.name === 'NotFoundError' || err?.message?.includes('not found') || err?.message?.includes('detected');
      // Refused: the input must not go dead. The Linux host sends the audio in the meantime (it needs no browser
      // permission). The watchdog selects the device again when the browser allows it (user, 2026-12-06: "dont fail",
      // "watchdog this", "if there.... watch it").
      if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') {
        micWatchdog(selectedId ?? '', selectDevice);
        if (linuxHostAvailable || await probeLinuxHost()) {
          selectDevice.value = '__WBS_LINUX_HOST__';
          selectDevice.dispatchEvent(new Event('change'));
          if (drawerSourceBadge) {
            drawerSourceBadge.textContent = `Source: 🐧 Linux Host · ${optText} waits for the microphone to be allowed (padlock), then takes over`;
            drawerSourceBadge.style.color = '#38bdf8';
          }
          return;
        }
      }
      if (!isNotFound) {
        console.error('Failed to connect selected device:', err);
      }
      if (drawerSourceBadge) {
        drawerSourceBadge.textContent = isNotFound
          ? 'Source: none (no audio input device)'
          : 'Device Error: ' + (err?.message || 'Cannot access device');
        drawerSourceBadge.style.color = isNotFound ? '#38bdf8' : '#ff4d4f';
      }
    }
  });
}
