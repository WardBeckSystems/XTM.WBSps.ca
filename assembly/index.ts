/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
// Ward-Beck Systems XTM-4 — High-Performance WebAssembly Audio DSP (Digital Signal Processing) Engine
// Strict AssemblyScript / WebAssembly compiled binary
//
// Entry point: re-exports the public WASM (WebAssembly) interface. Order is significant —
// it fixes the export order of the generated module and bindings.
//
//   core/      buffers, engine state, calibration, initDsp, processBlock
//   each meter its own repository, mounted beside this folder (user, 2026-12-07):
//   ../SUB MODULE - VU.WBSps.ca/assembly/        VU (Volume Unit) ballistics (ANSI (American National Standards Institute) C16.5 biquad needle model)
//   ../SUB MODULE - PPM.WBSps.ca/assembly/       quasi-peak PPM (Peak Programme Meter) ballistics; standards/ = one file per PPM type
//   ../SUB MODULE - Loudness.WBSps.ca/assembly/  BS.1770 K-weighting (kweighting/) and LUFS (Loudness Units relative to Full Scale) integration
//   ../SUB MODULE - Phase.WBSps.ca/assembly/     stereo phase correlation

export { inputBufferL, inputBufferR, outputTelemetry } from "./core/buffers";
export { setPpmType } from "../SUB MODULE - PPM.WBSps.ca/assembly/setPpmType";
export { setVuBallistics } from "../SUB MODULE - VU.WBSps.ca/assembly/setVuBallistics";
export { resetLoudness } from "../SUB MODULE - Loudness.WBSps.ca/assembly/resetLoudness";
// the exported name stays initDsp: the page calls exports.initDsp
export { initialiseDsp as initDsp } from "./core/initDsp";
export { setCalGain } from "./core/setCalGain";
export { setRefLevel } from "./core/setRefLevel";
export { setPeakTrim } from "./core/setPeakTrim";
export { processBlock } from "./core/processBlock";
