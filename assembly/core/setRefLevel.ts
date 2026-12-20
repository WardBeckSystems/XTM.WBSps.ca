/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
import { calGain } from "./state";

// setRefLevel keeps its spelling: it is a WASM (WebAssembly) export the meter worklets call.
export function setRefLevel(referenceLevelDecibels: f64, isDigital: i32): void {
  // Mode D: Digital Reference alignment relative to -18 dBFS (decibels relative to full scale) (0 VU (Volume Unit) = -18 dBFS)
  // Mode A: Analog Reference alignment relative to +4 dBu (decibels relative to 0.775 volts) (0 VU = +4 dBu)
  if (isDigital != 0) {
    calGain = Math.pow(10.0, (-18.0 - referenceLevelDecibels) / 20.0);
  } else {
    calGain = Math.pow(10.0, (4.0 - referenceLevelDecibels) / 20.0);
  }
}
