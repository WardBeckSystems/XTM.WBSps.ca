/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The telemetry types of the XTM-4: the meter frame, the visualizer modes and the meter styles.
 *
 * Why: the audio engine, the XTM (Ward-Beck XTM console) view and many meter faces share these types. One file gives one definition.
 * The members are readonly so that the object shapes stay fixed (stable hidden classes in V8) and the
 * compiler finds wrong writes.
 * Used by: views/xtm-view.ts, models/xtm-model.ts, config/config-types.ts, views/xtm/runtime/*, and the faces of
 * POD22 and Loudness.
 */

/**
 * The levels of one meter frame for one stereo pair.
 *
 * Why: the engine sends one frame for each animation frame. Each meter face reads the values that it needs.
 */
export interface MeterFrameTelemetry {
  readonly vu: readonly [left: number, right: number];
  readonly ppm: readonly [left: number, right: number];
  readonly vuDecibels: readonly [left: number, right: number];
  readonly ppmDecibels: readonly [left: number, right: number];
  readonly dbfs: readonly [chA: number, chB: number, sum: number, diff: number];
  /** True peak in decibels true peak, L and R (BS.1770-4 Annex 2, 4x oversampled; issue #116). Absent from older frames. */
  readonly truePeak?: readonly [left: number, right: number];
  /** Loudness in LUFS (Loudness Units relative to Full Scale): momentary, short-term, integrated, loudness range, and momentary L and R. */
  readonly lufs: {
    readonly momentary: number;
    readonly shortTerm: number;
    readonly integrated: number;
    readonly lra: number;
    readonly momentaryLeft?: number;
    readonly momentaryRight?: number;
  };
  readonly rmsDecibels: readonly [left: number, right: number];
  /** −1 … +1; undefined: the source measures no phase. */
  readonly phaseCorrelation: number | undefined;
  readonly phaseLed: number;
  /** +1 = LAG (R is behind L), -1 = LEAD. The COS φ needle moves to this side of in-phase. */
  readonly phaseSide?: number;
  /** The Lissajous trace: the L, R pairs of the last block, interleaved (the X-Y meter of the MXL (Media eXchange Layer) phase unit). */
  readonly lissajous?: Float32Array;
  readonly peak: readonly [left: boolean, right: boolean];
  readonly hasAudio: boolean;
}

/** The visualizer modes: A, D, S and SET. Why: the mode keys and the VFD (Vacuum Fluorescent Display) select one of these modes. */
export type VisualizerMode = 'A' | 'D' | 'S' | 'SET';
/** The meter face style (model.meterStyle). Why: the configuration keeps the old spellings, so they stay valid. */
export type MeterStyle = 'pimson' | 'pimsom' | 'simpson' | 'fisam' | 'sifam' | 'wbs_m405' | 'mccurdy_vu' | 'mxl_square' | string;
/** The level scale of a meter. Why: the faces and scale-math.ts use the same three scales. */
export type ScaleMode = 'log' | 'vu' | 'peak';
/** The time scale of the dBFS history. Why: the Loudness faces let the user select the time axis. */
export type TimeScaleMode = 'log' | 'super_log' | 'lin' | 'samples';

/** The state of mode A: the source and the level. Why: the configuration keeps one state for each mode. */
export interface XtmModeStateA {
  src: number;
  lvl: number;
}

/** The state of mode D: the source and the level. Why: the configuration keeps one state for each mode. */
export interface XtmModeStateD {
  src: number;
  lvl: number;
}

/** The state of mode S: the selected pair of channels. Why: the configuration keeps one state for each mode. */
export interface XtmModeStateS {
  pair: number[];
}

/** The state of mode SET: the screen (HP or TERM). Why: the configuration keeps one state for each mode. */
export interface XtmModeStateSet {
  scr: 'HP' | 'TERM';
}
