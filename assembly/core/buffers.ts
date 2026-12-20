/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
// Pre-allocated static buffers in linear memory (shared with JavaScript).
import { MAXIMUM_BUFFER_SIZE } from "./constants";

// Pre-allocated static input buffers in linear memory (left, right; the names are the WASM (WebAssembly) export interface)
export const inputBufferL: StaticArray<f32> = new StaticArray<f32>(MAXIMUM_BUFFER_SIZE);
export const inputBufferR: StaticArray<f32> = new StaticArray<f32>(MAXIMUM_BUFFER_SIZE);

// Pre-allocated output telemetry buffer (22 floats: [20] [21] = true peak in decibels true peak, left and right)
export const outputTelemetry: StaticArray<f32> = new StaticArray<f32>(22);
