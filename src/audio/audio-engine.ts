/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The audio and ballistics engine of the XTM (Ward-Beck XTM console): one object that holds the state of the meter's audio path.
 *
 * Why: the meters, the router and the profile need one place for the audio state. This file holds the state and the
 * public methods. The work is in the files under ./engine/ and in the meter repositories (VU (Volume Unit), PPM (Peak Programme Meter), Loudness, Generators).
 *
 * The engine does these jobs (each in its own file):
 * - the sources: sound card, system audio (a shared tab), an MXL (Media eXchange Layer) flow, the test generators;
 * - the signal chain: input trim, high-pass filter, monitor, cue;
 * - the meters: VU ballistics, PPM, phase correlation, loudness (WASM (WebAssembly), else JavaScript).
 *
 * Used by: src/app.ts and many views (the exported `audio`), src/config/*, and the DSP (Digital Signal Processing) files of the meter repositories.
 */

import { WasmDspEngine, type WasmDspResult } from '../dsp/wasm-dsp';
import {
  createCurrentLevels,
  createLufsState,
  createPhaseState,
  createPpmState,
  createVuMovements,
  createVuState,
  createWasmResult,
  type CurrentLevelsState,
  type LufsState,
  type PhaseCorrelationState,
  type PpmStateChannel,
  type SourceType,
  type VuMovementConfiguration,
  type VuStateChannel
} from './engine/types';
import * as context from './engine/context';
import { calculateCoefficients } from './engine/coefficients';
import * as vu from '../../SUB MODULE - VU.WBSps.ca/web/ballistics/vu';
import * as ppm from '../../SUB MODULE - PPM.WBSps.ca/web/ballistics/ppm';
import type { PpmTypeInput } from '../../SUB MODULE - PPM.WBSps.ca/web/ballistics/ppm-standards';
import * as soundCard from './engine/sources/soundcard';
import { connectSystemAudio, stopSystemAudio } from './engine/sources/system-audio';
import { connectMxlFlow, type MxlFlowFeed } from './engine/sources/mxl-flow';
// The generators' sources and host from their own files, not the repo's index: the index also exports the GENERATORS
// view and its panels (~70 KiB), which then rode along in a chunk preloaded at launch (XTM #243, launch JS gate)
import * as testGen from '../../SUB MODULE - Generators.WBSps.ca/web/sources/test-generator';
import * as pod33Gen from '../../SUB MODULE - Generators.WBSps.ca/web/sources/pod33-generator';
import { configureGenerators } from '../../SUB MODULE - Generators.WBSps.ca/web/host';
import type { Pod33Settings, BitBuddySettings } from '../../SUB MODULE - Generators.WBSps.ca/web/sources/pod33-generator';
import { resumeAudio } from './engine/autoplay';
import * as graph from './engine/graph';

// The generators (the Generators submodule) feed the XTM's summing bus and obey its autoplay rules.
configureGenerators({ ensureAudioGraph: graph.ensureAudioGraph, resumeAudio });
import * as chain from './engine/signal-chain';
import * as reference from './engine/reference';
import { resetLoudness } from '../../SUB MODULE - Loudness.WBSps.ca/web/dsp/loudness';
import { processWasmBlock } from './engine/wasm-levels';
import { processJavaScriptBlock } from './engine/js-levels';
import { createTruePeakState, type TruePeakState } from './engine/true-peak';

export type {
  VuMovementConfiguration,
  VuStateChannel,
  PpmStateChannel,
  PhaseCorrelationState,
  BiquadState,
  LufsState,
  CurrentLevelsState
} from './engine/types';

/**
 * The audio engine. Its fields are the state; its methods call the files under ./engine/.
 *
 * Why: the engine files take the engine as their first argument, so that all of them share one state.
 */
export class XtmAudioEngine {
  audioContext: AudioContext | null = null;
  sourceNode: MediaStreamAudioSourceNode | AudioNode | null = null;
  stream: MediaStream | null = null;
  /**
   * The captured streams that stay open while another source plays. The key is `'system'` or `'mic:<deviceId>'`.
   * A switch back uses them again, so that the browser does not ask for the tab or microphone again.
   */
  parkedStreams: Map<string, MediaStream> = new Map();
  isSystemAudio: boolean = false;
  activeDeviceId: string | null = null;
  sourceType: SourceType = 'none'; // `'mic'`, `'system'`, `'test'` …
  /** The name of what the meters read, as the last status gave it (the loudness chart's PROGRAMME label names it). */
  meterLabel = '';

  // Gain and filter.
  inputGainNode: GainNode | null = null;
  /** The stereo entry of the sources into the 5.1 bus (inputGainNode). A multichannel source connects to the bus itself. */
  stereoInNode: GainNode | null = null;
  inputTrimDecibels: number = 0; // -24 decibels to +24 decibels
  hpfNode: BiquadFilterNode | null = null;
  hpfEnabled: boolean = false;

  // Monitor (listen through).
  monitorGainNode: GainNode | null = null;
  monitorEnabled: boolean = false; // the speakers stay muted until the router unmutes them
  monitorVolume: number = 0.8;
  /** Cue / headphones: a second output, which plays into the hardware 2 bus of the Tap (setCue). */
  cueGainNode: GainNode | null = null;
  cueElement: HTMLAudioElement | null = null;

  // Splitter and processor.
  splitterNode: ChannelSplitterNode | null = null;
  processorNode: AudioWorkletNode | ScriptProcessorNode | null = null;

  // Test generator.
  testOsc: OscillatorNode | AudioBufferSourceNode | null = null;
  testGain: GainNode | null = null;
  testType: string = 'none'; // 'sine1k', 'sine400', 'pink', 'sweep'
  toneCalibrationDecibels: number = -18;   // default: -18 dBFS (the 0 VU reference alignment)
  sweepTimer: any = null;

  // The VU physics (ANSI (American National Standards Institute) C16.5-1942: an electromechanical second-order ordinary differential equation).
  // 300 milliseconds attack / 300 milliseconds release, 1.0 % to 1.5 % overshoot.
  vuStyle: 'pimson' | 'pimsom' | 'simpson' | 'fisam' | 'sifam' = 'pimson';
  vuBallisticPreset: string = 'standard_vu';
  vuMovements: Record<string, VuMovementConfiguration> = createVuMovements();
  vuState: [VuStateChannel, VuStateChannel] = createVuState();

  // The PPM physics (IEC (International Electrotechnical Commission) 60268-10 Type IIb Nordic / BBC).
  ppmAttack: number = 0.005; // 5 milliseconds attack (calculateCoefficients computes it again)
  ppmType: 1 | 2 | 3 | 4 = 2; // 1 = DIN 45406 Type I, 2 = BBC BS 4297 Type II, 3 = Nordic N9, 4 = fast peak
  ppmBallisticPreset: string = 'type2';
  ppmDecayDecibelsPerSecond: number = 24 / 2.8; // 24 decibels in 2.8 seconds
  peakSensTrim: number = 0.0; // decibels; 0 = the nominal reference alignment
  ppmState: [PpmStateChannel, PpmStateChannel] = createPpmState();

  // The phase correlation (Pearson, normalized, 300 milliseconds integration).
  phaseAlpha: number = 0.001;
  phaseState: PhaseCorrelationState = createPhaseState();

  // The reference level of the calibration.
  referenceLevelDecibels: number = 4; // default +4 dBu
  isReferenceDigital: boolean = false;
  domain: 'analog' | 'digital' = 'analog'; // 'analog' (+4 dBu = 0 VU) or 'digital' (-20 dBFS = 0 VU)

  // The loudness state (ITU-R BS.1770 / EBU (European Broadcasting Union) R128).
  lufsState: LufsState = createLufsState();
  // The true peak interpolators of the JavaScript path (BS.1770-4 Annex 2, issue #116).
  truePeakState: [TruePeakState, TruePeakState] = [createTruePeakState(), createTruePeakState()];
  // The meter values now. The views read them in each animation frame.
  currentLevels: CurrentLevelsState = createCurrentLevels();

  // The listeners of status and device changes.
  onStatusChange: ((status: any) => void) | null = null;
  /** The live MXL flow that feeds the meters (connectMxlFlow sets it). */
  mxlFeed: MxlFlowFeed | null = null;
  /** The MXL flow's sample rate (X-Sample-Rate), while a flow feeds the meters. */
  mxlRate = 48000;
  /** The listeners of each metered block (L, R, sample rate). */
  readonly blockTaps = new Set<(left: Float32Array, right: Float32Array, rate: number) => void>();
  /** The shared browser tab, window or screen (connectSystemAudio sets it). */
  tabInformation: import('../../SUB MODULE - WebRouter/src').BrowserTabInformation | null = null;
  onDevicesChange: ((devices: MediaDeviceInfo[], activeId?: string | null) => void) | null = null;

  // The coefficients that calculateCoefficients() computes: VU biquad, PPM, K-weighting shelf and high-pass, LUFS (Loudness Units relative to Full Scale).
  workletLoaded: boolean = false;
  vuB0: number = 0;
  vuB1: number = 0;
  vuB2: number = 0;
  vuA1: number = 0;
  vuA2: number = 0;
  ppmAttackCoefficient: number = 0;
  ppmDecayCoefficient: number = 0;

  shelfFilterFeedforward0: number = 0;
  shelfFilterFeedforward1: number = 0;
  shelfFilterFeedforward2: number = 0;
  shelfFilterFeedback1: number = 0;
  shelfFilterFeedback2: number = 0;

  highPassFilterFeedforward0: number = 0;
  highPassFilterFeedforward1: number = 0;
  highPassFilterFeedforward2: number = 0;
  highPassFilterFeedback1: number = 0;
  highPassFilterFeedback2: number = 0;

  lufsAlphaMomentary: number = 0;
  lufsAlphaShortTerm: number = 0;

  // The WASM DSP and its result object (one object, used again for each block).
  wasmDsp: WasmDspEngine = new WasmDspEngine();
  wasmResult: WasmDspResult = createWasmResult();

  // --- Context and coefficients ---

  /** Makes or resumes the AudioContext, and sets the reference level and the digital flag in the WASM again. Why: each source needs a running context. */
  ensureContext(): Promise<AudioContext> { return context.ensureContext(this); }

  /** Loads the AudioWorklet module for metering on the audio thread. Why: low latency, and the main thread stays free. */
  initialiseWorklet(): Promise<void> { return context.initialiseWorklet(this); }

  /** Computes the coefficients of the VU movement, the PPM, the phase, the K-weighting and the LUFS. Why: they change with the sample rate and the presets. */
  calculateCoefficients(): void { calculateCoefficients(this); }

  // --- VU ballistics ---

  /** Sets the VU movement: 'pimson' (classic amber, 300 milliseconds) or 'fisam' (fast, 200 milliseconds). Why: each meter face has its movement. */
  setVuStyle(style: string): void { vu.setVuStyle(this, style as any); }

  /** Sets the VU ballistics preset (from LikeDotAudio / APK.softapp.TEST.AUDIO.VuAnalog). Why: the user selects it in the drawer. */
  setVuBallisticPreset(presetKey: string): void { vu.setVuBallisticPreset(this, presetKey); }

  /** Gives the VU reading in decibels of the needle position `needlePosition`. Why: the views label the needle. */
  vuDecibelsOf(needlePosition: number): number { return vu.vuDecibelsOf(needlePosition); }

  // --- Sources ---

  /** Gives the audio input devices. Why: the device list shows them. */
  getAudioInputDevices(): Promise<MediaDeviceInfo[]> { return soundCard.getAudioInputDevices(); }

  /** Connects a sound card input, a microphone or a loopback device as the source. Why: the user selects a device. */
  connectSoundCard(deviceId: string | null = null): Promise<boolean> {
    return soundCard.connectSoundCard(this, deviceId);
  }

  /** Connects the audio of a shared tab, window or screen (getDisplayMedia) as the source. Why: the user meters what plays. */
  connectSystemAudio(preferredSurface: 'monitor' | 'browser' | 'window' = 'browser', forcePrompt = false): Promise<boolean> { return connectSystemAudio(this, preferredSurface, forcePrompt); }
  /** Stops the shared tab: its tracks end, if they play or are parked. Why: the STOP key of the BROWSER rack. */
  stopTabShare(): void { stopSystemAudio(this); }

  /** Connects an MXL flow on the host (:8467) as the meter source. The XTM-4, the POD-22, the loudness and the scope follow it. Why: the `MTR` feeds of the router. */
  connectMxlFlow(baseUrl: string, flowId: string, label?: string): Promise<boolean> { return connectMxlFlow(this, baseUrl, flowId, label); }

  /** Starts the built-in test generator. Why: tests and calibration. */
  startTestGenerator(type = 'sine1k'): void { testGen.startTestGenerator(this, type); }

  /** Starts the WBS (Ward-Beck Systems) POD-33 tone generator. Why: the POD-33 is the reference tone of `TEST GEN`. */
  startPod33Generator(configuration?: Pod33Settings): void { pod33Gen.startPod33Generator(this, configuration); }
  /** Stops the POD-33. */
  stopPod33Generator(): void { pod33Gen.stopPod33Generator(this); }

  /** Starts the WBS M452S Bit Spitter (the Bit Buddy) generator. Why: the generator racks. */
  startBitBuddyGenerator(configuration?: BitBuddySettings): void { pod33Gen.startBitBuddyGenerator(this, configuration); }
  /** Stops the Bit Buddy / Bit Spitter. */
  stopBitBuddyGenerator(): void { pod33Gen.stopBitBuddyGenerator(this); }

  /** Sets the level of the 1 kilohertz calibration tone (-24, -20, -18, -14, -12, -6, 0 dBFS). Why: the reference of the line-up. */
  setToneCalibration(calibrationDecibels: number): void { testGen.setToneCalibration(this, calibrationDecibels); }

  // --- Graph ---

  /** Connects a source into the Web Audio graph. Why: each source connector calls it. */
  setupAudioGraph(sourceObject: any, isDirectNode: boolean = false): void {
    graph.setupAudioGraph(this, sourceObject, isDirectNode);
  }

  /** Stops the source now (stream or generator). Why: a new source replaces the old one. */
  stopCurrentSource(): void { graph.stopCurrentSource(this); }

  // --- Metering ---

  /** Meters one block from a ScriptProcessor. Why: the fallback when the AudioWorklet does not load. */
  processAudioBlock(processingEvent: AudioProcessingEvent): void {
    const inputLeft = processingEvent.inputBuffer.getChannelData(0);
    const inputRight = processingEvent.inputBuffer.numberOfChannels > 1 ? processingEvent.inputBuffer.getChannelData(1) : inputLeft;
    this.processAudioBlockBuffers(inputLeft, inputRight);
  }

  /** Meters one block (ITU-R BS.1770 loudness, IEC 60268 ballistics): the block taps first, then WASM, else JavaScript. Why: each source feeds its blocks here. */
  processAudioBlockBuffers(inputLeft: Float32Array, inputRight: Float32Array): void {
    // The listeners of the metered samples (the SCANALYZERS rack) get the same samples, before the ballistics.
    if (this.blockTaps.size) {
      const rate = this.mxlFeed ? this.mxlRate : (this.audioContext?.sampleRate ?? 48000);
      this.blockTaps.forEach((listener) => listener(inputLeft, inputRight, rate));
    }
    // Use the WebAssembly DSP. When it is not ready, use the JavaScript DSP.
    if (processWasmBlock(this, inputLeft, inputRight)) return;
    processJavaScriptBlock(this, inputLeft, inputRight);
  }

  /** Gives the meter values now. Why: the views read them in each frame. */
  getLevels() {
    return this.currentLevels;
  }

  // --- Signal chain ---

  /** Sets the sub-audible high-pass filter (`HPO` = out, `HPI` = in). Why: the `HP` key of the meter. */
  setHighPass(enabled: boolean): void { chain.setHighPass(this, enabled); }

  /** Applies `hpfEnabled` to the filter node. Why: the graph is made again after a source change. */
  updateHighPassState(): void { chain.updateHpfState(this); }

  /** Sets the input trim (-24 decibels to +24 decibels). Why: the trim in the drawer. */
  setInputTrim(decibels: number): void { chain.setInputTrim(this, decibels); }

  /** Applies the input trim to the gain node. Why: the graph is made again after a source change. */
  updateInputGain(): void { chain.updateInputGain(this); }

  /** Sets the monitor (listen through) on or off, and its volume. Why: the router mutes and unmutes the speakers. */
  setMonitor(enabled: boolean, volume: number | null = null): void { chain.setMonitor(this, enabled, volume); }

  /** Sets the monitor volume. Why: the volume knob and a profile. */
  setMonitorVolume(volume: number): void { chain.setMonitorVolume(this, volume); }

  /** Sets Cue / headphones on or off. On = the routed input plays into the hardware 2 (Cue/HP) bus of the Tap. Why: the cue key. */
  setCue(enabled: boolean): Promise<boolean> { return chain.setCue(this, enabled); }

  /** Gives the stream of the shared tab, if it plays or is parked (null when nothing is shared). Why: the BROWSER rack sends it on. */
  tabStream(): MediaStream | null {
    const stream = this.sourceType === 'system' && this.stream ? this.stream : this.parkedStreams.get('system') ?? null;
    return stream && stream.getAudioTracks().some((track) => track.readyState === 'live') ? stream : null;
  }

  /** Sends the monitor into the hardware 1 bus of the Tap (true) or to the default output (false). Why: the monitor can play through the Tap. */
  setMonitorSink(toTap: boolean): Promise<boolean> { return chain.setMonitorSink(this, toTap); }

  /** Applies the monitor state to the gain node. Why: the graph is made again after a source change. */
  updateMonitorState(): void { chain.updateMonitorState(this); }

  // --- Reference, PPM and loudness ---

  /** Sets the reference level in dBu (default +4 dBu, -60 to +30), or in dBFS when `isDigital`. Why: 0 VU follows the reference. */
  setReferenceLevel(levelDecibels: number, isDigital: boolean = false): void {
    reference.setReferenceLevel(this, levelDecibels, isDigital);
  }

  /** Sets the PPM's peak sensitivity trim (decibels). Why: the trim in the drawer. */
  setPeakSensTrim(decibels: number): void { reference.setPeakSensTrim(this, decibels); }

  /**
   * Sets the PPM ballistics: 1 = DIN 45406, 2 = BBC BS 4297 / IEC 60268-10, 3 = Nordic N9, 4 = fast digital quasi-peak.
   *
   * Why: the user selects the PPM type in the drawer.
   */
  setPpmType(type: PpmTypeInput): void { ppm.setPpmType(this, type); }

  /** Resets the BS.1770 integrated loudness and the LRA (Loudness Range). Why: the user starts a new loudness measurement. */
  resetLoudness(): void { resetLoudness(this); }
}

/** The one audio engine of the page. Why: all views and the router share one audio state. */
export const audio = new XtmAudioEngine();
