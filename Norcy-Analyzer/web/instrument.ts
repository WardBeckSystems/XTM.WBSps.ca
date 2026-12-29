/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The working part of the M439 audio analyzer (NORCY, the "1120 AUDIO ANALYZER" of the face): its state, its keys,
 * its sine source and what it measures. It all runs in the browser:
 *
 *   SOURCE    a sine (the TONES generators' sine, Generators.WBSps.ca dsp/sine.ts) in an AudioContext of its own: `FREQ`,
 *             `FREQ STEP`, LEVEL, LEVEL STEP, the ↑ ↓ keys, and `SPCL` (special: 0 ENTER off, 1 ENTER on, 2 ENTER clears the
 *             sweep log). OUTPUT HIGH sends it to this browser's speakers (OFF until picked), OUTPUT LOW picks its
 *             channels (BOTH, LEFT, RIGHT).
 *   INPUT     HIGH picks what is measured: SOURCE (the source, looped back inside the instrument) or METERS (the flow the
 *             XTM (Ward-Beck XTM console) meters read: the engine's metered blocks). LOW picks the channel (LEFT,
 *             RIGHT); FLOAT lit measures LEFT minus RIGHT, a balanced input floating off ground.
 *   ANALYZER  `FREQ`, LEVEL, `DIST` (THD+N (total harmonic distortion plus noise)), SINAD (signal to noise and distortion),
 *             S/N (signal to noise) and RATIO (the level against the level held when RATIO was pushed), through the
 *             FILTERS (measure.ts).
 *   SWEEP     START and STOP (X AXIS) are the sweep's frequencies, LOW and HIGH (Y AXIS) the plot's decibels; SWEEP
 *             steps the source from START to STOP, ten steps a decade, and logs what the analyzer reads at each.
 *
 * Levels: the XTM's alignment, +4 dBu (decibels relative to 0.775 volts) at −18 dBFS (decibels relative to full scale,
 * a sine's peak at full scale being 0), the engine's toneCalibrationDecibels and referenceLevelDecibels; so full scale is +22 dBu,
 * 9.76 volts.
 *
 * Why: the user's photo of a 1970s audio analyzer (plan section 6): a working analyzer in the ANALYZERS bucket. Why a
 * separate file: the face (face.ts) only draws what this holds. Used by: index.ts.
 */

import { audio } from '../../src/audio/audio-engine';
import { startSineTone } from '../../SUB MODULE - Generators.WBSps.ca/web/dsp/sine';
import { measure, type FilterPick, type Reading, lowPassInBand } from './measure';

/** What the ANALYZER readout shows. */
export type AnalyzerFunction = 'frequency' | 'level' | 'distortion' | 'sinad' | 'signalToNoise' | 'ratio';
/** The unit of a readout. */
export type Unit = 'volts' | 'decibels' | 'percent' | 'hertz' | 'none';
/** What the SOURCE readout shows and the keypad sets. */
export type SourceField = 'frequency' | 'frequencyStep' | 'level' | 'levelStep' | 'special' | 'sweepStart' | 'sweepStop' | 'plotLow' | 'plotHigh';

/** The units each analyzer function may show; the first is its own. */
export const UNITS_OF: Record<AnalyzerFunction, Unit[]> = {
  frequency: ['hertz'], level: ['volts', 'decibels'], distortion: ['percent', 'decibels'], sinad: ['decibels'], signalToNoise: ['decibels'], ratio: ['decibels', 'percent'],
};

/** One point of the sweep log. */
export interface SweepPoint { frequencyHertz: number; value: number; unit: Unit; plotDecibels: number | null }

/** The samples measured at a time (about a third of a second at 48 kilohertz). */
const BLOCK = 16384;
/** The XTM's alignment: +4 dBu at −18 dBFS, unless the engine holds another. */
const alignment = () => ({ calibration: Number.isFinite(audio.toneCalibrationDecibels) ? audio.toneCalibrationDecibels : -18, reference: Number.isFinite(audio.referenceLevelDecibels) && !audio.isReferenceDigital ? audio.referenceLevelDecibels : 4 });
/** Gives dBu of a root mean square (full scale 1). */
export const decibelsUnloadedOf = (rootMeanSquare: number) => { const { calibration, reference } = alignment(); return 20 * Math.log10(Math.max(1e-12, rootMeanSquare * Math.SQRT2)) - calibration + reference; };
/** Gives volts of dBu. */
export const voltsOf = (decibelsUnloaded: number) => 0.7746 * 10 ** (decibelsUnloaded / 20);
/** Gives dBu of volts. */
export const decibelsUnloadedOfVolts = (volts: number) => 20 * Math.log10(Math.max(1e-9, volts) / 0.7746);
/** Gives the peak (full scale 1) of a sine at dBu. */
const peakOf = (decibelsUnloaded: number) => { const { calibration, reference } = alignment(); return Math.min(1, 10 ** ((decibelsUnloaded - reference + calibration) / 20)); };

/** The sine source and its loop back to the input, in an AudioContext of its own. */
class SourceAudio {
  context: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private level: GainNode | null = null;
  private left: GainNode | null = null;
  private right: GainNode | null = null;
  private output: GainNode | null = null;
  private analysers: AnalyserNode[] = [];
  private samples = [new Float32Array(BLOCK), new Float32Array(BLOCK)];

  /** Makes the context and the graph the first time (from a key push: the browser's autoplay rule). */
  start(): AudioContext | null {
    if (this.context) { if (this.context.state === 'suspended') void this.context.resume().catch(() => {}); return this.context; }
    const ContextConstructor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!ContextConstructor) return null;
    const context = new ContextConstructor({ latencyHint: 'interactive' });
    this.context = context;
    this.level = context.createGain();
    this.level.gain.value = 0;
    this.left = context.createGain();
    this.right = context.createGain();
    const merger = context.createChannelMerger(2);
    this.level.connect(this.left).connect(merger, 0, 0);
    this.level.connect(this.right).connect(merger, 0, 1);
    this.output = context.createGain();
    this.output.gain.value = 0;
    merger.connect(this.output).connect(context.destination);
    // the loop: the source back to the analyzer's input, inside the instrument
    const splitter = context.createChannelSplitter(2);
    merger.connect(splitter);
    this.analysers = [0, 1].map((channel) => {
      const analyser = context.createAnalyser();
      analyser.fftSize = BLOCK;
      splitter.connect(analyser, channel);
      return analyser;
    });
    this.oscillator = startSineTone(context, this.level, 1000);
    if (context.state === 'suspended') void context.resume().catch(() => {});
    return context;
  }

  /** Sets the sine: frequency, peak (full scale 1), on or off, which channels, and whether it plays out. */
  set(frequencyHertz: number, peak: number, on: boolean, channels: 'both' | 'left' | 'right', toSpeakers: boolean): void {
    const context = this.context;
    if (!context || !this.oscillator || !this.level || !this.left || !this.right || !this.output) return;
    const now = context.currentTime;
    this.oscillator.frequency.setTargetAtTime(frequencyHertz, now, 0.005);
    this.level.gain.setTargetAtTime(on ? peak : 0, now, 0.005);
    this.left.gain.setTargetAtTime(channels === 'right' ? 0 : 1, now, 0.005);
    this.right.gain.setTargetAtTime(channels === 'left' ? 0 : 1, now, 0.005);
    this.output.gain.setTargetAtTime(toSpeakers ? 1 : 0, now, 0.01);
  }

  /** Gives the newest block of the loop, both channels, or null before the context runs. */
  read(): { left: Float32Array; right: Float32Array; rate: number } | null {
    if (!this.context || this.context.state !== 'running' || this.analysers.length < 2) return null;
    this.analysers[0].getFloatTimeDomainData(this.samples[0] as Float32Array<ArrayBuffer>);
    this.analysers[1].getFloatTimeDomainData(this.samples[1] as Float32Array<ArrayBuffer>);
    return { left: this.samples[0], right: this.samples[1], rate: this.context.sampleRate };
  }
}

/** The blocks the XTM's meters read (XtmAudioEngine.blockTaps), kept in a ring while the analyzer listens to METERS. */
class MeterInput {
  private ring = [new Float32Array(BLOCK), new Float32Array(BLOCK)];
  private written = 0;
  private rate = 48000;
  private pushedAt = 0;
  private listening = false;
  private readonly push = (left: Float32Array, right: Float32Array, rate: number): void => {
    if (rate !== this.rate) { this.rate = rate; this.written = 0; }
    for (let sampleIndex = 0; sampleIndex < left.length; sampleIndex++) {
      const position = (this.written + sampleIndex) % BLOCK;
      this.ring[0][position] = left[sampleIndex];
      this.ring[1][position] = right[sampleIndex];
    }
    this.written += left.length;
    this.pushedAt = performance.now();
  };

  /** Listens to the meters' blocks or stops. */
  listen(on: boolean): void {
    if (on === this.listening) return;
    this.listening = on;
    if (on) audio.blockTaps.add(this.push); else audio.blockTaps.delete(this.push);
  }

  /** Gives the newest block in time order, or null when no block came in the last second or the ring is not full yet. */
  read(): { left: Float32Array; right: Float32Array; rate: number } | null {
    if (!this.pushedAt || performance.now() - this.pushedAt > 1000 || this.written < BLOCK) return null;
    const start = this.written % BLOCK;
    const unroll = (channel: Float32Array) => { const ordered = new Float32Array(BLOCK); ordered.set(channel.subarray(start)); ordered.set(channel.subarray(0, start), BLOCK - start); return ordered; };
    return { left: unroll(this.ring[0]), right: unroll(this.ring[1]), rate: this.rate };
  }
}

/** The whole instrument. */
export class Instrument {
  lineOn = true;
  analyzerFunction: AnalyzerFunction = 'level';
  /** The unit each analyzer function shows now. */
  unitOf: Record<AnalyzerFunction, Unit> = { frequency: 'hertz', level: 'volts', distortion: 'percent', sinad: 'decibels', signalToNoise: 'decibels', ratio: 'decibels' };
  filters: FilterPick = { highOrBand: '', lowPassKilohertz: 0, directCoupled: false };
  sourceField: SourceField = 'frequency';
  sourceFrequencyHertz = 1000;
  frequencyStep = 100;
  /** Lit: `FREQ STEP` is a percentage of the frequency (entered with %), else hertz. */
  frequencyStepIsPercent = false;
  sourceLevelDecibelsUnloaded = 4;
  /** The unit the source level was entered in, and is shown in. */
  sourceLevelUnit: Unit = 'volts';
  levelStepDecibels = 1;
  sourceOn = true;
  sweepStartHertz = 20;
  sweepStopHertz = 20000;
  plotLowDecibels = -100;
  plotHighDecibels = 10;
  /** The text being keyed in (KYBD lit), or null. */
  keying: string | null = null;
  input: 'source' | 'meters' = 'source';
  inputChannel: 'left' | 'right' = 'left';
  float = false;
  output: 'off' | 'speakers' = 'off';
  outputChannels: 'both' | 'left' | 'right' = 'both';
  /** The root mean square RATIO is against (held when RATIO was pushed), or null. */
  ratioReference: number | null = null;
  reading: Reading | null = null;
  /** The sample rate of the last reading. */
  readingRate = 48000;
  sweeping = false;
  sweepStep = 0;
  sweepLog: SweepPoint[] = [];
  /** Why the analyzer shows nothing now ('' when it reads). */
  idleReason = 'PUSH ANY KEY TO START THE AUDIO';

  private source = new SourceAudio();
  private meters = new MeterInput();
  private listeners = new Set<() => void>();
  private sweepRun = 0;

  /** Adds a listener for a change. */
  onChange(listener: () => void): void { this.listeners.add(listener); }
  /** Calls each listener. */
  changed(): void { this.listeners.forEach((listener) => listener()); }

  /** Starts the audio (a key push is a user gesture) and applies the source settings. */
  wake(): void {
    if (!this.lineOn) return;
    this.source.start();
    this.applySource();
  }

  /** False while the NORCY rack is off screen. Why: a hidden rack does not read the XTM's meters. */
  private shown = true;

  /** Says whether the rack shows, and listens to the meters or stops. */
  show(shown: boolean): void {
    this.shown = shown;
    this.listenToMeters();
  }

  /** Listens to the meters while METERS is picked, and the rack shows or a sweep is running. */
  private listenToMeters(): void {
    this.meters.listen(this.lineOn && this.input === 'meters' && (this.shown || this.sweeping));
  }

  /** Sends the source settings to the sine. */
  applySource(): void {
    this.source.set(this.sourceFrequencyHertz, peakOf(this.sourceLevelDecibelsUnloaded), this.lineOn && this.sourceOn, this.outputChannels, this.lineOn && this.output === 'speakers');
    this.listenToMeters();
  }

  /** The highest frequency the source may make: 45 % of its sample rate. */
  get topHertz(): number { return 0.45 * (this.source.context?.sampleRate ?? 48000); }

  /** Measures the newest block of the picked input, once. */
  measureNow(): void {
    if (!this.lineOn) { this.reading = null; return; }
    const block = this.input === 'source' ? this.source.read() : this.meters.read();
    if (!block) {
      this.reading = null;
      this.idleReason = this.input === 'source' ? (this.source.context ? 'THE AUDIO IS STARTING' : 'PUSH ANY KEY TO START THE AUDIO') : 'NO METERED FLOW: PICK ONE FOR THE XTM METERS';
      return;
    }
    let samples = this.inputChannel === 'right' ? block.right : block.left;
    if (this.float) {
      samples = new Float32Array(block.left.length);
      for (let sampleIndex = 0; sampleIndex < samples.length; sampleIndex++) samples[sampleIndex] = block.left[sampleIndex] - block.right[sampleIndex];
    }
    this.reading = measure(samples, block.rate, this.filters);
    this.readingRate = block.rate;
    this.idleReason = '';
  }

  /** Gives what the ANALYZER readout shows now: the value in its unit, or null (dashes). */
  analyzerValue(analyzerFunction = this.analyzerFunction): { value: number; unit: Unit } | null {
    const reading = this.reading;
    if (!reading) return null;
    const unit = this.unitOf[analyzerFunction];
    const tone = reading.frequencyHertz > 0;
    switch (analyzerFunction) {
      case 'frequency': return tone ? { value: reading.frequencyHertz, unit } : null;
      case 'level': {
        const decibelsUnloaded = decibelsUnloadedOf(reading.rootMeanSquare);
        return unit === 'decibels' ? { value: decibelsUnloaded, unit } : { value: voltsOf(decibelsUnloaded), unit };
      }
      case 'distortion': return tone ? (unit === 'decibels' ? { value: 20 * Math.log10(Math.max(1e-9, reading.distortionAndNoiseRatio)), unit } : { value: 100 * reading.distortionAndNoiseRatio, unit }) : null;
      case 'sinad': return tone ? { value: -20 * Math.log10(Math.max(1e-9, reading.distortionAndNoiseRatio)), unit } : null;
      case 'signalToNoise': return tone ? { value: -20 * Math.log10(Math.max(1e-9, reading.noiseRatio)), unit } : null;
      case 'ratio': {
        const reference = this.ratioReference;
        if (!reference) return null;
        return unit === 'percent' ? { value: 100 * reading.rootMeanSquare / reference, unit } : { value: 20 * Math.log10(Math.max(1e-12, reading.rootMeanSquare) / reference), unit };
      }
    }
  }

  /** Gives the value of a source field and its unit, for the SOURCE readout. */
  sourceValue(field = this.sourceField): { value: number; unit: Unit } {
    switch (field) {
      case 'frequency': return { value: this.sourceFrequencyHertz, unit: 'hertz' };
      case 'frequencyStep': return this.frequencyStepIsPercent ? { value: this.frequencyStep, unit: 'percent' } : { value: this.frequencyStep, unit: 'hertz' };
      case 'level': return this.sourceLevelUnit === 'decibels' ? { value: this.sourceLevelDecibelsUnloaded, unit: 'decibels' } : { value: voltsOf(this.sourceLevelDecibelsUnloaded), unit: 'volts' };
      case 'levelStep': return { value: this.levelStepDecibels, unit: 'decibels' };
      case 'special': return { value: this.sourceOn ? 1 : 0, unit: 'none' };
      case 'sweepStart': return { value: this.sweepStartHertz, unit: 'hertz' };
      case 'sweepStop': return { value: this.sweepStopHertz, unit: 'hertz' };
      case 'plotLow': return { value: this.plotLowDecibels, unit: 'decibels' };
      case 'plotHigh': return { value: this.plotHighDecibels, unit: 'decibels' };
    }
  }

  /** Handles a key of the face, by its name (face.ts data-norcy-key). */
  press(key: string): void {
    if (key === 'line') { this.setLine(!this.lineOn); return; }
    if (!this.lineOn) return;
    this.wake();
    const analyzerKeys: Record<string, AnalyzerFunction> = { 'analyzer-frequency': 'frequency', 'analyzer-level': 'level', distortion: 'distortion', sinad: 'sinad', 'signal-to-noise': 'signalToNoise', ratio: 'ratio' };
    const sourceKeys: Record<string, SourceField> = { 'source-frequency': 'frequency', 'frequency-step': 'frequencyStep', 'source-level': 'level', 'level-step': 'levelStep', special: 'special', start: 'sweepStart', stop: 'sweepStop', low: 'plotLow', high: 'plotHigh' };
    if (analyzerKeys[key]) {
      const analyzerFunction = analyzerKeys[key];
      // RATIO pushed holds the level now as its reference (0 decibels)
      if (analyzerFunction === 'ratio') this.ratioReference = this.reading?.rootMeanSquare || this.ratioReference;
      this.analyzerFunction = analyzerFunction;
    } else if (sourceKeys[key]) {
      this.keying = null;
      this.sourceField = sourceKeys[key];
    } else if (key === 'high-pass-400') this.filters.highOrBand = this.filters.highOrBand === 'high400' ? '' : 'high400';
    else if (key === 'band-pass') this.filters.highOrBand = this.filters.highOrBand === 'band' ? '' : 'band';
    else if (key === 'low-pass-30' || key === 'low-pass-80' || key === 'low-pass-220') {
      const kilohertz = +key.split('-')[2] as 30 | 80 | 220;
      // a key above the band of the flow measured is greyed on the face: a push does nothing
      if (!lowPassInBand(kilohertz, this.readingRate)) return;
      this.filters.lowPassKilohertz = this.filters.lowPassKilohertz === kilohertz ? 0 : kilohertz;
    } else if (key === 'direct-coupled') this.filters.directCoupled = !this.filters.directCoupled;
    else if (key === 'sweep') { if (this.sweeping) this.stopSweep(); else void this.runSweep(); }
    else if (key === 'up' || key === 'down') this.step(key === 'up' ? 1 : -1);
    else if (/^digit-\d$/.test(key) || key === 'point' || key === 'minus') this.type(key === 'point' ? '.' : key === 'minus' ? '-' : key.slice(6));
    else if (key === 'clear') this.keying = null;
    else if (['volts', 'millivolts', 'kilohertz', 'hertz', 'percent', 'decibels', 'enter'].includes(key)) this.unitOrEnter(key);
    else if (key === 'float') this.float = !this.float;
    else if (key === 'input-high') this.input = this.input === 'source' ? 'meters' : 'source';
    else if (key === 'input-low') this.inputChannel = this.inputChannel === 'left' ? 'right' : 'left';
    else if (key === 'output-high') this.output = this.output === 'off' ? 'speakers' : 'off';
    else if (key === 'output-low') this.outputChannels = this.outputChannels === 'both' ? 'left' : this.outputChannels === 'left' ? 'right' : 'both';
    this.applySource();
    this.measureNow();
    this.changed();
  }

  /** LINE: power on or off. Off: the source stops, the sweep stops, the readouts go dark. */
  private setLine(on: boolean): void {
    this.lineOn = on;
    if (!on) { this.stopSweep(); this.keying = null; this.reading = null; } else this.wake();
    this.applySource();
    this.changed();
  }

  /** Adds a character to the text being keyed (KYBD lit). */
  private type(character: string): void {
    const text = this.keying ?? '';
    if (character === '-' && text) return;
    if (character === '.' && text.includes('.')) return;
    if (text.replace(/[-.]/g, '').length >= 6) return;
    this.keying = text + character;
  }

  /** A unit key or ENTER: ends the keying in that unit; with nothing keyed, a unit key picks the analyzer's unit. */
  private unitOrEnter(key: string): void {
    if (this.keying === null) {
      const wanted: Unit | null = key === 'volts' || key === 'millivolts' ? 'volts' : key === 'decibels' ? 'decibels' : key === 'percent' ? 'percent' : null;
      if (wanted && UNITS_OF[this.analyzerFunction].includes(wanted)) this.unitOf[this.analyzerFunction] = wanted;
      return;
    }
    const number = parseFloat(this.keying);
    this.keying = null;
    if (!Number.isFinite(number)) return;
    const hertzOf = () => (key === 'kilohertz' ? number * 1000 : key === 'hertz' || key === 'enter' ? number : NaN);
    const clampHertz = (hertz: number) => Math.min(this.topHertz, Math.max(10, hertz));
    switch (this.sourceField) {
      case 'frequency': { const hertz = hertzOf(); if (Number.isFinite(hertz)) this.sourceFrequencyHertz = clampHertz(hertz); break; }
      case 'frequencyStep':
        if (key === 'percent') { this.frequencyStep = Math.min(100, Math.abs(number)); this.frequencyStepIsPercent = true; } else { const hertz = hertzOf(); if (Number.isFinite(hertz)) { this.frequencyStep = Math.abs(hertz); this.frequencyStepIsPercent = false; } }
        break;
      case 'level':
        if (key === 'decibels') { this.sourceLevelDecibelsUnloaded = Math.min(decibelsUnloadedOf(Math.SQRT1_2), number); this.sourceLevelUnit = 'decibels'; }
        else if (key === 'volts' || key === 'millivolts' || key === 'enter') { this.sourceLevelDecibelsUnloaded = Math.min(decibelsUnloadedOf(Math.SQRT1_2), decibelsUnloadedOfVolts(key === 'millivolts' ? number / 1000 : number)); this.sourceLevelUnit = 'volts'; }
        break;
      case 'levelStep': if (key === 'decibels' || key === 'enter') this.levelStepDecibels = Math.abs(number); break;
      case 'special':
        if (key === 'enter') { if (number === 0) this.sourceOn = false; else if (number === 1) this.sourceOn = true; else if (number === 2) this.sweepLog = []; }
        break;
      case 'sweepStart': { const hertz = hertzOf(); if (Number.isFinite(hertz)) this.sweepStartHertz = clampHertz(hertz); break; }
      case 'sweepStop': { const hertz = hertzOf(); if (Number.isFinite(hertz)) this.sweepStopHertz = clampHertz(hertz); break; }
      case 'plotLow': if (key === 'decibels' || key === 'enter') this.plotLowDecibels = number; break;
      case 'plotHigh': if (key === 'decibels' || key === 'enter') this.plotHighDecibels = number; break;
    }
  }

  /** ↑ ↓: steps the source field shown by its step. */
  private step(direction: 1 | -1): void {
    this.keying = null;
    const clampHertz = (hertz: number) => Math.min(this.topHertz, Math.max(10, hertz));
    const third = 2 ** (direction / 3);
    switch (this.sourceField) {
      case 'frequency':
        this.sourceFrequencyHertz = clampHertz(this.frequencyStepIsPercent ? this.sourceFrequencyHertz * (1 + direction * this.frequencyStep / 100) : this.sourceFrequencyHertz + direction * this.frequencyStep);
        break;
      case 'level': this.sourceLevelDecibelsUnloaded = Math.min(decibelsUnloadedOf(Math.SQRT1_2), this.sourceLevelDecibelsUnloaded + direction * this.levelStepDecibels); break;
      case 'frequencyStep': this.frequencyStep = Math.max(0.1, this.frequencyStep * 2 ** direction); break;
      case 'levelStep': this.levelStepDecibels = Math.max(0.01, this.levelStepDecibels * 2 ** direction); break;
      case 'sweepStart': this.sweepStartHertz = clampHertz(this.sweepStartHertz * third); break;
      case 'sweepStop': this.sweepStopHertz = clampHertz(this.sweepStopHertz * third); break;
      case 'plotLow': this.plotLowDecibels += 10 * direction; break;
      case 'plotHigh': this.plotHighDecibels += 10 * direction; break;
      case 'special': this.sourceOn = direction > 0; break;
    }
  }

  /** Stops a sweep that runs. */
  stopSweep(): void { this.sweeping = false; this.sweepRun++; }

  /**
   * SWEEP: steps the source from START to STOP, ten steps a decade, waits for the analyzer to settle at each and logs
   * what it reads (the function and unit shown). The source frequency goes back where it was after.
   */
  async runSweep(): Promise<void> {
    const run = ++this.sweepRun;
    this.sweeping = true;
    this.sweepLog = [];
    const kept = this.sourceFrequencyHertz;
    const low = Math.min(this.sweepStartHertz, this.sweepStopHertz), high = Math.max(this.sweepStartHertz, this.sweepStopHertz);
    const steps = Math.max(2, Math.round(10 * Math.log10(high / low)) + 1);
    const settleMilliseconds = this.input === 'source' ? 450 : 700;
    for (let stepIndex = 0; stepIndex < steps && run === this.sweepRun && this.lineOn; stepIndex++) {
      const hertz = low * (high / low) ** (stepIndex / (steps - 1));
      this.sweepStep = stepIndex + 1;
      this.sourceFrequencyHertz = hertz;
      this.applySource();
      this.changed();
      await new Promise((resolve) => setTimeout(resolve, settleMilliseconds));
      if (run !== this.sweepRun) break;
      this.measureNow();
      const shown = this.analyzerValue();
      if (shown) this.sweepLog.push({ frequencyHertz: hertz, value: shown.value, unit: shown.unit, plotDecibels: plotDecibelsOf(shown.value, shown.unit) });
      this.changed();
    }
    if (run === this.sweepRun) this.sweeping = false;
    this.sourceFrequencyHertz = kept;
    this.applySource();
    this.changed();
  }
}

/** Gives the decibels a value plots at: decibels as they are, volts as dBu, a percentage as decibels; null for hertz. */
export function plotDecibelsOf(value: number, unit: Unit): number | null {
  if (unit === 'decibels') return value;
  if (unit === 'volts') return decibelsUnloadedOfVolts(value);
  if (unit === 'percent') return 20 * Math.log10(Math.max(1e-9, value / 100));
  return null;
}
