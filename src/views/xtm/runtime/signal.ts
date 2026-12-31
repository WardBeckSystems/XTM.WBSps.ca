/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The test for signal presence, for the LOSS OF SIGNAL warning after 10 s.
 *
 * Why: the XTM (Ward-Beck XTM console) view shows a warning when no signal comes for 10 s. The test is a small pure function, so it is
 * separate from the view.
 * Used by: views/xtm-view.ts.
 */
import type { MeterFrameTelemetry } from '../../../types/telemetry';

/** The time without signal before the LOSS OF SIGNAL warning, in milliseconds. Why: a short pause in the audio must not start the warning. */
export const SIGNAL_LOSS_MILLISECONDS = 10000;

/**
 * Tells if a meter frame has a signal: hasAudio, or a PPM (Peak Programme Meter), dBFS or VU (Volume Unit) level above its floor (-55 decibels, -58 dBFS, -55 decibels).
 *
 * Why: the view starts the 10 s timer when this test gives false.
 */
export function hasSignal(levels: MeterFrameTelemetry): boolean {
  return !!(levels && (
    levels.hasAudio ||
    (levels.ppmDecibels && ((levels.ppmDecibels[0] ?? -99) > -55 || (levels.ppmDecibels[1] ?? -99) > -55)) ||
    (levels.dbfs && ((levels.dbfs[0] ?? -99) > -58 || (levels.dbfs[1] ?? -99) > -58)) ||
    (levels.vuDecibels && ((levels.vuDecibels[0] ?? -99) > -55 || (levels.vuDecibels[1] ?? -99) > -55))
  ));
}
