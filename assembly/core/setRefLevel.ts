/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
import { calGain } from "./state";

export function setRefLevel(refLevelDb: f64, isDigital: i32): void {
  // Mode D: Digital Reference alignment relative to -18 dBFS (0 VU = -18 dBFS)
  // Mode A: Analog Reference alignment relative to +4 dBu (0 VU = +4 dBu)
  if (isDigital != 0) {
    calGain = Math.pow(10.0, (-18.0 - refLevelDb) / 20.0);
  } else {
    calGain = Math.pow(10.0, (4.0 - refLevelDb) / 20.0);
  }
}
