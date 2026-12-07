/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
import { PHASE_SMOOTHING_TAU_S } from "./constants";
import { phaseAlpha } from "./state";

// One-pole smoothing coefficient for the correlation integrators at sample period dt.
// @ts-ignore: decorator
@inline
export function setPhaseSmoothing(dt: f64): void {
  phaseAlpha = 1.0 - Math.exp(-dt / PHASE_SMOOTHING_TAU_S);
}
