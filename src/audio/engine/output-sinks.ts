/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Where the monitor and the cue play: the TAP's HW 1 (Speakers) bus and HW 2 (Cue/HP) bus, or the default output.
 *
 * Why: with the TAP running, the TAP's hardware tab decides which sound card hears the monitor and the cue. A
 * separate file, because the choice of the output device is a different job from the gain chain (signal-chain.ts).
 *
 * Used by: signal-chain.ts (it re-exports setMonitorSink and setCue for src/audio/audio-engine.ts).
 */

import type { XtmAudioEngine } from '../audio-engine';
import { resumeAudio } from './autoplay';

/** The PipeWire / PulseAudio sink that the TAP makes for Cue / HP ("Ward-Beck TAP: HW 2 (Cue/HP)"). */
const CUE_SINK = /HW 2 \(Cue\/HP\)/;
/** True after the warning that HW 2 is not found. Why: the warning shows once. */
let cueWarned = false;

/** The TAP's HW 1 bus ("Ward-Beck TAP: HW 1 (Speakers)"). */
const SPEAKER_SINK = /HW 1 \(Speakers\)/;
/** The last sink asked for (true = the TAP, false = the default, null = try again). Why: a poll does not move the output each time. */
let speakerSinkWanted: boolean | null = null;
/** True after the warning that HW 1 is not found. Why: the warning shows once. */
let sinkWarned = false;

/**
 * Sets where the monitor (HW 1 / speakers) plays. The whole context moves (AudioContext.setSinkId).
 * Gives true when the output moved.
 *
 * Why: with the TAP running, the monitor goes into the TAP's HW 1 bus, so that the hardware tab decides which sound
 * card hears it. Without the TAP, it plays to the system's default output (the shortest path).
 */
export async function setMonitorSink(engine: XtmAudioEngine, toTap: boolean): Promise<boolean> {
  const ctx = engine.ctx as (AudioContext & { setSinkId?: (id: string) => Promise<void>; sinkId?: string }) | null;
  if (!ctx?.setSinkId || speakerSinkWanted === toTap) return false;
  speakerSinkWanted = toTap;
  try {
    let id = '';
    if (toTap) {
      const outs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput');
      id = outs.find((d) => SPEAKER_SINK.test(d.label))?.deviceId ?? '';
      if (!id) {
        // Warn once, not at each poll. With the microphone blocked, the browser hides each device's name, so the sink cannot be found.
        if (!sinkWarned) { sinkWarned = true; console.warn(`[Monitor] TAP HW 1 (Speakers) output not found: playing to the default output${outs.every((d) => !d.label) ? ' (the browser hides device names until the microphone is allowed for this site)' : ''}`); }
        speakerSinkWanted = null; // try again at the next call
        return false;
      }
    }
    if ((ctx.sinkId ?? '') !== id) await ctx.setSinkId(id);
    return true;
  } catch (e) {
    console.warn('[Monitor] could not move the output:', e);
    speakerSinkWanted = null;
    return false;
  }
}
/**
 * Sets Cue / HP on or off. On = the routed input plays into the TAP's HW 2 bus through a second audio output (an
 * <audio> element on that sink). Gives true when it worked.
 *
 * Why: the cue key. The TAP's hardware grid sends HW 2 to any sound card.
 */
export async function setCue(engine: XtmAudioEngine, enabled: boolean): Promise<boolean> {
  const ctx = engine.ctx;
  const g = engine.cueGainNode;
  if (!ctx || !g) return false;
  if (!enabled) {
    g.gain.setValueAtTime(0, ctx.currentTime);
    engine.cueEl?.pause();
    return true;
  }
  resumeAudio(ctx);
  if (!engine.cueEl) {
    const dest = ctx.createMediaStreamDestination();
    g.connect(dest);
    const el = new Audio();
    el.srcObject = dest.stream;
    engine.cueEl = el;
  }
  const el = engine.cueEl as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
  try {
    const outs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput');
    const hw2 = outs.find((d) => CUE_SINK.test(d.label));
    if (!hw2 || !el.setSinkId) {
      if (!cueWarned) console.warn('[Cue] TAP HW 2 (Cue/HP) output not found: start the Ward-Beck Audio Tap and allow audio devices');
      cueWarned = true;
      return false;
    }
    await el.setSinkId(hw2.deviceId);
    await el.play();
    g.gain.setValueAtTime(1, ctx.currentTime);
    return true;
  } catch (e) {
    console.warn('[Cue] could not play into HW 2:', e);
    return false;
  }
}
