/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The audio routing of the meter's own input: the sound card (A), the computer output or the 1 kHz tone (D), and
 * the POD-33 tone (S). It also sets the source text of the drawer.
 *
 * Why it is a separate file: it holds the routing rules with no state of its own, so that audio-sync.ts stays short.
 * Used by: audio-sync.ts.
 */

import type { DrawerControls } from './dom-refs';
import { isPopOut } from '../audio/engine/sources/system-audio';

/** The last mode key that was routed, and whether the audio started. Why: the same mode is not routed two times. */
export interface AudioRoutingState {
  lastModeKey: string | null;
  isAudioStarted: boolean;
}

/**
 * Connects the audio engine to the source of mode `m`. On an error, it falls back to the internal 1 kHz tone.
 *
 * Why: the meters must always show a signal. It does nothing before the audio is ready, in SET mode, or when the
 * mode did not change.
 */
export async function syncAudioCore(
  audio: any,
  m: any,
  refs: DrawerControls,
  state: AudioRoutingState
): Promise<void> {
  if (!window.audioReady) return;
  if (m.mode === 'SET') return;

  const { selectDevice, drawerSourceBadge } = refs;
  const modeKey = m.mode + ':' + (m.mode === 'A' ? m.a.src : (m.mode === 'D' ? m.d.src : m.s.pair[0]));
  if (modeKey === state.lastModeKey && state.isAudioStarted) return;
  state.lastModeKey = modeKey;
  state.isAudioStarted = true;

  if (m.mode === 'A') {
    // ANALOG MODE: sound card mic, line in or loopback.
    let devices: MediaDeviceInfo[] = [];
    try {
      devices = await audio.getAudioInputDevices();
    } catch (_) {
      devices = [];
    }

    // When the system has no audio input device, play the internal reference tone. Do not write errors to the console.
    if (!devices || devices.length === 0) {
      if (drawerSourceBadge) {
        drawerSourceBadge.textContent = 'Source: Calibrated Internal Tone (No Audio Input Devices Detected)';
        drawerSourceBadge.style.color = '#38bdf8';
      }
      audio.setToneCalibration(-18);
      audio.startTestGenerator('sine1k');
      return;
    }

    let targetId = selectDevice ? selectDevice.value : null;

    // The device selector meters MXL flows and NMOS nodes. They are not sound cards.
    if (targetId && (targetId.startsWith('__XMXL_') || targetId.startsWith('__NMOS_'))) return;

    if (targetId === '__WBS_LINUX_HOST__') {
      if (drawerSourceBadge) {
        drawerSourceBadge.textContent = 'Source: 🐧 Linux Host (PipeWire & MXL Bridge · Banner-Free)';
        drawerSourceBadge.style.color = '#38bdf8';
      }
      return;
    }

    // Select by name (A0 = mic, A1 = line) only when the user did not select a device.
    const micDevices = devices.filter((d: MediaDeviceInfo) => d.label.toLowerCase().includes('mic'));
    const lineDevices = devices.filter((d: MediaDeviceInfo) => d.label.toLowerCase().includes('line'));

    if (!targetId) {
      if (m.a.src === 1) { // Line, input 2.
        targetId = (lineDevices.length > 0 ? lineDevices[0].deviceId : (devices.length > 1 ? devices[1].deviceId : devices[0].deviceId));
      } else { // Mic, input 1.
        targetId = (micDevices.length > 0 ? micDevices[0].deviceId : devices[0].deviceId);
      }
      if (selectDevice) selectDevice.value = targetId || '';
    }

    const activeOpt = selectDevice?.options[selectDevice.selectedIndex];
    const curName = activeOpt?.text || devices.find((d: MediaDeviceInfo) => d.deviceId === targetId)?.label || 'Soundcard Input';

    if (drawerSourceBadge) {
      drawerSourceBadge.textContent = 'Source: ' + curName;
      drawerSourceBadge.style.color = '#7df9ff';
    }

    try {
      await audio.connectSoundCard(targetId);
    } catch (err: any) {
      const isNotFound = err?.name === 'NotFoundError' || err?.message?.includes('not found') || err?.message?.includes('detected');
      const isDenied = err?.name === 'NotAllowedError';
      if (!isNotFound && !isDenied) {
        console.warn('Could not connect soundcard:', err);
      }
      if (drawerSourceBadge) {
        drawerSourceBadge.textContent = isNotFound
          ? 'Source: Calibrated Internal Tone (No Audio Input Devices)'
          : isDenied
            ? 'Microphone blocked: allow it from the 🔒 padlock in the address bar · playing internal tone'
            : 'Source Error: ' + (err?.message || 'Failed to open soundcard');
        drawerSourceBadge.style.color = isNotFound ? '#38bdf8' : '#ff4d4f';
      }
      // Fall back to the internal calibrated test tone, so that the meters and visualizers stay active.
      audio.setToneCalibration(-18);
      audio.startTestGenerator('sine1k');
    }
  } else if (m.mode === 'D') {
    // DIGITAL MODE: D1 = the computer audio output, D0 = the digital 1 kHz tone.
    if (m.d.src === 1) {
      if (drawerSourceBadge) {
        drawerSourceBadge.textContent = 'Source: Computer Audio Output';
      }
      const sysMode = (typeof localStorage !== 'undefined' && localStorage.getItem('xtm.sysaudio.surface')) || 'loopback'; // Default: Auto / OS audio.
      let connected = audio.sourceType === 'system' && !!audio.stream && audio.stream.active;

      // Auto or OS loopback: try the OS audio bridge first.
      if (!connected && (sysMode === 'loopback' || sysMode === 'auto')) {
        try {
          const devices = await audio.getAudioInputDevices();
          const loopback = devices.find((d: MediaDeviceInfo) =>
            /monitor|loopback|stereo mix|what u hear|blackhole|soundflower|cable output|virtual audio|stream monitor|xtm.*bridge/i.test(d.label)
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
        const surface = (sysMode === 'monitor') ? 'monitor' : 'browser';
        const ok = await audio.connectSystemAudio(surface);
        if (!ok && !isPopOut()) { // (A pop-out with no share to follow stays quiet: huntInput looks again.)
          // The user cancelled, or the permission was refused: fall back to the reference tone.
          m.d.src = 0;
          if (drawerSourceBadge) {
            const cal = m.toneCalLevels[m.toneCalIdx];
            drawerSourceBadge.textContent = `Source: 1 kHz Digital Reference Tone (${cal >= 0 ? '+' : ''}${cal} dBFS)`;
          }
          audio.setToneCalibration(m.toneCalLevels[m.toneCalIdx]);
          audio.startTestGenerator('sine1k');
          m.flash('1k TONE ');
        }
      }
    } else {
      if (drawerSourceBadge) {
        const cal = m.toneCalLevels[m.toneCalIdx];
        drawerSourceBadge.textContent = `Source: 1 kHz Digital Reference Tone (${cal >= 0 ? '+' : ''}${cal} dBFS)`;
      }
      audio.setToneCalibration(m.toneCalLevels[m.toneCalIdx]);
      audio.startTestGenerator('sine1k');
    }
  } else if (m.mode === 'S') {
    // TEST GEN = the POD-33. It goes through the router, so that the TAP's tone and the meters follow.
    const wr = (window as any).xtmWebRouter;
    if (drawerSourceBadge) drawerSourceBadge.textContent = 'Source: POD-33 Tone';
    if (wr) wr.selectInput(2 + (wr.pod33Out ?? 0));
    else audio.startTestGenerator('sine1k');
  }
}
