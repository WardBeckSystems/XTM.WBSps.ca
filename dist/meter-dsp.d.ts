/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
declare namespace __AdaptedExports {
  /** Exported memory */
  export const memory: WebAssembly.Memory;
  /** assembly/core/buffers/inputBufferL */
  export const inputBufferL: {
    /** @type `~lib/staticarray/StaticArray<f32>` */
    get value(): ArrayLike<number>
  };
  /** assembly/core/buffers/inputBufferR */
  export const inputBufferR: {
    /** @type `~lib/staticarray/StaticArray<f32>` */
    get value(): ArrayLike<number>
  };
  /** assembly/core/buffers/outputTelemetry */
  export const outputTelemetry: {
    /** @type `~lib/staticarray/StaticArray<f32>` */
    get value(): ArrayLike<number>
  };
  /**
   * SUB MODULE - PPM.WBSps.ca/assembly/setPpmType/setPpmType
   * @param type `i32`
   */
  export function setPpmType(type: number): void;
  /**
   * SUB MODULE - VU.WBSps.ca/assembly/setVuBallistics/setVuBallistics
   * @param naturalFrequency `f64`
   * @param damping `f64`
   */
  export function setVuBallistics(naturalFrequency: number, damping: number): void;
  /**
   * SUB MODULE - Loudness.WBSps.ca/assembly/resetLoudness/resetLoudness
   */
  export function resetLoudness(): void;
  /**
   * assembly/core/initDsp/initialiseDsp
   * @param requestedSampleRate `f64`
   * @param referenceLevelDecibels `f64`
   * @param peakTrim `f64`
   */
  export function initDsp(requestedSampleRate: number, referenceLevelDecibels: number, peakTrim: number): void;
  /**
   * assembly/core/setCalGain/setCalGain
   * @param gain `f64`
   */
  export function setCalGain(gain: number): void;
  /**
   * assembly/core/setRefLevel/setRefLevel
   * @param referenceLevelDecibels `f64`
   * @param isDigital `i32`
   */
  export function setRefLevel(referenceLevelDecibels: number, isDigital: number): void;
  /**
   * assembly/core/setPeakTrim/setPeakTrim
   * @param trimDecibels `f64`
   */
  export function setPeakTrim(trimDecibels: number): void;
  /**
   * assembly/core/processBlock/processBlock
   * @param requestedSampleCount `i32`
   */
  export function processBlock(requestedSampleCount: number): void;
}
/** Instantiates the compiled WebAssembly module with the given imports. */
export declare function instantiate(module: WebAssembly.Module, imports: {
  env: unknown,
}): Promise<typeof __AdaptedExports>;
