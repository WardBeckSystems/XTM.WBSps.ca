/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Gain / filter / monitor chain controls: input trim, sub-audible high-pass
 * filter and listen-through monitor output.
 */

import type { XtmAudioEngine } from '../audio-engine';
import { resumeAudio } from './autoplay';

/** HPF corner when engaged (HPI) and the effectively-open corner when bypassed (HPO). */
export const HPF_ON_HZ = 80;
export const HPF_OFF_HZ = 5;

/**
 * Input Gain Trim (-24 to +24 dB)
 */
export function setInputTrim(engine: XtmAudioEngine, db: number): void {
  engine.inputTrimDb = db;
  updateInputGain(engine);
}

export function updateInputGain(engine: XtmAudioEngine): void {
  if (!engine.inputGainNode || !engine.ctx) return;
  const gainVal = Math.pow(10, engine.inputTrimDb / 20);
  engine.inputGainNode.gain.setValueAtTime(gainVal, engine.ctx.currentTime);
}

/**
 * Set High-Pass sub-audible filter (HPO = out, HPI = in)
 */
export function setHighPass(engine: XtmAudioEngine, enabled: boolean): void {
  engine.hpfEnabled = enabled;
  updateHpfState(engine);
}

export function updateHpfState(engine: XtmAudioEngine): void {
  if (!engine.hpfNode || !engine.ctx) return;
  if (engine.hpfEnabled) {
    engine.hpfNode.frequency.setValueAtTime(HPF_ON_HZ, engine.ctx.currentTime);
  } else {
    engine.hpfNode.frequency.setValueAtTime(HPF_OFF_HZ, engine.ctx.currentTime);
  }
}

/**
 * Monitor / Listen Through toggle & volume
 */
export function setMonitor(engine: XtmAudioEngine, enabled: boolean, volume: number | null = null): void {
  if (enabled) resumeAudio(engine.ctx);
  engine.monitorEnabled = enabled;
  if (volume !== null) engine.monitorVolume = volume;
  updateMonitorState(engine);
}

export function setMonitorVolume(engine: XtmAudioEngine, val: number): void {
  engine.monitorVolume = val;
  updateMonitorState(engine);
}

export function updateMonitorState(engine: XtmAudioEngine): void {
  if (!engine.monitorGainNode || !engine.ctx) return;
  const vol = engine.monitorEnabled ? engine.monitorVolume : 0.0;
  engine.monitorGainNode.gain.setValueAtTime(vol, engine.ctx.currentTime);
}

/** PipeWire / PulseAudio sink the TAP makes for Cue / HP ("Ward-Beck TAP: HW 2 (Cue/HP)"). */
const CUE_SINK = /HW 2 \(Cue\/HP\)/;
let cueWarned = false;

/**
 * Cue / HP: the routed input plays into the TAP's HW 2 bus through a second audio output
 * (an <audio> element on that sink); the hardware grid sends HW 2 to any sound cards.
 */
/** The TAP's HW 1 bus ("Ward-Beck TAP: HW 1 (Speakers)"). */
const SPEAKER_SINK = /HW 1 \(Speakers\)/;
let speakerSinkWanted: boolean | null = null;
let sinkWarned = false;

/**
 * Where the monitor (HW 1 / speakers) plays. With the TAP running it goes into the TAP's
 * HW 1 bus, so the hardware tab decides which sound card hears it; without the TAP it is the
 * system's default output (the shortest path). The whole context moves (AudioContext.setSinkId).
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
        // once, not every poll; with the microphone blocked the browser hides every device's name, so it cannot be found
        if (!sinkWarned) { sinkWarned = true; console.warn(`[Monitor] TAP HW 1 (Speakers) output not found: playing to the default output${outs.every((d) => !d.label) ? ' (the browser hides device names until the microphone is allowed for this site)' : ''}`); }
        speakerSinkWanted = null; // try again next time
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
