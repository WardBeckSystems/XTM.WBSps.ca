/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The audio routing of the meter's own input: the sound card (A), the computer output or the 1 kHz tone (D), and
 * the POD-33 tone (S). It also sets the source text of the drawer.
 *
 * Why it is a separate file: it holds the routing rules with no state of its own, so that audio-sync.ts stays short.
 * Used by: audio-sync.ts.
 */

import type { DrawerControls } from './dom-refs';
import { captureAllowed } from './audio-notice';

/** The last mode key that was routed, and whether the audio started. Why: the same mode is not routed two times. */
export interface AudioRoutingState {
  lastModeKey: string | null;
  isAudioStarted: boolean;
}

/**
 * Connects the audio engine to the source of mode `m`. On an error, the meters stay at rest and the screen says NO INPUT
 * (bindAudioCallbacks in device-selector.ts gets the error status).
 *
 * Why: a meter must not show a tone as if it were the signal (#162). It does nothing before the audio is
 * ready, in SET mode, or when the mode did not change.
 */
export async function syncAudioCore(
  audio: any,
  model: any,
  controls: DrawerControls,
  state: AudioRoutingState
): Promise<void> {
  if (!window.audioReady) return;
  if (model.mode === 'SET') return;

  const { selectDevice, drawerSourceBadge } = controls;
  // The sound card (A) and the computer's audio (D1) ask the browser for capture: not before the audio notice is
  // answered CONNECT AUDIO, or an INPUT key is pressed (user, 2026-12-18: the capture opened first thing, unasked).
  // The page sets audioReady at launch, so without this the first model change asked for the microphone.
  if ((model.mode === 'A' || (model.mode === 'D' && model.d.src === 1)) && !captureAllowed()) return;
  const modeKey = model.mode + ':' + (model.mode === 'A' ? model.a.src : (model.mode === 'D' ? model.d.src : model.s.pair[0]));
  if (modeKey === state.lastModeKey && state.isAudioStarted) return;
  state.lastModeKey = modeKey;
  state.isAudioStarted = true;

  if (model.mode === 'A') {
    // ANALOG MODE: sound card microphone, line in or loopback.
    let devices: MediaDeviceInfo[] = [];
    try {
      devices = await audio.getAudioInputDevices();
    } catch (_) {
      devices = [];
    }

    let targetId = selectDevice ? selectDevice.value : null;

    // The device selector meters MXL (Media eXchange Layer) flows and NMOS (Networked Media Open Specifications) nodes. They are not sound cards.
    if (targetId && (targetId.startsWith('__XMXL_') || targetId.startsWith('__NMOS_'))) return;

    if (targetId === '__WBS_LINUX_HOST__') {
      if (drawerSourceBadge) {
        drawerSourceBadge.textContent = 'Source: 🐧 Linux Host (PipeWire & MXL Bridge · Banner-Free)';
        drawerSourceBadge.style.color = '#38bdf8';
      }
      return;
    }

    // Select by name (A0 = microphone, A1 = line) only when the user did not select a device.
    const microphoneDevices = devices.filter((device: MediaDeviceInfo) => device.label.toLowerCase().includes('mic'));
    const lineDevices = devices.filter((device: MediaDeviceInfo) => device.label.toLowerCase().includes('line'));

    if (!targetId) {
      if (model.a.src === 1) { // Line, input 2.
        targetId = (lineDevices.length > 0 ? lineDevices[0].deviceId : (devices.length > 1 ? devices[1].deviceId : devices[0]?.deviceId));
      } else { // microphone, input 1.
        targetId = (microphoneDevices.length > 0 ? microphoneDevices[0].deviceId : devices[0]?.deviceId);
      }
      if (selectDevice) selectDevice.value = targetId || '';
    }

    const activeOption = selectDevice?.options[selectDevice.selectedIndex];
    const currentName = activeOption?.text || devices.find((device: MediaDeviceInfo) => device.deviceId === targetId)?.label || 'Soundcard Input';

    if (drawerSourceBadge) {
      drawerSourceBadge.textContent = 'Source: ' + currentName;
      drawerSourceBadge.style.color = '#7df9ff';
    }

    try {
      await audio.connectSoundCard(targetId ?? null); // with no device it throws NotFoundError
    } catch (failure: any) {
      const isNotFound = failure?.name === 'NotFoundError' || failure?.message?.includes('not found') || failure?.message?.includes('detected');
      const isDenied = failure?.name === 'NotAllowedError';
      if (!isNotFound && !isDenied) {
        console.warn('Could not connect soundcard:', failure);
      }
      if (drawerSourceBadge) {
        drawerSourceBadge.textContent = isNotFound
          ? 'Source: none (no audio input device)'
          : isDenied
            ? 'Microphone blocked: allow it from the 🔒 padlock in the address bar'
            : 'Source Error: ' + (failure?.message || 'Failed to open soundcard');
        drawerSourceBadge.style.color = isNotFound ? '#38bdf8' : '#ff4d4f';
      }
    }
  } else if (model.mode === 'D') {
    // DIGITAL MODE: D1 = the computer audio output, D0 = the digital 1 kHz tone.
    if (model.d.src === 1) {
      if (drawerSourceBadge) {
        drawerSourceBadge.textContent = 'Source: Computer Audio Output';
      }
      const systemAudioMode = (typeof localStorage !== 'undefined' && localStorage.getItem('xtm.sysaudio.surface')) || 'loopback'; // Default: Auto / OS audio.
      let connected = audio.sourceType === 'system' && !!audio.stream && audio.stream.active;

      // Auto or OS loopback: try the OS audio bridge first.
      if (!connected && (systemAudioMode === 'loopback' || systemAudioMode === 'auto')) {
        try {
          const devices = await audio.getAudioInputDevices();
          const loopback = devices.find((device: MediaDeviceInfo) =>
            /monitor|loopback|stereo mix|what u hear|blackhole|soundflower|cable output|virtual audio|stream monitor|xtm.*bridge/i.test(device.label)
          );
          if (loopback) {
            if (drawerSourceBadge) {
              drawerSourceBadge.textContent = `Source: OS Audio Bridge (${loopback.label})`;
              drawerSourceBadge.style.color = '#38bdf8';
            }
            connected = await audio.connectSoundCard(loopback.deviceId);
          }
        } catch (_) {}
      }

      // Fall back to getDisplayMedia.
      if (!connected) {
        const surface = (systemAudioMode === 'monitor') ? 'monitor' : 'browser';
        await audio.connectSystemAudio(surface); // cancelled or refused: no source; huntInput asks again on a later press
      }
    } else {
      if (drawerSourceBadge) {
        const cal = model.toneCalLevels[model.toneCalibrationIndex];
        drawerSourceBadge.textContent = `Source: 1 kHz Digital Reference Tone (${cal >= 0 ? '+' : ''}${cal} dBFS)`;
      }
      audio.setToneCalibration(model.toneCalLevels[model.toneCalibrationIndex]);
      audio.startTestGenerator('sine1k');
    }
  } else if (model.mode === 'S') {
    // `TEST GEN` = the POD-33. It goes through the router, so that the TAP's tone and the meters follow. Without the Tap,
    // the router plays nothing: the page plays the tone.
    const webRouter = (window as any).xtmWebRouter;
    if (drawerSourceBadge) drawerSourceBadge.textContent = 'Source: POD-33 Tone';
    if (webRouter?.daemonOnline) webRouter.selectInput(2 + (webRouter.pod33Out ?? 0));
    else { await audio.ensureContext(); audio.startTestGenerator('sine1k'); }
  }
}
