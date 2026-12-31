/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The levels of a host's level stream (left_vu, left_db …), written into the levels that the meters show.
 *
 * Why: a channel without a level in the stream got a made-up one (-2 VU (Volume Unit) and -20 decibels). Now its needles rest. The two
 * level streams of device-selector.ts use this one function. No imports that run, so that Node can test it.
 * Used by: device-selector.ts. Test: tools/check-no-made-up-levels.mjs.
 */
import type { CurrentLevelsState } from '../audio/engine/types';

/** Gives a level of the stream, or undefined when the stream has none. */
const level = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);

/**
 * Writes one message of a level stream into `lv`. A channel without a level goes to rest; without any level the frame
 * has no audio. The stream has no phase, so the frame has none.
 */
export function applyStreamLevels(levels: CurrentLevelsState, reply: Record<string, unknown> | null | undefined): void {
  let any = false;
  (['left', 'right'] as const).forEach((side, sideIndex) => {
    const vu = level(reply?.[`${side}_vu`]), decibels = level(reply?.[`${side}_db`]), peak = level(reply?.[`${side}_peak_db`]) ?? decibels;
    if (vu !== undefined || peak !== undefined) any = true;
    levels.vu[sideIndex] = vu === undefined ? 0 : Math.pow(10, vu / 20);
    levels.vuDecibels[sideIndex] = vu ?? -Infinity;
    levels.ppm[sideIndex] = peak === undefined ? -0.12 : Math.pow(10, peak / 20);
    levels.ppmDecibels[sideIndex] = peak ?? -Infinity;
    levels.rmsDecibels[sideIndex] = decibels ?? -60;
    levels.dbfs[sideIndex] = peak ?? -60;
  });
  levels.phaseCorrelation = undefined;
  levels.phaseLed = -1;
  levels.hasAudio = any;
}
