/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Loads the XTM-4 meter DSP (meter-dsp.wasm) and calls it for each audio block.
 *
 * Why: the meter's ballistics (VU (Volume Unit), PPM (Peak Programme Meter), dBFS, LUFS, phase) run faster in WebAssembly than in JavaScript, and the
 * calls make no garbage. A separate file, because it is the only file that knows the WASM (WebAssembly) exports and memory layout.
 * When the WASM does not load, the engine uses the JavaScript DSP (Digital Signal Processing).
 *
 * Used by: src/audio/audio-engine.ts; src/audio/engine/types.ts imports WasmDspResult.
 */

/**
 * The values of one processed block. Levels are in decibels (dBFS, dBu, LUFS (Loudness Units relative to Full Scale)) unless the name says otherwise.
 *
 * Why: the caller gives one object and process() fills it, so that each block makes no new object.
 */
export interface WasmDspResult {
  vuL: number;
  vuR: number;
  ppmDbL: number;
  ppmDbR: number;
  ppmFracL: number;
  ppmFracR: number;
  dbfsA: number;
  dbfsB: number;
  dbfsSum: number;
  dbfsDiff: number;
  /** True peak in decibels true peak, L and R (BS.1770-4 Annex 2, 4x oversampled; issue #116). */
  tpA: number;
  tpB: number;
  lufsM: number;
  lufsS: number;
  lufsML: number;
  lufsMR: number;
  blockEnergy: number;
  phaseCorr: number;
  hasAudio: boolean;
  peakA: boolean;
  peakB: boolean;
}

/** The interface to the WASM meter DSP. Why: the audio engine calls the DSP through it and does not touch WASM memory. */
export class WasmDspEngine {
  private instance: WebAssembly.Instance | null = null;
  private memory: WebAssembly.Memory | null = null;
  private isLoaded: boolean = false;

  /** The byte offsets in WASM memory of the left input, the right input and the output values. */
  private inputLOffset: number = 0;
  private inputROffset: number = 0;
  private outputOffset: number = 0;

  /** The WASM exports. Each is null until load() works. */
  private initDspFn: ((sr: number, refLevelDb: number, peakTrim: number) => void) | null = null;
  private setRefLevelFn: ((refLevelDb: number, isDigital: number) => void) | null = null;
  private setCalGainFn: ((gain: number) => void) | null = null;
  private setPeakTrimFn: ((trimDb: number) => void) | null = null;
  private setPpmTypeFn: ((type: number) => void) | null = null;
  private setVuBallisticsFn: ((f0: number, zeta: number) => void) | null = null;
  private resetLoudnessFn: (() => void) | null = null;
  private processBlockFn: ((len: number) => void) | null = null;

  /**
   * Fetches and instantiates the WASM file (`wasmUrl`, else /meter-dsp.wasm), and reads its exports.
   * Gives false when it fails.
   *
   * Why: the engine must know if it can use the WASM DSP or must use the JavaScript DSP.
   */
  public async load(wasmUrl: string = './meter-dsp.wasm'): Promise<boolean> {
    try {
      let response: Response;
      try {
        response = await fetch(wasmUrl);
      } catch {
        response = await fetch('/meter-dsp.wasm');
      }

      const wasmBytes = await response.arrayBuffer();
      const importObject = {
        env: {
          abort: (_msg: number, _file: number, line: number, col: number) => {
            console.warn(`[WASM DSP] Abort at line ${line}:${col}`);
          },
          trace: (_msg: number, _n: number) => {}
        }
      };
      const { instance } = await WebAssembly.instantiate(wasmBytes, importObject);

      this.instance = instance;
      const exports = instance.exports as Record<string, any>;

      this.memory = exports.memory as WebAssembly.Memory;
      this.inputLOffset = (exports.inputBufferL?.value ?? exports.inputBufferL) as number;
      this.inputROffset = (exports.inputBufferR?.value ?? exports.inputBufferR) as number;
      this.outputOffset = (exports.outputTelemetry?.value ?? exports.outputTelemetry) as number;

      this.initDspFn = exports.initDsp as (sr: number, refLevelDb: number, peakTrim: number) => void;
      this.setRefLevelFn = exports.setRefLevel as (refLevelDb: number, isDigital: number) => void;
      this.setCalGainFn = exports.setCalGain as (gain: number) => void;
      this.setPeakTrimFn = exports.setPeakTrim as (trimDb: number) => void;
      this.setPpmTypeFn = exports.setPpmType as (type: number) => void;
      this.setVuBallisticsFn = exports.setVuBallistics as (f0: number, zeta: number) => void;
      this.resetLoudnessFn = exports.resetLoudness as () => void;
      this.processBlockFn = exports.processBlock as (len: number) => void;

      this.isLoaded = true;
      return true;
    } catch (err) {
      console.warn('WASM DSP loading failed, falling back to JS DSP:', err);
      this.isLoaded = false;
      return false;
    }
  }

  /** True after load() worked. Why: the engine selects the WASM or the JavaScript DSP with it. */
  public get ready(): boolean {
    return this.isLoaded && this.instance !== null;
  }

  /** Sets the sample rate, the reference level (decibels) and the peak trim (decibels) in the DSP. Why: the DSP needs them before the first block. */
  public init(sampleRate: number, refLevelDb: number, peakTrim: number): void {
    if (this.initDspFn) {
      this.initDspFn(sampleRate, refLevelDb, peakTrim);
    }
  }

  /** Sets the reference level (decibels), analog or digital. Why: the user changes the meter's reference. */
  public setRefLevel(refLevelDb: number, isDigital: boolean = false): void {
    if (this.setRefLevelFn) {
      this.setRefLevelFn(refLevelDb, isDigital ? 1 : 0);
    }
  }

  /** Sets the calibration gain (linear). Why: the input trim and the tone calibration change the level into the DSP. */
  public setCalGain(gain: number): void {
    if (this.setCalGainFn) {
      this.setCalGainFn(gain);
    }
  }

  /** Sets the PPM's peak sensitivity trim (decibels). Why: the user changes it in the drawer. */
  public setPeakTrim(trimDb: number): void {
    if (this.setPeakTrimFn) {
      this.setPeakTrimFn(trimDb);
    }
  }

  /** Sets the PPM type by its number in the DSP. Why: the user selects the PPM ballistics. */
  public setPpmType(type: number): void {
    if (this.setPpmTypeFn) {
      this.setPpmTypeFn(type);
    }
  }

  /** Sets the VU needle's natural frequency `f0` (hertz) and damping `zeta`. Why: the user selects the VU ballistics. */
  public setVuBallistics(f0: number, zeta: number): void {
    if (this.setVuBallisticsFn) {
      this.setVuBallisticsFn(f0, zeta);
    }
  }

  /** Starts the loudness measurement again. Why: the user resets the integrated loudness. */
  public resetLoudness(): void {
    if (this.resetLoudnessFn) {
      this.resetLoudnessFn();
    }
  }

  /**
   * Processes one block (max. 4096 samples of each channel) and writes the values into `result`. Gives false when
   * the WASM is not ready.
   *
   * Why: the engine calls it for each block. It copies the samples into WASM memory and reads 22 output floats back.
   */
  public process(inputL: Float32Array, inputR: Float32Array, result: WasmDspResult): boolean {
    if (!this.ready || !this.memory || !this.processBlockFn) return false;

    const len = Math.min(inputL.length, 4096);
    const memBuffer = this.memory.buffer;

    // Copy the samples into the WASM linear memory.
    const wasmInL = new Float32Array(memBuffer, this.inputLOffset, len);
    const wasmInR = new Float32Array(memBuffer, this.inputROffset, len);

    wasmInL.set(inputL.subarray(0, len));
    wasmInR.set(inputR.subarray(0, len));

    // Run the DSP on the block.
    this.processBlockFn(len);

    // Read the 22 output floats.
    const wasmOut = new Float32Array(memBuffer, this.outputOffset, 22);

    result.vuL = wasmOut[0] ?? 0;
    result.vuR = wasmOut[1] ?? 0;
    result.ppmDbL = wasmOut[2] ?? -120;
    result.ppmDbR = wasmOut[3] ?? -120;
    result.ppmFracL = wasmOut[4] ?? 0;
    result.ppmFracR = wasmOut[5] ?? 0;
    result.dbfsA = wasmOut[6] ?? -120;
    result.dbfsB = wasmOut[7] ?? -120;
    result.dbfsSum = wasmOut[8] ?? -120;
    result.dbfsDiff = wasmOut[9] ?? -120;
    result.lufsM = wasmOut[10] ?? -70;
    result.lufsS = wasmOut[11] ?? -70;
    result.phaseCorr = wasmOut[12] ?? 1.0;
    result.hasAudio = (wasmOut[13] ?? 0) > 0.5;
    result.peakA = (wasmOut[14] ?? 0) > 0.5;
    result.peakB = (wasmOut[15] ?? 0) > 0.5;
    result.lufsML = wasmOut[16] ?? -70;
    result.lufsMR = wasmOut[17] ?? -70;
    result.blockEnergy = wasmOut[18] ?? 0;
    result.tpA = wasmOut[20] ?? -120;
    result.tpB = wasmOut[21] ?? -120;

    return true;
  }
}
