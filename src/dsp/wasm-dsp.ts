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
  vuLeft: number;
  vuRight: number;
  ppmDecibelsLeft: number;
  ppmDecibelsRight: number;
  ppmFractionLeft: number;
  ppmFractionRight: number;
  dbfsLeft: number;
  dbfsRight: number;
  dbfsSum: number;
  dbfsDifference: number;
  /** True peak in decibels true peak, L and R (BS.1770-4 Annex 2, 4x oversampled; issue #116). */
  truePeakLeft: number;
  truePeakRight: number;
  lufsMomentary: number;
  lufsShortTerm: number;
  lufsMomentaryLeft: number;
  lufsMomentaryRight: number;
  blockEnergy: number;
  phaseCorrelation: number;
  hasAudio: boolean;
  peakLeft: boolean;
  peakRight: boolean;
}

/** The interface to the WASM meter DSP. Why: the audio engine calls the DSP through it and does not touch WASM memory. */
export class WasmDspEngine {
  private instance: WebAssembly.Instance | null = null;
  private memory: WebAssembly.Memory | null = null;
  private isLoaded: boolean = false;

  /** The byte offsets in WASM memory of the left input, the right input and the output values. */
  private inputLeftOffset: number = 0;
  private inputRightOffset: number = 0;
  private outputOffset: number = 0;

  /** The WASM exports. Each is null until load() works. */
  private initialiseDspFunction: ((sampleRate: number, referenceLevelDecibels: number, peakTrim: number) => void) | null = null;
  private setReferenceLevelFunction: ((referenceLevelDecibels: number, isDigital: number) => void) | null = null;
  private setCalibrationGainFunction: ((gain: number) => void) | null = null;
  private setPeakTrimFunction: ((trimDecibels: number) => void) | null = null;
  private setPpmTypeFunction: ((type: number) => void) | null = null;
  private setVuBallisticsFunction: ((naturalFrequency: number, zeta: number) => void) | null = null;
  private resetLoudnessFunction: (() => void) | null = null;
  private processBlockFunction: ((sampleCount: number) => void) | null = null;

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
          abort: (_message: number, _file: number, line: number, column: number) => {
            console.warn(`[WASM DSP] Abort at line ${line}:${column}`);
          },
          trace: (_message: number, _value: number) => {}
        }
      };
      const { instance } = await WebAssembly.instantiate(wasmBytes, importObject);

      this.instance = instance;
      const exports = instance.exports as Record<string, any>;

      this.memory = exports.memory as WebAssembly.Memory;
      this.inputLeftOffset = (exports.inputBufferL?.value ?? exports.inputBufferL) as number;
      this.inputRightOffset = (exports.inputBufferR?.value ?? exports.inputBufferR) as number;
      this.outputOffset = (exports.outputTelemetry?.value ?? exports.outputTelemetry) as number;

      this.initialiseDspFunction = exports.initDsp as (sampleRate: number, referenceLevelDecibels: number, peakTrim: number) => void;
      this.setReferenceLevelFunction = exports.setRefLevel as (referenceLevelDecibels: number, isDigital: number) => void;
      this.setCalibrationGainFunction = exports.setCalGain as (gain: number) => void;
      this.setPeakTrimFunction = exports.setPeakTrim as (trimDecibels: number) => void;
      this.setPpmTypeFunction = exports.setPpmType as (type: number) => void;
      this.setVuBallisticsFunction = exports.setVuBallistics as (naturalFrequency: number, zeta: number) => void;
      this.resetLoudnessFunction = exports.resetLoudness as () => void;
      this.processBlockFunction = exports.processBlock as (sampleCount: number) => void;

      this.isLoaded = true;
      return true;
    } catch (loadError) {
      console.warn('WASM DSP loading failed, falling back to JS DSP:', loadError);
      this.isLoaded = false;
      return false;
    }
  }

  /** True after load() worked. Why: the engine selects the WASM or the JavaScript DSP with it. */
  public get ready(): boolean {
    return this.isLoaded && this.instance !== null;
  }

  /** Sets the sample rate, the reference level (decibels) and the peak trim (decibels) in the DSP. Why: the DSP needs them before the first block. */
  public initialise(sampleRate: number, referenceLevelDecibels: number, peakTrim: number): void {
    if (this.initialiseDspFunction) {
      this.initialiseDspFunction(sampleRate, referenceLevelDecibels, peakTrim);
    }
  }

  /** Sets the reference level (decibels), analog or digital. Why: the user changes the meter's reference. */
  public setReferenceLevel(referenceLevelDecibels: number, isDigital: boolean = false): void {
    if (this.setReferenceLevelFunction) {
      this.setReferenceLevelFunction(referenceLevelDecibels, isDigital ? 1 : 0);
    }
  }

  /** Sets the calibration gain (linear). Why: the input trim and the tone calibration change the level into the DSP. */
  public setCalibrationGain(gain: number): void {
    if (this.setCalibrationGainFunction) {
      this.setCalibrationGainFunction(gain);
    }
  }

  /** Sets the PPM's peak sensitivity trim (decibels). Why: the user changes it in the drawer. */
  public setPeakTrim(trimDecibels: number): void {
    if (this.setPeakTrimFunction) {
      this.setPeakTrimFunction(trimDecibels);
    }
  }

  /** Sets the PPM type by its number in the DSP. Why: the user selects the PPM ballistics. */
  public setPpmType(type: number): void {
    if (this.setPpmTypeFunction) {
      this.setPpmTypeFunction(type);
    }
  }

  /** Sets the VU needle's natural frequency `f0` (hertz) and damping `zeta`. Why: the user selects the VU ballistics. */
  public setVuBallistics(naturalFrequency: number, zeta: number): void {
    if (this.setVuBallisticsFunction) {
      this.setVuBallisticsFunction(naturalFrequency, zeta);
    }
  }

  /** Starts the loudness measurement again. Why: the user resets the integrated loudness. */
  public resetLoudness(): void {
    if (this.resetLoudnessFunction) {
      this.resetLoudnessFunction();
    }
  }

  /**
   * Processes one block (at most 4096 samples of each channel) and writes the values into `result`. Gives false when
   * the WASM is not ready.
   *
   * Why: the engine calls it for each block. It copies the samples into WASM memory and reads 22 output floats back.
   */
  public process(inputLeft: Float32Array, inputRight: Float32Array, result: WasmDspResult): boolean {
    if (!this.ready || !this.memory || !this.processBlockFunction) return false;

    const sampleCount = Math.min(inputLeft.length, 4096);
    const memoryBuffer = this.memory.buffer;

    // Copy the samples into the WASM linear memory.
    const wasmInputLeft = new Float32Array(memoryBuffer, this.inputLeftOffset, sampleCount);
    const wasmInputRight = new Float32Array(memoryBuffer, this.inputRightOffset, sampleCount);

    wasmInputLeft.set(inputLeft.subarray(0, sampleCount));
    wasmInputRight.set(inputRight.subarray(0, sampleCount));

    // Run the DSP on the block.
    this.processBlockFunction(sampleCount);

    // Read the 22 output floats.
    const wasmOutput = new Float32Array(memoryBuffer, this.outputOffset, 22);

    result.vuLeft = wasmOutput[0] ?? 0;
    result.vuRight = wasmOutput[1] ?? 0;
    result.ppmDecibelsLeft = wasmOutput[2] ?? -120;
    result.ppmDecibelsRight = wasmOutput[3] ?? -120;
    result.ppmFractionLeft = wasmOutput[4] ?? 0;
    result.ppmFractionRight = wasmOutput[5] ?? 0;
    result.dbfsLeft = wasmOutput[6] ?? -120;
    result.dbfsRight = wasmOutput[7] ?? -120;
    result.dbfsSum = wasmOutput[8] ?? -120;
    result.dbfsDifference = wasmOutput[9] ?? -120;
    result.lufsMomentary = wasmOutput[10] ?? -70;
    result.lufsShortTerm = wasmOutput[11] ?? -70;
    result.phaseCorrelation = wasmOutput[12] ?? 1.0;
    result.hasAudio = (wasmOutput[13] ?? 0) > 0.5;
    result.peakLeft = (wasmOutput[14] ?? 0) > 0.5;
    result.peakRight = (wasmOutput[15] ?? 0) > 0.5;
    result.lufsMomentaryLeft = wasmOutput[16] ?? -70;
    result.lufsMomentaryRight = wasmOutput[17] ?? -70;
    result.blockEnergy = wasmOutput[18] ?? 0;
    result.truePeakLeft = wasmOutput[20] ?? -120;
    result.truePeakRight = wasmOutput[21] ?? -120;

    return true;
  }
}
