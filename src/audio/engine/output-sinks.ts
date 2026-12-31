/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Where the monitor and the cue play: the TAP's `HW 1 (Speakers)` bus and `HW 2 (Cue/HP)` bus, or the default output
 * without the TAP. With the TAP running but its hardware bus 1 not found, the monitor is muted, never sent elsewhere
 * (XTM (Ward-Beck XTM console) issue #238).
 *
 * Why: with the TAP running, the TAP's hardware tab decides which sound card hears the monitor and the cue. A
 * separate file, because the choice of the output device is a different job from the gain chain (signal-chain.ts).
 *
 * Used by: signal-chain.ts (it re-exports setMonitorSink and setCue for src/audio/audio-engine.ts).
 */

import type { XtmAudioEngine } from '../audio-engine';
import { resumeAudio } from './autoplay';

/** The PipeWire / PulseAudio sink that the TAP makes for Cue / HP (`Ward-Beck TAP: HW 2 (Cue/HP)`). */
const CUE_SINK = /HW 2 \(Cue\/HP\)/;
/** True after the warning that `HW 2` is not found. Why: the warning shows once. */
let cueWarned = false;

/** The time between two tries at a `HW 1` or `HW 2` that was not found. */
const RETRY_MILLISECONDS = 3000;
/** The timer of the next try (0 = none). */
let retryTimer = 0;
/** True while the monitor is muted because `HW 1` is not found. */
let speakerMuted = false;
/** True while the router asks for Cue. Why: a Cue that found no `HW 2` is tried again. */
let cueWanted = false;
/** True while a try at Cue runs. Why: the polls must not start a second try beside it. */
let cueStarting = false;

/** The TAP's `HW 1` bus (`Ward-Beck TAP: HW 1 (Speakers)`). */
const SPEAKER_SINK = /HW 1 \(Speakers\)/;
/** The last sink asked for (true = the TAP, false = the default without the TAP, null = try again). Why: a poll does not move the output each time. */
let speakerSinkWanted: boolean | null = null;
/** True after the warning that `HW 1` is not found. Why: the warning shows once. */
let sinkWarned = false;

/** Takes away the notice an older build put over the page. Why: no notice over the page (user, 2026-12-20: "nothing like
 *  this" of `MONITOR MUTED · TAP HW 1 hidden: allow the microphone for this site`); the reason goes to the console. */
function removeOldNotice(): void { document.getElementById('monitor-muted-notice')?.remove(); }

/**
 * Tries the muted monitor and the silent Cue again after a moment, until both outputs are found.
 *
 * Why: the router calls setMonitorSink and setCue only at a change, so nothing else tries again after the user allows
 * the microphone, or after the TAP makes its outputs.
 */
function retryLater(engine: XtmAudioEngine): void {
  if (retryTimer) return;
  retryTimer = window.setTimeout(() => {
    retryTimer = 0;
    if (speakerMuted && speakerSinkWanted === null) void setMonitorSink(engine, true);
    if (cueWanted && !cueStarting && engine.cueElement?.paused !== false) void setCue(engine, true);
  }, RETRY_MILLISECONDS);
}

/**
 * Sets where the monitor (`HW 1` / speakers) plays. The whole context moves (AudioContext.setSinkId).
 * Gives true when the output moved.
 *
 * Why: with the TAP running, the monitor goes into the TAP's `HW 1` bus, so that the hardware tab decides which sound
 * card hears it. Without the TAP, it plays to the system's default output (the shortest path).
 */
export async function setMonitorSink(engine: XtmAudioEngine, toTap: boolean): Promise<boolean> {
  const audioContext = engine.audioContext as (AudioContext & { setSinkId?: (id: string) => Promise<void>; sinkId?: string }) | null;
  if (!audioContext?.setSinkId || speakerSinkWanted === toTap) return false;
  speakerSinkWanted = toTap;
  try {
    let id = '';
    if (toTap) {
      const outputs = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === 'audiooutput');
      id = outputs.find((device) => SPEAKER_SINK.test(device.label))?.deviceId ?? '';
      if (!id) {
        // No implicit fallback (XTM #238, user 2026-12-20): the monitor is muted, not sent to the default output,
        // until the TAP's hardware bus 1 is found. With the microphone blocked, the browser hides each device's name.
        const hidden = outputs.every((device) => !device.label);
        const why = hidden ? 'TAP HW 1 hidden (the browser shows no device names)' : 'TAP HW 1 (Speakers) not found';
        if (!sinkWarned) { sinkWarned = true; console.warn(`[Monitor] muted: ${why}`); }
        // A sink of type 'none' keeps the graph running (the meters still move) with no sound out.
        await (audioContext.setSinkId as (sink: string | { type: 'none' }) => Promise<void>)({ type: 'none' });
        removeOldNotice();
        speakerSinkWanted = null; // try again at the next call
        speakerMuted = true;
        retryLater(engine);
        return false;
      }
    }
    speakerMuted = false;
    if ((audioContext.sinkId ?? '') !== id) await audioContext.setSinkId(id);
    removeOldNotice();
    sinkWarned = false;
    return true;
  } catch (sinkError) {
    console.warn('[Monitor] could not move the output:', sinkError);
    speakerSinkWanted = null;
    return false;
  }
}
/**
 * Sets Cue / HP on or off. On = the routed input plays into the TAP's `HW 2` bus through a second audio output (an
 * <audio> element on that sink). Gives true when it worked. Without `HW 2` the Cue stays silent: it never plays to
 * the default output (XTM #238), and it is tried again each few seconds.
 *
 * Why: the cue key. The TAP's hardware grid sends `HW 2` to any sound card.
 */
export async function setCue(engine: XtmAudioEngine, enabled: boolean): Promise<boolean> {
  const audioContext = engine.audioContext;
  const cueGain = engine.cueGainNode;
  cueWanted = enabled;
  if (!audioContext || !cueGain) {
    if (enabled) retryLater(engine); // the graph is not built yet
    return false;
  }
  if (!enabled) {
    cueGain.gain.setValueAtTime(0, audioContext.currentTime);
    engine.cueElement?.pause();
    return true;
  }
  resumeAudio(audioContext);
  if (!engine.cueElement) {
    const destination = audioContext.createMediaStreamDestination();
    cueGain.connect(destination);
    const cueAudio = new Audio();
    cueAudio.srcObject = destination.stream;
    engine.cueElement = cueAudio;
  }
  const cueElement = engine.cueElement as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
  cueStarting = true;
  try {
    const outputs = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === 'audiooutput');
    const cueOutput = outputs.find((device) => CUE_SINK.test(device.label));
    if (!cueOutput || !cueElement.setSinkId) {
      if (!cueWarned) console.warn('[Cue] TAP HW 2 (Cue/HP) output not found: start the Ward-Beck Audio Tap and allow audio devices');
      cueWarned = true;
      retryLater(engine);
      return false;
    }
    await cueElement.setSinkId(cueOutput.deviceId);
    if (!cueWanted) return false; // Cue was switched off while the output was found.
    await cueElement.play();
    cueGain.gain.setValueAtTime(1, audioContext.currentTime);
    cueWarned = false;
    return true;
  } catch (sinkError) {
    if (!cueWarned) console.warn('[Cue] could not play into HW 2:', sinkError);
    cueWarned = true;
    retryLater(engine);
    return false;
  } finally {
    cueStarting = false;
  }
}
