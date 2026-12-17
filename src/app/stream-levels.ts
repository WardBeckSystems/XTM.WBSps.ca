/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The levels of a host's level stream (left_vu, left_db …), written into the levels that the meters show.
 *
 * Why: a channel without a level in the stream got a made-up one (-2 VU and -20 dB). Now its needles rest. The two
 * level streams of device-selector.ts use this one function. No imports that run, so that Node can test it.
 * Used by: device-selector.ts. Test: tools/check-no-made-up-levels.mjs.
 */
import type { CurrentLevelsState } from '../audio/engine/types';

/** Gives a level of the stream, or undefined when the stream has none. */
const level = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

/**
 * Writes one message of a level stream into `lv`. A channel without a level goes to rest; without any level the frame
 * has no audio. The stream has no phase, so the frame has none.
 */
export function applyStreamLevels(lv: CurrentLevelsState, d: Record<string, unknown> | null | undefined): void {
  let any = false;
  (['left', 'right'] as const).forEach((side, i) => {
    const vu = level(d?.[`${side}_vu`]), db = level(d?.[`${side}_db`]), pk = level(d?.[`${side}_peak_db`]) ?? db;
    if (vu !== undefined || pk !== undefined) any = true;
    lv.vu[i] = vu === undefined ? 0 : Math.pow(10, vu / 20);
    lv.vuDb[i] = vu ?? -Infinity;
    lv.ppm[i] = pk === undefined ? -0.12 : Math.pow(10, pk / 20);
    lv.ppmDb[i] = pk ?? -Infinity;
    lv.rmsDb[i] = db ?? -60;
    lv.dbfs[i] = pk ?? -60;
  });
  lv.phaseCorrelation = undefined;
  lv.phaseLed = -1;
  lv.hasAudio = any;
}
