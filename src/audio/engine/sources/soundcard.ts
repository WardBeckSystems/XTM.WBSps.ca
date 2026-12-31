/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A sound card input, a microphone or a loopback device as the meter source (getUserMedia).
 *
 * Why: the user meters a device on this computer. Linux loopback devices often refuse strict constraints, so the
 * file tries a list of constraints, from strict to relaxed. A separate file, because each source has its own file.
 *
 * Used by: src/audio/audio-engine.ts (getAudioInputDevices, connectSoundCard).
 */

import type { XtmAudioEngine } from '../../audio-engine';
import { onNextGesture, resumeAudio } from '../autoplay';
import { takeParked } from '../graph';

/**
 * True after the user refused the microphone, until the user's next gesture.
 *
 * Why: it was made to stop the questions, because each knob turn syncs the source again. No code reads it now: the
 * user asked for a new question each time an input is selected (user, 2026-12-06: "it should ask again").
 */
let microphoneBlocked = false;

/** True when `err` is a refusal of the permission. Why: a refusal does not change with other constraints. */
function isPermissionDenied(error: unknown): boolean {
  const errorName = (error as any)?.name;
  return errorName === 'NotAllowedError' || errorName === 'SecurityError' || errorName === 'PermissionDeniedError';
}

/** Gives the state of the microphone permission, or 'unknown' when the browser cannot tell. Why: a denied site gets no prompt. */
async function microphonePermissionState(): Promise<PermissionState | 'unknown'> {
  try {
    const st = await navigator.permissions.query({ name: 'microphone' as PermissionName });
    return st.state;
  } catch {
    return 'unknown';
  }
}

/** Sets micBlocked until the user's next gesture. */
function blockMicrophone(): void {
  if (microphoneBlocked) return;
  microphoneBlocked = true;
  onNextGesture(() => { microphoneBlocked = false; });
}

/** Gives the error that tells the user how to allow the microphone. Why: the status shows the way to fix it. */
function deniedError(): DOMException {
  return new DOMException(
    'Microphone blocked for this site: allow it from the padlock in the address bar (Site settings → Microphone → Allow)',
    'NotAllowedError');
}

/** Gives the audio input devices (empty on an error). Why: the device list shows them. */
export async function getAudioInputDevices(): Promise<MediaDeviceInfo[]> {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter(device => device.kind === 'audioinput');
  } catch (enumerateError) {
    console.warn('Could not enumerate audio devices:', enumerateError);
    return [];
  }
}

/** The constraints of raw audio: no echo cancellation, no noise suppression, no AGC (Automatic Gain Control). Why: a meter must see the signal as it is. */
const RAW_AUDIO = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  // as little capture buffer as the browser allows
  latency: { ideal: 0 }
} as MediaTrackConstraints;

/**
 * Gives the list of getUserMedia constraints to try, from strict raw stereo to relaxed.
 *
 * Why: Linux loopback devices (PulseAudio Loopback / Monitor of Sink, PipeWire, ALSA (Advanced Linux Sound Architecture) snd-aloop) often fail when exact
 * constraints or channelCount: 2 are required.
 */
export function buildSoundCardConstraints(deviceId: string | null): MediaStreamConstraints[] {
  const constraintList: MediaStreamConstraints[] = [];

  if (deviceId) {
    // 1. The exact device, ideal stereo, raw audio.
    constraintList.push({ audio: { deviceId: { exact: deviceId }, ...RAW_AUDIO, channelCount: { ideal: 2 } } });
    // 2. The ideal deviceId, raw audio.
    constraintList.push({ audio: { deviceId: { ideal: deviceId }, ...RAW_AUDIO } });
    // 3. The exact deviceId only.
    constraintList.push({ audio: { deviceId: { exact: deviceId } } });
    // 4. The plain deviceId.
    constraintList.push({ audio: { deviceId: deviceId } });
  }

  // Then any device.
  constraintList.push({ audio: { ...RAW_AUDIO, channelCount: { ideal: 2 } } });
  constraintList.push({ audio: { ...RAW_AUDIO } });
  constraintList.push({ audio: true });
  return constraintList;
}

/**
 * Makes a sound card input, a microphone or a loopback device the source. Gives true when it worked; throws when no
 * device is found or the permission is denied.
 *
 * Why: the user selects a device. The same input that plays is kept, and a parked input is used again.
 */
export async function connectSoundCard(engine: XtmAudioEngine, deviceId: string | null = null): Promise<boolean> {
  await engine.ensureContext();
  // The same input plays already: do nothing (and no new getUserMedia).
  if (engine.sourceType === 'mic' && engine.stream?.getAudioTracks().some(track => track.readyState === 'live')
      && (!deviceId || deviceId === engine.activeDeviceId)) return true;
  engine.stopCurrentSource();

  // The same input was opened before and parked: use it again, without a new permission question.
  const parked = takeParked(engine, `mic:${deviceId || 'default'}`);
  if (parked) return attachMicrophone(engine, parked, deviceId);

  // When the system has no input device, stop now, without a log for each constraint.
  try {
    const available = await getAudioInputDevices();
    if (available.length === 0) {
      const notFound = new DOMException('No audio input devices detected on this system', 'NotFoundError');
      if (engine.onStatusChange) engine.onStatusChange({ type: 'error', error: notFound.message });
      throw notFound;
    }
  } catch (checkError) {
    if ((checkError as any)?.name === 'NotFoundError') throw checkError;
  }

  // Blocked for the site: no prompt can come (the device selector's watchdog waits until it is allowed). A refusal
  // earlier in this session does not stop a new question when an input is selected (user, 2026-12-06: "it should ask again").
  const perm = await microphonePermissionState();
  if (perm === 'denied') {
    const deniedFailure = deniedError();
    if (engine.onStatusChange) engine.onStatusChange({ type: 'error', denied: true, error: deniedFailure.message });
    throw deniedFailure;
  }

  const constraintList = buildSoundCardConstraints(deviceId);

  let stream = null;
  let lastError = null;

  for (const constraints of constraintList) {
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (stream && stream.getAudioTracks().length > 0) {
        break;
      }
    } catch (fallbackFailure) {
      lastError = fallbackFailure;
      if (isPermissionDenied(fallbackFailure)) break; // a refusal does not change with other constraints
      console.warn('getUserMedia candidate constraint failed:', constraints, fallbackFailure);
    }
  }

  if (!stream && isPermissionDenied(lastError)) {
    blockMicrophone();
    const failure = deniedError();
    console.info('[XTM] ' + failure.message);
    if (engine.onStatusChange) engine.onStatusChange({ type: 'error', denied: true, error: failure.message });
    throw failure;
  }

  if (!stream) {
    console.warn("Attempting fallback to default audio device...");
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (fallbackError) {
      console.error("Fallback failed:", fallbackError);
      if (engine.onStatusChange) engine.onStatusChange({ type: "error", error: (lastError as any)?.message || "Audio device unavailable" });
      throw lastError || new Error("Could not access audio device");
    }
  }

  return attachMicrophone(engine, stream, deviceId);
}

/** Makes an open input (new or parked) the source that plays, and tells the device and status listeners. */
async function attachMicrophone(engine: XtmAudioEngine, stream: MediaStream, deviceId: string | null): Promise<boolean> {
  try {
    (stream as any).__wbsMicKey = `mic:${deviceId || 'default'}`; // it parks under the key it was asked for
    engine.stream = stream;
    const track = stream.getAudioTracks()[0];
    if (track) track.enabled = true;
    const settings = (track && track.getSettings) ? track.getSettings() : {};
    engine.activeDeviceId = settings.deviceId || deviceId;
    engine.isSystemAudio = false;
    engine.sourceType = 'mic';
    engine.setupAudioGraph(stream);

    resumeAudio(engine.audioContext);

    // Tell the device listener. After the permission, the devices have labels.
    const devices = await engine.getAudioInputDevices();
    if (engine.onDevicesChange) engine.onDevicesChange(devices, engine.activeDeviceId);
    const label = track?.label || 'Soundcard Input';
    if (engine.onStatusChange) engine.onStatusChange({ type: 'soundcard', label });
    return true;
  } catch (failure) {
    console.error('Error in audio graph setup for sound card:', failure);
    if (engine.onStatusChange) engine.onStatusChange({ type: 'error', error: (failure as any)?.message });
    throw failure;
  }
}
