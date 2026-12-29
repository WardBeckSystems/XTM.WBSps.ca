/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The ids of the rack modules that each have a flow of their own, so a transmitter place (data-stream-view.ts).
 *
 * Why a separate file: the ids come from the face lists of six module repositories. data-stream-view.ts loads this file
 * with import() when the Audio Tap first lists its flows, so that those lists stay out of the launch JavaScript.
 */
import { FILTER_FACES } from '../../SUB MODULE - Filters.WBSps.ca/web';
import { ECHO_FACES } from '../../SUB MODULE - Echo.WBSps.ca/web';
import { TRIM_FACES } from '../../SUB MODULE - Trim.WBSps.ca/web';
import { SHUFFLER_FACES } from '../../SUB MODULE - Channel-Shuffler.WBSps.ca/web';
import { LONG_DELAY_FACES } from '../../SUB MODULE - Long-Delay.WBSps.ca/web';
import { GANG_DELAY_FACES } from '../../SUB MODULE - Long-Delay.WBSps.ca/web/gang-delay';
import { COMPRESSOR_FACES } from '../../SUB MODULE - Compressor.WBSps.ca/web';

/** Meter modules have no DSP (Digital Signal Processing) and no flow, so they have no place here. */
export const RACK_FACE_IDS: string[] = [...FILTER_FACES, ...COMPRESSOR_FACES, ...ECHO_FACES, ...TRIM_FACES, ...SHUFFLER_FACES, ...LONG_DELAY_FACES, ...GANG_DELAY_FACES]
  .filter((face) => !face.follows && !face.own?.standalone)
  .map((face) => face.id);
