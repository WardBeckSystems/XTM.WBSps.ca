/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the size of the console (SUB MODULE - Faders.WBSps.ca/web/faders.ts): the number of channels.
 *
 * Why: the CHANNELS module counts its banks from the number of channels of the console. A module does not import
 * another module (docs/DOCUMENTATION.md §4). Only this file knows where the Faders repository is.
 *
 * Used by: SUB MODULE - Channels.WBSps.ca/web/channels.ts, SUB MODULE - MIDI.WBSps.ca/web/index.ts.
 */

export { CHANNELS } from '../../SUB MODULE - Faders.WBSps.ca/web/faders';
