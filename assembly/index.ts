/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
// Ward-Beck Systems XTM-4 — High-Performance WebAssembly Audio DSP Engine
// Strict AssemblyScript / WebAssembly compiled binary
//
// Entry point: re-exports the public WASM interface. Order is significant —
// it fixes the export order of the generated module and bindings.
//
//   core/      buffers, engine state, calibration, initDsp, processBlock
//   each meter its own repo, mounted beside this folder (user, 2026-12-07):
//   ../VU.WBSps.ca/assembly/        VU ballistics (ANSI C16.5 biquad needle model)
//   ../PPM.WBSps.ca/assembly/       quasi-peak PPM ballistics; standards/ = one file per PPM type
//   ../Loudness.WBSps.ca/assembly/  BS.1770 K-weighting (kweighting/) and LUFS integration
//   ../Phase.WBSps.ca/assembly/     stereo phase correlation

export { inputBufferL, inputBufferR, outputTelemetry } from "./core/buffers";
export { setPpmType } from "../PPM.WBSps.ca/assembly/setPpmType";
export { setVuBallistics } from "../VU.WBSps.ca/assembly/setVuBallistics";
export { resetLoudness } from "../Loudness.WBSps.ca/assembly/resetLoudness";
export { initDsp } from "./core/initDsp";
export { setCalGain } from "./core/setCalGain";
export { setRefLevel } from "./core/setRefLevel";
export { setPeakTrim } from "./core/setPeakTrim";
export { processBlock } from "./core/processBlock";
