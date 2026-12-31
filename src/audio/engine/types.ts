/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shapes of the engine's state, and the functions that make their start values.
 *
 * Why: the engine, the engine files and the meter repositories' DSP (Digital Signal Processing) files share these shapes. A separate file, so that each
 * can import the types without the engine.
 *
 * Used by: src/audio/audio-engine.ts, wasm-levels.ts, js-levels.ts, and the DSP files of the VU (Volume Unit), PPM (Peak Programme Meter), Phase and
 * Loudness repositories (through audio-engine.ts).
 */

import type { WasmDspResult } from '../../dsp/wasm-dsp';

/** The VU movement: `naturalFrequency` (hertz) and damping `zeta`. */
export interface VuMovementConfiguration {
  naturalFrequency: number;
  zeta: number;
}

/** The state of one VU channel: the biquad's last inputs and outputs, and the needle position `needlePosition`. */
export interface VuStateChannel {
  input1: number;
  input2: number;
  output1: number;
  output2: number;
  needlePosition: number;
}

/** The state of one PPM channel: the envelope, the needle position `needlePosition` and its speed `needleSpeed`. */
export interface PpmStateChannel {
  envelope: number;
  needlePosition: number;
  needleSpeed: number;
}

/** The count of points of the Lissajous trace in each block. Why: the trace's buffer has a fixed size. */
export const LISSAJOUS_POINTS = 1024;

/** The state of the phase correlation: the smoothed sums, the correlation, the LED, LEAD / LAG and the Lissajous trace. */
export interface PhaseCorrelationState {
  smoothedLeftSquared: number;
  smoothedRightSquared: number;
  smoothedLeftRight: number;
  correlation: number;
  led: number;
  /** LEAD / LAG (phase-correlation.ts phaseSideBlock): the smoothed L·dR, L², dR², the last R, and the side. */
  smoothedLeftByRightChange: number;
  smoothedLeftSquaredSide: number;
  smoothedRightChangeSquared: number;
  previousRight: number;
  side: number;
  /** The Lissajous trace (phase-correlation.ts lissajousBlock): the L, R pairs of the last block, interleaved. */
  lissajousPairs: Float32Array;
}

/** The last two inputs and outputs of a biquad filter. */
export interface BiquadState {
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

/** The loudness state: the two K-weighting stages of each channel, the mean squares (M, S), the gated energy and the short-term history. */
export interface LufsState {
  stage1: [BiquadState, BiquadState];
  stage2: [BiquadState, BiquadState];
  meanSquareMomentaryLeft: number;
  meanSquareMomentaryRight: number;
  meanSquareShortTermLeft: number;
  meanSquareShortTermRight: number;
  sumEnergy: number;
  blockCount: number;
  /** The short-term values for the LRA (Loudness Range) in LUFS (Loudness Units relative to Full Scale), oldest first: one each 100 milliseconds, at most 5 minutes (EBU (European Broadcasting Union) Tech 3342). */
  shortTermHistory: number[];
  /** The same values, sorted from low to high. Why: the LRA percentiles need no full sort (XTM (Ward-Beck XTM console) issue 80). */
  shortTermSorted: number[];
  /** The sum of the mean-square energies of shortTermHistory. Why: the relative gate (−20 LU) of the LRA. */
  shortTermSumOfEnergies: number;
  /** The audio time (seconds) since the last short-term value. Why: a value goes into the history each 100 milliseconds, not each block. */
  shortTermAge: number;
  /** The loudness range (LU) from the last value in the history. */
  lra: number;
}

/** The meter values now, for the views. Why: the views read one object in each frame. */
export interface CurrentLevelsState {
  vu: [number, number];
  ppm: [number, number];
  vuDecibels: [number, number];
  ppmDecibels: [number, number];
  dbfs: [number, number, number, number];
  /** True peak in decibels true peak, L and R (BS.1770-4 Annex 2, 4x oversampled; issue #116). */
  truePeak: [number, number];
  lufs: {
    momentary: number;
    shortTerm: number;
    integrated: number;
    lra: number;
    momentaryLeft: number;
    momentaryRight: number;
  };
  rmsDecibels: [number, number];
  /** −1 … +1; undefined: the source measures no phase (the level stream of a host). */
  phaseCorrelation: number | undefined;
  phaseLed: number;
  /** +1 = LAG (R behind L), -1 = LEAD. */
  phaseSide: number;
  /** The Lissajous trace: the L, R pairs of the last block, interleaved. */
  lissajous?: Float32Array;
  peak: [boolean, boolean];
  hasAudio: boolean;
}

/** The kind of the source now. */
export type SourceType = 'none' | 'mic' | 'system' | 'test' | 'mxl';

/** Gives the default VU movements by name (ANSI (American National Standards Institute) C16.5-1942: an electromechanical second-order ordinary differential equation). Why: each meter face has its movement. */
export function createVuMovements(): Record<string, VuMovementConfiguration> {
  return {
    pimson: { naturalFrequency: 2.16, zeta: 0.815 },
    pimsom: { naturalFrequency: 2.16, zeta: 0.815 },
    simpson: { naturalFrequency: 2.16, zeta: 0.815 },
    fisam: { naturalFrequency: 2.40, zeta: 0.850 },
    sifam: { naturalFrequency: 2.40, zeta: 0.850 }
  };
}

/** Gives the start state of the two VU channels. */
export function createVuState(): [VuStateChannel, VuStateChannel] {
  return [
    { input1: 0, input2: 0, output1: 0, output2: 0, needlePosition: 0 }, // channel A (left)
    { input1: 0, input2: 0, output1: 0, output2: 0, needlePosition: 0 }  // channel B (right)
  ];
}

/** Gives the start state of the two PPM channels (needle at -0.12, below the scale). */
export function createPpmState(): [PpmStateChannel, PpmStateChannel] {
  return [
    { envelope: 0, needlePosition: -0.12, needleSpeed: 0 },
    { envelope: 0, needlePosition: -0.12, needleSpeed: 0 }
  ];
}

/** Gives the start state of the phase correlation (+1, LAG, an empty trace). */
export function createPhaseState(): PhaseCorrelationState {
  return { smoothedLeftSquared: 0, smoothedRightSquared: 0, smoothedLeftRight: 0, correlation: 1.0, led: 7, smoothedLeftByRightChange: 0, smoothedLeftSquaredSide: 0, smoothedRightChangeSquared: 0, previousRight: 0, side: 1, lissajousPairs: new Float32Array(2 * LISSAJOUS_POINTS) };
}

/** Gives the start state of the loudness (all zero). */
export function createLufsState(): LufsState {
  return {
    stage1: [{ x1: 0, x2: 0, y1: 0, y2: 0 }, { x1: 0, x2: 0, y1: 0, y2: 0 }],
    stage2: [{ x1: 0, x2: 0, y1: 0, y2: 0 }, { x1: 0, x2: 0, y1: 0, y2: 0 }],
    meanSquareMomentaryLeft: 0,
    meanSquareMomentaryRight: 0,
    meanSquareShortTermLeft: 0,
    meanSquareShortTermRight: 0,
    sumEnergy: 0,
    blockCount: 0,
    shortTermHistory: [],
    shortTermSorted: [],
    shortTermSumOfEnergies: 0,
    shortTermAge: 0,
    lra: 0
  };
}

/** Gives the meter values of silence. Why: the views read them before the first block. */
export function createCurrentLevels(): CurrentLevelsState {
  return {
    vu: [0, 0],       // the deflection: 0.708 = 0 VU, 1.0 = +3 VU
    ppm: [-0.12, -0.12], // the normalized scale: 0 = -12 decibels, 1.0 = +12 decibels
    vuDecibels: [-Infinity, -Infinity],
    ppmDecibels: [-Infinity, -Infinity],
    dbfs: [-60, -60, -60, -60],
    truePeak: [-60, -60],
    lufs: {
      momentary: -60,
      shortTerm: -60,
      integrated: -60,
      lra: 0,
      momentaryLeft: -60,
      momentaryRight: -60
    },
    rmsDecibels: [-60, -60],
    phaseCorrelation: 1.0,
    phaseLed: -1,     // 0..7
    phaseSide: 1,
    peak: [false, false],
    hasAudio: false
  };
}

/** Gives the WASM (WebAssembly) result of silence. Why: the engine fills this one object again for each block. */
export function createWasmResult(): WasmDspResult {
  return {
    vuLeft: 0,
    vuRight: 0,
    ppmDecibelsLeft: -120,
    ppmDecibelsRight: -120,
    ppmFractionLeft: 0,
    ppmFractionRight: 0,
    dbfsLeft: -120,
    dbfsRight: -120,
    dbfsSum: -120,
    dbfsDifference: -120,
    truePeakLeft: -120,
    truePeakRight: -120,
    lufsMomentary: -70,
    lufsShortTerm: -70,
    lufsMomentaryLeft: -70,
    lufsMomentaryRight: -70,
    blockEnergy: 0,
    phaseCorrelation: 1.0,
    hasAudio: false,
    peakLeft: false,
    peakRight: false
  };
}
