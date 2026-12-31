/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The controls of the gain, filter and monitor chain: the input trim, the sub-audible high-pass filter and the
 * monitor (listen-through) gain.
 *
 * Why: the meter's keys and the router set these values on the Web Audio nodes. A separate file, because the gain
 * chain is one job of the engine. Where the monitor and the cue play (the output sinks) is in output-sinks.ts.
 *
 * Used by: src/audio/audio-engine.ts (as `chain`), graph.ts.
 */

import type { XtmAudioEngine } from '../audio-engine';
import { resumeAudio } from './autoplay';

export { setMonitorSink, setCue } from './output-sinks';

/** The corner of the HPF (High-Pass Filter) when it is in (HPI). Why: the 80 hertz rumble cut of the hardware. */
export const HIGH_PASS_ON_HERTZ = 80;
/** The corner of the HPF when it is out (HPO): 5 hertz, so that the filter is open. Why: the node stays in the graph. */
export const HIGH_PASS_OFF_HERTZ = 5;

/** Sets the input trim (-24 decibels to +24 decibels) and applies it. Why: the trim in the drawer and a profile. */
export function setInputTrim(engine: XtmAudioEngine, decibels: number): void {
  engine.inputTrimDecibels = decibels;
  updateInputGain(engine);
}
/** Applies the input trim to the gain node. It does nothing without the node. Why: the graph is made again after a source change. */
export function updateInputGain(engine: XtmAudioEngine): void {
  if (!engine.inputGainNode || !engine.audioContext) return;
  const gainValue = Math.pow(10, engine.inputTrimDecibels / 20);
  engine.inputGainNode.gain.setValueAtTime(gainValue, engine.audioContext.currentTime);
}
/** Sets the sub-audible high-pass filter (HPO = out, HPI = in) and applies it. Why: the HP key of the meter. */
export function setHighPass(engine: XtmAudioEngine, enabled: boolean): void {
  engine.hpfEnabled = enabled;
  updateHpfState(engine);
}
/** Sets the filter's corner from hpfEnabled. It does nothing without the node. Why: the graph is made again after a source change. */
export function updateHpfState(engine: XtmAudioEngine): void {
  if (!engine.hpfNode || !engine.audioContext) return;
  if (engine.hpfEnabled) {
    engine.hpfNode.frequency.setValueAtTime(HIGH_PASS_ON_HERTZ, engine.audioContext.currentTime);
  } else {
    engine.hpfNode.frequency.setValueAtTime(HIGH_PASS_OFF_HERTZ, engine.audioContext.currentTime);
  }
}
/** Sets the monitor on or off, and optionally its volume. On resumes the audio. Why: the router mutes and unmutes the speakers. */
export function setMonitor(engine: XtmAudioEngine, enabled: boolean, volume: number | null = null): void {
  if (enabled) resumeAudio(engine.audioContext);
  engine.monitorEnabled = enabled;
  if (volume !== null) engine.monitorVolume = volume;
  updateMonitorState(engine);
}
/** Sets the monitor volume and applies it. Why: the volume knob and a profile. */
export function setMonitorVolume(engine: XtmAudioEngine, volume: number): void {
  engine.monitorVolume = volume;
  updateMonitorState(engine);
}
/** Applies the monitor state to the gain node (0 when off). Why: the graph is made again after a source change. */
export function updateMonitorState(engine: XtmAudioEngine): void {
  if (!engine.monitorGainNode || !engine.audioContext) return;
  const volume = engine.monitorEnabled ? engine.monitorVolume : 0.0;
  engine.monitorGainNode.gain.setValueAtTime(volume, engine.audioContext.currentTime);
}