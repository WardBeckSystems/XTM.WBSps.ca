/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Ward-Beck Systems XTM-4 — Core Telemetry Contracts & Interfaces
 * Frozen types for stable V8 TurboFan hidden classes and compile-time verification.
 */

export interface MeterFrameTelemetry {
  readonly vu: readonly [left: number, right: number];
  readonly ppm: readonly [left: number, right: number];
  readonly vuDb: readonly [left: number, right: number];
  readonly ppmDb: readonly [left: number, right: number];
  readonly dbfs: readonly [chA: number, chB: number, sum: number, diff: number];
  readonly lufs: {
    readonly m: number;
    readonly s: number;
    readonly i: number;
    readonly lra: number;
    readonly mL?: number;
    readonly mR?: number;
  };
  readonly rmsDb: readonly [left: number, right: number];
  readonly phaseCorrelation: number;
  readonly phaseLed: number;
  /** +1 LAG (R behind L), -1 LEAD: the side of in-phase the COS φ needle swings to */
  readonly phaseSide?: number;
  /** the Lissajous trace: L, R pairs of the last block, interleaved (the MXL phase unit's X-Y meter) */
  readonly lissajous?: Float32Array;
  readonly peak: readonly [left: boolean, right: boolean];
  readonly hasAudio: boolean;
}

export type VisualizerMode = 'A' | 'D' | 'S' | 'SET';
export type MeterStyle = 'pimson' | 'pimsom' | 'simpson' | 'fisam' | 'sifam' | 'wbs_m405' | 'mccurdy_vu' | 'mxl_square' | string;
export type ScaleMode = 'log' | 'vu' | 'peak';
export type TimeScaleMode = 'log' | 'super_log' | 'lin' | 'samples';

export interface XtmModeStateA {
  src: number;
  lvl: number;
}

export interface XtmModeStateD {
  src: number;
  lvl: number;
}

export interface XtmModeStateS {
  pair: number[];
}

export interface XtmModeStateSet {
  scr: 'HP' | 'TERM';
}
